package postgres

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
	api "github.com/rsdenck/openvcp/control-plane/openvcp-api"
	auth "github.com/rsdenck/openvcp/control-plane/openvcp-auth"
	"golang.org/x/crypto/bcrypt"
)

// The Alpine CI job starts a fresh, socket-only cluster using the Flyway DDL.
// All fixture rows live in temporary tables in one database session.
func TestPostgreSQL(t *testing.T) {
	dir := os.Getenv("OPENVCP_TEST_SOCKET")
	if dir == "" {
		t.Skip("no disposable PostgreSQL socket")
	}
	if !strings.HasPrefix(dir, "/tmp/openvcp-pg.") || strings.ContainsAny(dir, " \t\n'\\") {
		t.Fatal("unexpected socket directory")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, "host="+dir+" dbname=postgres user=postgres sslmode=disable pool_max_conns=1")
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	exec := func(q string, args ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, q, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"users", "roles", "user_roles", "host", "task", "event", "audit_log"} {
		exec("CREATE TEMP TABLE " + name + " (LIKE public." + name + " INCLUDING ALL)")
	}
	password := rand.Text()
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	exec("INSERT INTO pg_temp.users(username,password_hash) VALUES ('alice',$1)", string(hash))
	exec("INSERT INTO pg_temp.roles(name) VALUES ('ADMIN')")
	exec("INSERT INTO pg_temp.user_roles SELECT users.id,roles.id FROM users CROSS JOIN roles")
	store := Store{Pool: pool}
	key := make([]byte, 32)
	rand.Read(key)
	service, err := auth.New(store, key)
	if err != nil {
		t.Fatal(err)
	}
	handler := api.New(service, store)
	var token string
	call := func(method, path, body string, status int) string {
		t.Helper()
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "/api/v1/"+path, strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		handler.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s returned %d instead of %d", path, w.Code, status)
		}
		return w.Body.String()
	}
	call("GET", "hosts", "", 401)
	login := call("POST", "auth/login", `{"username":"alice","password":"`+password+`"}`, 200)
	var session api.Session
	if json.Unmarshal([]byte(login), &session) != nil || session.Token == "" || strings.Contains(login, string(hash)) {
		t.Fatal("unexpected login response")
	}
	token = session.Token
	if strings.TrimSpace(call("GET", "hosts", "", 200)) != `{"data":[]}` {
		t.Fatal("empty inventory")
	}
	secret := rand.Text()
	exec("INSERT INTO pg_temp.host(name,auth_secret,memory_bytes) VALUES ('compute',$1,17179869184)", secret)
	raw := call("GET", "hosts", "", 200)
	if strings.Contains(raw, secret) || !strings.Contains(raw, `"hasAuth":true`) || !strings.Contains(raw, `"memoryBytes":17179869184`) || !strings.Contains(raw, `"id":"compute"`) {
		t.Fatal("host projection")
	}
	exec("INSERT INTO pg_temp.task(status,type,target_name,created_at) VALUES ('success','start','older',now()-interval '8 days'),('failed','start','latest',now())")
	exec("INSERT INTO pg_temp.event(target_name) VALUES ('compute')")
	exec("INSERT INTO pg_temp.audit_log(actor) VALUES ('alice')")
	if data := call("GET", "tasks?limit=1", "", 200); !strings.Contains(data, `"targetName":"latest"`) || strings.Contains(data, "older") {
		t.Fatal(data)
	}
	if data := call("GET", "events", "", 200); !strings.Contains(data, `"targetName":"compute"`) {
		t.Fatal(data)
	}
	if data := call("GET", "audit", "", 200); !strings.Contains(data, `"actor":"alice"`) {
		t.Fatal(data)
	}
	stats := call("GET", "tasks/statistics", "", 200)
	for _, part := range []string{`"total":2`, `"last7days":1`, `"successRate":1`, `"byType":[{"count":2,"type":"start"}]`, `"byStatusLast7Days":[{"count":1,"status":"failed"}]`} {
		if !strings.Contains(stats, part) {
			t.Fatal(stats)
		}
	}
	exec("DELETE FROM pg_temp.user_roles")
	call("GET", "audit", "", 403)
	call("GET", "hosts", "", 403)
	exec("UPDATE pg_temp.users SET enabled=false")
	call("GET", "hosts", "", 401)
}
