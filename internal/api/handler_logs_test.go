package api

import (
	"os"
	"path/filepath"
	"testing"
)

func TestTailFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "app.log")
	if err := os.WriteFile(path, []byte("first\nsecond\nthird\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	for max, want := range map[int64]string{
		100: "first\nsecond\nthird\n",
		10:  "third\n", // the cut-off "ond" is dropped
	} {
		got, err := tailFile(path, max)
		if err != nil || string(got) != want {
			t.Errorf("tailFile(%d) = %q, %v; want %q", max, got, err, want)
		}
	}
}
