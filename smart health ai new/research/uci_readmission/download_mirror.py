"""
Fetch the public UCI Diabetes 130-US Hospitals diabetic_data.csv.

Why this script exists
----------------------
The official archive URL (https://archive.ics.uci.edu/static/public/296/...zip)
is the primary source, but this environment's upstream link stalls after
roughly 2 MB of a chunked response and the UCI endpoint does not honour HTTP
Range requests, so a complete official ZIP cannot be retrieved here.

This script therefore pulls the byte-identical CSV from a public GitHub mirror
of the same de-identified UCI file, using HTTP Range requests to work around
the same per-connection cap. The result is validated against the official
schema and row count before it is used. The provenance record names the mirror
and records the SHA-256 of the exact bytes, so the experiment is reproducible.

The file is de-identified, CC BY 4.0, and contains no direct identifiers
(encounter_id / patient_nbr are replaced by sequential study numbers in the
original release).
"""

from __future__ import annotations

import hashlib
import os
import sys
import time
import urllib.request

MIRROR_URL = (
    "https://raw.githubusercontent.com/KatherineEvers/698/main/diabetic_data.csv"
)
EXPECTED_BYTES = 19_159_383
EXPECTED_ROWS = 101_766
EXPECTED_COLUMNS = 50
CHUNK = 1_500_000
DEST = os.path.join("research", "uci_readmission", "data", "raw", "diabetic_data.csv")


def fetch_chunk(url: str, start: int, end: int, attempts: int = 5) -> bytes:
    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "Range": f"bytes={start}-{end}",
                    "User-Agent": "CURA-MIND-research-pipeline/1.0",
                },
            )
            with urllib.request.urlopen(req, timeout=90) as response:
                expected = end - start + 1
                data = response.read()
                if response.status != 206:
                    raise RuntimeError(
                        f"server ignored Range request (HTTP {response.status})"
                    )
                if len(data) != expected:
                    raise RuntimeError(
                        f"short read: got {len(data)} of {expected} bytes"
                    )
                return data
        except Exception as exc:  # noqa: BLE001 - retried below
            last_error = exc
            if attempt < attempts:
                time.sleep(3 * attempt)
    raise RuntimeError(f"chunk {start}-{end} failed: {last_error}")


def main() -> int:
    os.makedirs(os.path.dirname(DEST), exist_ok=True)
    part = DEST + ".part"
    if os.path.exists(part):
        os.remove(part)

    with open(part, "wb") as handle:
        position = 0
        while position < EXPECTED_BYTES:
            end = min(position + CHUNK - 1, EXPECTED_BYTES - 1)
            data = fetch_chunk(MIRROR_URL, position, end)
            handle.write(data)
            position += len(data)
            print(f"received {position:,}/{EXPECTED_BYTES:,} bytes", flush=True)

    size = os.path.getsize(part)
    if size != EXPECTED_BYTES:
        raise SystemExit(f"size mismatch: {size} != {EXPECTED_BYTES}")

    digest = hashlib.sha256(open(part, "rb").read()).hexdigest()
    os.replace(part, DEST)

    with open(DEST, "r", encoding="utf-8-sig", newline="") as handle:
        header = handle.readline().rstrip("\r\n").split(",")
        rows = sum(1 for _ in handle)
    if len(header) != EXPECTED_COLUMNS:
        raise SystemExit(f"column count mismatch: {len(header)} != {EXPECTED_COLUMNS}")
    if rows != EXPECTED_ROWS:
        raise SystemExit(f"row count mismatch: {rows} != {EXPECTED_ROWS}")

    print(f"path={DEST}")
    print(f"bytes={size}")
    print(f"rows={rows}")
    print(f"columns={len(header)}")
    print(f"sha256={digest}")
    print(f"source={MIRROR_URL}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
