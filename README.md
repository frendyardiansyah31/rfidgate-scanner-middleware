# RFID Edge Service Middleware

## Overview
The **RFID Edge Service Middleware** is a local Go-based API designed to act as an intermediary between RFID Gate Hardware (C#) and a Remote Server (Koha, via the RfidGateApi plugin) as well as the dashboards (built-in web UI and an Electron app). 

This middleware ensures that the RFID scanning process remains fast, reliable, and capable of functioning even when the connection to Koha is lost (Offline Mode). It handles RFID validation, logging, and an offline mirror of loan status that is kept in step with Koha in the background.

## Key Features
- **Offline Support:** A local SQLite copy of loan status keeps the gate answering when Koha is down.
- **Fast Validation:** Koha is asked first with a 400 ms limit; the local copy (memory, then SQLite) answers if it fails.
- **Koha Mirror:** Every scan is looked up in Koha first; a local mirror of loan status (delta sync every minute, full sync every few hours) answers when Koha is unreachable. Titles and covers are mirrored the same way.
- **Decision Engine:** Determines whether an RFID tag should trigger an alarm based on validation rules.
- **REST API + Dashboard:** JSON endpoints and a live (SSE) dashboard served by the middleware itself.

## Project Structure

```text
├── main.go                   # Entry point: wires dependencies, HTTP server, service control
├── internal/
│   ├── api/                  # HTTP handlers, routing, SSE broker, dashboard file serving
│   ├── biblio/               # Title/cover sync from Koha and log enrichment
│   ├── cache/                # In-memory (ristretto) and SQLite loan status
│   ├── config/               # config.yaml loader
│   ├── decision/             # Gate decision engine
│   ├── history/              # gate_logs storage and live notification
│   ├── http/response/        # JSON response envelope
│   ├── koha/                 # Client for the Koha RfidGateApi plugin
│   ├── logger/               # Zap logger with file rotation
│   ├── mirror/               # Loan status sync from Koha
│   ├── rfidtag/              # Tag normalisation
│   ├── safego/               # Panic recovery for background goroutines
│   └── serverinfo/           # Startup banner and server-info.txt
├── web/                      # Dashboard (web/dist is embedded in the exe)
├── koha-plugin/              # Koha RfidGateApi plugin
├── gate-csharp/              # Changes to the C# gate application
├── watchdog/                 # PowerShell health checks and self-healing
├── apispec.yaml              # OpenAPI 3.0.3 specification
└── config.koha.example.yaml  # Config template (no secrets). Copy to config.yaml and fill in koha_api.*
```

## API

| Endpoint | Method | Purpose |
|---|---|---|
| `/rfid/check` | POST | Gate decision for one tag: `{"rfid": "..."}` |
| `/rfid/logs` | GET | Last 50 scans |
| `/rfid/logs/stream` | GET (SSE) | One event per scan |
| `/rfid/config` | GET | Non-secret dashboard settings (`opac_url`) |
| `/health` | GET | SQLite, Koha and biblio sync state (Koha is reported under the key `slims_api`) |
| `/admin/sync` | POST | Start a full title/cover sync |
| `/admin/sync/status` | GET | Title/cover sync state |
| `/` | GET | Web dashboard |

`decision` is `0` (allow) or `1` (alarm). A loaned item and an unknown tag are allowed; a not-loaned item raises the alarm.

## How It Works
1. **Startup**: The application loads the configuration, initializes the `zap` logger and the local SQLite database, and starts the Koha clients.
2. **Mirror sync**: `mirror` warms the in-memory cache from SQLite, then syncs loan status from Koha (`GET /rfid/status`, delta and periodic full). The `biblio` syncer mirrors titles and covers (`GET /rfid/biblio`).
3. **RFID Scan**: A hardware reader hits `/rfid/check`. The `decision.Engine` asks Koha first (short timeout, no retry). If Koha is unreachable it falls back to the in-memory/SQLite mirror. A loaned item is allowed, a not-loaned item raises the alarm, and an unknown tag (wallet, clothes) is allowed with no trace.
4. **History**: A known tag's scan is saved to the local SQLite `gate_logs` table (for the dashboard) and pushed to the live SSE stream. Nothing is sent back to Koha.

---

## Installation & Running (Windows 11)

### Prerequisites
- Go 1.25+ (for building from source)
- **PowerShell or Command Prompt run as Administrator** (required for service install/uninstall)

### 1. Build

```powershell
go build -o rfid-middleware.exe .
```

Place the resulting `rfid-middleware.exe` together with `config.yaml` and `edge.db` (if it already exists) in the same folder, for example:

```
C:\rfid-middleware\
├── rfid-middleware.exe
├── config.yaml
└── edge.db          ← created automatically on first run
```

> The executable always resolves `config.yaml` and `edge.db` relative to its own directory, so the service works correctly regardless of the current working directory.

#### Build a ready-to-copy deployment folder

`build-deploy.ps1` builds the binary and assembles everything needed for deployment into `.\deploy`:

> **Warning:** do not run `build-deploy.ps1` without `-ConfigFile config.yaml`. The default is the template `config.koha.example.yaml`, and since `deploy\` is deleted and recreated on every run, a filled-in `deploy\config.yaml` is replaced by one with an empty Koha API key.

```powershell
.\build-deploy.ps1 -ConfigFile config.yaml                    # go build, then assemble deploy\
.\build-deploy.ps1 -ConfigFile config.yaml -IncludeWatchdog   # also include the watchdog scripts
.\build-deploy.ps1 -ConfigFile config.yaml -IncludeDb         # also ship the current edge.db
.\build-deploy.ps1 -ConfigFile config.yaml -SkipBuild         # reuse the existing rfid-middleware.exe
```

```
deploy\
├── rfid-middleware.exe
├── config.yaml
├── install.bat
├── uninstall.bat
├── DEPLOYMENT_GUIDE.md
├── web\dist\            ← dashboard frontend
└── watchdog\            ← only with -IncludeWatchdog
```

The `deploy\` folder is recreated on every run and is git-ignored. `config.yaml` contains the Koha API key, so treat the folder as sensitive. Copy it to the target PC (e.g. `C:\rfid-middleware`) and run `install.bat` as Administrator. See `DEPLOYMENT_GUIDE.md` for details.

### 2. Configure

Edit `config.yaml` before installing the service:

```yaml
server:
  address: "127.0.0.1"
  port: 3000

sqlite:
  path: "edge.db"

koha_api:
  base_url: "https://<koha-host>/api/v1/contrib/rfid_gate"
  opac_url: "https://<opac-host>"   # OPAC publik, untuk cover
  api_key: "<middleware API key>"

log:
  level: "info"
```

Optional keys (sync intervals, cache size, `web.dir`) are listed with their defaults in `config.koha.example.yaml` and `CLAUDE.md`.

### 3. Install as a Windows Service

Open **PowerShell as Administrator**, then run:

```powershell
cd C:\rfid-middleware
.\rfid-middleware.exe install
```

Expected output:
```
service install: OK
```

The service is registered under the name **RFIDMiddleware** and display name **RFID Edge Service Middleware**.

### 4. Start / Stop / Restart the Service

```powershell
# Start
.\rfid-middleware.exe start

# Stop
.\rfid-middleware.exe stop

# Restart
.\rfid-middleware.exe restart
```

Alternatively, use the Windows Services panel (`services.msc`) or `sc.exe`:

```powershell
sc.exe start RFIDMiddleware
sc.exe stop  RFIDMiddleware
```

### 5. Uninstall the Service

```powershell
.\rfid-middleware.exe stop
.\rfid-middleware.exe uninstall
```

### 6. Run Interactively (without installing as a service)

Simply double-click the `.exe` or run it directly from a terminal — no argument needed:

```powershell
.\rfid-middleware.exe
```

Press `Ctrl+C` to stop. This mode is useful for testing and development.

### 7. Verify the Service is Running

```powershell
sc.exe query RFIDMiddleware
```

Or check the API health endpoint:

```powershell
curl http://127.0.0.1:3000/health
```

### Service Management Summary

| Command | What it does |
|---|---|
| `rfid-middleware.exe install` | Register as a Windows service (requires Admin) |
| `rfid-middleware.exe uninstall` | Remove the Windows service (requires Admin) |
| `rfid-middleware.exe start` | Start the service via SCM |
| `rfid-middleware.exe stop` | Stop the service gracefully |
| `rfid-middleware.exe restart` | Restart the service |
| `rfid-middleware.exe` *(no args)* | Run interactively (Ctrl+C to stop) |

### Auto-start on Boot

After `install`, the service startup type is set to **Automatic** by default, so it starts automatically when Windows boots. To change it:

```powershell
sc.exe config RFIDMiddleware start= demand   # manual start
sc.exe config RFIDMiddleware start= auto     # automatic (default)
```
