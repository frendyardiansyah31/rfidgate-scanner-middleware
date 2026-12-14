package decision

import (
	"time"

	"github.com/frendyardiansyah31/rfid-middleware/internal/cache"
	"github.com/frendyardiansyah31/rfid-middleware/internal/history"
)

// NewEngine builds an engine with no remote: straight to the local mirror.
func NewEngine(c cache.Cache, h history.Repository, timeout time.Duration) *EngineImpl {
	return NewEngineWithRemote(nil, c, h, timeout)
}
