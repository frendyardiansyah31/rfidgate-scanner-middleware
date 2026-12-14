package api

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestConfigHandler_ReturnsOPACURLWithoutTrailingSlash(t *testing.T) {
	rec := httptest.NewRecorder()
	configHandler("https://opac.example/")(rec, httptest.NewRequest("GET", "/rfid/config", nil))

	got := strings.TrimSpace(rec.Body.String())
	if want := `{"opac_url":"https://opac.example"}`; got != want {
		t.Fatalf("got %s, want %s", got, want)
	}
}
