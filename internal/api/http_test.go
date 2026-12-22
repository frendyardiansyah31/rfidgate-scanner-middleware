package api

import (
	"strings"
	"testing"
)

func TestNewHTTPServerRejectsMissingDeps(t *testing.T) {
	_, err := NewHTTPServer(Deps{Addr: "127.0.0.1:0"})
	if err == nil {
		t.Fatal("expected an error for empty Deps")
	}
	for _, name := range []string{"Engine", "History", "Logger", "Broker", "Syncer", "DB", "WebFS"} {
		if !strings.Contains(err.Error(), name) {
			t.Errorf("error does not name %s: %v", name, err)
		}
	}
}
