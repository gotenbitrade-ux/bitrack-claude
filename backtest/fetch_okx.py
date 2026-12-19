"""Download BTC history from OKX public API into CSV files for the backtest.

Outputs (in the folder given as argv[1], default ./data):
  candles_15m.csv  ts,open,high,low,close,volume      (spot BTC-USDT, confirmed only)
  oi_1h.csv        ts,oi_usd                          (BTC-USDT-SWAP open interest, 1H)
  funding.csv      ts,funding_rate                    (BTC-USDT-SWAP realised funding, 8h)
Usage: python fetch_okx.py data 90     # last 90 days
"""
import csv, json, sys, time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = "https://www.okx.com"


def get(path, params):
    url = f"{BASE}{path}?{urlencode(params)}"
    for attempt in range(5):
        try:
            req = Request(url, headers={"User-Agent": "bt/1.0"})
            with urlopen(req, timeout=30) as r:
                p = json.loads(r.read().decode())
            if p.get("code") == "0":
                return p.get("data", [])
            if p.get("code") == "50011":  # rate limit
                time.sleep(1.5)
                continue
            raise RuntimeError(f"{path}: {p.get('code')} {p.get('msg')}")
        except OSError:
            time.sleep(2)
    raise RuntimeError(f"failed: {url}")


def page_back(path, params, ts_index, start_ms, sleep=0.12):
    out, after = {}, None
    while True:
        q = dict(params)
        if after:
            q["after"] = str(after)
        rows = get(path, q)
        if not rows:
            break
        for r in rows:
            ts = int(r[ts_index] if isinstance(r, list) else r["fundingTime"])
            out[ts] = r
        oldest = min(out)
        if oldest <= start_ms or (after and oldest >= after):
            break
        after = oldest
        time.sleep(sleep)
    return [out[k] for k in sorted(out) if k >= start_ms]


def main():
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else "data")
    days = int(sys.argv[2]) if len(sys.argv) > 2 else 90
    folder.mkdir(parents=True, exist_ok=True)
    start = int((time.time() - days * 86400) * 1000)

    c = page_back("/api/v5/market/history-candles",
                  {"instId": "BTC-USDT", "bar": "15m", "limit": "100"}, 0, start)
    with open(folder / "candles_15m.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["ts", "open", "high", "low", "close", "volume"])
        for r in c:
            if len(r) > 8 and r[8] == "1":
                w.writerow(r[:6])
    print("candles", len(c))

    # OI history: rubik endpoint uses begin/end rather than after; page backwards by end.
    oi, end = {}, None
    while True:
        q = {"instId": "BTC-USDT-SWAP", "period": "1H", "limit": "100"}
        if end:
            q["end"] = str(end)
        try:
            rows = get("/api/v5/rubik/stat/contracts/open-interest-history", q)
        except RuntimeError as e:
            print("OI stop:", e); break
        if not rows:
            break
        for r in rows:
            oi[int(r[0])] = float(r[3] if len(r) > 3 and r[3] else r[1])
        oldest = min(oi)
        if oldest <= start or (end and oldest >= end):
            break
        end = oldest - 1
        time.sleep(0.25)
    with open(folder / "oi_1h.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["ts", "oi_usd"])
        for k in sorted(oi):
            if k >= start:
                w.writerow([k, oi[k]])
    print("oi", len(oi))

    fr = page_back("/api/v5/public/funding-rate-history",
                   {"instId": "BTC-USDT-SWAP", "limit": "100"}, None, start)
    with open(folder / "funding.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["ts", "funding_rate"])
        for r in fr:
            w.writerow([r["fundingTime"], r.get("realizedRate") or r["fundingRate"]])
    print("funding", len(fr))


if __name__ == "__main__":
    main()
