# Alur RFID Middleware

## 1. Gambaran sistem

```mermaid
flowchart LR
    TAG["Buku ber-tag RFID"] --> GATE["Aplikasi Gate (C#)"]
    GATE -->|"POST /rfid/check"| MW["Middleware Go :3000"]
    GATE -.->|"cadangan bila middleware mati"| KOHA["Koha (plugin RfidGateApi)"]
    MW -->|"cek status, sync data"| KOHA
    MW <--> DB[("edge.db (SQLite)")]
    MW -->|"REST + SSE"| WEB["Dashboard web"]
    MW -->|"REST + SSE"| ELECTRON["Dashboard Electron"]
    WEB -->|"gambar cover"| OPAC["Koha OPAC"]
    ELECTRON -->|"gambar cover"| OPAC
```

Gate punya cadangan sendiri: middleware, lalu Koha langsung, lalu fail-open (lihat `gate-csharp/README.md`).

## 2. Keputusan saat scan

```mermaid
flowchart TD
    A["POST /rfid/check"] --> B{"Tanya Koha (maks 400 ms)"}
    B -->|"dijawab"| C{"Tag dikenal?"}
    B -->|"gagal atau timeout"| D{"Cari di mirror lokal: memori lalu SQLite (maks 1 detik)"}
    C -->|"tidak"| U["Allow, tidak dicatat"]
    C -->|"ya"| E{"Sedang dipinjam?"}
    D -->|"tidak ketemu"| U
    D -->|"ketemu"| E
    D -->|"timeout"| T["Alarm, signal=false"]
    E -->|"ya"| OK["Allow"]
    E -->|"tidak"| AL["Alarm, signal=true"]
    OK --> H["Catat history (async)"]
    AL --> H
    T --> H
```

## 3. Pencatatan history

```mermaid
sequenceDiagram
    participant G as Gate
    participant E as Engine
    participant H as History
    participant DB as edge.db
    participant D as Dashboard

    G->>E: POST /rfid/check
    E-->>G: decision, signal
    E-)H: Insert (goroutine)
    H->>DB: cari item_code (rfid_item)
    H->>DB: cari judul dan cover (item_biblio_map)
    H->>DB: simpan ke gate_logs
    H-)D: push lewat SSE /rfid/logs/stream
```

## 4. Sync dari Koha (background)

```mermaid
flowchart LR
    S["Service start"] --> M["mirror: status pinjam"]
    S --> B["biblio: judul dan cover"]

    M -->|"delta tiap 60 detik, full tiap 6 jam"| K1["GET /rfid/status"]
    B -->|"delta tiap 10 menit, full tiap 24 jam"| K2["GET /rfid/biblio"]

    K1 --> G1{"Full sync wajar?"}
    K2 --> G2{"Full sync wajar?"}

    G1 -->|"ya, atau delta"| T1[("rfid_status, rfid_item")]
    G2 -->|"ya, atau delta"| T2[("item_biblio_map")]

    G1 -->|"tidak"| X["Tolak, data lama dipakai"]
    G2 -->|"tidak"| X
```

"Tidak wajar" berarti hasil kosong, tidak cocok dengan total dari Koha, atau kurang dari 50% data yang ada.
Interval di atas adalah default; bisa diubah di `config.yaml`.
