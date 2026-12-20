package main

import (
	"crypto/rand"
	"crypto/sha256"
	"fmt"
	"strings"
	"testing"
)

func TestPolicy(t *testing.T) {
	code := []byte(strings.Repeat("a", 64))
	digest := fmt.Sprintf("%x\n", sha256.Sum256(code))
	if !matches(code, digest) || matches(code, "xyz") || matches(append(code, 'x'), digest) {
		t.Fatal("activation")
	}
	a := []byte(rand.Text())
	if !validPassword("owner", a, a) || validPassword("owner", a, []byte("different")) {
		t.Fatal("confirmation")
	}
	for _, s := range []string{"short", strings.Repeat("é", 37), strings.Repeat(" ", 20), "first\nsecond-third"} {
		if validPassword("owner", []byte(s), []byte(s)) {
			t.Fatal("invalid password accepted")
		}
	}
	for _, s := range []string{"-a", "Alicia", "test'", "a/b", "user\n"} {
		if validName.MatchString(s) {
			t.Fatal(s)
		}
	}
}
