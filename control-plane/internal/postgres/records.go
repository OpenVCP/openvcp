package postgres

import (
	"context"
	"time"
)

func (s Store) ListUserRecords(ctx context.Context, limit int) ([]UserRecord, error) {
	if limit < 1 || limit > 1000 {
		limit = 100
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,username,coalesce(email,''),coalesce(display_name,''),password_hash,enabled,created_at,updated_at FROM users ORDER BY username LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []UserRecord
	for rows.Next() {
		var v UserRecord
		if err := rows.Scan(&v.ID, &v.Username, &v.Email, &v.DisplayName, &v.PasswordHash, &v.Enabled, &v.CreatedAt, &v.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s Store) ListTaskRecords(ctx context.Context, since time.Time, limit int) ([]TaskRecord, error) {
	if limit < 1 || limit > 1000 {
		limit = 100
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,coalesce(type,''),coalesce(status,''),progress,coalesce(target_name,''),coalesce(target_type,''),coalesce(error,''),created_at FROM task WHERE created_at >= $1 ORDER BY created_at DESC LIMIT $2`, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []TaskRecord
	for rows.Next() {
		var v TaskRecord
		if err := rows.Scan(&v.ID, &v.Type, &v.Status, &v.Progress, &v.TargetName, &v.TargetType, &v.Error, &v.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s Store) ListEventRecords(ctx context.Context, since time.Time, limit int) ([]EventRecord, error) {
	if limit < 1 || limit > 1000 {
		limit = 100
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,coalesce(type,''),coalesce(severity,''),coalesce(source,''),coalesce(message,''),coalesce(target_name,''),created_at FROM event WHERE created_at >= $1 ORDER BY created_at DESC LIMIT $2`, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []EventRecord
	for rows.Next() {
		var v EventRecord
		if err := rows.Scan(&v.ID, &v.Type, &v.Severity, &v.Source, &v.Message, &v.TargetName, &v.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s Store) ListAuditRecords(ctx context.Context, since time.Time, limit int) ([]AuditLogRecord, error) {
	if limit < 1 || limit > 1000 {
		limit = 100
	}
	rows, err := s.Pool.Query(ctx, `SELECT id::text,coalesce(actor,''),coalesce(action,''),coalesce(resource,''),coalesce(outcome,''),created_at FROM audit_log WHERE created_at >= $1 ORDER BY created_at DESC LIMIT $2`, since, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []AuditLogRecord
	for rows.Next() {
		var v AuditLogRecord
		if err := rows.Scan(&v.ID, &v.Actor, &v.Action, &v.Resource, &v.Outcome, &v.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}
