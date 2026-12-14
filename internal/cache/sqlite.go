package cache

import (
	"database/sql"

	_ "embed"

	_ "modernc.org/sqlite"
)

//go:embed sqlite_schema.sql
var sqliteSchema string

type SQLiteCache struct {
	db *sql.DB
}

func NewSQLiteCache(dbPath string) (*SQLiteCache, error) {
	// In the DSN, not a one-off Exec: busy_timeout is per connection and every
	// pooled connection needs it to wait for a running sync instead of failing.
	db, err := sql.Open("sqlite", dbPath+"?_pragma=busy_timeout(3000)")
	if err != nil {
		return nil, err
	}

	ConfigureSQLite(db)
	if _, err := db.Exec(sqliteSchema); err != nil {
		db.Close()
		return nil, err
	}

	return &SQLiteCache{db: db}, nil
}

func (s *SQLiteCache) Get(rfid string) (Status, bool) {
	var status int
	err := s.db.QueryRow(
		`SELECT status FROM rfid_status WHERE rfid = ?`,
		rfid,
	).Scan(&status)

	if err != nil {
		return StatusUnknown, false
	}

	return Status(status), true
}

func (s *SQLiteCache) Set(rfid string, status Status) error {
	_, err := s.db.Exec(`
		INSERT INTO rfid_status (rfid, status)
		VALUES (?, ?)
		ON CONFLICT(rfid) DO UPDATE SET
			status = excluded.status,
			updated_at = CURRENT_TIMESTAMP
	`, rfid, status)

	return err
}

func (s *SQLiteCache) Close() error {
	s.db.Close()
	return nil
}

func (s *SQLiteCache) LoadAll() (map[string]Status, error) {
	rows, err := s.db.Query(`SELECT rfid, status FROM rfid_status`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	result := make(map[string]Status)
	for rows.Next() {
		var rfid string
		var status int
		if err := rows.Scan(&rfid, &status); err != nil {
			return nil, err
		}
		result[rfid] = Status(status)
	}
	return result, nil
}

func (c *SQLiteCache) DB() *sql.DB {
	return c.db
}
