package auth

import (
	"context"
	"crypto/rand"
	"errors"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	api "github.com/rsdenck/openvcp/control-plane/openvcp-api"
	"golang.org/x/crypto/bcrypt"
)

type memory struct{ a Account }

func (m *memory) Lookup(_ context.Context, n string) (Account, error) {
	if n != m.a.User.Username {
		return Account{}, api.ErrCredentials
	}
	return m.a, nil
}
func TestLoginAndRevocation(t *testing.T) {
	ctx := context.Background()
	password := rand.Text()
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	m := &memory{Account{User: api.User{ID: "id", Username: "operator", Roles: []string{"ADMIN"}}, Enabled: true, Hash: hash}}
	key := make([]byte, 64)
	rand.Read(key)
	if _, err := New(m, key[:31]); err == nil {
		t.Fatal("short secret")
	}
	s, err := New(m, key)
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"operator", "unknown"} {
		if _, err := s.Login(ctx, name, rand.Text()); !errors.Is(err, api.ErrCredentials) {
			t.Fatal("invalid login accepted")
		}
	}
	session, err := s.Login(ctx, "operator", password)
	if err != nil {
		t.Fatal(err)
	}
	key[0]++
	scope, err := s.AuthorizePlatform(ctx, session.Token)
	if err != nil || !scope.PlatformAdmin || scope.Subject != "id" {
		t.Fatal("missing scope", err)
	}
	m.a.User.Roles = nil
	if _, err := s.AuthorizePlatform(ctx, session.Token); !errors.Is(err, api.ErrForbidden) {
		t.Fatal("revoked role accepted")
	}
	m.a.Enabled = false
	if _, err := s.AuthorizePlatform(ctx, session.Token); !errors.Is(err, api.ErrCredentials) {
		t.Fatal("disabled user accepted")
	}
	if _, err := s.Login(ctx, "operator", password); !errors.Is(err, api.ErrCredentials) {
		t.Fatal("disabled login")
	}
}

func TestLegacyClaims(t *testing.T) {
	ctx := context.Background()
	m := &memory{Account{User: api.User{Username: "admin", ID: "1", Roles: []string{"ADMIN"}}, Enabled: true}}
	for _, method := range []*jwt.SigningMethodHMAC{jwt.SigningMethodHS256, jwt.SigningMethodHS384, jwt.SigningMethodHS512} {
		key := make([]byte, method.Hash.Size())
		rand.Read(key)
		s, err := New(m, key)
		if err != nil {
			t.Fatal(err)
		}
		now := time.Now()
		for _, tc := range []struct {
			method jwt.SigningMethod
			exp    int64
			role   string
			want   error
		}{
			{method, now.Unix() + 60, "ADMIN", nil},
			{method, now.Unix() - 60, "ADMIN", api.ErrCredentials},
			{method, 0, "ADMIN", api.ErrCredentials},
			{method, now.Unix() + 60, "VIEWER", api.ErrForbidden},
		} {
			c := jwt.MapClaims{"sub": "admin", "roles": []string{tc.role}, "iat": now.Unix() - 120}
			if tc.exp != 0 {
				c["exp"] = tc.exp
			}
			raw, err := jwt.NewWithClaims(tc.method, c).SignedString(key)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = s.AuthorizePlatform(ctx, raw); !errors.Is(err, tc.want) {
				t.Fatalf("%s: got %v want %v", method.Alg(), err, tc.want)
			}
		}
	}
}
