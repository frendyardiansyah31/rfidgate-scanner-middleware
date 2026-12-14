package decision

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/frendyardiansyah31/rfid-middleware/internal/cache"
	"github.com/frendyardiansyah31/rfid-middleware/internal/history"
	"github.com/frendyardiansyah31/rfid-middleware/internal/logger"
)

type failingHistory struct{}

func (failingHistory) Insert(*history.HistoryLog) error             { return errors.New("database is locked") }
func (failingHistory) GetRecent(int) ([]history.HistoryLog, error) { return nil, nil }

type errorSink struct {
	logger.Logger // only Error is expected
	got           chan string
}

func (s errorSink) Error(msg string, _ ...logger.Field) { s.got <- msg }

func TestCheckRFID_HistoryInsertError_IsLogged(t *testing.T) {
	c := newFakeCache()
	c.data["TAG1"] = cache.StatusNotLoaned
	sink := errorSink{got: make(chan string, 1)}

	NewEngine(c, failingHistory{}, time.Second).WithLogger(sink).CheckRFID(context.Background(), "TAG1")

	select {
	case msg := <-sink.got:
		if msg != "gate log not saved" {
			t.Fatalf("unexpected message %q", msg)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("insert error was not logged")
	}
}
