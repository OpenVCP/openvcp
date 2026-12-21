package postgres

// These records are the Go persistence model for the tables historically
// represented by JPA entities. They deliberately keep the existing PostgreSQL
// column names and UUID identifiers so migration does not duplicate data.
import "time"

type UserRecord struct {
	ID, Username, Email, DisplayName, PasswordHash string
	Enabled                                        bool
	CreatedAt, UpdatedAt                           time.Time
	Roles, Groups                                  []string
}
type RoleRecord struct {
	ID, Name, Description string
	Permissions           int
	Builtin               bool
}
type HostRecord struct {
	ID, Name, IncusURL, ManagementIP, SSHUsername, AuthType, AuthSecret, Zone, Description, Status, AgentVersion, EngineVersion string
	Port, CPUCores, CPUThreads                                                                                                  int
	MemoryBytes                                                                                                                 int64
	RegisteredAt                                                                                                                time.Time
}
type ClusterRecord struct {
	ID, Name, Description, Zone, Status string
	Hosts                               []string
	CreatedAt                           time.Time
}
type StoragePoolRecord struct {
	ID, Name, Driver, Cluster, Zone, Description, Source string
	CreatedAt                                            time.Time
}
type TaskRecord struct {
	ID, Type, Status, TargetName, TargetType, Error string
	Progress                                        int
	CreatedAt                                       time.Time
}
type EventRecord struct {
	ID, Type, Severity, Source, Message, TargetName string
	CreatedAt                                       time.Time
}
type AuditLogRecord struct {
	ID, Actor, Action, Resource, Outcome string
	CreatedAt                            time.Time
}
type SnapshotRecord struct {
	ID, InstanceID, Name, Description, StoragePool, IncusSnapshotName, Status string
	CreatedAt, ExpiresAt                                                      *time.Time
}
type ApiKeyRecord struct {
	ID, UserID, Name, Hash, CreatedAt, LastUsedAt, RevokedAt *string
	Enabled                                                  bool
}
type TenantRecord struct {
	ID, Name, Description, Status string
	CreatedAt                     time.Time
}
type VDCRecord struct {
	ID, TenantID, Name, Description, Status string
	CreatedAt                               time.Time
}
type DatacenterRecord struct {
	ID, Name, Description, Location, Status string
	CreatedAt                               time.Time
}
type ZoneRecord struct {
	ID, Name, Description, Status string
	CreatedAt                     time.Time
}
type IntegrationRecord struct {
	ID, Name, Kind, Endpoint, Status string
	CreatedAt                        time.Time
}
type BackupPolicyRecord struct {
	ID, Name, Schedule, Retention, Status string
	CreatedAt                             time.Time
}
type RecoveryPointRecord struct {
	ID, WorkloadID, StoragePool, Manifest, Status string
	CreatedAt                                     time.Time
}
