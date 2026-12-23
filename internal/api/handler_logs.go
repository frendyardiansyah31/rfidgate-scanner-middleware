package api

import (
	"bytes"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
)

// logTailBytes bounds what one request returns; the file itself grows to 50 MB.
const logTailBytes = 200 * 1024

// logHandler returns the end of the application log as plain text, or with
// ?download=1 the whole current file. It is served without CORS headers on
// purpose, so other websites cannot read it.
func logHandler(path string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		if r.URL.Query().Get("download") != "" {
			downloadLog(w, r, path)
			return
		}
		data, err := tailFile(path, logTailBytes)
		if errors.Is(err, fs.ErrNotExist) {
			http.Error(w, "log file not found", http.StatusNotFound)
			return
		}
		if err != nil {
			http.Error(w, "cannot read log file", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		if st, err := os.Stat(path); err == nil {
			w.Header().Set("X-Log-Size", strconv.FormatInt(st.Size(), 10))
		}
		w.Header().Set("X-Service-Pid", strconv.Itoa(os.Getpid()))
		if free, ok := diskFree(filepath.Dir(path)); ok {
			w.Header().Set("X-Disk-Free", strconv.FormatUint(free, 10))
		}
		_, _ = w.Write(data)
	}
}

func downloadLog(w http.ResponseWriter, r *http.Request, path string) {
	f, err := os.Open(path)
	if err != nil {
		http.Error(w, "log file not found", http.StatusNotFound)
		return
	}
	defer f.Close()

	st, err := f.Stat()
	if err != nil {
		http.Error(w, "cannot read log file", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="`+filepath.Base(path)+`"`)
	w.Header().Set("Cache-Control", "no-store")
	http.ServeContent(w, r, "", st.ModTime(), f)
}

// tailFile returns at most max bytes from the end of the file, starting at a
// whole line.
func tailFile(path string, max int64) ([]byte, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	st, err := f.Stat()
	if err != nil {
		return nil, err
	}
	cut := st.Size() > max
	if cut {
		if _, err := f.Seek(-max, io.SeekEnd); err != nil {
			return nil, err
		}
	}
	data, err := io.ReadAll(io.LimitReader(f, max))
	if err != nil {
		return nil, err
	}
	if cut {
		if i := bytes.IndexByte(data, '\n'); i >= 0 {
			data = data[i+1:]
		}
	}
	return data, nil
}
