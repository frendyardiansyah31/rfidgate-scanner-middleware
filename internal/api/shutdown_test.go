package api

import (
	"bufio"
	"context"
	"database/sql"
	"net"
	"net/http"
	"testing"
	"testing/fstest"
	"time"

	"github.com/frendyardiansyah31/rfid-middleware/internal/biblio"
	"github.com/frendyardiansyah31/rfid-middleware/internal/decision"
	"github.com/frendyardiansyah31/rfid-middleware/internal/history"
	"github.com/frendyardiansyah31/rfid-middleware/internal/logger"
)

// An open dashboard stream must not hold up a service stop or restart.
func TestShutdownWithOpenStreamIsQuick(t *testing.T) {
	// The stream handler only uses the broker, so the other deps are empty.
	srv, err := NewHTTPServer(Deps{
		Addr:    "127.0.0.1:0",
		Engine:  struct{ decision.Engine }{},
		History: struct{ history.Repository }{},
		Logger:  struct{ logger.Logger }{},
		Broker:  NewSSEBroker(),
		Syncer:  &biblio.Syncer{},
		DB:      &sql.DB{},
		WebFS:   fstest.MapFS{},
	})
	if err != nil {
		t.Fatal(err)
	}
	ln, err := net.Listen("tcp", srv.Addr)
	if err != nil {
		t.Fatal(err)
	}
	go func() { _ = srv.Serve(ln) }()
	defer srv.Close()

	res, err := http.Get("http://" + ln.Addr().String() + "/rfid/logs/stream")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if _, err := bufio.NewReader(res.Body).ReadString('\n'); err != nil { // ": connected"
		t.Fatal(err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		t.Fatalf("shutdown with an open stream: %v", err)
	}
}
