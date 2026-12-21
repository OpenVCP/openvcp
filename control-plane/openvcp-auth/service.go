// Package auth handles v1 credentials and resolves privileges against live accounts.
package auth

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"time"

	api "github.com/OpenVCP/openvcp/control-plane/openvcp-api"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type Account struct {
	User    api.User
	Enabled bool
	Hash    []byte
}

type Accounts interface {
	Lookup(context.Context, string) (Account, error)
}

type APIKeyLookup interface {
	LookupAPIKey(context.Context, string) (Account, error)
}

type Service struct {
	accounts Accounts
	key      []byte
	method   *jwt.SigningMethodHMAC
	dummy    []byte
}

type claims struct {
	jwt.RegisteredClaims
	Roles  []string `json:"roles"`
	UserID string   `json:"uid"`
	Type   string   `json:"type,omitempty"`
}

func New(accounts Accounts, key []byte) (*Service, error) {
	// Match JJWT Keys.hmacShaKeyFor on the UTF-8 secret. Never pad weak keys.
	method := jwt.SigningMethodHS256
	switch {
	case len(key) >= 64:
		method = jwt.SigningMethodHS512
	case len(key) >= 48:
		method = jwt.SigningMethodHS384
	case len(key) < 32:
		return nil, errors.New("JWT secret requires at least 32 bytes")
	}
	if strings.TrimSpace(string(key)) == "" {
		return nil, errors.New("blank JWT secret")
	}
	dummy, err := bcrypt.GenerateFromPassword([]byte("unused timing equalizer"), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	return &Service{accounts, slices.Clone(key), method, dummy}, nil
}

func (s *Service) Login(ctx context.Context, name, password string) (api.Session, error) {
	if len(password) > 72 || len(name) > 256 {
		return api.Session{}, api.ErrCredentials
	}
	account, err := s.accounts.Lookup(ctx, name)
	if err != nil && !errors.Is(err, api.ErrCredentials) {
		return api.Session{}, err
	}
	hash := account.Hash
	if err != nil || len(hash) == 0 {
		hash = s.dummy
	}
	mismatch := bcrypt.CompareHashAndPassword(hash, []byte(password))
	if mismatch != nil || err != nil || !account.Enabled || account.User.ID == "" || account.User.Username != name || len(account.Hash) == 0 {
		return api.Session{}, api.ErrCredentials
	}
	now := time.Now()
	token := jwt.NewWithClaims(s.method, claims{
		RegisteredClaims: jwt.RegisteredClaims{Subject: name, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(15 * time.Minute))},
		Roles:            account.User.Roles, UserID: account.User.ID,
	})
	raw, err := token.SignedString(s.key)
	if err != nil {
		return api.Session{}, err
	}
	return api.Session{Token: raw, User: account.User}, nil
}

func (s *Service) MintAPIKey(name string) (string, string, error) {
	if len(name) == 0 || len(name) > 64 {
		return "", "", errors.New("invalid API key name")
	}
	now := time.Now()
	token := jwt.NewWithClaims(s.method, claims{RegisteredClaims: jwt.RegisteredClaims{Subject: "api-key:" + name, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(now.Add(3650 * 24 * time.Hour))}, Roles: []string{"ADMIN"}, Type: "api-key"})
	raw, err := token.SignedString(s.key)
	if err != nil {
		return "", "", err
	}
	h := sha256.Sum256([]byte(raw))
	return raw, hex.EncodeToString(h[:]), nil
}

func (s *Service) AuthorizePlatform(ctx context.Context, raw string) (api.Scope, error) {
	if len(raw) > 16384 {
		return api.Scope{}, api.ErrCredentials
	}
	var c claims
	token, err := jwt.ParseWithClaims(raw, &c, func(*jwt.Token) (any, error) { return s.key, nil },
		jwt.WithValidMethods([]string{s.method.Alg()}), jwt.WithExpirationRequired(), jwt.WithIssuedAt())
	if err != nil || !token.Valid || c.Subject == "" || c.IssuedAt == nil || !c.ExpiresAt.After(c.IssuedAt.Time) {
		return api.Scope{}, api.ErrCredentials
	}
	if c.Type == "api-key" {
		lookup, ok := s.accounts.(APIKeyLookup)
		if !ok {
			return api.Scope{}, api.ErrCredentials
		}
		h := sha256.Sum256([]byte(raw))
		account, err := lookup.LookupAPIKey(ctx, hex.EncodeToString(h[:]))
		if err != nil || !account.Enabled {
			return api.Scope{}, api.ErrCredentials
		}
		return api.Scope{Subject: account.User.ID, PlatformAdmin: true}, nil
	}
	a, err := s.accounts.Lookup(ctx, c.Subject)
	if err != nil {
		return api.Scope{}, err
	}
	// Legacy Java tokens contain a username and roles but no immutable uid.
	if !a.Enabled || a.User.ID == "" || a.User.Username != c.Subject || (c.UserID != "" && c.UserID != a.User.ID) {
		return api.Scope{}, api.ErrCredentials
	}
	if !slices.Contains(c.Roles, "ADMIN") || !slices.Contains(a.User.Roles, "ADMIN") {
		return api.Scope{}, api.ErrForbidden
	}
	return api.Scope{Subject: a.User.ID, PlatformAdmin: true}, nil
}
