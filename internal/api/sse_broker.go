package api

import (
	"sync"

	"github.com/frendyardiansyah31/rfid-middleware/internal/history"
)

type SSEBroker struct {
	mu      sync.Mutex
	clients map[chan history.HistoryLog]struct{}
	closed  bool
}

func NewSSEBroker() *SSEBroker {
	return &SSEBroker{clients: make(map[chan history.HistoryLog]struct{})}
}

func (b *SSEBroker) Notify(log history.HistoryLog) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for ch := range b.clients {
		select {
		case ch <- log:
		default:
		}
	}
}

func (b *SSEBroker) subscribe() chan history.HistoryLog {
	ch := make(chan history.HistoryLog, 8)
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.closed {
		close(ch)
		return ch
	}
	b.clients[ch] = struct{}{}
	return ch
}

func (b *SSEBroker) unsubscribe(ch chan history.HistoryLog) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if _, ok := b.clients[ch]; ok { // Close may have closed it already
		delete(b.clients, ch)
		close(ch)
	}
}

// Close ends every open stream. Without it server.Shutdown waits for them until
// its timeout, because a stream never finishes on its own.
func (b *SSEBroker) Close() {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.closed = true
	for ch := range b.clients {
		delete(b.clients, ch)
		close(ch)
	}
}
