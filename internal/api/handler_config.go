package api

import (
	"encoding/json"
	"net/http"
	"strings"
)

// configHandler exposes the non-secret settings the dashboards need. Never add
// credentials here: the endpoint is unauthenticated.
func configHandler(opacURL string) http.HandlerFunc {
	body := map[string]string{"opac_url": strings.TrimRight(opacURL, "/")}
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(body)
	}
}
