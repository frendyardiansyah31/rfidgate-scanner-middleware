package cache

import (
	"context"
	"path/filepath"
	"testing"
)

// busy_timeout is per connection: every pooled connection must have it, or a
// write made while a sync holds the lock fails at once with SQLITE_BUSY.
func TestNewSQLiteCache_BusyTimeoutOnEveryConnection(t *testing.T) {
	c, err := NewSQLiteCache(filepath.Join(t.TempDir(), "edge.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = c.Close() })

	ctx := context.Background()
	for i := 1; i <= 3; i++ { // held open together, so each is a distinct connection
		conn, err := c.DB().Conn(ctx)
		if err != nil {
			t.Fatal(err)
		}
		defer conn.Close()
		var ms int
		if err := conn.QueryRowContext(ctx, `PRAGMA busy_timeout`).Scan(&ms); err != nil {
			t.Fatal(err)
		}
		if ms != 3000 {
			t.Errorf("connection %d: busy_timeout = %d, want 3000", i, ms)
		}
	}
}
