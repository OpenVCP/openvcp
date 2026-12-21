// Package postgres reads the existing Flyway schema without running migrations.
package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"time"

	api "github.com/OpenVCP/openvcp/control-plane/openvcp-api"
	auth "github.com/OpenVCP/openvcp/control-plane/openvcp-auth"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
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
 FROM host`+adminFilter+` ORDER BY name`, scope.Subject)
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

func (s Store) RegisterHost(ctx context.Context, scope api.Scope, req api.HostRegistration) (api.Host, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.Host{}, api.ErrForbidden
	}
	_, err := s.Pool.Exec(ctx, `
 INSERT INTO host(name,management_ip,port,zone,description,ssh_username,auth_type,auth_secret,status)
 VALUES($1,$2,$3,COALESCE(NULLIF($4,''),'default'),$5,COALESCE(NULLIF($6,''),'root'),COALESCE(NULLIF($7,''),'mtls'),$8,'registered')`,
		req.Name, req.IP, req.Port, req.Zone, req.Description, req.SSHUser, req.AuthType, req.AuthSecret)
	if err != nil {
		return api.Host{}, err
	}
	hosts, err := s.ListHosts(ctx, scope)
	if err != nil {
		return api.Host{}, err
	}
	for _, host := range hosts {
		if host.Name == req.Name {
			return host, nil
		}
	}
	return api.Host{}, pgx.ErrNoRows
}

func (s Store) UpdateHost(ctx context.Context, scope api.Scope, name string, req api.HostRegistration) (api.Host, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.Host{}, api.ErrForbidden
	}
	result, err := s.Pool.Exec(ctx, `
 UPDATE host SET
 management_ip=CASE WHEN $2='' THEN management_ip ELSE $2 END,
 port=CASE WHEN $3=0 THEN port ELSE $3 END,
 zone=CASE WHEN $4='' THEN zone ELSE $4 END,
 description=CASE WHEN $5='' THEN description ELSE $5 END,
 ssh_username=CASE WHEN $6='' THEN ssh_username ELSE $6 END,
 auth_type=CASE WHEN $7='' THEN auth_type ELSE $7 END,
 auth_secret=CASE WHEN $8='' THEN auth_secret ELSE $8 END
 WHERE name=$1`, name, req.IP, req.Port, req.Zone, req.Description, req.SSHUser, req.AuthType, req.AuthSecret)
	if err != nil {
		return api.Host{}, err
	}
	if result.RowsAffected() != 1 {
		return api.Host{}, pgx.ErrNoRows
	}
	hosts, err := s.ListHosts(ctx, scope)
	if err != nil {
		return api.Host{}, err
	}
	for _, host := range hosts {
		if host.Name == name {
			return host, nil
		}
	}
	return api.Host{}, pgx.ErrNoRows
}

func (s Store) DeleteHost(ctx context.Context, scope api.Scope, name string) error {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.ErrForbidden
	}
	result, err := s.Pool.Exec(ctx, `DELETE FROM host WHERE name=$1`, name)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s Store) ListRoles(ctx context.Context, scope api.Scope) ([]api.Role, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return nil, api.ErrForbidden
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,name,coalesce(description,''),coalesce(permissions,0),coalesce(builtin,false) FROM roles ORDER BY name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []api.Role
	for rows.Next() {
		var role api.Role
		if err := rows.Scan(&role.ID, &role.Name, &role.Description, &role.Permissions, &role.Builtin); err != nil {
			return nil, err
		}
		out = append(out, role)
	}
	return out, rows.Err()
}

func (s Store) CreateRole(ctx context.Context, scope api.Scope, role api.Role) (api.Role, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.Role{}, api.ErrForbidden
	}
	var created api.Role
	err := s.Pool.QueryRow(ctx, `
 INSERT INTO roles(name,description,permissions,builtin) VALUES($1,$2,$3,$4)
 RETURNING id::text,name,coalesce(description,''),coalesce(permissions,0),coalesce(builtin,false)`,
		role.Name, role.Description, role.Permissions, role.Builtin).
		Scan(&created.ID, &created.Name, &created.Description, &created.Permissions, &created.Builtin)
	return created, err
}

func (s Store) DeleteRole(ctx context.Context, scope api.Scope, id string) error {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.ErrForbidden
	}
	result, err := s.Pool.Exec(ctx, `DELETE FROM roles WHERE id=$1::uuid AND NOT builtin`, id)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s Store) ListClusters(ctx context.Context, scope api.Scope) ([]api.Cluster, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return nil, api.ErrForbidden
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,name,coalesce(description,''),coalesce(zone,''),hosts,status,created_at FROM cluster ORDER BY name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []api.Cluster
	for rows.Next() {
		var c api.Cluster
		var hosts []byte
		var created time.Time
		if err := rows.Scan(&c.ID, &c.Name, &c.Description, &c.Zone, &hosts, &c.Status, &created); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(hosts, &c.Hosts); err != nil {
			return nil, err
		}
		c.CreatedAt = created.UTC().Format(time.RFC3339Nano)
		out = append(out, c)
	}
	return out, rows.Err()
}

func (s Store) CreateCluster(ctx context.Context, scope api.Scope, c api.Cluster) (api.Cluster, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.Cluster{}, api.ErrForbidden
	}
	hosts, err := json.Marshal(c.Hosts)
	if err != nil {
		return api.Cluster{}, err
	}
	if c.Status == "" {
		c.Status = "active"
	}
	var out api.Cluster
	var created time.Time
	err = s.Pool.QueryRow(ctx, `INSERT INTO cluster(name,description,zone,hosts,status) VALUES($1,$2,$3,$4::jsonb,$5) RETURNING id::text,name,coalesce(description,''),coalesce(zone,''),hosts,status,created_at`, c.Name, c.Description, c.Zone, hosts, c.Status).Scan(&out.ID, &out.Name, &out.Description, &out.Zone, &hosts, &out.Status, &created)
	if err != nil {
		return api.Cluster{}, err
	}
	_ = json.Unmarshal(hosts, &out.Hosts)
	out.CreatedAt = created.UTC().Format(time.RFC3339Nano)
	return out, nil
}

func (s Store) UpdateCluster(ctx context.Context, scope api.Scope, id string, c api.Cluster) (api.Cluster, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.Cluster{}, api.ErrForbidden
	}
	hosts, err := json.Marshal(c.Hosts)
	if err != nil {
		return api.Cluster{}, err
	}
	result, err := s.Pool.Exec(ctx, `UPDATE cluster SET name=COALESCE(NULLIF($2,''),name),description=COALESCE(NULLIF($3,''),description),zone=COALESCE(NULLIF($4,''),zone),hosts=CASE WHEN $5::jsonb='[]'::jsonb THEN hosts ELSE $5::jsonb END,status=COALESCE(NULLIF($6,''),status) WHERE id=$1::uuid`, id, c.Name, c.Description, c.Zone, hosts, c.Status)
	if err != nil || result.RowsAffected() != 1 {
		if err != nil {
			return api.Cluster{}, err
		}
		return api.Cluster{}, pgx.ErrNoRows
	}
	clusters, err := s.ListClusters(ctx, scope)
	if err != nil {
		return api.Cluster{}, err
	}
	for _, item := range clusters {
		if item.ID == id {
			return item, nil
		}
	}
	return api.Cluster{}, pgx.ErrNoRows
}

func (s Store) DeleteCluster(ctx context.Context, scope api.Scope, id string) error {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.ErrForbidden
	}
	result, err := s.Pool.Exec(ctx, `DELETE FROM cluster WHERE id=$1::uuid`, id)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return pgx.ErrNoRows
	}
	return nil
}

func redactAPIKey(hash string) string {
	if len(hash) < 8 {
		return ""
	}
	return "ovk_*" + hash[len(hash)-8:]
}

func (s Store) ListAPIKeys(ctx context.Context, scope api.Scope) ([]api.APIKey, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return nil, api.ErrForbidden
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,name,key_hash,created,coalesce(last_used,created),status FROM api_key ORDER BY created DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []api.APIKey
	for rows.Next() {
		var k api.APIKey
		var hash string
		var created, last time.Time
		if err := rows.Scan(&k.ID, &k.Name, &hash, &created, &last, &k.Status); err != nil {
			return nil, err
		}
		k.Fingerprint = redactAPIKey(hash)
		k.Created = created.UTC().Format(time.RFC3339Nano)
		k.LastUsed = last.UTC().Format(time.RFC3339Nano)
		out = append(out, k)
	}
	return out, rows.Err()
}

func (s Store) CreateAPIKey(ctx context.Context, scope api.Scope, name, hash string) (api.APIKey, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.APIKey{}, api.ErrForbidden
	}
	var k api.APIKey
	var created time.Time
	err := s.Pool.QueryRow(ctx, `INSERT INTO api_key(name,key_hash,status) VALUES($1,$2,'active') RETURNING id::text,name,key_hash,created,status`, name, hash).Scan(&k.ID, &k.Name, &hash, &created, &k.Status)
	if err != nil {
		return api.APIKey{}, err
	}
	k.Fingerprint = redactAPIKey(hash)
	k.Created = created.UTC().Format(time.RFC3339Nano)
	return k, nil
}

func (s Store) DeleteAPIKey(ctx context.Context, scope api.Scope, id string) error {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.ErrForbidden
	}
	result, err := s.Pool.Exec(ctx, `UPDATE api_key SET status='revoked' WHERE id=$1::uuid AND status='active'`, id)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return pgx.ErrNoRows
	}
	return nil
}

func (s Store) LookupAPIKey(ctx context.Context, hash string) (auth.Account, error) {
	var id string
	var status string
	err := s.Pool.QueryRow(ctx, `SELECT id::text,status FROM api_key WHERE key_hash=$1`, hash).Scan(&id, &status)
	if err != nil || status != "active" {
		return auth.Account{}, api.ErrCredentials
	}
	return auth.Account{User: api.User{ID: id, Username: "api-key"}, Enabled: true}, nil
}

// Select only the fields in the v1 DTOs. Table and column names never come
// from the request. Keep the membership check inside each read snapshot.
func (s Store) ListHistory(ctx context.Context, scope api.Scope, resource api.History, limit int) ([]map[string]any, error) {
	if !scope.PlatformAdmin || scope.Subject == "" || limit < 1 || limit > 500 {
		return nil, api.ErrForbidden
	}
	var query string
	switch resource {
	case api.Tasks:
		query = `SELECT id::text, type,status,progress,target_name AS "targetName",target_type AS "targetType",error,created_at AS "createdAt" FROM task`
	case api.Events:
		query = `SELECT id::text, type,severity,source,message,target_name AS "targetName",created_at AS "createdAt" FROM event`
	case api.Audit:
		query = `SELECT id::text, actor,action,resource,outcome,created_at AS "timestamp" FROM audit_log`
	default:
		return nil, api.ErrForbidden
	}
	rows, err := s.Pool.Query(ctx, query+adminFilter+" ORDER BY created_at DESC,id DESC LIMIT $2", scope.Subject, limit)
	if err != nil {
		return nil, err
	}
	result, err := pgx.CollectRows(rows, pgx.RowToMap)
	for _, row := range result {
		for key, v := range row {
			if v == nil {
				delete(row, key)
			}
		}
	}
	return result, err
}

const adminFilter = ` WHERE EXISTS (SELECT 1 FROM users u JOIN user_roles ur ON u.id=ur.user_id
 JOIN roles r ON r.id=ur.role_id WHERE u.id=$1::uuid AND u.enabled AND r.name='ADMIN')
`

// TaskStatistics computes the v1 series in one PostgreSQL statement, sharing
// the same visibility snapshot and seven-day cutoff for all buckets.
func (s Store) TaskStatistics(ctx context.Context, scope api.Scope) (map[string]any, error) {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return nil, api.ErrForbidden
	}
	rows, err := s.Pool.Query(ctx, `
 WITH visible AS (
 SELECT status,type,created_at,created_at::date AS day FROM task`+adminFilter+`
 )
 SELECT grouping(status,type,day),coalesce(status,type,day::text,'null'),count(*),
 count(*) FILTER(WHERE created_at >= now()-interval '7 days'),
 count(*) FILTER(WHERE created_at > now()-interval '7 days')
 FROM visible GROUP BY GROUPING SETS ((status),(type),(day))
 ORDER BY 1, CASE WHEN grouping(type)=0 THEN count(*) END DESC,2`, scope.Subject)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := map[string]any{}
	buckets := map[string]int64{}
	var total, last int64
	statuses, types, days, recent := []map[string]any{}, []map[string]any{}, []map[string]any{}, []map[string]any{}
	for rows.Next() {
		var group int
		var name string
		var n, since, after int64
		if err := rows.Scan(&group, &name, &n, &since, &after); err != nil {
			return nil, err
		}
		switch group {
		case 3:
			total += n
			last += after
			buckets[name] = n
			statuses = append(statuses, map[string]any{"status": name, "count": n})
			if since > 0 {
				recent = append(recent, map[string]any{"status": name, "count": since})
			}
		case 5:
			types = append(types, map[string]any{"type": name, "count": n})
		case 6:
			days = append(days, map[string]any{"date": name, "count": n})
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for _, name := range []string{"success", "failed", "running", "pending", "cancelled"} {
		result[name] = buckets[name]
	}
	result["total"], result["last7days"] = total, last
	// Java v1 exposes a count under this key, not a percentage.
	result["successRate"] = buckets["success"]
	result["byStatus"], result["byType"], result["byDay"], result["byStatusLast7Days"] = statuses, types, days, recent
	return result, nil
}

// Ready verifies table privileges and essential columns without loading rows.
func (s Store) Ready(ctx context.Context) error {
	_, err := s.Pool.Exec(ctx, `SELECT u.password_hash,u.enabled,r.name,ur.user_id,h.auth_secret,
 t.progress,e.severity,a.actor,cr.reservation_key
 FROM users u,roles r,user_roles ur,host h,task t,event e,audit_log a,cluster_reservation cr
 WHERE false`)
	return err
}

func (s Store) DriverEvent(ctx context.Context, scope api.Scope, action, name, outcome string) error {
	if !scope.PlatformAdmin || scope.Subject == "" {
		return api.ErrForbidden
	}
	var ok bool
	if err := s.Pool.QueryRow(ctx, "SELECT public.openvcp_driver_event($1::uuid,$2,$3,$4)", scope.Subject, action, name, outcome).Scan(&ok); err != nil {
		return err
	}
	if !ok {
		return api.ErrForbidden
	}
	return nil
}

// ClusterReservation is one durable pending placement. Writes go through the
// SECURITY DEFINER functions in manager-role.sql, which re-enforce the limits.
type ClusterReservation struct {
	Key         string
	Node        string
	Kind        string
	VCPU        uint32
	MemoryBytes uint64
	DiskBytes   uint64
}

// ClusterLoad is process-internal: the Manager restores pending placements at
// startup, before any request scope exists.
func (s Store) ClusterLoad(ctx context.Context) ([]ClusterReservation, error) {
	rows, err := s.Pool.Query(ctx, `SELECT reservation_key,node,kind,vcpu,memory_bytes,disk_bytes
  FROM cluster_reservation ORDER BY created_at,reservation_key`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []ClusterReservation
	for rows.Next() {
		var r ClusterReservation
		var vcpu, mem, disk int64
		if err := rows.Scan(&r.Key, &r.Node, &r.Kind, &vcpu, &mem, &disk); err != nil {
			return nil, err
		}
		if vcpu <= 0 || vcpu > math.MaxUint32 || mem <= 0 || disk <= 0 {
			return nil, errors.New("reservation out of range")
		}
		r.VCPU, r.MemoryBytes, r.DiskBytes = uint32(vcpu), uint64(mem), uint64(disk)
		out = append(out, r)
	}
	return out, rows.Err()
}

// ClusterReserve writes one placement. false means the key already exists
// with a different node, kind or resource request.
func (s Store) ClusterReserve(ctx context.Context, r ClusterReservation) (bool, error) {
	var ok bool
	err := s.Pool.QueryRow(ctx, `SELECT public.openvcp_cluster_reserve($1,$2,$3,$4,$5,$6)`,
		r.Key, r.Node, r.Kind, int64(r.VCPU), int64(r.MemoryBytes), int64(r.DiskBytes)).Scan(&ok)
	return ok, err
}

// ClusterRelease removes one placement. false means the key was absent,
// which is an idempotent success.
func (s Store) ClusterRelease(ctx context.Context, key string) (bool, error) {
	var ok bool
	err := s.Pool.QueryRow(ctx, `SELECT public.openvcp_cluster_release($1)`, key).Scan(&ok)
	return ok, err
}
