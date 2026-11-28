import { useState, useEffect, useMemo, useRef } from 'react';
import { useTrades } from '../hooks/useTrades';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useAccount } from '../context/AccountContext';
import CalendarView from '../components/Dashboard/CalendarView';
import StatsWidgets from '../components/Dashboard/StatsWidgets';
import ZellaScore from '../components/Dashboard/ZellaScore';
import {
  AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis,
  ResponsiveContainer, Tooltip, CartesianGrid, ReferenceLine,
} from 'recharts';
import { formatCurrency } from '../utils/helpers';
import dayjs from 'dayjs';
import {
  TrendingUp, TrendingDown, Target, Gauge, Zap, ShieldAlert,
} from 'lucide-react';

// ══════════════════════════════════════════════════════════════════════════════
//  THEME
// ══════════════════════════════════════════════════════════════════════════════
const G     = '#00ff9c';   // profit / phosphor green
const R     = '#ff3b5c';   // loss
const C     = '#22d3ee';   // cyan accent
const DIM   = '#4b7a69';
const DIM2  = '#2b4a3f';
const TXT   = '#c9ffe9';
const MONO  = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";

const REDUCED =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── helpers ───────────────────────────────────────────────────────────────────
const pColor = v => (v >= 0 ? G : R);
const pnlNum = t => { const v = Number(t?.pnl); return Number.isFinite(v) ? v : 0; };
const sgn    = v => `${v >= 0 ? '+' : ''}${formatCurrency(v)}`;
const neg    = v => formatCurrency(v ? -Math.abs(v) : 0);
const compact = v => {
  const a = Math.abs(v);
  const b = a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1000 ? `${(a / 1000).toFixed(1)}k` : a.toFixed(0);
  return `${v < 0 ? '-' : ''}$${b}`;
};
const sideOf = t => {
  const k = ['side', 'direction', 'type'].find(x => t[x]);
  return k ? String(t[k]).toUpperCase() : '';
};
const isLongSide = s => /BUY|LONG/.test(s);
const pfText = v => (v === Infinity ? '∞' : v.toFixed(2));

// ══════════════════════════════════════════════════════════════════════════════
//  STYLES
// ══════════════════════════════════════════════════════════════════════════════
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700;800&display=swap');

.hx-root{
  --g:${G};--r:${R};--c:${C};--dim:${DIM};--dim2:${DIM2};--txt:${TXT};
  position:relative;min-height:100vh;color:var(--txt);
  background:
    radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
    radial-gradient(700px 420px at 100% 0%,rgba(34,211,238,.06),transparent 60%),
    linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
    #04080a;
  background-size:auto,auto,40px 40px,40px 40px,auto;
  overflow-x:hidden;overflow-x:clip;
}
.hx-m{font-family:${MONO}}
.hx-content{position:relative;z-index:1}

/* background fx */
.hx-fx{position:sticky;top:0;height:0;z-index:0;pointer-events:none}
.hx-fx canvas{position:absolute;top:0;left:0;width:100%;height:100vh;opacity:.1}
.hx-sweep{position:absolute;top:-140px;left:0;right:0;height:140px;
  background:linear-gradient(to bottom,transparent,rgba(0,255,156,.05),transparent);
  animation:hxSweep 8s linear infinite}
@keyframes hxSweep{to{transform:translateY(calc(100vh + 140px))}}
.hx-scan{position:absolute;inset:0;pointer-events:none;z-index:3;
  background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px)}

/* animations */
@keyframes hxBlink{50%{opacity:0}}
@keyframes hxUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes hxPulse{0%,100%{box-shadow:0 0 0 0 rgba(0,255,156,.55)}50%{box-shadow:0 0 0 5px rgba(0,255,156,0)}}
@keyframes hxGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes hxShine{0%,70%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
@keyframes hxTicker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes hxG1{0%,90%,100%{opacity:0;transform:none}91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)}94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)}97%{opacity:0}}
@keyframes hxG2{0%,91%,100%{opacity:0;transform:none}92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)}95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)}98%{opacity:0}}
.hx-cur{display:inline-block;width:.5em;height:.95em;background:var(--g);margin-left:6px;vertical-align:-.1em;
  animation:hxBlink 1s steps(1) infinite;box-shadow:0 0 8px var(--g)}
.hx-pulse{animation:hxPulse 1.8s ease-in-out infinite}
.hx-bar{transform-origin:left;animation:hxGrow .9s cubic-bezier(.2,.8,.2,1) both}

/* glitch title */
.hx-glitch{position:relative;display:inline-block;color:#e8fff6;text-shadow:0 0 14px rgba(0,255,156,.55)}
.hx-glitch::before,.hx-glitch::after{content:attr(data-text);position:absolute;left:0;top:0;opacity:0;pointer-events:none}
.hx-glitch::before{color:var(--c);animation:hxG1 6s infinite steps(1)}
.hx-glitch::after{color:var(--r);animation:hxG2 6s infinite steps(1)}

/* panels */
.hx-frame{position:relative}
.hx-frame>.hx-c{z-index:2}
.hx-panel{position:relative;background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));
  border:1px solid rgba(0,255,156,.13);border-radius:4px;padding:14px 16px;box-sizing:border-box;min-width:0;
  transition:border-color .2s,box-shadow .2s}
.hx-panel:hover{border-color:rgba(0,255,156,.32);box-shadow:0 0 28px rgba(0,255,156,.07)}
.hx-c{position:absolute;width:9px;height:9px;border:0 solid var(--g);pointer-events:none}
.hx-c.tl{top:-1px;left:-1px;border-top-width:2px;border-left-width:2px}
.hx-c.tr{top:-1px;right:-1px;border-top-width:2px;border-right-width:2px}
.hx-c.bl{bottom:-1px;left:-1px;border-bottom-width:2px;border-left-width:2px}
.hx-c.br{bottom:-1px;right:-1px;border-bottom-width:2px;border-right-width:2px}
.hx-ph{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.hx-pt{font-size:10px;font-weight:700;letter-spacing:.12em;color:var(--g);text-transform:uppercase}
.hx-pt b{color:var(--dim2);margin-right:6px}
.hx-tag{font-size:8.5px;letter-spacing:.1em;color:var(--dim);border:1px solid rgba(0,255,156,.18);
  padding:1px 6px;border-radius:2px;text-transform:uppercase;white-space:nowrap}
.hx-lbl{font-size:8.5px;font-weight:700;letter-spacing:.12em;color:var(--dim);text-transform:uppercase}
.hx-big{font-size:26px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1.1}

/* kpi */
.hx-kpi{position:relative;padding:11px 14px 12px;border:1px solid rgba(0,255,156,.12);border-left:2px solid var(--kc);
  border-radius:3px;background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));
  animation:hxUp .5s ease both;min-width:0;overflow:hidden}
.hx-kpi::after{content:'';position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.04) 50%,transparent 60%);
  transform:translateX(-120%);animation:hxShine 6s ease-in-out infinite}
.hx-kl{font-size:8.5px;color:var(--dim);letter-spacing:.12em;text-transform:uppercase;margin-bottom:6px;font-weight:700}
.hx-kl i{color:var(--kc);font-style:normal;margin-right:5px}
.hx-kv{font-size:20px;font-weight:800;color:var(--kc);letter-spacing:-.03em;font-variant-numeric:tabular-nums;
  display:flex;align-items:center;gap:6px;white-space:nowrap;
  text-shadow:0 0 18px color-mix(in srgb,var(--kc) 55%,transparent)}
.hx-ks{font-size:9px;color:var(--dim);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:640px){.hx-kv{font-size:16px}.hx-big{font-size:21px}}

/* chips / ticker */
.hx-chip{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border:1px solid rgba(0,255,156,.14);
  background:rgba(0,255,156,.03);border-radius:3px;font-size:9.5px;letter-spacing:.06em;white-space:nowrap}
.hx-chip b{color:var(--txt)}
.hx-chip em{font-style:normal;color:var(--dim);font-variant-numeric:tabular-nums}
.hx-ticker{overflow:hidden;white-space:nowrap;padding:7px 0;border-top:1px solid rgba(0,255,156,.12);
  border-bottom:1px solid rgba(0,255,156,.12);background:rgba(0,255,156,.025)}
.hx-ttrack{display:inline-flex;animation:hxTicker var(--dur,40s) linear infinite;will-change:transform}
.hx-ticker:hover .hx-ttrack{animation-play-state:paused}
.hx-tgroup{display:inline-flex;flex-shrink:0}
.hx-tick{display:inline-flex;align-items:center;gap:8px;padding:0 14px;font-size:11px}
.hx-tick b{color:var(--txt)}
.hx-tick em{font-style:normal;color:var(--dim);font-size:9.5px}
.hx-tick u{text-decoration:none;color:var(--dim2)}

/* feed */
.hx-feed{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:3px;font-size:11px;
  border-left:2px solid transparent;animation:hxUp .4s ease both;transition:background .15s,border-color .15s}
.hx-feed:hover{background:rgba(0,255,156,.06);border-left-color:var(--g)}
.hx-side{font-size:8.5px;font-weight:800;letter-spacing:.06em;padding:1px 6px;border:1px solid;border-radius:2px}

/* diagnostics */
.hx-diag{display:flex;align-items:baseline;gap:8px;font-size:11px;padding:3px 0}
.hx-diag i{flex:1;border-bottom:1px dotted rgba(0,255,156,.2);transform:translateY(-3px)}
.hx-diag span{color:var(--dim)}
.hx-diag b{font-variant-numeric:tabular-nums}

/* status bar */
.hx-status{display:flex;flex-wrap:wrap;gap:6px 18px;padding:8px 12px;border:1px solid rgba(0,255,156,.12);
  background:rgba(0,255,156,.04);border-radius:3px;font-size:9.5px;letter-spacing:.08em;color:var(--dim)}

/* boot */
.hx-boot{position:fixed;inset:0;z-index:9999;background:#030606;display:flex;align-items:center;
  justify-content:center;transition:opacity .45s;cursor:pointer}
.hx-bl{display:flex;gap:8px;font-size:12px;color:#7fffc8;margin:6px 0;align-items:baseline}
.hx-bl i{flex:1;border-bottom:1px dotted rgba(0,255,156,.3)}
/* loading screen */
@keyframes hxStripe{from{background-position:0 0}to{background-position:28px 0}}
.hx-load{display:flex;align-items:center;justify-content:center;overflow:hidden}
.hx-load-fx{position:absolute;inset:0;pointer-events:none}
.hx-load-fx canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.1}
.hx-ll{display:flex;gap:8px;font-size:12px;color:#7fffc8;margin:6px 0;align-items:baseline;animation:hxUp .3s ease both}
.hx-ll i{flex:1;border-bottom:1px dotted rgba(0,255,156,.3)}
.hx-track{height:6px;border:1px solid rgba(0,255,156,.3);background:rgba(0,255,156,.04);border-radius:1px;overflow:hidden}
.hx-fill{height:100%;background:repeating-linear-gradient(90deg,var(--g) 0 10px,rgba(0,255,156,.55) 10px 14px);
  box-shadow:0 0 10px var(--g);transition:width .35s ease;animation:hxStripe .6s linear infinite}
@media (prefers-reduced-motion:reduce){.hx-root *{animation:none!important}}
`;

// ══════════════════════════════════════════════════════════════════════════════
//  ANALYTICS  (pure — runs once per trades change)
// ══════════════════════════════════════════════════════════════════════════════
const computeAnalytics = tradesIn => {
  const list = Array.isArray(tradesIn) ? tradesIn : [];
  const n    = list.length;
  const asc  = [...list].sort((a, b) => new Date(a.date) - new Date(b.date));
  const desc = [...asc].reverse();

  const wins   = list.filter(t => pnlNum(t) > 0);
  const losses = list.filter(t => pnlNum(t) < 0);
  const grossProfit = wins.reduce((s, t) => s + pnlNum(t), 0);
  const grossLoss   = Math.abs(losses.reduce((s, t) => s + pnlNum(t), 0));
  const net         = list.reduce((s, t) => s + pnlNum(t), 0);

  const winRate      = n ? (wins.length / n) * 100 : 0;
  const profitFactor = grossLoss ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;
  const avgWin       = wins.length ? grossProfit / wins.length : 0;
  const avgLoss      = losses.length ? grossLoss / losses.length : 0;
  const payoff       = avgLoss ? avgWin / avgLoss : 0;
  const expectancy   = n ? net / n : 0;
  const largestWin   = wins.length ? Math.max(...wins.map(pnlNum)) : 0;
  const largestLoss  = losses.length ? Math.min(...losses.map(pnlNum)) : 0;

  const rVals  = list.filter(t => t.r != null && Number.isFinite(Number(t.r))).map(t => Number(t.r));
  const totalR = rVals.reduce((s, v) => s + v, 0);
  const avgR   = rVals.length ? totalR / rVals.length : null;

  // streaks (same rule as before: pnl >= 0 counts as a win)
  let maxW = 0, maxL = 0, run = 0, runType = null;
  asc.forEach(t => {
    const w = pnlNum(t) >= 0;
    if (runType === w) run += 1; else { runType = w; run = 1; }
    if (w) maxW = Math.max(maxW, run); else maxL = Math.max(maxL, run);
  });
  const streak = n ? (runType ? run : -run) : 0;

  // daily map + equity / drawdown
  const dayMap = {};
  asc.forEach(t => {
    const k = dayjs(t.date).format('YYYY-MM-DD');
    const d = dayMap[k] || (dayMap[k] = { pnl: 0, count: 0, wins: 0 });
    d.pnl += pnlNum(t); d.count += 1; if (pnlNum(t) > 0) d.wins += 1;
  });
  const dayKeys = Object.keys(dayMap).sort();
  let cum = 0, peak = 0, maxDD = 0;
  const equity = [{ date: 'START', equity: 0, dd: 0 }];
  dayKeys.forEach(k => {
    cum += dayMap[k].pnl;
    peak = Math.max(peak, cum);
    const dd = cum - peak;
    maxDD = Math.min(maxDD, dd);
    equity.push({ date: dayjs(k).format('MM/DD'), key: k, equity: +cum.toFixed(2), dd: +dd.toFixed(2) });
  });
  const bestDay  = dayKeys.length ? Math.max(...dayKeys.map(k => dayMap[k].pnl)) : null;
  const worstDay = dayKeys.length ? Math.min(...dayKeys.map(k => dayMap[k].pnl)) : null;

  // weekday performance
  const names = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const wd = names.map(day => ({ day, pnl: 0, count: 0, wins: 0 }));
  list.forEach(t => {
    const i = dayjs(t.date).day();
    wd[i].pnl += pnlNum(t); wd[i].count += 1; if (pnlNum(t) > 0) wd[i].wins += 1;
  });
  const weekday = [1, 2, 3, 4, 5, 6, 0]
    .map(i => wd[i])
    .filter((d, idx) => idx < 5 || d.count > 0)
    .map(d => ({ ...d, pnl: +d.pnl.toFixed(2), winRate: d.count ? (d.wins / d.count) * 100 : 0 }));

  // grouped performance
  const group = keyFn => {
    const m = {};
    list.forEach(t => {
      const k = keyFn(t);
      if (!k) return;
      const g = m[k] || (m[k] = { label: k, pnl: 0, count: 0, wins: 0 });
      g.pnl += pnlNum(t); g.count += 1; if (pnlNum(t) > 0) g.wins += 1;
    });
    return Object.values(m);
  };
  const bySymbol  = group(t => t.symbol && String(t.symbol).toUpperCase())
    .sort((a, b) => b.count - a.count || b.pnl - a.pnl).slice(0, 6);
  const bySession = group(t => t.session && String(t.session)).sort((a, b) => b.pnl - a.pnl);

  // P&L distribution
  let dist = [];
  if (n >= 2) {
    const p  = list.map(pnlNum);
    const mn = Math.min(...p), mx = Math.max(...p);
    if (mn === mx) {
      dist = [{ idx: 0, from: mn, to: mx, mid: mn, count: n, label: compact(mn) }];
    } else {
      const bins = Math.min(12, Math.max(5, Math.ceil(Math.sqrt(n))));
      const w = (mx - mn) / bins;
      dist = Array.from({ length: bins }, (_, i) => ({ idx: i, from: mn + i * w, to: mn + (i + 1) * w, count: 0 }));
      p.forEach(v => { dist[Math.min(bins - 1, Math.floor((v - mn) / w))].count += 1; });
      dist = dist.map(d => ({ ...d, mid: (d.from + d.to) / 2, label: compact(d.from) }));
    }
  }

  return {
    n, net, wins, losses, grossProfit, grossLoss, winRate, profitFactor, avgWin, avgLoss, payoff,
    expectancy, largestWin, largestLoss, totalR, avgR, rCount: rVals.length, maxW, maxL, streak,
    dayMap, dayKeys, equity, peak, maxDD, bestDay, worstDay, weekday, bySymbol, bySession, dist,
    recent: desc.slice(0, 8), tape: desc.slice(0, 12),
  };
};

// ══════════════════════════════════════════════════════════════════════════════
//  SMALL UI PIECES
// ══════════════════════════════════════════════════════════════════════════════
const Corners = () => (
  <>
    <i className="hx-c tl" /><i className="hx-c tr" /><i className="hx-c bl" /><i className="hx-c br" />
  </>
);

const Frame = ({ children, style }) => (
  <div className="hx-frame" style={style}><Corners />{children}</div>
);

const TermPanel = ({ title, tag, children, style }) => (
  <section className="hx-panel hx-m" style={style}>
    <Corners />
    <header className="hx-ph">
      <span className="hx-pt"><b>//</b>{title}</span>
      {tag && <span className="hx-tag">{tag}</span>}
    </header>
    {children}
  </section>
);

const Empty = ({ text = 'NO DATA' }) => (
  <div className="hx-m" style={{ padding: '30px 0', textAlign: 'center', color: DIM2, fontSize: 11, letterSpacing: '.1em' }}>
    {text}<span className="hx-cur" />
  </div>
);

const Mini = ({ label, value, color }) => (
  <div>
    <div className="hx-lbl" style={{ marginBottom: 3 }}>{label}</div>
    <div style={{ fontSize: 13, fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
  </div>
);

// animated number
const CountUp = ({ value, format, duration = 900 }) => {
  const [shown, setShown] = useState(REDUCED ? value : 0);
  const fromRef = useRef(REDUCED ? value : 0);
  useEffect(() => {
    if (REDUCED || typeof value !== 'number' || !Number.isFinite(value)) {
      setShown(value); fromRef.current = Number.isFinite(value) ? value : 0; return undefined;
    }
    const from  = fromRef.current;
    const start = performance.now();
    let raf;
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = from + (value - from) * e;
      setShown(v); fromRef.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format ? format(shown) : shown}</>;
};

const Kpi = ({ label, color, icon, sub, delay = 0, children }) => (
  <div className="hx-kpi hx-m" style={{ '--kc': color, animationDelay: `${delay}ms` }}>
    <div className="hx-kl"><i>&gt;</i>{label}</div>
    <div className="hx-kv">{icon}{children}</div>
    {sub && <div className="hx-ks">{sub}</div>}
  </div>
);

// ── tooltips ──────────────────────────────────────────────────────────────────
const TipBox = ({ title, children }) => (
  <div style={{
    background: 'rgba(4,10,9,.96)', border: '1px solid rgba(0,255,156,.35)', borderRadius: 3,
    padding: '7px 10px', fontFamily: MONO, boxShadow: '0 0 18px rgba(0,255,156,.15)', minWidth: 120,
  }}>
    <p style={{ margin: '0 0 4px', fontSize: 9, color: DIM, letterSpacing: '.1em', textTransform: 'uppercase' }}>{title}</p>
    {children}
  </div>
);
const TipLine = ({ label, value, color }) => (
  <p style={{ margin: '3px 0 0', fontSize: 12, fontWeight: 800, color, display: 'flex', justifyContent: 'space-between', gap: 14 }}>
    <span style={{ color: DIM, fontWeight: 600, fontSize: 9, letterSpacing: '.08em' }}>{label}</span>
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</span>
  </p>
);
const EquityTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <TipBox title={d.date}>
      <TipLine label="EQUITY" value={sgn(d.equity)} color={pColor(d.equity)} />
      {d.dd < 0 && <TipLine label="DRAWDOWN" value={formatCurrency(d.dd)} color={R} />}
    </TipBox>
  );
};
const WeekdayTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <TipBox title={d.day}>
      <TipLine label="NET" value={sgn(d.pnl)} color={pColor(d.pnl)} />
      <TipLine label="TRADES" value={d.count} color={TXT} />
      <TipLine label="WIN %" value={`${d.winRate.toFixed(0)}%`} color={d.winRate >= 50 ? G : R} />
    </TipBox>
  );
};
const DistTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <TipBox title={`${compact(d.from)}  →  ${compact(d.to)}`}>
      <TipLine label="TRADES" value={d.count} color={pColor(d.mid)} />
    </TipBox>
  );
};

const axisTick = { fill: '#3d6355', fontSize: 9, fontFamily: MONO };

// ── horizontal bar list (symbols / sessions) ──────────────────────────────────
const BarList = ({ rows, empty }) => {
  if (!rows.length) return <Empty text={empty} />;
  const maxAbs = Math.max(...rows.map(r => Math.abs(r.pnl)), 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {rows.map(r => {
        const c  = pColor(r.pnl);
        const wr = r.count ? (r.wins / r.count) * 100 : 0;
        return (
          <div key={r.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, marginBottom: 5 }}>
              <b style={{ color: TXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</b>
              <span style={{ color: c, fontWeight: 800, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{sgn(r.pnl)}</span>
            </div>
            <div style={{ height: 5, background: 'rgba(255,255,255,.05)', borderRadius: 1, overflow: 'hidden' }}>
              <div className="hx-bar" style={{
                width: `${Math.max(4, (Math.abs(r.pnl) / maxAbs) * 100)}%`, height: '100%',
                background: c, boxShadow: `0 0 8px ${c}`,
              }} />
            </div>
            <div style={{ fontSize: 9, color: DIM, marginTop: 4 }}>{r.count} trades · {wr.toFixed(0)}% win</div>
          </div>
        );
      })}
    </div>
  );
};

// ── activity heatmap ──────────────────────────────────────────────────────────
const CELL = 13, GAP = 3;
const Heatmap = ({ dayMap, weeks }) => {
  const { cols, labels, green, red, maxAbs } = useMemo(() => {
    const today = dayjs().startOf('day');
    const start = today.startOf('week').subtract(weeks - 1, 'week');
    const cols = [];
    let maxAbs = 0, green = 0, red = 0;
    for (let w = 0; w < weeks; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const date   = start.add(w * 7 + d, 'day');
        const key    = date.format('YYYY-MM-DD');
        const future = date.isAfter(today);
        const rec    = future ? null : dayMap[key] || null;
        if (rec) {
          maxAbs = Math.max(maxAbs, Math.abs(rec.pnl));
          if (rec.pnl >= 0) green += 1; else red += 1;
        }
        col.push({ key, future, rec, isToday: date.isSame(today, 'day') });
      }
      cols.push(col);
    }
    const mo = i => dayjs(cols[i][0].key).month();
    const labels = cols.map((_, i) => {
      const show = i === 0 ? (cols.length < 2 || mo(1) === mo(0)) : mo(i) !== mo(i - 1);
      return show ? dayjs(cols[i][0].key).format('MMM').toUpperCase() : '';
    });
    return { cols, labels, green, red, maxAbs };
  }, [dayMap, weeks]);

  return (
    <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', gap: 6, maxWidth: '100%', overflowX: 'auto', paddingBottom: 4 }}>
        <div style={{
          display: 'grid', gridTemplateRows: `repeat(7, ${CELL}px)`, gap: GAP,
          marginTop: 16, fontSize: 8, color: DIM,
        }}>
          {['', 'M', '', 'W', '', 'F', ''].map((l, i) => <span key={i} style={{ lineHeight: `${CELL}px` }}>{l}</span>)}
        </div>
        <div>
          <div style={{
            display: 'grid', gridAutoFlow: 'column', gridAutoColumns: `${CELL}px`, gap: GAP,
            height: 12, marginBottom: 4, fontSize: 8, color: DIM, letterSpacing: '.05em',
          }}>
            {labels.map((l, i) => <span key={i} style={{ whiteSpace: 'nowrap' }}>{l}</span>)}
          </div>
          <div style={{
            display: 'grid', gridAutoFlow: 'column', gridTemplateRows: `repeat(7, ${CELL}px)`,
            gridAutoColumns: `${CELL}px`, gap: GAP,
          }}>
            {cols.flat().map(c => {
              const rgb = c.rec ? (c.rec.pnl >= 0 ? '0,255,156' : '255,59,92') : '';
              const a   = c.rec ? 0.25 + 0.75 * (Math.abs(c.rec.pnl) / (maxAbs || 1)) : 0;
              return (
                <div
                  key={c.key}
                  title={c.rec ? `${c.key} · ${sgn(c.rec.pnl)} · ${c.rec.count} trade${c.rec.count > 1 ? 's' : ''}` : `${c.key} · no trades`}
                  style={{
                    borderRadius: 2,
                    background: c.rec ? `rgba(${rgb},${a.toFixed(2)})` : c.future ? 'transparent' : 'rgba(255,255,255,.045)',
                    boxShadow: c.rec && a > 0.7 ? `0 0 7px rgba(${rgb},.45)` : 'none',
                    outline: c.isToday ? `1px solid ${C}` : 'none',
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 110 }}>
        <Mini label="GREEN_DAYS" value={green} color={G} />
        <Mini label="RED_DAYS" value={red} color={R} />
        <Mini label="ACTIVE" value={green + red} color={C} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 8, color: DIM }}>
          LOSS
          {[0.9, 0.5].map(o => <i key={o} style={{ width: 9, height: 9, borderRadius: 2, background: `rgba(255,59,92,${o})` }} />)}
          <i style={{ width: 9, height: 9, borderRadius: 2, background: 'rgba(255,255,255,.06)' }} />
          {[0.5, 0.9].map(o => <i key={o} style={{ width: 9, height: 9, borderRadius: 2, background: `rgba(0,255,156,${o})` }} />)}
          WIN
        </div>
      </div>
    </div>
  );
};

// ── ticker tape ───────────────────────────────────────────────────────────────
const Ticker = ({ items }) => {
  if (!items.length) {
    return (
      <div className="hx-ticker hx-m" style={{ padding: '7px 14px', fontSize: 11, color: DIM }}>
        // AWAITING TRADE DATA<span className="hx-cur" />
      </div>
    );
  }
  const reps = Math.max(1, Math.ceil(14 / items.length));
  const base = Array.from({ length: reps }, () => items).flat();
  const group = k => (
    <div key={k} className="hx-tgroup">
      {base.map((t, i) => {
        const p = pnlNum(t);
        return (
          <span key={i} className="hx-tick">
            <b>{t.symbol || '—'}</b>
            <span style={{ color: pColor(p), fontWeight: 800 }}>{p >= 0 ? '▲' : '▼'} {sgn(p)}</span>
            <em>{dayjs(t.date).format('MM/DD')}</em>
            <u>///</u>
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="hx-ticker hx-m">
      <div className="hx-ttrack" style={{ '--dur': `${Math.max(26, base.length * 3.2)}s` }}>
        {group('a')}{group('b')}
      </div>
    </div>
  );
};

// ── exchange sessions ─────────────────────────────────────────────────────────
const EXCHANGES = [
  { name: 'SYDNEY',   ex: 'ASX',  tz: 'Australia/Sydney',  open: 10 * 60,      close: 16 * 60 },
  { name: 'TOKYO',    ex: 'TSE',  tz: 'Asia/Tokyo',        open: 9 * 60,       close: 15 * 60 },
  { name: 'INDIA',    ex: 'NSE',  tz: 'Asia/Kolkata',      open: 9 * 60 + 15,  close: 15 * 60 + 30 },
  { name: 'LONDON',   ex: 'LSE',  tz: 'Europe/London',     open: 8 * 60,       close: 16 * 60 + 30 },
  { name: 'NEW YORK', ex: 'NYSE', tz: 'America/New_York',  open: 9 * 60 + 30,  close: 16 * 60 },
];
const zoneParts = (date, tz) => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date);
    const get = t => parts.find(p => p.type === t)?.value;
    return { wd: get('weekday'), h: Number(get('hour')), m: Number(get('minute')) };
  } catch { return null; }
};
const SessionBar = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="hx-m" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {EXCHANGES.map(x => {
        const z    = zoneParts(now, x.tz);
        const mins = z ? z.h * 60 + z.m : 0;
        const open = !!z && z.wd !== 'Sat' && z.wd !== 'Sun' && mins >= x.open && mins < x.close;
        const hhmm = z ? `${String(z.h).padStart(2, '0')}:${String(z.m).padStart(2, '0')}` : '--:--';
        return (
          <div key={x.name} className="hx-chip" title={`${x.ex} regular hours (holidays not tracked)`}>
            <i className={open ? 'hx-pulse' : ''} style={{
              width: 6, height: 6, borderRadius: '50%', background: open ? G : '#27403a', display: 'inline-block',
            }} />
            <b>{x.name}</b>
            <span style={{ color: DIM }}>{x.ex}</span>
            <em>{hhmm}</em>
            <span style={{ color: open ? G : DIM2, fontWeight: 700 }}>{open ? 'OPEN' : 'CLOSED'}</span>
          </div>
        );
      })}
    </div>
  );
};

// ── live clock (isolated so the page doesn't re-render every second) ─────────
const LiveClock = ({ align }) => {
  const [now, setNow] = useState(() => new Date());
  const t0 = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const up  = Math.floor((now.getTime() - t0.current) / 1000);
  const hms = s => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map(x => String(x).padStart(2, '0')).join(':');
  const off = -now.getTimezoneOffset();
  const ao  = Math.abs(off);
  const tz  = `UTC${off >= 0 ? '+' : '-'}${String(Math.floor(ao / 60)).padStart(2, '0')}:${String(ao % 60).padStart(2, '0')}`;
  return (
    <div className="hx-m" style={{ textAlign: align }}>
      <div style={{
        fontSize: 24, fontWeight: 800, color: G, letterSpacing: '.04em', fontVariantNumeric: 'tabular-nums',
        textShadow: '0 0 16px rgba(0,255,156,.55)',
      }}>
        {now.toLocaleTimeString('en-GB')}
      </div>
      <div style={{ fontSize: 9.5, color: DIM, letterSpacing: '.08em', marginTop: 3 }}>
        {dayjs(now).format('ddd DD MMM YYYY').toUpperCase()} · {tz}
      </div>
      <div style={{ fontSize: 9, color: DIM2, letterSpacing: '.1em', marginTop: 2 }}>UPTIME {hms(up)}</div>
    </div>
  );
};

// ── matrix rain ───────────────────────────────────────────────────────────────
const MatrixRain = () => {
  const ref = useRef(null);
  useEffect(() => {
    if (REDUCED) return undefined;
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx   = canvas.getContext('2d');
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789$₹€%#<>{}[]/+=*';
    const size  = 14;
    let cols = 0, drops = [], w = 0, h = 0, raf = 0, last = 0;

    const resize = () => {
      w = canvas.width  = canvas.clientWidth  || window.innerWidth;
      h = canvas.height = canvas.clientHeight || window.innerHeight;
      cols  = Math.floor(w / size);
      drops = Array.from({ length: cols }, () => Math.random() * -50);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = t => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || t - last < 60) return;
      last = t;
      ctx.fillStyle = 'rgba(4,8,10,0.12)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${size}px monospace`;
      for (let i = 0; i < cols; i++) {
        const y = drops[i] * size;
        if (y > 0) {
          ctx.fillStyle = Math.random() > 0.975 ? '#c9ffe9' : '#00ff9c';
          ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * size, y);
        }
        if (y > h && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 1;
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
};

// ── boot sequence (once per browser session) ─────────────────────────────────
const BOOT_LINES = [
  'initializing journal kernel',
  'mounting trades.db',
  'verifying session token',
  'syncing exchange clocks',
  'compiling analytics engine',
];
const BootScreen = ({ onDone }) => {
  const [n, setN]     = useState(0);
  const [out, setOut] = useState(false);
  const cb = useRef(onDone);
  cb.current = onDone;

  useEffect(() => {
    const id = setInterval(() => setN(x => x + 1), 200);
    const key = () => cb.current();
    window.addEventListener('keydown', key);
    return () => { clearInterval(id); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => {
    if (n === BOOT_LINES.length + 2) setOut(true);
    if (n === BOOT_LINES.length + 4) cb.current();
  }, [n]);

  return (
    <div className="hx-boot hx-m" style={{ opacity: out ? 0 : 1, pointerEvents: out ? 'none' : 'auto' }} onClick={() => cb.current()}>
      <div style={{ width: 'min(520px, 90%)' }}>
        <div style={{ color: '#e8fff6', fontWeight: 800, letterSpacing: '.2em', fontSize: 13, marginBottom: 14 }}>
          TRADE_JOURNAL // BOOT v2
        </div>
        {BOOT_LINES.slice(0, Math.min(n, BOOT_LINES.length)).map(l => (
          <div className="hx-bl" key={l}>
            <span style={{ color: DIM }}>&gt;</span><span>{l}</span><i /><b style={{ color: G }}>[ OK ]</b>
          </div>
        ))}
        {n > BOOT_LINES.length && (
          <div style={{ marginTop: 16, color: G, fontWeight: 800, letterSpacing: '.3em', fontSize: 15, textShadow: '0 0 16px #00ff9c' }}>
            ACCESS GRANTED<span className="hx-cur" />
          </div>
        )}
        <div style={{ marginTop: 22, fontSize: 9, color: DIM2, letterSpacing: '.1em' }}>CLICK OR PRESS ANY KEY TO SKIP</div>
      </div>
    </div>
  );
};
// ── data-loading screen (shown while trades are fetching) ────────────────────
const LOAD_LINES = [
  'mounting trades.db',
  'syncing exchange clocks',
  'computing equity curve',
  'building activity matrix',
  'compiling analytics engine',
];
const DashboardLoader = () => {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN(x => (x < LOAD_LINES.length + 1 ? x + 1 : x)), 380);
    return () => clearInterval(id);
  }, []);
  const shown   = Math.min(n, LOAD_LINES.length);
  const allDone = n > LOAD_LINES.length;
  const pct     = allDone ? 96 : Math.round((Math.max(0, n - 1) / LOAD_LINES.length) * 92) + 4;

  return (
    <div className="hx-root hx-m hx-load">
      <style>{CSS}</style>
      <div className="hx-load-fx" aria-hidden="true">
        <MatrixRain />
        {!REDUCED && <div className="hx-sweep" />}
      </div>
      <div className="hx-scan" aria-hidden="true" />
      <div style={{ position: 'relative', zIndex: 2, width: 'min(520px, 90%)' }}>
        <div style={{ fontSize: 10.5, color: DIM, letterSpacing: '.04em', marginBottom: 10 }}>
          <span style={{ color: G }}>trader@journal</span>:<span style={{ color: C }}>~</span>$ ./dashboard --load
        </div>
        <div className="hx-glitch" data-text="DASHBOARD"
          style={{ fontSize: 26, fontWeight: 800, letterSpacing: '.14em', marginBottom: 18 }}>
          DASHBOARD
        </div>

        {LOAD_LINES.slice(0, shown).map((l, i) => {
          const ok = i < n - 1 || allDone;
          return (
            <div className="hx-ll" key={l}>
              <span style={{ color: DIM }}>&gt;</span><span>{l}</span><i />
              <b style={{ color: ok ? G : C }}>{ok ? '[ OK ]' : '[ .. ]'}</b>
            </div>
          );
        })}

        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: DIM, letterSpacing: '.1em', marginBottom: 6 }}>
            <span>LOADING_MARKET_DATA</span>
            <span style={{ color: G, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
          </div>
          <div className="hx-track"><div className="hx-fill" style={{ width: `${pct}%` }} /></div>
        </div>

        <div style={{ marginTop: 16, color: G, fontWeight: 800, letterSpacing: '.28em', fontSize: 12, textShadow: '0 0 14px #00ff9c' }}>
          {allDone ? 'AWAITING SERVER RESPONSE' : 'ACCESSING JOURNAL'}<span className="hx-cur" />
        </div>
      </div>
    </div>
  );
};
// ══════════════════════════════════════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
const Dashboard = () => {
  const { trades, loading }     = useTrades();
  const { account }             = useAccount();
  const { isMobile, isStacked } = useBreakpoint();

  const [boot, setBoot] = useState(() => {
    try { return !REDUCED && !sessionStorage.getItem('hx_boot'); } catch { return false; }
  });
  const finishBoot = () => {
    try { sessionStorage.setItem('hx_boot', '1'); } catch { /* ignore */ }
    setBoot(false);
  };

  const list = trades || [];
  const A    = useMemo(() => computeAnalytics(list), [list]);

 if (loading) return <DashboardLoader />; 

  // ── derived ────────────────────────────────────────────────────────────
  const hour      = new Date().getHours();
  const greeting  = hour < 12 ? 'good morning' : hour < 17 ? 'good afternoon' : 'good evening';
  const user      = typeof account?.name === 'string' && account.name.trim()
    ? account.name.trim().toLowerCase().replace(/\s+/g, '_') : 'trader';
  const todayKey  = dayjs().format('YYYY-MM-DD');
  const today     = A.dayMap[todayKey];
  const todayPnl  = today ? today.pnl : 0;
  const eqColor   = pColor(A.net);
  const heatWeeks = isMobile ? 14 : 26;
  const pfColor   = A.n === 0 ? DIM : A.profitFactor >= 1.5 ? G : A.profitFactor >= 1 ? C : R;

  const diag = [
    ['TOTAL_TRADES',   A.n, TXT],
    ['WIN / LOSS',     `${A.wins.length} / ${A.losses.length}`, TXT],
    ['GROSS_PROFIT',   sgn(A.grossProfit), G],
    ['GROSS_LOSS',     neg(A.grossLoss), R],
    ['AVG_WIN',        sgn(A.avgWin), G],
    ['AVG_LOSS',       neg(A.avgLoss), R],
    ['PAYOFF_RATIO',   A.payoff ? A.payoff.toFixed(2) : '—', C],
    ['PROFIT_FACTOR',  A.n ? pfText(A.profitFactor) : '—', pfColor],
    ['LARGEST_WIN',    sgn(A.largestWin), G],
    ['LARGEST_LOSS',   neg(A.largestLoss), R],
    ['MAX_WIN_STREAK', A.maxW, G],
    ['MAX_LOSS_STREAK', A.maxL, R],
    ['BEST_DAY',       A.bestDay == null ? '—' : sgn(A.bestDay), G],
    ['WORST_DAY',      A.worstDay == null ? '—' : formatCurrency(A.worstDay), R],
    ...(A.rCount
      ? [
          ['TOTAL_R', `${A.totalR >= 0 ? '+' : ''}${A.totalR.toFixed(2)}R`, pColor(A.totalR)],
          ['AVG_R',   `${A.avgR >= 0 ? '+' : ''}${A.avgR.toFixed(2)}R`, pColor(A.avgR)],
        ]
      : []),
  ];

  return (
    <div className="hx-root">
      <style>{CSS}</style>

      {/* background effects */}
      <div className="hx-fx" aria-hidden="true">
        <MatrixRain />
        {!REDUCED && <div className="hx-sweep" />}
      </div>
      <div className="hx-scan" aria-hidden="true" />
      {boot && <BootScreen onDone={finishBoot} />}

      <div className="hx-content" style={{ padding: isMobile ? '14px 12px 24px' : '22px 24px 28px' }}>

        {/* ── HEADER ───────────────────────────────────────────────────── */}
        <div className="hx-m" style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          flexWrap: 'wrap', gap: 14, marginBottom: 14,
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10.5, color: DIM, letterSpacing: '.04em', marginBottom: 8 }}>
              <span style={{ color: G }}>{user}@journal</span>:<span style={{ color: C }}>~</span>$ ./dashboard --live
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1
                className="hx-glitch"
                data-text="DASHBOARD"
                style={{ margin: 0, fontSize: isMobile ? 24 : 30, fontWeight: 800, letterSpacing: '.1em' }}
              >
                DASHBOARD
              </h1>
              <span className="hx-cur" style={{ height: isMobile ? 22 : 28, width: 12 }} />
              {A.streak !== 0 && (
                <span style={{
                  fontSize: 9.5, fontWeight: 800, letterSpacing: '.08em', padding: '3px 9px', borderRadius: 3,
                  color: A.streak > 0 ? G : R,
                  background: A.streak > 0 ? 'rgba(0,255,156,.08)' : 'rgba(255,59,92,.08)',
                  border: `1px solid ${A.streak > 0 ? 'rgba(0,255,156,.3)' : 'rgba(255,59,92,.3)'}`,
                }}>
                  {A.streak > 0 ? `🔥 ${A.streak}-WIN STREAK` : `❄️ ${Math.abs(A.streak)}-LOSS STREAK`}
                </span>
              )}
            </div>
            <div style={{ fontSize: 10.5, color: DIM, marginTop: 8 }}>
              &gt; {greeting}, {user}. <span style={{ color: TXT }}>{A.n}</span> trades indexed
              <span style={{ color: DIM2 }}> // {A.dayKeys.length} sessions logged</span>
            </div>
          </div>
          <LiveClock align={isMobile ? 'left' : 'right'} />
        </div>

        <div style={{ marginBottom: 12 }}><SessionBar /></div>
        <div style={{ marginBottom: 14 }}><Ticker items={A.tape} /></div>

        {/* ── KPI STRIP ────────────────────────────────────────────────── */}
        <div style={{
          display: 'grid', gap: 10, marginBottom: 14,
          gridTemplateColumns: `repeat(auto-fit, minmax(${isMobile ? 140 : 150}px, 1fr))`,
        }}>
          <Kpi label="TODAY_PNL" color={pColor(todayPnl)} delay={0}
            icon={todayPnl >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
            sub={`${today ? today.count : 0} trade${today && today.count === 1 ? '' : 's'} today`}>
            <CountUp value={todayPnl} format={sgn} />
          </Kpi>
          <Kpi label="NET_PNL" color={pColor(A.net)} delay={60} sub={`Σ ${A.n} trades`}>
            <CountUp value={A.net} format={sgn} />
          </Kpi>
          <Kpi label="WIN_RATE" color="#a78bfa" delay={120} icon={<Target size={15} />}
            sub={`${A.wins.length}W / ${A.losses.length}L`}>
            <CountUp value={A.winRate} format={v => `${v.toFixed(1)}%`} />
          </Kpi>
          <Kpi label="PROFIT_FACTOR" color={pfColor} delay={180} icon={<Gauge size={15} />}
            sub={`GP ${compact(A.grossProfit)} / GL ${compact(-A.grossLoss)}`}>
            <CountUp value={A.profitFactor} format={pfText} />
          </Kpi>
          <Kpi label="EXPECTANCY" color={pColor(A.expectancy)} delay={240} icon={<Zap size={15} />}
            sub={A.avgR != null ? `avg ${A.avgR >= 0 ? '+' : ''}${A.avgR.toFixed(2)}R / trade` : 'per trade'}>
            <CountUp value={A.expectancy} format={sgn} />
          </Kpi>
          <Kpi label="MAX_DRAWDOWN" color={A.maxDD < 0 ? R : DIM} delay={300} icon={<ShieldAlert size={15} />}
            sub="peak-to-trough">
            <CountUp value={A.maxDD} format={v => formatCurrency(v)} />
          </Kpi>
        </div>

        {/* ── MAIN GRID: calendar + widgets ───────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: isStacked ? 'column' : 'row', gap: 14, marginBottom: 14 }}>
          <Frame style={{ flex: isStacked ? 'none' : '1 1 0%', minWidth: 0, display: isStacked ? 'block' : 'flex' }}>
            <CalendarView trades={list} />
          </Frame>
          <Frame style={{
            width: isStacked ? '100%' : 220, flexShrink: 0,
            display: 'flex', flexDirection: 'column', gap: 10,
          }}>
            <StatsWidgets trades={list} />
            <ZellaScore trades={list} />
          </Frame>
        </div>

        {/* ── EQUITY + TRADE LOG ──────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: isStacked ? 'column' : 'row', gap: 14, marginBottom: 14 }}>
          <TermPanel title="EQUITY_CURVE" tag="CUMULATIVE P&L" style={{ flex: isStacked ? 'none' : '1 1 0%' }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
              flexWrap: 'wrap', gap: 12, marginBottom: 12,
            }}>
              <div>
                <div className="hx-lbl" style={{ marginBottom: 5 }}>NET_PNL</div>
                <div className="hx-big" style={{ color: eqColor, textShadow: `0 0 20px ${eqColor}66` }}>
                  <CountUp value={A.net} format={sgn} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 20 }}>
                <Mini label="PEAK" value={sgn(A.peak)} color={G} />
                <Mini label="MAX_DD" value={formatCurrency(A.maxDD)} color={A.maxDD < 0 ? R : DIM} />
                <Mini label="DAYS" value={A.dayKeys.length} color={C} />
              </div>
            </div>

            {A.equity.length > 1 ? (
              <>
                <div style={{ filter: `drop-shadow(0 0 6px ${eqColor}88)` }}>
                  <ResponsiveContainer width="100%" height={isMobile ? 150 : 170}>
                    <AreaChart data={A.equity} syncId="hx-eq" margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="hxEq" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%"   stopColor={eqColor} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={eqColor} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false}
                        interval="preserveStartEnd" minTickGap={28} />
                      <YAxis hide domain={['auto', 'auto']} />
                      <ReferenceLine y={0} stroke="rgba(201,255,233,0.2)" strokeDasharray="3 3" />
                      <Tooltip content={<EquityTip />} cursor={{ stroke: 'rgba(0,255,156,.35)', strokeDasharray: '3 3' }} />
                      <Area type="monotone" dataKey="equity" stroke={eqColor} strokeWidth={2}
                        fill="url(#hxEq)" dot={false}
                        activeDot={{ r: 4, fill: eqColor, stroke: '#04080a', strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="hx-lbl" style={{ margin: '10px 0 2px' }}>// UNDERWATER — DRAWDOWN FROM PEAK</div>
                <ResponsiveContainer width="100%" height={64}>
                  <AreaChart data={A.equity} syncId="hx-eq" margin={{ top: 2, right: 4, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="hxDd" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stopColor={R} stopOpacity={0.02} />
                        <stop offset="100%" stopColor={R} stopOpacity={0.4} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" hide />
                    <YAxis hide domain={[A.maxDD < 0 ? A.maxDD * 1.15 : -1, 0]} />
                    <Tooltip content={() => null} cursor={{ stroke: 'rgba(0,255,156,.35)', strokeDasharray: '3 3' }} />
                    <Area type="monotone" dataKey="dd" stroke={R} strokeWidth={1.5} fill="url(#hxDd)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            ) : (
              <Empty text="AWAITING FIRST TRADE" />
            )}
          </TermPanel>

          <TermPanel title="TRADE_LOG" tag="tail -f" style={{ width: isStacked ? '100%' : 370, flexShrink: 0 }}>
            {A.recent.length === 0 ? (
              <Empty text="NO TRADES RECORDED" />
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {A.recent.map((t, i) => {
                    const p    = pnlNum(t);
                    const c    = pColor(p);
                    const side = sideOf(t);
                    return (
                      <div key={t._id || i} className="hx-feed" style={{ animationDelay: `${i * 45}ms` }}>
                        <span style={{ color: c, fontWeight: 800 }}>{p >= 0 ? '✔' : '✘'}</span>
                        <span style={{ color: DIM, fontSize: 10 }}>{dayjs(t.date).format('MM/DD')}</span>
                        <b style={{ color: TXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.symbol || '—'}
                        </b>
                        {side && (
                          <span className="hx-side" style={{
                            color: isLongSide(side) ? G : R,
                            borderColor: isLongSide(side) ? 'rgba(0,255,156,.35)' : 'rgba(255,59,92,.35)',
                          }}>{side}</span>
                        )}
                        <span style={{ marginLeft: 'auto', color: c, fontWeight: 800, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          {sgn(p)}
                        </span>
                        <span style={{ minWidth: 48, textAlign: 'right', color: c, opacity: 0.55, fontSize: 10, fontVariantNumeric: 'tabular-nums' }}>
                          {t.r != null && Number.isFinite(Number(t.r))
                            ? `${Number(t.r) >= 0 ? '+' : ''}${Number(t.r).toFixed(2)}R` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 9, color: DIM2, marginTop: 10, letterSpacing: '.06em' }}>
                  -- showing last {A.recent.length} of {A.n} entries --<span className="hx-cur" style={{ height: 9, width: 6 }} />
                </div>
              </>
            )}
          </TermPanel>
        </div>

        {/* ── ANALYTICS PANELS ────────────────────────────────────────── */}
        <div style={{
          display: 'grid', gap: 14, marginBottom: 14,
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(280px, 1fr))',
        }}>
          <TermPanel title="PNL_DISTRIBUTION" tag="HISTOGRAM">
            {A.dist.length === 0 ? <Empty text="NEED 2+ TRADES" /> : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={A.dist} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={3}>
                  <CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="idx" tick={axisTick} axisLine={false} tickLine={false}
                    tickFormatter={i => A.dist[i]?.label ?? ''} interval="preserveStartEnd" minTickGap={18} />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip content={<DistTip />} cursor={{ fill: 'rgba(0,255,156,.05)' }} />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {A.dist.map(d => <Cell key={d.idx} fill={pColor(d.mid)} fillOpacity={0.85} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </TermPanel>

          <TermPanel title="WEEKDAY_EDGE" tag="NET BY DAY">
            {A.n === 0 ? <Empty text="NO DATA" /> : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={A.weekday} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <ReferenceLine y={0} stroke="rgba(201,255,233,0.2)" />
                  <Tooltip content={<WeekdayTip />} cursor={{ fill: 'rgba(0,255,156,.05)' }} />
                  <Bar dataKey="pnl" radius={[2, 2, 0, 0]} maxBarSize={34}>
                    {A.weekday.map(d => <Cell key={d.day} fill={pColor(d.pnl)} fillOpacity={d.count ? 0.85 : 0.2} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </TermPanel>

          <TermPanel title="SYMBOL_RANKING" tag="TOP 6">
            <BarList rows={A.bySymbol} empty="NO SYMBOLS" />
          </TermPanel>

          {A.bySession.length > 0 && (
            <TermPanel title="SESSION_PERF" tag="BY SESSION">
              <BarList rows={A.bySession} empty="NO SESSIONS" />
            </TermPanel>
          )}
        </div>

        {/* ── HEATMAP + DIAGNOSTICS ───────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: isStacked ? 'column' : 'row', gap: 14, marginBottom: 14 }}>
          <TermPanel title="ACTIVITY_MATRIX" tag={`${heatWeeks}W`} style={{ flex: isStacked ? 'none' : '1.2 1 0%' }}>
            <Heatmap dayMap={A.dayMap} weeks={heatWeeks} />
          </TermPanel>

          <TermPanel title="SYSTEM_DIAGNOSTICS" tag="RISK" style={{ flex: isStacked ? 'none' : '1 1 0%' }}>
            <div style={{
              display: 'grid', columnGap: 26,
              gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            }}>
              {diag.map(([k, v, color]) => (
                <div key={k} className="hx-diag">
                  <span>{k}</span><i /><b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>
          </TermPanel>
        </div>

        {/* ── STATUS BAR ──────────────────────────────────────────────── */}
        <div className="hx-status hx-m">
          <span style={{ color: G }}>● ONLINE</span>
          <span>TRADES:{A.n}</span>
          <span>NET:{sgn(A.net)}</span>
          <span>WR:{A.winRate.toFixed(1)}%</span>
          <span>PF:{A.n ? pfText(A.profitFactor) : '—'}</span>
          <span>MAX_DD:{formatCurrency(A.maxDD)}</span>
          <span style={{ marginLeft: 'auto', color: DIM2 }}>HX//v2 · {dayjs().format('YYYY-MM-DD')}</span>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;