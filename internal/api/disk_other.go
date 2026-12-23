//go:build !windows

package api

// diskFree is only implemented on Windows, where the service runs.
func diskFree(string) (uint64, bool) { return 0, false }
