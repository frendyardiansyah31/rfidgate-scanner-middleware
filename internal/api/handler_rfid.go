package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/frendyardiansyah31/rfid-middleware/internal/decision"
	"github.com/frendyardiansyah31/rfid-middleware/internal/http/response"
	"github.com/frendyardiansyah31/rfid-middleware/internal/logger"
)

type RFIDHandler struct {
	engine decision.Engine
	logger logger.Logger
}

func NewRFIDHandler(engine decision.Engine, logger logger.Logger) *RFIDHandler {
	return &RFIDHandler{
		engine: engine,
		logger: logger,
	}
}

func (h *RFIDHandler) CheckRFID(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		h.logger.Warn("invalid method", logger.F("method", r.Method))
		response.Fail(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "Invalid method")
		return
	}

	var req RFIDCheckRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Fail(w, http.StatusBadRequest, "INVALID_JSON", "Invalid JSON body")
		return
	}

	req.RFID = strings.TrimSpace(req.RFID)
	if req.RFID == "" {
		response.Fail(w, http.StatusBadRequest, "INVALID_RFID", "RFID is empty")
		return
	}

	result := h.engine.CheckRFID(r.Context(), req.RFID)

	h.logger.Info("rfid decision",
		logger.F("rfid", req.RFID),
		logger.F("decision", result.Decision),
		logger.F("reason", result.Reason),
	)

	response.OK(w, "RFID checked", map[string]any{
		"rfid":     req.RFID,
		"decision": result.Decision,
		"reason":   result.Reason,
		"signal":   result.Signal,
	})
}
