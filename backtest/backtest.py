"""Backtest of the BTC Telegram bot (main.py) with the user's trade rule:
enter in the direction of a notification, exit when an opposite notification
arrives, then enter in the new direction (always-in-market flip system once started).

Variants:
  A  original bot score (faithful copy of main.py, incl. its EMA windows & RSI=50 quirk)
  B  A + 8-rule filter (original 24h, sign-only definitions, as logged by the bot)
  C  A + sharpened 8-rule filter (dead zones for P/OI, funding relative to 0.01% baseline)
  D  fixed score (true EMA warm-up, no RSI=50 double count, OI over 1h) + sharpened filter
Usage: python backtest.py data
"""
import csv, sys, math
from pathlib import Path
import numpy as np

FEE = 0.0005          # OKX taker per side
LONG_RULES = {1, 2}
SHORT_RULES = {6, 7, 8}


# ---------- loading ----------
def load(folder):
    f = Path(folder)
    c = np.loadtxt(f / "candles_15m.csv", delimiter=",", skiprows=1)
    c = c[np.argsort(c[:, 0])]
    oi = np.loadtxt(f / "oi_1h.csv", delimiter=",", skiprows=1, ndmin=2)
    fr = np.loadtxt(f / "funding.csv", delimiter=",", skiprows=1, ndmin=2)
    oi = oi[np.argsort(oi[:, 0])] if len(oi) else oi
    fr = fr[np.argsort(fr[:, 0])] if len(fr) else fr
    return c, oi, fr


def to_1h(c):
    """Aggregate 15m candles into 1H candles; returns (close_time_ms, close) for complete hours."""
    hour = (c[:, 0] // 3_600_000).astype(np.int64)
    out_t, out_c = [], []
    for h in np.unique(hour):
        idx = np.where(hour == h)[0]
        if len(idx) == 4:
            out_t.append(c[idx[-1], 0] + 900_000)  # time the 1H candle is confirmed
            out_c.append(c[idx[-1], 4])
    return np.array(out_t), np.array(out_c)


# ---------- indicators exactly as main.py ----------
def ema_bot(values, period):
    alpha = 2 / (period + 1)
    r = values[:period].mean()
    for v in values[period:]:
        r = v * alpha + r * (1 - alpha)
    return r


def rsi_bot(values, period=14):
    d = np.diff(values)
    g, l = np.maximum(d, 0), np.maximum(-d, 0)
    ag, al = g[:period].mean(), l[:period].mean()
    for gg, ll in zip(g[period:], l[period:]):
        ag = (ag * (period - 1) + gg) / period
        al = (al * (period - 1) + ll) / period
    if al == 0:
        return 100.0 if ag > 0 else 50.0
    return 100 - 100 / (1 + ag / al)


# ---------- full-series indicators (fixed version) ----------
def ema_series(x, p):
    a = 2 / (p + 1); out = np.empty_like(x); out[:p] = np.nan
    r = x[:p].mean(); out[p - 1] = r
    for i in range(p, len(x)):
        r = x[i] * a + r * (1 - a); out[i] = r
    return out


def rsi_series(x, p=14):
    d = np.diff(x); g, l = np.maximum(d, 0), np.maximum(-d, 0)
    out = np.full(len(x), np.nan)
    ag, al = g[:p].mean(), l[:p].mean()
    for i in range(p, len(d)):
        ag = (ag * (p - 1) + g[i]) / p; al = (al * (p - 1) + l[i]) / p
        out[i + 1] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out


def asof(ts_arr, val_arr, t):
    """Latest value with timestamp <= t (None if none)."""
    i = np.searchsorted(ts_arr, t, side="right") - 1
    return None if i < 0 else val_arr[i]


# ---------- scoring ----------
def score(trend15_bull, trend15_bear, trend1h_bull, trend1h_bear, rsi, vol_ratio,
          green, red, oi_chg, pchg, fixed):
    ls = (15 if trend15_bull else 0) + (10 if trend1h_bull else 0)
    ss = (15 if trend15_bear else 0) + (10 if trend1h_bear else 0)
    if 50 <= rsi <= 68 and not (fixed and rsi == 50):
        ls += 15
    elif 45 <= rsi < 50:
        ls += 5
    if 32 <= rsi <= 50 and not (fixed and rsi == 50):
        ss += 15
    elif 50 < rsi <= 55:
        ss += 5
    if vol_ratio >= 1.2:
        if green: ls += 15
        elif red: ss += 15
    if oi_chg is not None and oi_chg >= 0.5:
        if pchg > 0: ls += 10
        elif pchg < 0: ss += 10
    if ls >= 35 and ls - ss >= 10: return 1
    if ss >= 35 and ss - ls >= 10: return -1
    return 0


def rule_8r(p_chg, oi_chg, f, sharp, f_base=0.0):
    if p_chg is None or oi_chg is None or f is None:
        return None
    if sharp:
        pd = 1 if p_chg > 0.5 else -1 if p_chg < -0.5 else 0
        od = 1 if oi_chg > 1.0 else -1 if oi_chg < -1.0 else 0
        ex = f - f_base                      # funding vs its own trailing 30-day median
        fd = 1 if ex > 0.00002 else -1 if ex < -0.00002 else 0
    else:
        pd = int(np.sign(p_chg)); od = int(np.sign(oi_chg)); fd = int(np.sign(f))
    m = {(1, 1, 1): 1, (1, 1, -1): 2, (1, -1, 1): 3, (1, -1, -1): 4,
         (-1, -1, -1): 5, (-1, -1, 1): 6, (-1, 1, -1): 7, (-1, 1, 1): 8}
    return m.get((pd, od, fd))


# ---------- simulation ----------
def run(c, oi, fr, variant, start_i, end_i):
    ts, o, cl, v = c[:, 0], c[:, 1], c[:, 4], c[:, 5]
    h_t, h_c = to_1h(c)
    oi_t = oi[:, 0] if len(oi) else np.array([]); oi_v = oi[:, 1] if len(oi) else np.array([])
    fr_t = fr[:, 0] if len(fr) else np.array([]); fr_v = fr[:, 1] if len(fr) else np.array([])
    fixed = variant == "D"
    if fixed:
        e20, e50 = ema_series(cl, 20), ema_series(cl, 50)
        r14 = rsi_series(cl)
        he20, he50, he200 = ema_series(h_c, 20), ema_series(h_c, 50), ema_series(h_c, 200)

    pos, entry, trades, equity, eq_curve, blocked = 0, 0.0, [], 1.0, [], 0
    for i in range(max(start_i, 300), end_i - 1):
        t_close = ts[i] + 900_000                     # moment candle i is confirmed
        price = cl[i]
        hi = np.searchsorted(h_t, t_close, side="right")  # confirmed 1H candles available
        if hi < 220:
            continue
        if fixed:
            if math.isnan(r14[i]) or math.isnan(he200[hi - 1]):
                continue
            t15b = e20[i] > e50[i] and price > e50[i]; t15s = e20[i] < e50[i] and price < e50[i]
            t1b = he20[hi - 1] > he50[hi - 1] and price > he200[hi - 1]
            t1s = he20[hi - 1] < he50[hi - 1] and price < he200[hi - 1]
            rsi = r14[i]
        else:
            w15 = cl[i - 219:i + 1]; w1h = h_c[hi - 220:hi]
            a20, a50 = ema_bot(w15, 20), ema_bot(w15, 50)
            b20, b50, b200 = ema_bot(w1h, 20), ema_bot(w1h, 50), ema_bot(w1h, 200)
            t15b = a20 > a50 and price > a50; t15s = a20 < a50 and price < a50
            t1b = b20 > b50 and price > b200; t1s = b20 < b50 and price < b200
            rsi = rsi_bot(w15)
        avgv = v[i - 20:i].mean()
        vr = v[i] / avgv if avgv else 0
        pchg = (cl[i] - cl[i - 1]) / cl[i - 1] * 100
        # OI component: bot compares with reading 5 min earlier; we use 1h history (closest available).
        o_now = asof(oi_t, oi_v, t_close); o_prev = asof(oi_t, oi_v, t_close - 3_600_000)
        oi_chg = (o_now - o_prev) / o_prev * 100 if o_now and o_prev else None
        if not fixed and oi_chg is not None:
            oi_chg = oi_chg / 12            # scale 1h change to the bot's ~5-minute comparison
        sig = score(t15b, t15s, t1b, t1s, rsi, vr, cl[i] > o[i], cl[i] < o[i], oi_chg, pchg, fixed)

        if sig and variant in ("B", "C", "D"):
            p24 = (cl[i] - cl[i - 96]) / cl[i - 96] * 100
            o24 = asof(oi_t, oi_v, t_close - 86_400_000)
            oi24 = (o_now - o24) / o24 * 100 if o_now and o24 else None
            f = asof(fr_t, fr_v, t_close)
            k = np.searchsorted(fr_t, t_close, side="right")
            f_base = float(np.median(fr_v[max(0, k - 90):k])) if k else 0.0
            rule = rule_8r(p24, oi24, f, sharp=variant != "B", f_base=f_base)
            allowed = (rule in LONG_RULES) if sig == 1 else (rule in SHORT_RULES)
            if not allowed:
                blocked += 1
                sig = 0

        fill = o[i + 1]                                   # act on next candle open
        if sig and sig != pos:
            if pos:
                ret = pos * (fill - entry) / entry - 2 * FEE
                trades.append(ret); equity *= 1 + ret
            pos, entry = sig, fill
        mark = equity * (1 + (pos * (cl[i] - entry) / entry if pos else 0))
        eq_curve.append(mark)
    if pos:  # close at end for accounting
        ret = pos * (cl[end_i - 1] - entry) / entry - 2 * FEE
        trades.append(ret); equity *= 1 + ret
    return stats(trades, eq_curve, equity, blocked)


def stats(trades, curve, equity, blocked):
    t = np.array(trades)
    curve = np.array(curve) if curve else np.array([1.0])
    peak = np.maximum.accumulate(curve)
    dd = ((curve - peak) / peak).min() * 100
    wins, losses = t[t > 0], t[t <= 0]
    pf = wins.sum() / -losses.sum() if len(losses) and losses.sum() < 0 else float("inf")
    return {k: (float(v) if isinstance(v, np.floating) else v) for k, v in {
        "trades": len(t), "winrate": round(100 * len(wins) / len(t), 1) if len(t) else 0,
        "return_pct": round((equity - 1) * 100, 2), "profit_factor": round(pf, 2),
        "max_dd_pct": round(dd, 2), "avg_trade_pct": round(t.mean() * 100, 3) if len(t) else 0,
        "blocked": blocked,
    }.items()}


def buy_hold(c, s, e):
    return round((c[e - 1, 4] / c[max(s, 300), 4] - 1) * 100, 2)


def span(c, s, e):
    import datetime as dt
    f = lambda x: dt.datetime.fromtimestamp(x / 1000, dt.timezone.utc).strftime('%d %b')
    return f(c[max(s, 300), 0]) + ' - ' + f(c[e - 1, 0])


if __name__ == "__main__":
    c, oi, fr = load(sys.argv[1] if len(sys.argv) > 1 else "data")
    first = np.searchsorted(c[:, 0], max(oi[0, 0], fr[0, 0]) + 86_400_000)
    n = len(c); split = first + int((n - first) * 0.6)
    print(f"candles={n} ({n/96:.0f} days), oi={len(oi)}, funding={len(fr)}")
    for name, (s, e) in {"ALL (OI tersedia)": (first, n), "TRAIN 60%": (first, split), "TEST 40%": (split, n), "A saja, 120 hari": (0, n)}.items():
        print(f"\n== {name} [{span(c, s, e)}] | buy&hold {buy_hold(c, s, e)}%")
        for var in ("A" if name.startswith("A saja") else "ABCD"):
            print(var, run(c, oi, fr, var, s, e))
