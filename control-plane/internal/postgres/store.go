// Package postgres reads the existing Flyway schema without running migrations.
package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	api "github.com/rsdenck/openvcp/control-plane/openvcp-api"
	auth "github.com/rsdenck/openvcp/control-plane/openvcp-auth"
)

type Store struct{ Pool *pgxpool.Pool }

func (s Store) Lookup(ctx context.Context, name string) (auth.Account, error) {
	var a auth.Account
	err := s.Pool.QueryRow(ctx, `
 SELECT u.id::text,u.username,coalesce(u.email,''),coalesce(u.display_name,''),
 u.enabled,u.password_hash,
 ARRAY(SELECT r.name::text FROM user_roles ur JOIN roles r ON r.id=ur.role_id
 WHERE ur.user_id=u.id ORDER BY r.name)
 FROM users u WHERE u.username=$1`, name).Scan(&a.User.ID, &a.User.Username, &a.User.Email, &a.User.DisplayName, &a.Enabled, &a.Hash, &a.User.Roles)
	if errors.Is(err, pgx.ErrNoRows) {
		return auth.Account{}, api.ErrCredentials
	}
	return a, err
}

func (s Store) ListHosts(ctx context.Context, scope api.Scope) ([]api.Host, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return nil, api.ErrForbidden
	}
	// Check membership again in the same snapshot as the inventory read.
	rows, err := s.Pool.Query(ctx, `
 SELECT name,coalesce(status,'unknown'),coalesce(cpu_cores,0),coalesce(cpu_threads,0),
 coalesce(memory_bytes,0),coalesce(zone,''),coalesce(description,''),coalesce(management_ip,''),
 coalesce(port,8445),coalesce(ssh_username,''),coalesce(auth_type,''),
 coalesce(btrim(auth_secret)<>'',false),coalesce(agent_version,''),coalesce(engine_version,''),registered_at
 FROM host WHERE EXISTS (SELECT 1 FROM users u JOIN user_roles ur ON u.id=ur.user_id
 JOIN roles r ON r.id=ur.role_id WHERE u.id=$1::uuid AND u.enabled AND r.name='ADMIN')
 ORDER BY name`, scope.Subject)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []api.Host
	for rows.Next() {
		var h api.Host
		var at time.Time
		if err := rows.Scan(&h.Name, &h.Status, &h.CPUCores, &h.CPUThreads, &h.MemoryBytes, &h.Zone, &h.Description, &h.IP, &h.Port, &h.SSHUser, &h.AuthType, &h.HasAuth, &h.AgentVersion, &h.EngineVersion, &at); err != nil {
			return nil, err
		}
		h.RegisteredAt = at.UTC().Format(time.RFC3339Nano)
		h.EngineStatus = "unknown"
		out = append(out, h)
	}
	return out, rows.Err()
}
