// Local console only. Run as postgres with peer auth before starting the Manager.
package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
)

var validName = regexp.MustCompile(`^[a-z][a-z0-9_-]{2,31}$`)
var denied = errors.New("ativação recusada")

func matches(code []byte, digest string) bool {
	expected, err := hex.DecodeString(strings.TrimSpace(digest))
	sum := sha256.Sum256(code)
	return err == nil && len(code) == 64 && subtle.ConstantTimeCompare(expected, sum[:]) == 1
}

func validPassword(name string, a, b []byte) bool {
	return len(a) <= 72 && utf8.Valid(a) && utf8.RuneCount(bytes.TrimSpace(a)) >= 15 && bytes.Equal(a, b) && !strings.EqualFold(name, string(a)) && !bytes.ContainsAny(a, "\x00\r\n")
}

func prompt(label string) ([]byte, error) {
	fmt.Fprint(os.Stderr, label)
	value, err := term.ReadPassword(0)
	fmt.Fprintln(os.Stderr)
	return value, err
}

func enroll(ctx context.Context, db *pgx.Conn, name string, hash []byte) error {
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "LOCK TABLE users IN EXCLUSIVE MODE"); err != nil {
			return err
		}
		var id string
		err := tx.QueryRow(ctx, `INSERT INTO users(username,password_hash)
 SELECT $1,$2 WHERE NOT EXISTS (SELECT FROM users)
 AND NOT EXISTS (SELECT FROM audit_log WHERE action='bootstrap.admin')
 RETURNING id::text`, name, string(hash)).Scan(&id)
		if err != nil {
			return err
		}
		r, err := tx.Exec(ctx, "INSERT INTO user_roles SELECT $1::uuid,id FROM roles WHERE name='ADMIN'", id)
		if err != nil || r.RowsAffected() != 1 {
			return denied
		}
		_, err = tx.Exec(ctx, "INSERT INTO audit_log(actor,action,resource,outcome) VALUES ($1,'bootstrap.admin',$2,'success')", name, id)
		return err
	})
}

func run() error {
	if os.Geteuid() == 0 || !term.IsTerminal(0) || len(os.Args) != 1 {
		return denied
	}
	digest, err := os.ReadFile("/run/openvcp-activation.sha256")
	if err != nil {
		return denied
	}
	code, err := prompt("Activation code: ")
	defer clear(code)
	if err != nil || !matches(code, string(digest)) {
		return denied
	}
	name, err := prompt("Administrator (3-32, a-z, 0-9, _ or -, first letter): ")
	if err != nil || !validName.Match(name) {
		return denied
	}
	a, err := prompt("Password (15+ characters, max 72 bytes): ")
	defer clear(a)
	if err != nil {
		return denied
	}
	b, err := prompt("Confirm password: ")
	defer clear(b)
	if err != nil || !validPassword(string(name), a, b) {
		return denied
	}
	hash, err := bcrypt.GenerateFromPassword(a, 12)
	if err != nil {
		return denied
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	db, err := pgx.Connect(ctx, "host=/run/postgresql user=postgres dbname=openvcp sslmode=disable")
	if err != nil {
		return denied
	}
	defer db.Close(ctx)
	return enroll(ctx, db, string(name), hash)
}

func main() {
	if run() != nil {
		fmt.Fprintln(os.Stderr, denied)
		os.Exit(1)
	}
	fmt.Println("OpenVCP administrator created")
}
