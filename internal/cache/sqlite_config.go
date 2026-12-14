package cache

import "database/sql"

func ConfigureSQLite(db *sql.DB) {
	db.Exec(`PRAGMA journal_mode=WAL;`)
	db.Exec(`PRAGMA synchronous=NORMAL;`)
}
