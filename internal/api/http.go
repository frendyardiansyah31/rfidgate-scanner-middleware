package api

import (
	"database/sql"
	"fmt"
	"io/fs"
	"net/http"
	"strings"

	"github.com/frendyardiansyah31/rfid-middleware/internal/biblio"
	"github.com/frendyardiansyah31/rfid-middleware/internal/decision"
	"github.com/frendyardiansyah31/rfid-middleware/internal/history"
	"github.com/frendyardiansyah31/rfid-middleware/internal/logger"
)

func corsMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next(w, r)
	}
}

// Deps is everything the HTTP server needs. Fields marked optional may stay empty.
type Deps struct {
	Addr    string
	Engine  decision.Engine
	History history.Repository
	Logger  logger.Logger
	Broker  *SSEBroker
	Syncer  *biblio.Syncer
	DB      *sql.DB
	WebFS   fs.FS

	LibraryHealthURL string // optional: no Koha probe without it
	WebDir           string // optional: serve the dashboard from disk instead of WebFS
	OPACURL          string // optional: covers show a placeholder without it
	LogFile          string // optional: no System Log page content without it
}

// missing names the required fields that were left empty. The compiler cannot
// catch a forgotten struct field, so NewHTTPServer does.
func (d Deps) missing() []string {
	var names []string
	for _, f := range []struct {
		name  string
		empty bool
	}{
		{"Addr", d.Addr == ""},
		{"Engine", d.Engine == nil},
		{"History", d.History == nil},
		{"Logger", d.Logger == nil},
		{"Broker", d.Broker == nil},
		{"Syncer", d.Syncer == nil},
		{"DB", d.DB == nil},
		{"WebFS", d.WebFS == nil},
	} {
		if f.empty {
			names = append(names, f.name)
		}
	}
	return names
}

func NewHTTPServer(d Deps) (*http.Server, error) {
	if m := d.missing(); len(m) > 0 {
		return nil, fmt.Errorf("http server: missing %s", strings.Join(m, ", "))
	}

	handler := NewRFIDHandler(d.Engine, d.Logger)
	dashboard := NewDashboardHandler(d.History, d.Broker)
	admin := NewAdminHandler(d.Syncer)
	health := NewHealthHandler(d.DB, d.Syncer, d.Logger, d.LibraryHealthURL)

	mux := http.NewServeMux()
	mux.HandleFunc("/health", corsMiddleware(health.Check))
	mux.HandleFunc("/rfid/check", corsMiddleware(handler.CheckRFID))
	mux.HandleFunc("/rfid/logs", corsMiddleware(dashboard.GetLogs))
	mux.HandleFunc("/rfid/logs/stream", corsMiddleware(dashboard.StreamLogs))
	mux.HandleFunc("/rfid/config", corsMiddleware(configHandler(d.OPACURL)))
	mux.HandleFunc("/admin/sync", corsMiddleware(admin.TriggerSync))
	mux.HandleFunc("/admin/sync/status", corsMiddleware(admin.SyncStatus))
	if d.LogFile != "" {
		mux.HandleFunc("/admin/logs", logHandler(d.LogFile))
	}
	mux.Handle("/", staticHandler(d.WebDir, d.WebFS))

	server := &http.Server{
		Addr:    d.Addr,
		Handler: mux,
	}
	server.RegisterOnShutdown(d.Broker.Close)
	return server, nil
}
