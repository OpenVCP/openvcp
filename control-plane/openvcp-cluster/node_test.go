package cluster

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"math/big"
	"net"
	"net/url"
	"testing"
	"time"
)

func TestState(t *testing.T) {
	now := time.Now()
	for _, tc := range []struct {
		age  int
		want State
	}{{-1, Offline}, {0, Online}, {1, Online}, {2, Degraded}, {3, Offline}} {
		n := Node{ReceivedAt: now.Add(-time.Duration(tc.age) * time.Second), Healthy: true}
		if state := n.StateAt(now, time.Second); state != tc.want {
			t.Fatalf("age %d: %s", tc.age, state)
		}
		n.Maintenance = true
		if n.StateAt(now, time.Second) != Maintenance {
			t.Fatal("lost maintenance")
		}
	}
}

func TestMutualTLS(t *testing.T) {
	now := time.Now()
	caPublic, caKey, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	ca := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "test CA"}, NotBefore: now.Add(-time.Minute), NotAfter: now.Add(time.Hour), BasicConstraintsValid: true, IsCA: true, KeyUsage: x509.KeyUsageCertSign}
	der, err := x509.CreateCertificate(rand.Reader, ca, ca, caPublic, caKey)
	if err != nil {
		t.Fatal(err)
	}
	ca, err = x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	roots := x509.NewCertPool()
	roots.AddCert(ca)
	issue := func(serial int64, uri string) tls.Certificate {
		pub, priv, err := ed25519.GenerateKey(rand.Reader)
		if err != nil {
			t.Fatal(err)
		}
		cert := &x509.Certificate{SerialNumber: big.NewInt(serial), NotBefore: ca.NotBefore, NotAfter: ca.NotAfter, KeyUsage: x509.KeyUsageDigitalSignature}
		if uri == "" {
			cert.DNSNames = []string{"manager.test"}
			cert.ExtKeyUsage = []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}
		} else {
			parsed, err := url.Parse(uri)
			if err != nil {
				t.Fatal(err)
			}
			cert.URIs = []*url.URL{parsed}
			cert.ExtKeyUsage = []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}
		}
		raw, err := x509.CreateCertificate(rand.Reader, cert, ca, pub, caKey)
		if err != nil {
			t.Fatal(err)
		}
		return tls.Certificate{Certificate: [][]byte{raw}, PrivateKey: priv}
	}
	config, err := ServerTLS(issue(2, ""), roots)
	if err != nil {
		t.Fatal(err)
	}
	const uri = "spiffe://openvcp.test/node/a"
	enrolled := map[string]string{uri: "a"}
	if config.ClientAuth != tls.RequireAndVerifyClientCert {
		t.Fatal("client certificate optional")
	}
	if _, err := Identity(tls.ConnectionState{}, enrolled); err == nil {
		t.Fatal("unauthenticated peer")
	}
	for _, name := range []string{uri, "spiffe://openvcp.test/node/b"} {
		left, right := net.Pipe()
		server := tls.Server(left, config)
		client := tls.Client(right, &tls.Config{ServerName: "manager.test", RootCAs: roots, Certificates: []tls.Certificate{issue(3, name)}, MinVersion: tls.VersionTLS13})
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		done := make(chan error, 1)
		go func() { done <- client.HandshakeContext(ctx) }()
		err := server.HandshakeContext(ctx)
		clientErr := <-done
		cancel()
		left.Close()
		right.Close()
		if err != nil || clientErr != nil {
			t.Fatal(err, clientErr)
		}
		id, err := Identity(server.ConnectionState(), enrolled)
		if name == uri && (id != "a" || err != nil) {
			t.Fatal("enrolled peer rejected", err)
		}
		if name != uri && (id != "" || err == nil) {
			t.Fatal("unenrolled peer accepted")
		}
	}
}
