/**
 * Reports.jsx — Elite Trading Analytics Dashboard  [HACKER THEME]
 * Features: Animated stats, Performance Score Gauge, 52-week P&L Heatmap,
 * Sharpe/Sortino/VaR/Kelly, Edge Lab, Discipline Lab, Mindset Link, Risk Lab
 * (R-multiples, Monte Carlo, position size), Training (What-If, Drills, Blind
 * Replay, Quiz), Weekly/Monthly Review, Coach, Metric Guide, Trade Log.
 */

import { useTrades } from '../hooks/useTrades';
import { formatCurrency } from '../utils/helpers';
import api from '../services/api';
import { MISTAKE_KEYS, TAG_META } from '../components/Trades/tagOptions';
import { useState, useMemo, useEffect, useRef, createContext, useContext } from 'react';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ReferenceLine, Cell, ComposedChart,
} from 'recharts';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
dayjs.extend(isoWeek);

/* ═══════════════════════════════════════════════════
   DESIGN TOKENS — hacker terminal (matches Dashboard / Notebook)
   NOTE: colour tokens stay 6-digit hex because the code appends
   alpha suffixes like T.green+'40'.
═══════════════════════════════════════════════════ */
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";
const T = {
  bg:       '#04080a',
  surface:  '#060d0c',
  card:     '#08120f',
  border:   '#10302a',
  hover:    '#0c1f1a',
  accent:   '#00ff9c',
  accentDim:'rgba(0,255,156,0.10)',
  green:    '#00ff9c',
  greenDim: 'rgba(0,255,156,0.10)',
  red:      '#ff3b5c',
  redDim:   'rgba(255,59,92,0.10)',
  yellow:   '#fbbf24',
  blue:     '#22d3ee',
  text:     '#c9ffe9',
  sub:      '#7fbfa5',
  muted:    '#4b7a69',
  dim2:     '#2b4a3f',
  mono:     MONO,
  sans:     MONO,
};

const REDUCED =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═══════════════════════════════════════════════════
   INJECT FONTS + GLOBAL STYLES ONCE
═══════════════════════════════════════════════════ */
if (typeof document !== 'undefined') {
  if (!document.getElementById('__rpt_fonts_hx__')) {
    const l = document.createElement('link');
    l.id = '__rpt_fonts_hx__'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700;800&display=swap';
    document.head.appendChild(l);
  }
  if (!document.getElementById('__rpt_styles_hx__')) {
    const s = document.createElement('style');
    s.id = '__rpt_styles_hx__';
    s.textContent = `
      @keyframes rptFadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
      @keyframes rptBlink  { 50%{opacity:0} }
      @keyframes rptSweep  { to{transform:translateY(calc(100vh + 140px))} }
      @keyframes rptStripe { from{background-position:0 0} to{background-position:28px 0} }
      @keyframes rptG1{0%,90%,100%{opacity:0;transform:none}91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)}94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)}97%{opacity:0}}
      @keyframes rptG2{0%,91%,100%{opacity:0;transform:none}92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)}95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)}98%{opacity:0}}
      .rpt-fade { animation: rptFadeUp .4s cubic-bezier(.16,1,.3,1) both; }
      .rpt-hover-row:hover { background: rgba(0,255,156,0.06) !important; }
      .rpt-btn:hover { box-shadow: 0 0 14px rgba(0,255,156,.2); transform:translateY(-1px); }
      .rpt-root div { min-width: 0; }
      .rpt-root *{box-sizing:border-box}
      .rpt-root{
        position:relative;min-height:100vh;color:${T.text};font-family:${MONO};
        background:
          radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
          radial-gradient(700px 420px at 100% 0%,rgba(34,211,238,.06),transparent 60%),
          linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
          linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
          #04080a;
        background-size:auto,auto,40px 40px,40px 40px,auto;
        overflow-x:hidden;overflow-x:clip;
      }
      .rpt-content{position:relative;z-index:1}
      .rpt-fx{position:fixed;inset:0;z-index:0;pointer-events:none}
      .rpt-fx canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.07}
      .rpt-scan{position:fixed;inset:0;pointer-events:none;z-index:50;
        background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px)}
      .rpt-cur{display:inline-block;width:.5em;height:.95em;background:${T.green};margin-left:6px;vertical-align:-.1em;
        animation:rptBlink 1s steps(1) infinite;box-shadow:0 0 8px ${T.green}}
      .rpt-glitch{position:relative;display:inline-block;color:#e8fff6;text-shadow:0 0 14px rgba(0,255,156,.55)}
      .rpt-glitch::before,.rpt-glitch::after{content:attr(data-text);position:absolute;left:0;top:0;opacity:0;pointer-events:none}
      .rpt-glitch::before{color:${T.blue};animation:rptG1 6s infinite steps(1)}
      .rpt-glitch::after{color:${T.red};animation:rptG2 6s infinite steps(1)}
      .rpt-card{position:relative}
      .rpt-c{position:absolute;width:9px;height:9px;border:0 solid ${T.green};pointer-events:none}
      .rpt-c.tl{top:-1px;left:-1px;border-top-width:2px;border-left-width:2px}
      .rpt-c.tr{top:-1px;right:-1px;border-top-width:2px;border-right-width:2px}
      .rpt-c.bl{bottom:-1px;left:-1px;border-bottom-width:2px;border-left-width:2px}
      .rpt-c.br{bottom:-1px;right:-1px;border-bottom-width:2px;border-right-width:2px}
      .rpt-root input,.rpt-root textarea{caret-color:${T.green}}
      .rpt-root ::placeholder{color:${T.dim2}}
      .rpt-root ::selection{background:rgba(0,255,156,.25);color:#fff}
      .rpt-load{position:relative;min-height:100vh;width:100%;display:flex;align-items:center;justify-content:center;
        overflow:hidden;color:${T.text};font-family:${MONO};
        background:
          radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
          linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
          linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
          #030606;
        background-size:auto,40px 40px,40px 40px,auto}
      .rpt-load canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.1}
      .rpt-load-sweep{position:absolute;top:-140px;left:0;right:0;height:140px;pointer-events:none;
        background:linear-gradient(to bottom,transparent,rgba(0,255,156,.06),transparent);animation:rptSweep 6s linear infinite}
      .rpt-load-line{display:flex;gap:8px;font-size:12px;color:#7fffc8;margin:6px 0;align-items:baseline;animation:rptFadeUp .3s ease both}
      .rpt-load-line i{flex:1;border-bottom:1px dotted rgba(0,255,156,.3)}
      .rpt-load-track{height:6px;border:1px solid rgba(0,255,156,.3);background:rgba(0,255,156,.04);border-radius:1px;overflow:hidden}
      .rpt-load-fill{height:100%;background:repeating-linear-gradient(90deg,${T.green} 0 10px,rgba(0,255,156,.55) 10px 14px);
        box-shadow:0 0 10px ${T.green};transition:width .35s ease;animation:rptStripe .6s linear infinite}
      ::-webkit-scrollbar{width:4px;height:4px}
      ::-webkit-scrollbar-track{background:transparent}
      ::-webkit-scrollbar-thumb{background:rgba(0,255,156,.25);border-radius:2px}
      @media (prefers-reduced-motion:reduce){.rpt-root *,.rpt-load *{animation:none!important}}
    `;
    document.head.appendChild(s);
  }
}

/* ═══════════════════════════════════════════════════
   MATRIX RAIN + HACKER LOADER
═══════════════════════════════════════════════════ */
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

const LOAD_LINES = [
  'mounting trades.db',
  'computing equity curve',
  'calculating sharpe / sortino / var',
  'indexing edge matrix',
  'seeding monte carlo engine',
];

const ReportsLoader = () => {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN(x => (x < LOAD_LINES.length + 1 ? x + 1 : x)), 380);
    return () => clearInterval(id);
  }, []);
  const shown   = Math.min(n, LOAD_LINES.length);
  const allDone = n > LOAD_LINES.length;
  const pct     = allDone ? 96 : Math.round((Math.max(0, n - 1) / LOAD_LINES.length) * 92) + 4;
  return (
    <div className="rpt-load">
      <MatrixRain />
      {!REDUCED && <div className="rpt-load-sweep" />}
      <div className="rpt-scan" />
      <div style={{ position:'relative', zIndex:2, width:'min(520px, 90%)' }}>
        <div style={{ fontSize:10.5, color:T.muted, letterSpacing:'.04em', marginBottom:10 }}>
          <span style={{ color:T.green }}>trader@journal</span>:<span style={{ color:T.blue }}>~</span>$ ./reports --analyze
        </div>
        <div className="rpt-glitch" data-text="ANALYTICS" style={{ fontSize:26, fontWeight:800, letterSpacing:'.14em', marginBottom:18 }}>
          ANALYTICS
        </div>
        {LOAD_LINES.slice(0, shown).map((l, i) => {
          const ok = i < n - 1 || allDone;
          return (
            <div className="rpt-load-line" key={l}>
              <span style={{ color:T.muted }}>&gt;</span><span>{l}</span><i />
              <b style={{ color: ok ? T.green : T.blue }}>{ok ? '[ OK ]' : '[ .. ]'}</b>
            </div>
          );
        })}
        <div style={{ marginTop:18 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:9.5, color:T.muted, letterSpacing:'.1em', marginBottom:6 }}>
            <span>CRUNCHING_NUMBERS</span>
            <span style={{ color:T.green, fontVariantNumeric:'tabular-nums' }}>{pct}%</span>
          </div>
          <div className="rpt-load-track"><div className="rpt-load-fill" style={{ width:`${pct}%` }} /></div>
        </div>
        <div style={{ marginTop:16, color:T.green, fontWeight:800, letterSpacing:'.28em', fontSize:12, textShadow:'0 0 14px #00ff9c' }}>
          {allDone ? 'AWAITING SERVER RESPONSE' : 'ACCESSING REPORTS'}<span className="rpt-cur" />
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════
   STAT HELPERS
═══════════════════════════════════════════════════ */
const fix2 = n => +n.toFixed(2);
const pct  = (a, b) => b ? +((a / b) * 100).toFixed(1) : 0;

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
}
const calcSharpe  = d => { if (d.length < 5) return 0; const m = d.reduce((a,b)=>a+b,0)/d.length; const s=stdDev(d); return s?fix2((m/s)*Math.sqrt(252)):0; };
const calcSortino = d => { if (d.length < 5) return 0; const m = d.reduce((a,b)=>a+b,0)/d.length; const dn=d.filter(r=>r<0); if(!dn.length) return 9.99; const ds=Math.sqrt(dn.reduce((s,r)=>s+r*r,0)/dn.length); return ds?fix2((m/ds)*Math.sqrt(252)):0; };
const calcVaR     = (d, c=.95) => { if(!d.length) return 0; const s=[...d].sort((a,b)=>a-b); return fix2(Math.abs(s[Math.floor((1-c)*s.length)]||0)); };
const scoreOf = (wr,pf,sh,rr,cons) => {
  const n=(v,lo,hi)=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  return Math.round(n(wr,30,75)*30+n(Math.min(typeof pf==='number'?pf:5,5),.8,3)*25+n(sh,-1,3)*20+n(rr,.5,3)*15+n(cons,0,1)*10);
};

const RANGE_OPTS = ['All','1W','1M','3M','6M','YTD'];
function applyRange(trades, r) {
  if (r==='All') return trades;
  const n = dayjs();
  const map={'1W':[7,'day'],'1M':[1,'month'],'3M':[3,'month'],'6M':[6,'month']};
  const from = r==='YTD' ? n.startOf('year') : n.subtract(...map[r]);
  const key = from.format('YYYY-MM-DD');
  return trades.filter(t=>String(t.date||'').slice(0,10)>=key);
}

/* ═══════════════════════════════════════════════════
   CURRENCY — options are logged in ₹, everything else in $.
   The two are never added together.
═══════════════════════════════════════════════════ */
const INR_SYMBOLS = ['NIFTY','BANKNIFTY','SENSEX'];
const currencyOf = t => (t.optionType || INR_SYMBOLS.includes(t.symbol)) ? 'INR' : 'USD';
const makeMoney = cur => v => cur === 'INR'
  ? `${v < 0 ? '-' : ''}₹${Math.abs(v || 0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}`
  : formatCurrency(v || 0);
const MoneyCtx = createContext(makeMoney('USD'));
const useMoney = () => useContext(MoneyCtx);

/* ═══════════════════════════════════════════════════
   TRADE ANALYTICS
═══════════════════════════════════════════════════ */
const dayKey  = t => String(t.date || '').slice(0,10);
const sum     = a => a.reduce((s,x)=>s+x,0);
const mean    = a => a.length ? sum(a)/a.length : 0;
const rOf     = t => Number(t.riskAmount) > 0 ? t.pnl / Number(t.riskAmount) : null;
const fmtR    = v => v === null || v === undefined ? '—' : `${v>0?'+':''}${v.toFixed(2)}R`;
const tagsOf  = t => [...new Set([...(t.tags||[]), ...(t.mistakes||[])])];
const mistakesOf = t => tagsOf(t).filter(k => MISTAKE_KEYS.includes(k));
const toneFor = v => v > 0 ? T.green : v < 0 ? T.red : T.sub;

const chronological = list => [...list].sort((a,b) =>
  dayKey(a).localeCompare(dayKey(b)) || String(a.createdAt||'').localeCompare(String(b.createdAt||'')));

function summarize(list) {
  const wins = list.filter(t=>t.pnl>0), losses = list.filter(t=>t.pnl<0);
  const net = sum(list.map(t=>t.pnl));
  const gp = sum(wins.map(t=>t.pnl)), gl = Math.abs(sum(losses.map(t=>t.pnl)));
  const rs = list.map(rOf).filter(v=>v!==null);
  let cum=0, peak=0, dd=0;
  chronological(list).forEach(t=>{ cum+=t.pnl; peak=Math.max(peak,cum); dd=Math.max(dd,peak-cum); });
  return {
    n:list.length, wins:wins.length, losses:losses.length, net:fix2(net),
    wr:pct(wins.length,list.length), exp:list.length?fix2(net/list.length):0,
    pf:gl?fix2(gp/gl):(gp?99:0), avgR:rs.length?fix2(mean(rs)):null, rCount:rs.length, dd:fix2(dd),
  };
}

function groupBy(list, keyFn) {
  const m = new Map();
  list.forEach(t => {
    [].concat(keyFn(t)).forEach(k => {
      if (k === null || k === undefined || k === '') return;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(t);
    });
  });
  return [...m.entries()].map(([key, items]) => ({ key, items, ...summarize(items) })).sort((a,b)=>b.net-a.net);
}

/* 95% Wilson interval: how much the win rate could really be, given the sample size */
function wilson(wins, n) {
  if (!n) return [0,0];
  const z=1.96, p=wins/n, d=1+z*z/n;
  const c=(p+z*z/(2*n))/d, h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return [Math.round(Math.max(0,c-h)*100), Math.round(Math.min(1,c+h)*100)];
}
const confidence = n => n >= 30 ? {l:'Solid sample',c:T.green} : n >= 10 ? {l:'Early read',c:T.yellow} : {l:'Too few',c:T.muted};

const DIMENSIONS = {
  Strategy:  t => t.strategy || 'Not set',
  Session:   t => t.session || 'Not set',
  Timeframe: t => t.timeframe || 'Not set',
  Symbol:    t => t.symbol,
  Direction: t => t.optionType || t.side,
  Weekday:   t => dayjs(dayKey(t)).format('dddd'),
  Market:    t => t.tradeType || 'Not set',
  Rules:     t => t.followedRules === true ? 'Followed' : t.followedRules === false ? 'Broke' : 'Not set',
  Tag:       t => tagsOf(t),
};

/* Annotates each trade with its position inside the day and what happened just before it */
function withContext(list) {
  const state = {};
  return chronological(list).map(t => {
    const k = dayKey(t);
    const s = state[k] || (state[k] = { n:0, losses:0, last:null });
    const out = { t, num:s.n+1, lossesBefore:s.losses, prev:s.last };
    s.n++; if (t.pnl<0) s.losses++; s.last = t;
    return out;
  });
}

/* Rule filters shared by the What-If lab and Drills */
function applyRules(list, r) {
  return withContext(list).filter(({t,num,lossesBefore}) => {
    if (r.maxPerDay && num > r.maxPerDay) return false;
    if (r.stopAfter && lossesBefore >= r.stopAfter) return false;
    if (r.rulesOnly && t.followedRules !== true) return false;
    if (r.minRR && !(Number(t.rr) >= r.minRR)) return false;
    if (r.mistakes?.some(m => mistakesOf(t).includes(m))) return false;
    if (r.sessions?.includes(t.session || 'Not set')) return false;
    if (r.strategies?.includes(t.strategy || 'Not set')) return false;
    return true;
  }).map(x=>x.t);
}

function mulberry(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}
function monteCarlo(samples, horizon, runs, ruin, seed) {
  const rand = mulberry(seed);
  const steps = Array.from({length:horizon+1},()=>[]);
  const finals=[], dds=[], streaks=[];
  let breached=0;
  for (let r=0;r<runs;r++) {
    let cum=0,peak=0,dd=0,ls=0,mls=0;
    steps[0].push(0);
    for (let i=1;i<=horizon;i++) {
      const x = samples[Math.floor(rand()*samples.length)];
      cum+=x; peak=Math.max(peak,cum); dd=Math.max(dd,peak-cum);
      if (x<0) { ls++; mls=Math.max(mls,ls); } else if (x>0) ls=0;
      steps[i].push(cum);
    }
    finals.push(cum); dds.push(dd); streaks.push(mls);
    if (dd>=ruin) breached++;
  }
  const q=(a,p)=>{ const s=[...a].sort((x,y)=>x-y); return s[Math.min(s.length-1,Math.floor(p*s.length))]; };
  return {
    paths: steps.map((a,i)=>{ const lo=q(a,.05), mid=q(a,.5), hi=q(a,.95); return {i,lo:fix2(lo),mid:fix2(mid),hi:fix2(hi)}; }),
    pProfit: pct(finals.filter(v=>v>0).length,runs), median:q(finals,.5), worst:q(finals,.05),
    ddMed:q(dds,.5), ddBad:q(dds,.95), streakMed:q(streaks,.5), streakBad:q(streaks,.95),
    pRuin: pct(breached,runs),
  };
}

/* Per-viewer storage that never throws */
function useStored(key, initial) {
  const [v,setV] = useState(()=>{ try { const s=localStorage.getItem(key); return s?JSON.parse(s):initial; } catch { return initial; } });
  useEffect(()=>{ try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ } },[key,v]);
  return [v,setV];
}

/* ═══════════════════════════════════════════════════
   ANIMATED NUMBER
═══════════════════════════════════════════════════ */
function AnimNum({ value, fmt=v=>v, dur=900 }) {
  const [disp, setDisp] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from=prev.current, to=value, t0=Date.now();
    const run=()=>{ const p=Math.min((Date.now()-t0)/dur,1), e=1-Math.pow(1-p,3); setDisp(from+(to-from)*e); if(p<1) requestAnimationFrame(run); else { setDisp(to); prev.current=to; } };
    requestAnimationFrame(run);
  },[value,dur]);
  return <span>{fmt(disp)}</span>;
}

/* ═══════════════════════════════════════════════════
   SCORE GAUGE
═══════════════════════════════════════════════════ */
function ScoreGauge({ score }) {
  const R=62, circ=2*Math.PI*R;
  const offset = circ-(score/100)*circ;
  const color  = score>=65?T.green:score>=45?T.yellow:T.red;
  const lbl    = score>=65?'STRONG':score>=45?'MODERATE':'WEAK';
  return (
    <svg width="160" height="160" viewBox="0 0 160 160">
      <defs><filter id="sg"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <circle cx="80" cy="80" r={R} fill="none" stroke={T.muted} strokeWidth="9" strokeOpacity=".3"/>
      <circle cx="80" cy="80" r={R} fill="none" stroke={color} strokeWidth="9"
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        transform="rotate(-90 80 80)" filter="url(#sg)"
        style={{transition:'stroke-dashoffset 1.6s cubic-bezier(.16,1,.3,1),stroke .4s'}}/>
      <text x="80" y="76" textAnchor="middle" fill={color} fontSize="30" fontWeight="800"
        fontFamily={T.mono} style={{letterSpacing:'-2px'}}>{score}</text>
      <text x="80" y="95" textAnchor="middle" fill={T.sub} fontSize="10" fontWeight="700"
        fontFamily={T.sans} style={{letterSpacing:'.12em'}}>{lbl}</text>
    </svg>
  );
}

/* ═══════════════════════════════════════════════════
   52-WEEK HEATMAP
═══════════════════════════════════════════════════ */
function Heatmap({ trades }) {
  const money = useMoney();
  const [hov, setHov] = useState(null);
  const { weeks, maxAbs } = useMemo(() => {
    const dm={};
    trades.forEach(t=>{ const k=dayKey(t); dm[k]=(dm[k]||0)+t.pnl; });
    const start=dayjs().subtract(51,'week').startOf('isoWeek');
    const weeks=[];
    for(let w=0;w<52;w++){
      const week=[];
      for(let d=0;d<7;d++){
        const date=start.add(w*7+d,'day');
        week.push({date,pnl:dm[date.format('YYYY-MM-DD')]??null});
      }
      weeks.push(week);
    }
    return {weeks, maxAbs:Math.max(...Object.values(dm).map(Math.abs),1)};
  },[trades]);

  const DOW=['M','T','W','T','F','S','S'];
  return (
    <div>
      <div style={{display:'flex',gap:3,overflowX:'auto',paddingBottom:4}}>
        <div style={{display:'flex',flexDirection:'column',gap:3,marginRight:4}}>
          {DOW.map((d,i)=>(
            <div key={i} style={{height:11,fontSize:8,color:T.muted,fontFamily:T.mono,display:'flex',alignItems:'center'}}>{d}</div>
          ))}
        </div>
        {weeks.map((week,wi)=>(
          <div key={wi} style={{display:'flex',flexDirection:'column',gap:3}}>
            {week.map((day,di)=>{
              const {date,pnl}=day;
              const future=date.isAfter(dayjs());
              const intensity=pnl!==null?Math.min(Math.abs(pnl)/maxAbs,1):0;
              let bg;
              if(future||pnl===null) bg='rgba(255,255,255,.045)';
              else if(pnl>0) bg=`rgba(0,255,156,${.2+intensity*.8})`;
              else if(pnl<0) bg=`rgba(255,59,92,${.2+intensity*.8})`;
              else bg=T.muted+'40';
              if(future) bg='transparent';
              return (
                <div key={di} onMouseEnter={()=>setHov({date:date.format('MMM DD, YYYY'),pnl,wi,di})}
                  onMouseLeave={()=>setHov(null)}
                  style={{width:11,height:11,borderRadius:2,background:bg,cursor:'default',
                    boxShadow:pnl!==null&&intensity>.7?`0 0 7px ${pnl>0?'rgba(0,255,156,.45)':'rgba(255,59,92,.45)'}`:'none',
                    outline:hov?.wi===wi&&hov?.di===di?`1px solid ${T.blue}`:'none',transition:'outline .1s'}}/>
              );
            })}
          </div>
        ))}
      </div>
      {hov&&(
        <div style={{marginTop:8,display:'flex',alignItems:'center',gap:8}}>
          <span style={{color:T.muted,fontSize:11,fontFamily:T.mono}}>{hov.date}</span>
          {hov.pnl!==null
            ?<span style={{fontFamily:T.mono,fontSize:12,fontWeight:700,color:hov.pnl>=0?T.green:T.red}}>{money(hov.pnl)}</span>
            :<span style={{color:T.muted,fontSize:11}}>No trades</span>}
        </div>
      )}
      <div style={{display:'flex',alignItems:'center',gap:5,marginTop:10}}>
        <span style={{color:T.muted,fontSize:9,fontFamily:T.sans,letterSpacing:'.1em'}}>LESS</span>
        {[.2,.4,.6,.8,1].map((o,i)=>(
          <div key={i} style={{width:10,height:10,borderRadius:2,background:`rgba(0,255,156,${o})`}}/>
        ))}
        <span style={{color:T.muted,fontSize:9,fontFamily:T.sans,letterSpacing:'.1em'}}>PROFIT</span>
        <div style={{width:1,height:12,background:T.muted,margin:'0 4px'}}/>
        {[.2,.4,.6,.8,1].map((o,i)=>(
          <div key={i} style={{width:10,height:10,borderRadius:2,background:`rgba(255,59,92,${o})`}}/>
        ))}
        <span style={{color:T.muted,fontSize:9,fontFamily:T.sans,letterSpacing:'.1em'}}>LOSS</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   SHARED UI ATOMS
═══════════════════════════════════════════════════ */
const Corners = () => (
  <>
    <i className="rpt-c tl" /><i className="rpt-c tr" /><i className="rpt-c bl" /><i className="rpt-c br" />
  </>
);

const ChartTip = ({active,payload,label})=>{
  const money = useMoney();
  if(!active||!payload?.length) return null;
  return(
    <div style={{background:'rgba(4,10,9,.96)',border:'1px solid rgba(0,255,156,.35)',borderRadius:3,padding:'7px 10px',fontFamily:T.mono,boxShadow:'0 0 18px rgba(0,255,156,.15)'}}>
      <p style={{color:T.muted,fontSize:9,marginBottom:3,letterSpacing:'.1em',textTransform:'uppercase'}}>{label}</p>
      {payload.map((p,i)=>(
        <p key={i} style={{color:typeof p.value==='number'&&p.value<0?T.red:T.green,fontSize:13,fontWeight:800}}>
          {typeof p.value!=='number'?p.value:money(p.value)}
        </p>
      ))}
    </div>
  );
};

const SectionLabel = ({children,action})=>(
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16,gap:10}}>
    <span style={{fontFamily:T.sans,fontSize:10,fontWeight:800,color:T.green,letterSpacing:'.12em',textTransform:'uppercase',
      display:'flex',alignItems:'center',gap:6}}>
      <b style={{color:T.dim2}}>//</b>
      {children}
    </span>
    {action}
  </div>
);

const Pill=({label,value,sub,color,delay=0})=>(
  <div className="rpt-fade" style={{animationDelay:`${delay}ms`,background:'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))',border:`1px solid ${T.border}`,
    borderLeft:`2px solid ${color||T.accent}`,borderRadius:3,padding:'11px 14px 12px',transition:'border-color .15s,box-shadow .15s',cursor:'default'}}
    onMouseEnter={e=>{e.currentTarget.style.borderColor=color||T.accent;e.currentTarget.style.boxShadow='0 0 20px rgba(0,255,156,.08)';}}
    onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.borderLeftColor=color||T.accent;e.currentTarget.style.boxShadow='';}}>
    <p style={{fontFamily:T.sans,fontSize:8.5,color:T.muted,textTransform:'uppercase',letterSpacing:'.12em',marginBottom:6,fontWeight:700}}><span style={{color:color||T.accent,marginRight:5}}>&gt;</span>{label}</p>
    <p style={{fontFamily:T.mono,fontSize:18,fontWeight:800,color:color||T.text,letterSpacing:'-.03em',textShadow:`0 0 16px ${(color||T.text)}55`}}>{value}</p>
    {sub&&<p style={{fontFamily:T.sans,fontSize:9,color:T.muted,marginTop:4}}>{sub}</p>}
  </div>
);

const Badge=({children,color})=>(
  <span style={{fontFamily:T.mono,fontSize:9,fontWeight:800,padding:'1px 7px',borderRadius:2,letterSpacing:'.05em',
    background:(color||T.accent)+'15',color:color||T.accent,border:`1px solid ${(color||T.accent)}40`}}>{children}</span>
);

const Empty=()=>(
  <div style={{height:160,display:'flex',alignItems:'center',justifyContent:'center',color:T.dim2,fontFamily:T.sans,fontSize:11,letterSpacing:'.1em'}}>
    NO DATA FOR THIS PERIOD<span className="rpt-cur"/>
  </div>
);

const Card=({children,style={}})=>(
  <div className="rpt-card" style={{background:'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))',border:`1px solid ${T.border}`,borderRadius:4,padding:22,...style}}>
    <Corners/>{children}
  </div>
);

/* ═══════════════════════════════════════════════════
   SHARED CONTROLS
═══════════════════════════════════════════════════ */
const Chip = ({on,onClick,children,color=T.accent}) => (
  <button onClick={onClick} className="rpt-btn" style={{padding:'5px 11px',borderRadius:3,cursor:'pointer',fontFamily:T.mono,fontSize:10.5,fontWeight:800,letterSpacing:'.04em',
    background:on?color:T.surface,color:on?T.bg:T.sub,border:`1px solid ${on?color:T.border}`,transition:'all .15s'}}>{children}</button>
);
const Row = ({children,style}) => <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',...style}}>{children}</div>;
const Grid = ({children,min=360,gap=16}) => <div style={{display:'grid',gridTemplateColumns:`repeat(auto-fit,minmax(min(${min}px,100%),1fr))`,gap}}>{children}</div>;
const Note = ({children}) => <p style={{fontSize:11,color:T.muted,lineHeight:1.6,marginTop:10}}>{children}</p>;
const Stat = ({label,value,color,sub}) => (
  <div style={{background:T.surface,border:`1px solid ${T.border}`,borderLeft:`2px solid ${color||T.accent}`,borderRadius:3,padding:'11px 14px'}}>
    <p style={{fontSize:8.5,color:T.muted,textTransform:'uppercase',letterSpacing:'.12em',marginBottom:5,fontWeight:700}}>{label}</p>
    <p style={{fontFamily:T.mono,fontSize:16,fontWeight:800,color:color||T.text,textShadow:`0 0 14px ${(color||T.text)}44`}}>{value}</p>
    {sub&&<p style={{fontSize:10,color:T.muted,marginTop:3}}>{sub}</p>}
  </div>
);
const NumField = ({label,value,onChange,step=1}) => (
  <label style={{display:'flex',flexDirection:'column',gap:5,fontSize:9,color:T.muted,textTransform:'uppercase',letterSpacing:'.1em',fontWeight:700}}>
    {label}
    <input type="number" min="0" step={step} value={value} onChange={e=>onChange(e.target.value)}
      style={{padding:'8px 12px',fontFamily:T.mono,fontSize:13,background:T.surface,border:`1px solid ${T.border}`,borderRadius:3,color:T.text,outline:'none',width:150}}/>
  </label>
);
const AXIS = {tick:{fill:T.muted,fontSize:9,fontFamily:T.mono},axisLine:false,tickLine:false};
const TIP = {contentStyle:{background:'rgba(4,10,9,.96)',border:'1px solid rgba(0,255,156,.35)',borderRadius:3,fontFamily:T.mono,fontSize:12,boxShadow:'0 0 18px rgba(0,255,156,.15)'},labelStyle:{color:T.sub},itemStyle:{color:T.text}};

function StatTable({rows,first='Group'}) {
  const money = useMoney();
  if (!rows.length) return <Empty/>;
  const cell={padding:'10px 12px',whiteSpace:'nowrap'};
  return (
    <div style={{overflowX:'auto'}}>
      <table style={{width:'100%',borderCollapse:'collapse',fontFamily:T.mono,fontSize:12}}>
        <thead><tr>{[first,'Trades','Win rate','95% range','Net P&L','Per trade','Avg R','PF','Confidence'].map(h=>(
          <th key={h} style={{...cell,textAlign:'left',color:T.muted,fontFamily:T.sans,fontSize:9,textTransform:'uppercase',letterSpacing:'.1em'}}>{h}</th>
        ))}</tr></thead>
        <tbody>{rows.map(r=>{ const [lo,hi]=wilson(r.wins,r.n), c=confidence(r.n); return (
          <tr key={r.key} className="rpt-hover-row" style={{borderTop:`1px solid ${T.border}`}}>
            <td style={{...cell,fontWeight:800}}>{r.key}</td>
            <td style={cell}>{r.n}</td>
            <td style={{...cell,color:r.wr>=50?T.green:T.yellow}}>{r.wr}%</td>
            <td style={{...cell,color:T.sub}}>{lo}–{hi}%</td>
            <td style={{...cell,color:toneFor(r.net),fontWeight:700}}>{money(r.net)}</td>
            <td style={{...cell,color:toneFor(r.exp)}}>{money(r.exp)}</td>
            <td style={{...cell,color:toneFor(r.avgR||0)}}>{fmtR(r.avgR)}</td>
            <td style={cell}>{r.pf}</td>
            <td style={cell}><Badge color={c.c}>{c.l}</Badge></td>
          </tr>);})}
        </tbody>
      </table>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   EDGE LAB — where the money comes from
═══════════════════════════════════════════════════ */
function EdgeLab({trades}) {
  const money = useMoney();
  const [dim,setDim] = useState('Strategy');
  const [x,setX] = useState('Session');
  const [y,setY] = useState('Strategy');
  const rows = useMemo(()=>groupBy(trades,DIMENSIONS[dim]),[trades,dim]);
  const combos = useMemo(()=>{
    const names = ['Strategy','Session','Symbol','Direction','Timeframe'];
    const out=[];
    names.forEach((a,i)=>names.slice(i+1).forEach(b=>{
      groupBy(trades,t=>{ const p=DIMENSIONS[a](t), q=DIMENSIONS[b](t); return p==='Not set'||q==='Not set'?null:`${p} + ${q}`; })
        .filter(g=>g.n>=3).forEach(g=>out.push(g));
    }));
    return out.sort((p,q)=>q.exp-p.exp);
  },[trades]);
  const matrix = useMemo(()=>{
    const xs=groupBy(trades,DIMENSIONS[x]).map(g=>g.key);
    const lines=groupBy(trades,DIMENSIONS[y]).map(g=>({key:g.key,cells:xs.map(k=>{
      const l=g.items.filter(t=>[].concat(DIMENSIONS[x](t)).includes(k)); return l.length?summarize(l):null; })}));
    const max=Math.max(1,...lines.flatMap(l=>l.cells.map(c=>c?Math.abs(c.net):0)));
    return {xs,lines,max};
  },[trades,x,y]);
  const names=Object.keys(DIMENSIONS);
  if (!trades.length) return <Card><Empty/></Card>;

  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <Grid>
        {[{title:'Best combinations',list:combos.filter(c=>c.exp>0).slice(0,5),c:T.green},
          {title:'Worst combinations',list:combos.filter(c=>c.exp<0).slice(-5).reverse(),c:T.red}].map(b=>(
          <Card key={b.title}>
            <SectionLabel>{b.title}</SectionLabel>
            {!b.list.length?<Note>Needs at least 3 trades sharing two filled-in fields.</Note>:b.list.map(g=>(
              <div key={g.key} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'10px 12px',marginBottom:8,borderRadius:3,background:b.c+'12',border:`1px solid ${b.c}25`}}>
                <span style={{fontSize:12,fontWeight:700}}>{g.key}<span style={{color:T.sub,fontWeight:400}}> · {g.n} trades · {g.wr}%</span></span>
                <span style={{fontFamily:T.mono,fontSize:12,fontWeight:800,color:b.c,whiteSpace:'nowrap'}}>{money(g.exp)}/trade</span>
              </div>
            ))}
          </Card>
        ))}
      </Grid>
      <Card>
        <SectionLabel>Breakdown</SectionLabel>
        <Row style={{marginBottom:14}}>{names.map(n=><Chip key={n} on={dim===n} onClick={()=>setDim(n)}>{n}</Chip>)}</Row>
        <StatTable rows={rows} first={dim}/>
        <Note>The 95% range shows where your true win rate plausibly sits. A wide range means the number is mostly noise so far.</Note>
      </Card>
      <Card>
        <SectionLabel>Cross Matrix (net P&L)</SectionLabel>
        {[['Columns',x,setX],['Rows',y,setY]].map(([l,v,set])=>(
          <Row key={l} style={{marginBottom:10}}><span style={{fontSize:10,color:T.sub,width:56}}>{l}</span>
            {names.filter(n=>n!=='Tag').map(n=><Chip key={n} on={v===n} onClick={()=>set(n)}>{n}</Chip>)}</Row>
        ))}
        <div style={{overflowX:'auto'}}>
          <table style={{borderCollapse:'separate',borderSpacing:4,fontFamily:T.mono,fontSize:11,width:'100%'}}>
            <thead><tr><th/>{matrix.xs.map(k=><th key={k} style={{color:T.sub,padding:6}}>{k}</th>)}</tr></thead>
            <tbody>{matrix.lines.map(l=>(
              <tr key={l.key}><td style={{color:T.text,fontWeight:700,paddingRight:8,whiteSpace:'nowrap'}}>{l.key}</td>
                {l.cells.map((c,i)=>{
                  const a=c?Math.round((.12+Math.abs(c.net)/matrix.max*.55)*255).toString(16).padStart(2,'0'):'';
                  return <td key={matrix.xs[i]} style={{padding:'10px 8px',textAlign:'center',borderRadius:3,minWidth:90,background:c?(c.net>=0?T.green:T.red)+a:T.surface}}>
                    {c?<><div style={{fontWeight:800}}>{money(c.net)}</div><div style={{fontSize:9,opacity:.8}}>{c.n}t · {c.wr}%</div></>:<span style={{color:T.muted}}>—</span>}
                  </td>;})}
              </tr>))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   DISCIPLINE LAB — what behaviour costs
═══════════════════════════════════════════════════ */
function Discipline({trades}) {
  const money = useMoney();
  const D = useMemo(()=>{
    const ctx=withContext(trades);
    const clean=trades.filter(t=>!mistakesOf(t).length), dirty=trades.filter(t=>mistakesOf(t).length);
    const mist=groupBy(dirty,mistakesOf).sort((a,b)=>a.net-b.net);
    const order=['1st','2nd','3rd','4th','5th+'].map((label,i)=>({label,...summarize(ctx.filter(c=>i<4?c.num===i+1:c.num>=5).map(c=>c.t))}));
    const after=[
      {key:'First trade of day',items:ctx.filter(c=>!c.prev)},
      {key:'After a win',items:ctx.filter(c=>c.prev?.pnl>0)},
      {key:'After a loss',items:ctx.filter(c=>c.prev?.pnl<0)},
      {key:'After 2+ losses that day',items:ctx.filter(c=>c.lossesBefore>=2)},
    ].map(g=>({key:g.key,...summarize(g.items.map(c=>c.t))})).filter(g=>g.n);
    const weeks=groupBy(trades.filter(t=>t.followedRules!==null&&t.followedRules!==undefined),t=>dayjs(dayKey(t)).startOf('isoWeek').format('YYYY-MM-DD'))
      .sort((a,b)=>a.key.localeCompare(b.key)).slice(-12)
      .map(w=>({week:dayjs(w.key).format('DD MMM'),adherence:pct(w.items.filter(t=>t.followedRules).length,w.n)}));
    return {clean:summarize(clean),dirty:summarize(dirty),mist,order,after,weeks,
      rules:groupBy(trades,DIMENSIONS.Rules),
      good:groupBy(trades,t=>tagsOf(t).filter(k=>TAG_META[k]?.kind==='good')),
      logged:pct(trades.filter(t=>t.followedRules===true||t.followedRules===false).length,trades.length)};
  },[trades]);
  if (!trades.length) return <Card><Empty/></Card>;
  const worst=Math.max(1,...D.mist.map(m=>Math.abs(Math.min(0,m.net))));

  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <Grid min={200} gap={12}>
        <Stat label="Clean trades" value={money(D.clean.net)} color={toneFor(D.clean.net)} sub={`${D.clean.n} trades · ${D.clean.wr}% · ${money(D.clean.exp)}/trade`}/>
        <Stat label="Trades with mistakes" value={money(D.dirty.net)} color={toneFor(D.dirty.net)} sub={`${D.dirty.n} trades · ${D.dirty.wr}% · ${money(D.dirty.exp)}/trade`}/>
        <Stat label="Rule field logged" value={`${D.logged}%`} color={D.logged>=80?T.green:T.yellow} sub="Log it on every trade for accurate results"/>
      </Grid>
      <Card>
        <SectionLabel>Cost of Each Mistake</SectionLabel>
        {!D.mist.length?<Note>No mistake tags in this period. Tag them in Add Trade to see their price.</Note>:D.mist.map(m=>(
          <div key={m.key} style={{marginBottom:12}}>
            <Row style={{justifyContent:'space-between',marginBottom:5}}>
              <span style={{fontSize:12,fontWeight:700}}>{m.key} <span style={{color:T.sub,fontWeight:400}}>· {m.n}× · {m.wr}% win</span></span>
              <span style={{fontFamily:T.mono,fontSize:12,fontWeight:800,color:toneFor(m.net)}}>{money(m.net)}</span>
            </Row>
            <div style={{height:5,background:'rgba(255,255,255,.05)',borderRadius:1}}><div style={{height:'100%',borderRadius:1,background:T.red,boxShadow:`0 0 8px ${T.red}`,width:`${Math.abs(Math.min(0,m.net))/worst*100}%`}}/></div>
          </div>
        ))}
        {D.mist.length>0&&<Note>One trade can carry several tags, so these rows can add up to more than the total.</Note>}
      </Card>
      <Grid>
        <Card>
          <SectionLabel>Expectancy by Trade Number of the Day</SectionLabel>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={D.order}>
              <XAxis dataKey="label" {...AXIS}/><YAxis {...AXIS}/>
              <Tooltip {...TIP} formatter={(v,_,p)=>[`${money(v)} (${p.payload.n} trades)`,'Per trade']}/>
              <ReferenceLine y={0} stroke={T.muted}/>
              <Bar dataKey="exp" radius={[2,2,0,0]}>{D.order.map(o=><Cell key={o.label} fill={o.exp>=0?T.green:T.red}/>)}</Bar>
            </BarChart>
          </ResponsiveContainer>
          <Note>Order within a day follows when you logged the trade. Log in the order you executed.</Note>
        </Card>
        <Card>
          <SectionLabel>Weekly Rule Adherence</SectionLabel>
          {!D.weeks.length?<Empty/>:(
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={D.weeks}>
                <CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4"/>
                <XAxis dataKey="week" {...AXIS}/><YAxis domain={[0,100]} {...AXIS} tickFormatter={v=>`${v}%`}/>
                <Tooltip {...TIP} formatter={v=>[`${v}%`,'Followed rules']}/>
                <ReferenceLine y={90} stroke={T.yellow} strokeDasharray="5 4"/>
                <Line dataKey="adherence" stroke={T.accent} strokeWidth={2.5} dot={{r:3,fill:T.accent}}/>
              </LineChart>
            </ResponsiveContainer>
          )}
          <Note>Dashed line is a 90% target.</Note>
        </Card>
      </Grid>
      <Card><SectionLabel>Tilt Check — what you do after wins and losses</SectionLabel><StatTable rows={D.after} first="Situation"/></Card>
      <Card><SectionLabel>Rules Followed vs Broken</SectionLabel><StatTable rows={D.rules} first="Rules"/></Card>
      <Card><SectionLabel>Good Habits That Pay</SectionLabel><StatTable rows={D.good} first="Habit"/></Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   MINDSET LINK — pre-market checklist vs results
═══════════════════════════════════════════════════ */
function Mindset({trades}) {
  const [state,setState] = useState({loading:true,list:[],error:''});
  useEffect(()=>{
    let live=true;
    api.get('/checklist/history?limit=100')
      .then(r=>{ if(live) setState({loading:false,list:r.data?.checklists||[],error:''}); })
      .catch(e=>{ if(live) setState({loading:false,list:[],error:e?.response?.data?.message||e.message}); });
    return ()=>{live=false;};
  },[]);
  const M = useMemo(()=>{
    const by=new Map(state.list.map(c=>[c.date,c]));
    const matched=trades.filter(t=>by.has(dayKey(t)));
    const g=fn=>groupBy(matched,t=>fn(by.get(dayKey(t))));
    return { matched, days:new Set(matched.map(dayKey)).size, tradeDays:new Set(trades.map(dayKey)).size, blocks:[
      ['Emotion',g(c=>c.emotion||null)],
      ['Sleep hours',g(c=>c.sleepHours>0?(c.sleepHours<6?'Under 6h':c.sleepHours<7.5?'6 to 7.5h':'7.5h or more'):null)],
      ['Mental readiness',g(c=>c.mentalReadiness?(c.mentalReadiness<=4?'Low (1–4)':c.mentalReadiness<=7?'Mid (5–7)':'High (8–10)'):null)],
      ['Checklist completion',g(c=>c.completionPct>=70?'70% or more':'Under 70%')],
      ['Session mode',g(c=>c.sessionMode||null)],
      ['Ready to trade',g(c=>c.readyToTrade||null)],
      ['Market condition',g(c=>c.marketCondition||null)],
    ]};
  },[state.list,trades]);
  if (state.loading) return <Card><Note>Loading pre-market history…<span className="rpt-cur"/></Note></Card>;
  if (state.error) return <Card><SectionLabel>Mindset Link</SectionLabel><p style={{color:T.red,fontSize:13}}>Could not load checklist history: {state.error}</p></Card>;
  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <Grid min={200} gap={12}>
        <Stat label="Trading days with a checklist" value={`${M.days} / ${M.tradeDays}`} color={T.accent}/>
        <Stat label="Matched trades" value={M.matched.length} sub="Up to the latest 100 checklists"/>
      </Grid>
      {!M.matched.length?<Card><Note>No trades share a date with a pre-market checklist in this period. Fill the checklist before trading and this tab compares your state with your results.</Note></Card>
        :M.blocks.filter(([,r])=>r.length).map(([title,rows])=><Card key={title}><SectionLabel>{title}</SectionLabel><StatTable rows={rows} first={title}/></Card>)}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   RISK LAB — R multiples, Monte Carlo, position size
═══════════════════════════════════════════════════ */
function RiskLab({trades,currency}) {
  const money = useMoney();
  const R = useMemo(()=>{
    const list=chronological(trades).filter(t=>rOf(t)!==null);
    const rs=list.map(rOf);
    const edges=[[-Infinity,-1.5,'< -1.5R'],[-1.5,-.75,'-1R'],[-.75,-.05,'-0.5R'],[-.05,.05,'0R'],[.05,1,'0 to 1R'],[1,2,'1 to 2R'],[2,3,'2 to 3R'],[3,Infinity,'3R+']];
    const hist=edges.map(([lo,hi,label])=>({label,lo,count:rs.filter(v=>v>=lo&&v<hi).length}));
    let cum=0; const curve=[]; list.forEach((t,i)=>{ cum+=rOf(t); curve.push({i:i+1,r:fix2(cum)}); });
    const risks=list.map(t=>Number(t.riskAmount));
    const cv=risks.length>1?stdDev(risks)/mean(risks)*100:0;
    const m=mean(rs), sd=stdDev(rs);
    const sqn=sd&&rs.length>=10?m/sd*Math.sqrt(Math.min(rs.length,100)):null;
    const planned=list.filter(t=>t.pnl>0&&Number(t.rr)>0);
    return {rs,hist,curve,cv,sqn,avgRisk:mean(risks),total:sum(rs),avg:m,
      oversize:risks.filter(v=>v>mean(risks)*1.5).length,
      planned:mean(planned.map(t=>Number(t.rr))), realised:mean(planned.map(rOf))};
  },[trades]);

  const [unit,setUnit] = useState('R');
  const [horizon,setHorizon] = useState('100');
  const [ruin,setRuin] = useState('10');
  const [seed,setSeed] = useState(7);
  const samples = unit==='R'?R.rs:trades.map(t=>t.pnl);
  const mc = useMemo(()=>{
    const h=Math.min(500,Math.max(10,parseInt(horizon,10)||100));
    return samples.length>=10?monteCarlo(samples,h,1000,Math.max(0.01,parseFloat(ruin)||10),seed):null;
  },[samples,horizon,ruin,seed]);
  const show = v => unit==='R'?`${fix2(v)}R`:money(v);

  const [bal,setBal] = useStored(`rpt_balance_${currency}`,'');
  const [riskPct,setRiskPct] = useStored('rpt_riskpct','1');
  const [entry,setEntry] = useState('');
  const [stop,setStop] = useState('');
  const [target,setTarget] = useState('');
  const [mult,setMult] = useState('1');
  const dist=Math.abs(+entry - +stop), riskAmt=(+bal)*(+riskPct)/100;
  const size=entry&&stop&&dist>0&&+mult>0?riskAmt/(dist*(+mult)):null;
  const rrCalc=size!==null&&target?Math.abs(+target - +entry)/dist:null;

  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <Grid min={180} gap={12}>
        <Stat label="Total R" value={R.rs.length?fmtR(R.total):'—'} color={toneFor(R.total)} sub={`${R.rs.length} of ${trades.length} trades have risk logged`}/>
        <Stat label="Average R" value={R.rs.length?fmtR(R.avg):'—'} color={toneFor(R.avg)} sub="Earned per unit risked"/>
        <Stat label="SQN" value={R.sqn===null?'—':R.sqn.toFixed(2)} color={R.sqn>=2?T.green:T.yellow} sub={R.sqn===null?'Needs 10+ trades with risk':'Above 2 is a workable system'}/>
        <Stat label="Average risk" value={R.rs.length?money(R.avgRisk):'—'} sub={`Variation ${R.cv.toFixed(0)}% · ${R.oversize} oversized (>1.5× avg)`} color={R.cv>35?T.yellow:T.text}/>
        <Stat label="Winners: planned vs got" value={R.planned?`${R.planned.toFixed(2)}R → ${R.realised.toFixed(2)}R`:'—'} sub="Gap shows early exits or manual P&L"/>
      </Grid>
      <Grid>
        <Card>
          <SectionLabel>R-Multiple Distribution</SectionLabel>
          {!R.rs.length?<Empty/>:(
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={R.hist}><XAxis dataKey="label" {...AXIS}/><YAxis allowDecimals={false} {...AXIS}/>
                <Tooltip {...TIP} formatter={v=>[v,'Trades']}/>
                <Bar dataKey="count" radius={[2,2,0,0]}>{R.hist.map(h=><Cell key={h.label} fill={h.lo>=.05?T.green:h.lo>=-.05?T.yellow:T.red}/>)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
          <Note>Healthy shape: losses stacked at -1R, nothing beyond it, and a tail of 2R+ winners.</Note>
        </Card>
        <Card>
          <SectionLabel>Cumulative R</SectionLabel>
          {!R.curve.length?<Empty/>:(
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={R.curve}><CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4"/><XAxis dataKey="i" {...AXIS}/><YAxis {...AXIS}/>
                <Tooltip {...TIP} formatter={v=>[`${v}R`,'Total']}/><ReferenceLine y={0} stroke={T.muted}/>
                <Area dataKey="r" stroke={T.accent} strokeWidth={2.5} fill={T.accentDim}/>
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>
      </Grid>
      <Card>
        <SectionLabel action={<Chip on={false} onClick={()=>setSeed(s=>s+1)}>↻ Re-run</Chip>}>Monte Carlo Simulator</SectionLabel>
        <Row style={{marginBottom:14,alignItems:'flex-end'}}>
          <Chip on={unit==='R'} onClick={()=>{setUnit('R');setRuin('10');}}>In R</Chip>
          <Chip on={unit==='money'} onClick={()=>{setUnit('money');setRuin(String(Math.round(mean(trades.filter(t=>t.pnl<0).map(t=>-t.pnl))*10)||1000));}}>In money</Chip>
          <NumField label="Future trades" value={horizon} onChange={setHorizon}/>
          <NumField label={`Drawdown limit (${unit==='R'?'R':currency})`} value={ruin} onChange={setRuin}/>
        </Row>
        {!mc?<Note>Needs at least 10 trades{unit==='R'?' with a risk amount':''}.</Note>:(
          <>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={mc.paths}><CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4"/><XAxis dataKey="i" {...AXIS}/><YAxis {...AXIS}/>
                <Tooltip {...TIP} formatter={(v,n)=>[show(v),n]}/><ReferenceLine y={0} stroke={T.muted}/>
                <Line name="Lucky (95th)" dataKey="hi" stroke={T.green} dot={false} strokeDasharray="4 3"/>
                <Line name="Typical (median)" dataKey="mid" stroke={T.blue} dot={false} strokeWidth={2.5}/>
                <Line name="Unlucky (5th)" dataKey="lo" stroke={T.red} dot={false} strokeDasharray="4 3"/>
              </LineChart>
            </ResponsiveContainer>
            <Grid min={160} gap={10}>
              <Stat label="Chance of ending green" value={`${mc.pProfit}%`} color={mc.pProfit>=70?T.green:T.yellow}/>
              <Stat label="Median result" value={show(mc.median)} color={toneFor(mc.median)}/>
              <Stat label="Unlucky result" value={show(mc.worst)} color={toneFor(mc.worst)}/>
              <Stat label="Drawdown: typical / bad" value={`${show(mc.ddMed)} / ${show(mc.ddBad)}`}/>
              <Stat label="Losing streak: typical / bad" value={`${mc.streakMed} / ${mc.streakBad}`}/>
              <Stat label="Chance of hitting limit" value={`${mc.pRuin}%`} color={mc.pRuin>20?T.red:T.green}/>
            </Grid>
            <Note>1,000 random reshuffles of your own {samples.length} results. It assumes the future resembles this sample and that trades are independent.</Note>
          </>
        )}
      </Card>
      <Card>
        <SectionLabel>Position Size Calculator</SectionLabel>
        <Row style={{alignItems:'flex-end'}}>
          <NumField label={`Balance (${currency})`} value={bal} onChange={setBal}/>
          <NumField label="Risk %" value={riskPct} onChange={setRiskPct} step={0.25}/>
          <NumField label="Entry" value={entry} onChange={setEntry} step="any"/>
          <NumField label="Stop loss" value={stop} onChange={setStop} step="any"/>
          <NumField label="Target (optional)" value={target} onChange={setTarget} step="any"/>
          <NumField label="Value per 1.0 move per unit" value={mult} onChange={setMult} step="any"/>
        </Row>
        <div style={{marginTop:14}}><Grid min={180} gap={10}>
          <Stat label="Risk amount" value={bal?money(riskAmt):'—'} color={T.yellow}/>
          <Stat label="Max size (units / contracts)" value={size!==null&&bal?(+size.toFixed(4)).toLocaleString():'—'} color={T.accent}/>
          <Stat label="Reward : Risk" value={rrCalc!==null?`${rrCalc.toFixed(2)}R`:'—'}/>
          <Stat label="Break-even win rate" value={rrCalc!==null?`${(100/(1+rrCalc)).toFixed(1)}%`:'—'}/>
        </Grid></div>
        <Note>Set value per move to the contract multiplier (1 for crypto spot, shares and option units). Round down to whole lots. Check your broker's contract spec.</Note>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   WHAT-IF LAB — replay history under stricter rules
═══════════════════════════════════════════════════ */
function WhatIf({trades}) {
  const money = useMoney();
  const blank={maxPerDay:0,stopAfter:0,rulesOnly:false,minRR:0,mistakes:[],sessions:[],strategies:[]};
  const [r,setR] = useState(blank);
  const flip=(k,v)=>setR(p=>({...p,[k]:p[k].includes(v)?p[k].filter(x=>x!==v):[...p[k],v]}));
  const W = useMemo(()=>{
    const kept=applyRules(trades,r), ids=new Set(kept);
    let a=0,b=0;
    const curve=[];
    chronological(trades).forEach((t,i)=>{ a+=t.pnl; if(ids.has(t)) b+=t.pnl; curve.push({i:i+1,actual:fix2(a),whatif:fix2(b)}); });
    return {curve,before:summarize(trades),after:summarize(kept)};
  },[trades,r]);
  const uniq=fn=>[...new Set(trades.map(fn))].sort();
  const group=(label,children)=><div><p style={{fontSize:9,color:T.muted,marginBottom:6,textTransform:'uppercase',letterSpacing:'.12em',fontWeight:700}}>{label}</p><Row>{children}</Row></div>;
  const diff=fix2(W.after.net-W.before.net);
  return (
    <Card>
      <SectionLabel action={<Chip on={false} onClick={()=>setR(blank)}>Reset</Chip>}>What-If Lab</SectionLabel>
      <div style={{display:'flex',flexDirection:'column',gap:14,marginBottom:18}}>
        {group('Max trades per day',[0,1,2,3,5].map(n=><Chip key={n} on={r.maxPerDay===n} onClick={()=>setR(p=>({...p,maxPerDay:n}))}>{n||'No limit'}</Chip>))}
        {group('Stop the day after losses',[0,1,2,3].map(n=><Chip key={n} on={r.stopAfter===n} onClick={()=>setR(p=>({...p,stopAfter:n}))}>{n||'Never'}</Chip>))}
        {group('Minimum planned R:R',[0,1,1.5,2,3].map(n=><Chip key={n} on={r.minRR===n} onClick={()=>setR(p=>({...p,minRR:n}))}>{n||'Any'}</Chip>))}
        {group('Discipline',<Chip on={r.rulesOnly} onClick={()=>setR(p=>({...p,rulesOnly:!p.rulesOnly}))}>Only trades that followed rules</Chip>)}
        {group('Remove trades with mistake',MISTAKE_KEYS.map(m=><Chip key={m} color={T.red} on={r.mistakes.includes(m)} onClick={()=>flip('mistakes',m)}>{m}</Chip>))}
        {group('Skip sessions',uniq(t=>t.session||'Not set').map(m=><Chip key={m} color={T.red} on={r.sessions.includes(m)} onClick={()=>flip('sessions',m)}>{m}</Chip>))}
        {group('Skip strategies',uniq(t=>t.strategy||'Not set').map(m=><Chip key={m} color={T.red} on={r.strategies.includes(m)} onClick={()=>flip('strategies',m)}>{m}</Chip>))}
      </div>
      <Grid min={170} gap={10}>
        <Stat label="Net P&L" value={money(W.after.net)} color={toneFor(W.after.net)} sub={`Actual ${money(W.before.net)} · ${diff>=0?'+':''}${money(diff)}`}/>
        <Stat label="Trades taken" value={W.after.n} sub={`${W.before.n-W.after.n} removed`}/>
        <Stat label="Win rate" value={`${W.after.wr}%`} sub={`Actual ${W.before.wr}%`}/>
        <Stat label="Per trade" value={money(W.after.exp)} color={toneFor(W.after.exp)} sub={`Actual ${money(W.before.exp)}`}/>
        <Stat label="Max drawdown" value={money(W.after.dd)} color={T.yellow} sub={`Actual ${money(W.before.dd)}`}/>
      </Grid>
      <div style={{marginTop:16}}>
        <ResponsiveContainer width="100%" height={230}>
          <LineChart data={W.curve}><CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4"/><XAxis dataKey="i" {...AXIS}/><YAxis {...AXIS}/>
            <Tooltip {...TIP} formatter={(v,n)=>[money(v),n]}/><ReferenceLine y={0} stroke={T.muted}/>
            <Line name="Actual" dataKey="actual" stroke={T.sub} dot={false} strokeWidth={2}/>
            <Line name="What-if" dataKey="whatif" stroke={T.accent} dot={false} strokeWidth={2.5}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Note>This is hindsight. A filter picked because it looks good here still has to prove itself on new trades, so turn it into a drill below.</Note>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════
   DRILLS — commit to a rule, get scored on new trades
═══════════════════════════════════════════════════ */
const DRILLS = [
  {id:'max2',   name:'Two-trade day',       desc:'No more than 2 trades in a day',        rule:{maxPerDay:2}},
  {id:'max3',   name:'Three-trade cap',     desc:'No more than 3 trades in a day',        rule:{maxPerDay:3}},
  {id:'stop1',  name:'One loss and done',   desc:'Stop trading after the first loss',     rule:{stopAfter:1}},
  {id:'stop2',  name:'Two-strike stop',     desc:'Stop trading after the second loss',    rule:{stopAfter:2}},
  {id:'rr2',    name:'2R minimum',          desc:'Every trade planned at 1:2 or better',  rule:{minRR:2}},
  {id:'rules',  name:'Plan only',           desc:'Every trade marked as following rules', rule:{rulesOnly:true}},
  {id:'fomo',   name:'No FOMO, no chasing', desc:'Zero FOMO or Chased Entry tags',        rule:{mistakes:['FOMO','Chased Entry']}},
  {id:'revenge',name:'No revenge',          desc:'Zero Revenge or Loss Recovery tags',    rule:{mistakes:['Revenge Trade','Loss Recovery']}},
  {id:'stoploss',name:'Respect the stop',   desc:'No missing, moved or removed stop',     rule:{mistakes:['No Stop Loss','Moved / Removed SL']}},
];
function scoreDrill(trades, rule) {
  const passed=new Set(applyRules(trades,rule));
  const days={};
  chronological(trades).forEach(t=>{ const k=dayKey(t); days[k]=(days[k]??true)&&passed.has(t); });
  const list=Object.entries(days).map(([day,ok])=>({day,ok}));
  let streak=0; for(let i=list.length-1;i>=0&&list[i].ok;i--) streak++;
  return {list,streak,rate:pct(list.filter(d=>d.ok).length,list.length)};
}
function Drills({trades}) {
  const money = useMoney();
  const [active,setActive] = useStored('rpt_drills',[]);
  const suggestions = useMemo(()=>DRILLS.map(d=>{
    const kept=new Set(applyRules(trades,d.rule)), broke=trades.filter(t=>!kept.has(t));
    return {...d,broke:broke.length,cost:fix2(sum(broke.map(t=>t.pnl)))};
  }).sort((a,b)=>a.cost-b.cost),[trades]);
  const top=suggestions.filter(s=>s.cost<0).slice(0,3).map(s=>s.id);
  const toggle=id=>setActive(a=>a.some(x=>x.id===id)?a.filter(x=>x.id!==id):[...a,{id,start:dayjs().format('YYYY-MM-DD')}]);
  return (
    <Card>
      <SectionLabel>Training Drills</SectionLabel>
      <Grid min={270} gap={12}>
        {suggestions.map(d=>{
          const on=active.find(a=>a.id===d.id);
          const live=on?scoreDrill(trades.filter(t=>dayKey(t)>=on.start),d.rule):null;
          const hist=scoreDrill(trades,d.rule);
          return (
            <div key={d.id} style={{background:on?T.accentDim:T.surface,border:`1px solid ${on?T.accent:T.border}`,borderRadius:3,padding:16,display:'flex',flexDirection:'column',gap:8,boxShadow:on?'0 0 20px rgba(0,255,156,.08)':'none'}}>
              <Row style={{justifyContent:'space-between'}}><b style={{fontSize:13}}>{d.name}</b>{top.includes(d.id)&&<Badge color={T.yellow}>Recommended</Badge>}</Row>
              <p style={{fontSize:11,color:T.sub}}>{d.desc}</p>
              <p style={{fontSize:11,fontFamily:T.mono,color:d.broke?toneFor(d.cost):T.sub}}>{d.broke?`${d.broke} rule-breaking trades netted ${money(d.cost)}`:'Never broken in this period'}</p>
              <p style={{fontSize:10,color:T.muted}}>Past pass rate: {hist.rate}% of {hist.list.length} days</p>
              {on&&(live.list.length?(
                <>
                  <p style={{fontFamily:T.mono,fontSize:12,color:T.accent,fontWeight:800}}>🔥 {live.streak}-day streak · {live.rate}% since {dayjs(on.start).format('DD MMM')}</p>
                  <Row style={{gap:4}}>{live.list.slice(-20).map(x=><span key={x.day} title={x.day} style={{width:14,height:14,borderRadius:2,background:x.ok?T.green:T.red,boxShadow:`0 0 6px ${x.ok?T.green:T.red}66`}}/>)}</Row>
                </>
              ):<p style={{fontSize:11,color:T.accent}}>Started {dayjs(on.start).format('DD MMM')}. Waiting for your first trade day.</p>)}
              <div style={{marginTop:'auto'}}><Chip on={!!on} onClick={()=>toggle(d.id)}>{on?'Stop drill':'Start drill'}</Chip></div>
            </div>
          );
        })}
      </Grid>
      <Note>Drills are saved in this browser only. Live scores use the market and date range selected above, so keep the range on All to see a full streak.</Note>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════
   BLIND REPLAY — judge your own charts without the result
═══════════════════════════════════════════════════ */
function BlindReplay({trades,fetchImages}) {
  const money = useMoney();
  const [card,setCard] = useState(null);
  const [status,setStatus] = useState('idle');
  const [guess,setGuess] = useState(null);
  const [take,setTake] = useState(null);
  const [score,setScore] = useStored('rpt_replay',{n:0,correct:0,skipBad:0,takeBad:0});
  const seen = useRef(new Set());

  const next=async()=>{
    setStatus('loading'); setCard(null); setGuess(null); setTake(null);
    let pool=trades.filter(t=>t.pnl!==0&&!seen.current.has(t._id));
    if(!pool.length){ seen.current.clear(); pool=trades.filter(t=>t.pnl!==0); }
    const shuffled=[...pool].sort(()=>Math.random()-.5).slice(0,12);
    try {
      for (const t of shuffled) {
        seen.current.add(t._id);
        const images=await fetchImages(t._id);
        if(images?.length){ setCard({t,images}); setStatus('idle'); return; }
      }
      setStatus('none');
    } catch { setStatus('error'); }
  };
  const reveal=g=>{
    setGuess(g);
    const won=card.t.pnl>0;
    setScore(s=>({n:s.n+1,correct:s.correct+((g==='Win')===won?1:0),
      skipBad:s.skipBad+(take===false&&!won?1:0),takeBad:s.takeBad+(take===true&&!won?1:0)}));
  };
  const t=card?.t;
  return (
    <Card>
      <SectionLabel action={<Chip on={false} onClick={()=>setScore({n:0,correct:0,skipBad:0,takeBad:0})}>Reset score</Chip>}>Blind Chart Replay</SectionLabel>
      <Row style={{marginBottom:14,justifyContent:'space-between'}}>
        <Chip on onClick={next}>{status==='loading'?'Loading…':card?'Next chart →':'Start session'}</Chip>
        <span style={{fontFamily:T.mono,fontSize:12,color:T.sub}}>Reviewed {score.n} · Called right {pct(score.correct,score.n)}% · Losers you would now skip {score.skipBad}/{score.skipBad+score.takeBad}</span>
      </Row>
      {status==='none'&&<Note>No screenshot found in the trades sampled. Try again, or attach charts when logging trades.</Note>}
      {status==='error'&&<p style={{color:T.red,fontSize:12}}>Could not load the screenshot. Check the server and try again.</p>}
      {card&&(
        <>
          <Row style={{marginBottom:10}}>{[t.symbol,t.optionType||t.side,t.strategy,t.session,t.timeframe,t.rr?`Planned 1:${t.rr}`:null].filter(Boolean).map((v,i)=><Badge key={i}>{v}</Badge>)}</Row>
          {card.images.map(img=><img key={img.id||img.src} src={img.src} alt="Trade chart" style={{width:'100%',maxHeight:480,objectFit:'contain',borderRadius:3,border:`1px solid ${T.border}`,background:T.surface,marginBottom:10}}/>)}
          {!guess?(
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <Row><span style={{fontSize:12,width:150}}>1. Would you take it?</span><Chip on={take===true} onClick={()=>setTake(true)}>Take</Chip><Chip on={take===false} color={T.yellow} onClick={()=>setTake(false)}>Skip</Chip></Row>
              {take!==null&&<Row><span style={{fontSize:12,width:150}}>2. How did it end?</span><Chip on={false} onClick={()=>reveal('Win')}>Win</Chip><Chip on={false} onClick={()=>reveal('Loss')}>Loss</Chip></Row>}
            </div>
          ):(
            <div style={{padding:16,borderRadius:3,background:toneFor(t.pnl)+'15',border:`1px solid ${toneFor(t.pnl)}40`}}>
              <p style={{fontFamily:T.mono,fontSize:18,fontWeight:800,color:toneFor(t.pnl)}}>{(guess==='Win')===(t.pnl>0)?'✓ Correct':'✗ Wrong'} · {money(t.pnl)} {rOf(t)!==null&&`(${fmtR(rOf(t))})`}</p>
              <p style={{fontSize:12,color:T.sub,marginTop:6}}>{dayjs(dayKey(t)).format('DD MMM YYYY')} · Rules {t.followedRules===true?'followed':t.followedRules===false?'broken':'not logged'}{tagsOf(t).length?` · ${tagsOf(t).join(', ')}`:''}</p>
              {t.notes&&<p style={{fontSize:12,marginTop:8,whiteSpace:'pre-wrap'}}>{t.notes}</p>}
            </div>
          )}
          <Note>If your screenshots show the exit, capture the chart at entry from now on so replay stays blind.</Note>
        </>
      )}
    </Card>
  );
}

/* ═══════════════════════════════════════════════════
   EDGE QUIZ — do you actually know your numbers?
═══════════════════════════════════════════════════ */
function buildQuiz(trades, money) {
  const qs=[];
  const add=(q,answer,others,why)=>{
    const wrong=[...new Set(others)].filter(o=>o!==answer).slice(0,3);
    if(!wrong.length) return;
    const options=[answer,...wrong].sort((a,b)=>String(a).localeCompare(String(b)));
    qs.push({q,answer,options,why});
  };
  const ask=(dim,q,pickWorst)=>{
    const g=groupBy(trades,DIMENSIONS[dim]).filter(x=>x.key!=='Not set'&&x.n>=3).sort((a,b)=>b.exp-a.exp);
    if(g.length<2) return;
    const hit=pickWorst?g[g.length-1]:g[0];
    if(g.filter(x=>x.exp===hit.exp).length>1) return;
    add(q,hit.key,g.map(x=>x.key),`${hit.key}: ${money(hit.exp)} per trade over ${hit.n} trades.`);
  };
  ask('Strategy','Which strategy earns the most per trade?');
  ask('Session','Which session earns the most per trade?');
  ask('Session','Which session is your weakest per trade?',true);
  ask('Symbol','Which symbol is your weakest per trade?',true);
  ask('Weekday','Which weekday earns the most per trade?');
  ask('Direction','Which direction earns more per trade?');
  const m=groupBy(trades,mistakesOf).sort((a,b)=>a.net-b.net);
  if(m.length>=2&&m[0].net<0&&m[0].net<m[1].net) add('Which mistake has cost you the most?',m[0].key,m.map(x=>x.key),`${m[0].key}: ${money(m[0].net)} across ${m[0].n} trades.`);
  const s=summarize(trades);
  if(s.n>=5){
    const near=v=>[v,v+12,v-12,v+24,v-24].filter(x=>x>=0&&x<=100).map(x=>`${Math.round(x)}%`);
    add('What is your win rate in this period?',`${Math.round(s.wr)}%`,near(Math.round(s.wr)),`${s.wins} wins from ${s.n} trades.`);
    const wins=trades.filter(t=>t.pnl>0), losses=trades.filter(t=>t.pnl<0);
    if(wins.length&&losses.length){
      const ratio=mean(wins.map(t=>t.pnl))/Math.abs(mean(losses.map(t=>t.pnl)));
      const need=Math.round(100/(1+ratio));
      add('At your average win and loss size, what win rate do you need to break even?',`${need}%`,near(need),`Break-even = 1 ÷ (1 + ${ratio.toFixed(2)}).`);
    }
  }
  return qs;
}
function EdgeQuiz({trades}) {
  const money = useMoney();
  const qs = useMemo(()=>buildQuiz(trades,money),[trades,money]);
  const [i,setI] = useState(0);
  const [pick,setPick] = useState(null);
  const [right,setRight] = useState(0);
  const [best,setBest] = useStored('rpt_quiz_best',0);
  const restart=()=>{setI(0);setPick(null);setRight(0);};
  const q=qs[i];
  const done=qs.length>0&&i>=qs.length;
  const choose=o=>{ if(pick!==null) return; setPick(o); if(o===q.answer) setRight(r=>r+1); };
  const advance=()=>{ if(i===qs.length-1) setBest(b=>Math.max(b,pct(right,qs.length))); setI(i+1); setPick(null); };
  return (
    <Card>
      <SectionLabel action={<span style={{fontSize:11,fontFamily:T.mono,color:T.sub}}>Best {best}%</span>}>Know Your Edge Quiz</SectionLabel>
      {!qs.length?<Note>Log a few more trades with strategy and session filled in to unlock questions.</Note>
      :done?<div style={{textAlign:'center',padding:24}}><p style={{fontFamily:T.mono,fontSize:36,fontWeight:900,color:T.accent,textShadow:`0 0 20px ${T.accent}88`}}>{right}/{qs.length}</p><p style={{color:T.sub,fontSize:12,margin:'8px 0 14px'}}>Revisit the Edge tab for anything you missed.</p><Chip on onClick={restart}>Try again</Chip></div>
      :!q?<Chip on onClick={restart}>Restart</Chip>:(
        <>
          <p style={{fontSize:11,color:T.sub,fontFamily:T.mono}}>Question {i+1} of {qs.length}</p>
          <p style={{fontSize:15,fontWeight:700,margin:'8px 0 14px'}}>{q.q}</p>
          <Row>{q.options.map(o=><Chip key={o} on={pick!==null&&(o===q.answer||o===pick)} color={o===q.answer?T.green:T.red} onClick={()=>choose(o)}>{o}</Chip>)}</Row>
          {pick!==null&&<div style={{marginTop:14}}><p style={{fontSize:12,color:pick===q.answer?T.green:T.red,marginBottom:10}}>{pick===q.answer?'Correct.':`Answer: ${q.answer}.`} {q.why}</p><Chip on onClick={advance}>{i===qs.length-1?'See score':'Next →'}</Chip></div>}
        </>
      )}
    </Card>
  );
}

/* ═══════════════════════════════════════════════════
   REVIEW — week / month report card
═══════════════════════════════════════════════════ */
function Review({trades}) {
  const money = useMoney();
  const [unit,setUnit] = useState('isoWeek');
  const [back,setBack] = useState(0);
  const step=unit==='isoWeek'?'week':'month';
  const start=dayjs().subtract(back,step).startOf(unit);
  const R = useMemo(()=>{
    const from=dayjs().subtract(back,step).startOf(unit);
    const inside=(t,s)=>{ const k=dayKey(t); return k>=s.format('YYYY-MM-DD')&&k<=s.endOf(unit).format('YYYY-MM-DD'); };
    const cur=trades.filter(t=>inside(t,from)), prev=trades.filter(t=>inside(t,from.subtract(1,step)));
    const ruled=cur.filter(t=>t.followedRules===true||t.followedRules===false);
    const parts=[
      ['Rule adherence',ruled.length?pct(ruled.filter(t=>t.followedRules).length,ruled.length):null],
      ['Mistake-free trades',cur.length?pct(cur.filter(t=>!mistakesOf(t).length).length,cur.length):null],
      ['Risk logged',cur.length?pct(cur.filter(t=>rOf(t)!==null).length,cur.length):null],
      ['Losses kept within 1.1R',(()=>{ const l=cur.filter(t=>t.pnl<0&&rOf(t)!==null); return l.length?pct(l.filter(t=>rOf(t)>=-1.1).length,l.length):null; })()],
      ['Journal notes written',cur.length?pct(cur.filter(t=>t.notes&&t.notes.trim()).length,cur.length):null],
    ].filter(p=>p[1]!==null);
    const process=parts.length?Math.round(mean(parts.map(p=>p[1]))):null;
    const strat=groupBy(cur,DIMENSIONS.Strategy).filter(g=>g.key!=='Not set');
    const leak=groupBy(cur,mistakesOf).sort((a,b)=>a.net-b.net)[0];
    return {cur,s:summarize(cur),p:summarize(prev),parts,process,best:strat[0],leak};
  },[trades,back,step,unit]);
  const grade=v=>v===null?'—':v>=90?'A':v>=80?'B':v>=70?'C':v>=60?'D':'F';
  const [notes,setNotes] = useStored('rpt_reviews',{});
  const key=`${unit}:${start.format('YYYY-MM-DD')}`;
  const delta=(a,b,f)=>R.p.n?`Previous: ${f(b)} (${a>=b?'▲':'▼'})`:'No previous data';
  return (
    <div style={{display:'flex',flexDirection:'column',gap:16}}>
      <Card>
        <Row style={{justifyContent:'space-between'}}>
          <Row><Chip on={unit==='isoWeek'} onClick={()=>{setUnit('isoWeek');setBack(0);}}>Weekly</Chip><Chip on={unit==='month'} onClick={()=>{setUnit('month');setBack(0);}}>Monthly</Chip></Row>
          <Row><Chip on={false} onClick={()=>setBack(b=>b+1)}>←</Chip>
            <b style={{fontFamily:T.mono,fontSize:13}}>{start.format('DD MMM')} – {start.endOf(unit).format('DD MMM YYYY')}</b>
            <Chip on={false} onClick={()=>setBack(b=>Math.max(0,b-1))}>→</Chip></Row>
        </Row>
      </Card>
      {!R.cur.length?<Card><Empty/></Card>:(
        <>
          <Grid min={170} gap={12}>
            <Stat label="Process grade" value={`${grade(R.process)} · ${R.process??'—'}`} color={R.process>=80?T.green:R.process>=60?T.yellow:T.red} sub="Scores behaviour, not profit"/>
            <Stat label="Net P&L" value={money(R.s.net)} color={toneFor(R.s.net)} sub={delta(R.s.net,R.p.net,money)}/>
            <Stat label="Win rate" value={`${R.s.wr}%`} sub={delta(R.s.wr,R.p.wr,v=>`${v}%`)}/>
            <Stat label="Trades" value={R.s.n} sub={delta(R.s.n,R.p.n,v=>v)}/>
            <Stat label="Average R" value={fmtR(R.s.avgR)} color={toneFor(R.s.avgR||0)}/>
          </Grid>
          <Grid>
            <Card><SectionLabel>Process Scorecard</SectionLabel>
              {R.parts.map(([l,v])=>(
                <div key={l} style={{marginBottom:12}}>
                  <Row style={{justifyContent:'space-between',marginBottom:5}}><span style={{fontSize:12}}>{l}</span><span style={{fontFamily:T.mono,fontSize:12,fontWeight:800}}>{v}%</span></Row>
                  <div style={{height:5,background:'rgba(255,255,255,.05)',borderRadius:1}}><div style={{width:`${v}%`,height:'100%',borderRadius:1,boxShadow:`0 0 8px ${v>=80?T.green:v>=60?T.yellow:T.red}`,background:v>=80?T.green:v>=60?T.yellow:T.red}}/></div>
                </div>
              ))}
            </Card>
            <Card><SectionLabel>Takeaways</SectionLabel>
              <p style={{fontSize:13,marginBottom:10}}>✅ <b>Keep:</b> {R.best&&R.best.net>0?`${R.best.key} made ${money(R.best.net)} over ${R.best.n} trades.`:'No strategy finished positive.'}</p>
              <p style={{fontSize:13,marginBottom:10}}>🛠 <b>Fix:</b> {R.leak&&R.leak.net<0?`${R.leak.key} cost ${money(R.leak.net)}.`:R.parts.length?`Raise "${[...R.parts].sort((a,b)=>a[1]-b[1])[0][0]}".`:'Log rules and risk on each trade.'}</p>
              <p style={{fontSize:9,color:T.muted,textTransform:'uppercase',letterSpacing:'.12em',margin:'14px 0 6px',fontWeight:700}}>// your review</p>
              <textarea value={notes[key]||''} onChange={e=>setNotes(n=>({...n,[key]:e.target.value}))} rows={5}
                placeholder="What did I do well? What will I change? What is my one focus next period?"
                style={{width:'100%',boxSizing:'border-box',background:T.surface,border:`1px solid ${T.border}`,borderRadius:3,color:T.text,padding:12,fontSize:12,fontFamily:T.sans,resize:'vertical',outline:'none'}}/>
              <Note>Saved in this browser only.</Note>
            </Card>
          </Grid>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   LEARN — every metric explained with your numbers
═══════════════════════════════════════════════════ */
function Learn({S}) {
  const money = useMoney();
  const [q,setQ] = useState('');
  const items=[
    ['Win Rate',`${S.wr}%`,'Wins ÷ all trades','How often you are right. It says nothing about size.','Read it together with average R:R.'],
    ['Expectancy',money(S.exp),'Net P&L ÷ trades','What one more trade is worth on average.','Above zero means the sample has an edge. Raise it before raising size.'],
    ['Profit Factor',S.pf,'Gross profit ÷ gross loss','Money made for each unit lost.','Below 1 loses. Above 1.5 is healthy. Very high on few trades is usually luck.'],
    ['Avg R:R',S.rr,'Average win ÷ average loss','Size of winners against losers.','Break-even win rate is 1 ÷ (1 + this).'],
    ['Max Drawdown',money(S.maxDD),'Largest fall from an equity peak','The worst stretch you had to sit through.','Size so that twice this amount is survivable.'],
    ['Recovery Factor',S.recovery,'Net P&L ÷ max drawdown','How well profit pays for the pain.','Above 2 is comfortable.'],
    ['Sharpe',S.sharpe,'Mean daily P&L ÷ its std dev × √252','Smoothness of daily results.','Needs 5+ trading days. Above 1 is good.'],
    ['Sortino',S.sortino,'Like Sharpe, counting only downside','Ignores swings in your favour.','Far above Sharpe means volatility comes mostly from wins.'],
    ['VaR (95%)',money(S.var95),'5th percentile of daily P&L','About 1 trading day in 20 loses at least this much.','Compare with your max daily loss rule.'],
    ['Kelly %',`${Math.max(0,S.kelly).toFixed(1)}%`,'Win rate − (loss rate ÷ R:R)','Theoretical growth-maximising risk fraction.','Very aggressive in practice and sensitive to noise. It is not a sizing instruction.'],
    ['R-Multiple','per trade','P&L ÷ amount risked','Puts trades of different size on one scale.','Log risk on every trade to unlock the Risk tab.'],
    ['SQN','Risk tab','Mean R ÷ std dev of R × √n (max 100)','How reliable the edge is, not only how big.','Above 2 is workable.'],
    ['95% range','Edge tab','Wilson score interval','The plausible span of your true win rate.','More trades narrow it.'],
  ].filter(i=>(i[0]+i[3]).toLowerCase().includes(q.toLowerCase()));
  return (
    <Card>
      <SectionLabel action={<input value={q} onChange={e=>setQ(e.target.value)} placeholder="grep metric…" style={{padding:'6px 12px',background:T.surface,border:`1px solid ${T.border}`,borderRadius:3,color:T.text,fontSize:11,fontFamily:T.mono,outline:'none'}}/>}>Metric Guide</SectionLabel>
      <Grid min={270} gap={12}>
        {items.map(([name,val,formula,means,use])=>(
          <div key={name} style={{background:T.surface,border:`1px solid ${T.border}`,borderLeft:`2px solid ${T.accent}`,borderRadius:3,padding:16}}>
            <Row style={{justifyContent:'space-between',marginBottom:8}}><b style={{fontSize:13}}>{name}</b><span style={{fontFamily:T.mono,color:T.accent,fontWeight:800,fontSize:13}}>{val}</span></Row>
            <p style={{fontFamily:T.mono,fontSize:10,color:T.yellow,marginBottom:8}}>{formula}</p>
            <p style={{fontSize:12,marginBottom:6}}>{means}</p>
            <p style={{fontSize:11,color:T.muted}}>{use}</p>
          </div>
        ))}
      </Grid>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════ */
const Reports = () => {
  const { trades: rawTrades, loading, fetchTradeImages } = useTrades();
  const [range,   setRange]     = useState('All');
  const [tab,     setTab]       = useState('overview');
  const [logFilter, setLogFilter] = useState('all');
  const [logSort, setLogSort]   = useState({key:'date',dir:-1});
  const [logSym,  setLogSym]    = useState('');
  const [logPage, setLogPage]   = useState(0);
  const [curPick, setCurPick]   = useState(null);
  const [copied,  setCopied]    = useState('');

  /* Only trades with a result count. Currencies are kept apart. */
  const closed = useMemo(()=>rawTrades
    .filter(t=>t.pnl!==null&&t.pnl!==undefined&&t.pnl!==''&&!Number.isNaN(Number(t.pnl)))
    .map(t=>({...t,pnl:Number(t.pnl)})),[rawTrades]);
  const inrCount = useMemo(()=>closed.filter(t=>currencyOf(t)==='INR').length,[closed]);
  const usdCount = closed.length - inrCount;
  const currency = curPick || (inrCount>usdCount?'INR':'USD');
  const money = useMemo(()=>makeMoney(currency),[currency]);
  const allTrades = useMemo(()=>closed.filter(t=>currencyOf(t)===currency),[closed,currency]);
  const trades = useMemo(() => applyRange(allTrades, range), [allTrades, range]);
  const openCount = rawTrades.length - closed.length;

  /* ── Core stats ── */
  const S = useMemo(() => {
    const winners = trades.filter(t=>t.pnl>0);
    const losers  = trades.filter(t=>t.pnl<0);
    const netPnl  = trades.reduce((s,t)=>s+t.pnl,0);
    const wr      = pct(winners.length,trades.length);
    const avgWin  = winners.length?winners.reduce((s,t)=>s+t.pnl,0)/winners.length:0;
    const avgLoss = losers.length?Math.abs(losers.reduce((s,t)=>s+t.pnl,0)/losers.length):0;
    const gProfit = winners.reduce((s,t)=>s+t.pnl,0);
    const gLoss   = Math.abs(losers.reduce((s,t)=>s+t.pnl,0));
    const pf      = gLoss?fix2(gProfit/gLoss):(winners.length?99:0);
    const rr      = avgLoss?fix2(avgWin/avgLoss):0;
    const exp     = trades.length?fix2(netPnl/trades.length):0;
    const decided = winners.length+losers.length;
    const p       = decided?winners.length/decided:0;
    const kelly   = rr>0?(p-(1-p)/rr)*100:0;

    const dayMap={};
    trades.forEach(t=>{ const k=dayKey(t); dayMap[k]=(dayMap[k]||0)+t.pnl; });
    const dayArr=Object.values(dayMap);
    const sharpe =calcSharpe(dayArr);
    const sortino=calcSortino(dayArr);
    const var95  =calcVaR(dayArr);
    const pDays  =dayArr.filter(v=>v>0).length;
    const lDays  =dayArr.filter(v=>v<0).length;
    const cons   =pDays/Math.max(dayArr.length,1);

    const sorted=chronological(trades);
    const maxDD=summarize(trades).dd;
    const recovery=maxDD>0?fix2(netPnl/maxDD):0;

    let bStr=0,wStr=0,cur=0;
    sorted.forEach(t=>{ if(t.pnl>0){cur=Math.max(cur,0)+1;bStr=Math.max(bStr,cur);} else if(t.pnl<0){cur=Math.min(cur,0)-1;wStr=Math.max(wStr,Math.abs(cur));} });

    const score=scoreOf(wr,pf,sharpe,rr,cons);

    return {
      netPnl,winners,losers,wr,avgWin,avgLoss,gProfit,gLoss,pf,rr,exp,kelly,
      sharpe,sortino,var95,recovery,maxDD,pDays,lDays,cons,score,
      bStr,wStr,best:trades.length?Math.max(...trades.map(t=>t.pnl)):0,
      worst:trades.length?Math.min(...trades.map(t=>t.pnl)):0,
      total:trades.length,sorted,
    };
  },[trades]);

  /* ── Chart data ── */
  const CD = useMemo(()=>{
    const {sorted}=S;
    let cum=0,peak=0;
    const equity=[];
    sorted.forEach(t=>{
      cum+=t.pnl; if(cum>peak)peak=cum;
      equity.push({date:dayjs(dayKey(t)).format('DD MMM YY'),pnl:fix2(cum),drawdown:fix2(cum-peak)});
    });

    const dm={};
    sorted.forEach(t=>{ const k=dayjs(dayKey(t)).format('DD MMM YY'); if(!dm[k])dm[k]={pnl:0,count:0}; dm[k].pnl+=t.pnl; dm[k].count++; });
    const daily=Object.entries(dm).map(([date,d])=>({date,pnl:fix2(d.pnl),count:d.count}));

    const mm={};
    sorted.forEach(t=>{ const k=dayjs(dayKey(t)).format('MMM YY'); mm[k]=(mm[k]||0)+t.pnl; });
    const monthly=Object.entries(mm).map(([month,pnl])=>({month,pnl:fix2(pnl)}));

    const dowPnl={Mon:0,Tue:0,Wed:0,Thu:0,Fri:0,Sat:0,Sun:0};
    const dowCnt={Mon:0,Tue:0,Wed:0,Thu:0,Fri:0,Sat:0,Sun:0};
    sorted.forEach(t=>{ const d=dayjs(dayKey(t)).format('ddd'); if(d in dowPnl){dowPnl[d]+=t.pnl;dowCnt[d]++;} });
    const dow=Object.entries(dowPnl).map(([day,pnl])=>({day,pnl:fix2(pnl),avg:dowCnt[day]?fix2(pnl/dowCnt[day]):0}));

    const sm={};
    trades.forEach(t=>{ if(!sm[t.symbol])sm[t.symbol]={pnl:0,count:0,wins:0}; sm[t.symbol].pnl+=t.pnl; sm[t.symbol].count++; if(t.pnl>0)sm[t.symbol].wins++; });
    const symbols=Object.entries(sm).map(([s,d])=>({symbol:s,pnl:fix2(d.pnl),count:d.count,wr:pct(d.wins,d.count),avg:fix2(d.pnl/d.count),wins:d.wins,losses:d.count-d.wins})).sort((a,b)=>b.pnl-a.pnl);

    /* Buckets scale with your typical trade size, so they work in ₹ and $ */
    const unit=Math.max(1,Math.round(mean(trades.map(t=>Math.abs(t.pnl)))));
    const short=v=>Math.abs(v)>=1000?`${+(v/1000).toFixed(1)}k`:`${v}`;
    const buckets=[
      [`< -${short(2*unit)}`,-Infinity,-2*unit,T.red],
      [`-${short(2*unit)} to -${short(unit)}`,-2*unit,-unit,'#ff7a7a'],
      [`-${short(unit)} to 0`,-unit,0,T.yellow],
      [`0 to ${short(unit)}`,0,unit,'#7af7b8'],
      [`${short(unit)} to ${short(2*unit)}`,unit,2*unit,T.green],
      [`> ${short(2*unit)}`,2*unit,Infinity,'#00ffca'],
    ].map(([label,lo,hi,color])=>({label,color,count:trades.filter(t=>t.pnl>=lo&&t.pnl<hi).length}));

    return {equity,daily,monthly,dow,symbols,buckets};
  },[trades,S]);

  /* ── Behavioral analysis ── */
  const behaviors = useMemo(()=>{
    const {sorted,wr,wStr,avgLoss}=S;
    const flags=[];
    const ctx=withContext(sorted);
    const revenge=ctx.filter(c=>c.prev&&c.prev.pnl<0&&Math.abs(c.prev.pnl)>=avgLoss).length;
    const dcnt={};
    sorted.forEach(t=>{ const k=dayKey(t); dcnt[k]=(dcnt[k]||0)+1; });
    const overtrade=Object.values(dcnt).filter(c=>c>5).length;
    if(revenge>2)     flags.push({icon:'⚠️',color:T.red,    label:'Possible Revenge Trading',  detail:`${revenge} trades taken the same day right after an above-average loss`});
    if(overtrade>0)   flags.push({icon:'🔥',color:T.yellow, label:'Overtrading Detected',       detail:`${overtrade} day(s) with more than 5 trades`});
    if(S.total&&wr<45&&S.exp<=0) flags.push({icon:'📉',color:T.red,label:'Low Win Rate With Negative Expectancy',detail:'Focus on trade selection and only take high-conviction setups'});
    if(wStr>=4)       flags.push({icon:'❄️',color:T.blue,  label:'Extended Loss Streak',        detail:`${wStr} consecutive losses. Review your risk rules`});
    if(S.rr>2)        flags.push({icon:'🎯',color:T.green,  label:'Excellent R:R Ratio',        detail:`Avg winner is ${S.rr}× your avg loser. Protect this`});
    if(S.bStr>=5)     flags.push({icon:'🔥',color:T.green,  label:`${S.bStr}-Trade Win Streak`, detail:'Strong momentum. Stay disciplined and avoid overconfidence'});
    if(S.pf>2&&S.total>=20) flags.push({icon:'💎',color:T.accent,label:'Strong Profit Factor',   detail:`${S.pf} over ${S.total} trades. Above 1.5 is healthy`});
    if(S.netPnl>0&&S.maxDD>S.netPnl*0.5) flags.push({icon:'🚨',color:T.red,label:'High Drawdown Warning',detail:`Worst drawdown ${money(S.maxDD)} is over half of net profit. Consider tightening risk per trade`});
    const noRisk=sorted.filter(t=>rOf(t)===null).length;
    if(noRisk>S.total*0.3) flags.push({icon:'📝',color:T.yellow,label:'Risk Not Logged',detail:`${noRisk} trades have no risk amount, which limits R analysis`});
    if(!flags.length) flags.push({icon:'✅',color:T.accent, label:'No Major Behavioral Issues', detail:'Keep monitoring as you add more trades'});
    return flags;
  },[S,money]);

  /* ── Coach (runs locally on your data) ── */
  const insights = useMemo(()=>{
    if(!trades.length) return [];
    const out=[];
    const add=(title,text,color)=>out.push({title,text,color});
    add('Edge',S.exp>0
      ?`Each trade is worth ${money(S.exp)} on average over ${S.total} trades${S.total<30?'. Under 30 trades, treat this as provisional':''}.`
      :`Each trade averages ${money(S.exp)}. Hold or cut size until this turns positive.`,S.exp>0?T.green:T.red);
    const leak=groupBy(trades,mistakesOf).sort((a,b)=>a.net-b.net)[0];
    if(leak&&leak.net<0) add('Biggest leak',`"${leak.key}" appears on ${leak.n} trades netting ${money(leak.net)}. Start the matching drill in the Training tab.`,T.red);
    [['Strategy','setup'],['Session','session']].forEach(([dim,word])=>{
      const g=groupBy(trades,DIMENSIONS[dim]).filter(x=>x.key!=='Not set'&&x.n>=5).sort((a,b)=>b.exp-a.exp);
      if(g.length&&g[0].exp>0) add(`Best ${word}`,`${g[0].key}: ${money(g[0].exp)} per trade over ${g[0].n} trades. Give it priority.`,T.green);
      if(g.length>1&&g[g.length-1].exp<0) { const w=g[g.length-1]; add(`Weakest ${word}`,`${w.key}: ${money(w.exp)} per trade over ${w.n} trades. Pause it or demand an A+ setup.`,T.yellow); }
    });
    const later=withContext(trades).filter(c=>c.num>=3).map(c=>c.t);
    if(later.length>=5&&summarize(later).exp<0) add('Trade count',`Your 3rd and later trades of the day netted ${money(summarize(later).net)}. Try a 2-trade cap.`,T.yellow);
    const broke=trades.filter(t=>t.followedRules===false);
    if(broke.length) add('Rules',`${broke.length} rule-breaking trades netted ${money(summarize(broke).net)}.`,summarize(broke).net<0?T.red:T.yellow);
    if(S.rr>0) add('Break-even bar',`At ${S.rr} average R:R you need about ${(100/(1+S.rr)).toFixed(0)}% wins. You are at ${S.wr}%.`,T.accent);
    return out;
  },[trades,S,money]);

  const copyPrompt=async()=>{
    const list=insights.map(i=>`- ${i.title}: ${i.text}`).join('\n');
    const text=`Act as my trading performance coach. Period: ${range}, currency: ${currency}, ${S.total} trades.
Net P&L ${money(S.netPnl)}, win rate ${S.wr}%, profit factor ${S.pf}, expectancy ${money(S.exp)}, avg R:R ${S.rr}, max drawdown ${money(S.maxDD)}, Sharpe ${S.sharpe}, Sortino ${S.sortino}, best streak ${S.bStr}, worst streak ${S.wStr}.
Findings:
${list}
Strategies: ${groupBy(trades,DIMENSIONS.Strategy).map(g=>`${g.key} (${g.n}t, ${g.wr}%, ${money(g.net)})`).join('; ')}
Give me 4 specific actions and one drill for the next 10 trading days. Flag any conclusion the sample size cannot support.`;
    try { await navigator.clipboard.writeText(text); setCopied('Copied. Paste it into Claude.'); }
    catch { setCopied('Clipboard blocked by the browser.'); }
  };

  /* ── Trade log ── */
  const logTrades = useMemo(()=>{
    let t=[...trades];
    if(logFilter==='winners') t=t.filter(x=>x.pnl>0);
    if(logFilter==='losers')  t=t.filter(x=>x.pnl<0);
    if(logSym) t=t.filter(x=>x.symbol?.toLowerCase().includes(logSym.toLowerCase()));
    t.sort((a,b)=>{
      const va=logSort.key==='date'?dayKey(a):a[logSort.key]??'';
      const vb=logSort.key==='date'?dayKey(b):b[logSort.key]??'';
      const c=va>vb?1:va<vb?-1:String(a.createdAt||'').localeCompare(String(b.createdAt||''));
      return logSort.dir*c;
    });
    return t;
  },[trades,logFilter,logSym,logSort]);

  const sortBy=key=>{setLogSort(s=>({key,dir:s.key===key?-s.dir:-1}));setLogPage(0);};
  const sortArrow=key=>logSort.key===key?(logSort.dir===-1?'↓':'↑'):'↕';

  /* Running P&L always follows time order, whatever the table is sorted by */
  const running = useMemo(()=>{
    let cum=0; const m=new Map(); S.sorted.forEach(t=>{ cum+=t.pnl; m.set(t,fix2(cum)); }); return m;
  },[S]);
  const PAGE=50;
  const pages=Math.max(1,Math.ceil(logTrades.length/PAGE));
  const page=Math.min(logPage,pages-1);

  /* ── CSV export ── */
  const exportCSV=()=>{
    const esc=v=>{ let s=String(v??''); if(/^[=+@]/.test(s)) s=`'${s}`; return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s; };
    const head=['Date','Symbol','Side','Strategy','Session','Timeframe','Planned RR','Risk','P&L','R','Followed rules','Tags','Notes','Cumulative'];
    const rows=S.sorted.map(t=>[dayKey(t),t.symbol,t.optionType||t.side,t.strategy,t.session,t.timeframe,t.rr,t.riskAmount,t.pnl,
      rOf(t)===null?'':fix2(rOf(t)),t.followedRules,tagsOf(t).join('; '),t.notes,running.get(t)].map(esc).join(','));
    const blob=new Blob(['\ufeff'+[head.join(','),...rows].join('\n')],{type:'text/csv'});
    const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:`trades_${currency}_${range}.csv`});
    a.click(); URL.revokeObjectURL(a.href);
  };

  if (loading) return <ReportsLoader />;

  const TABS=['overview','deep dive','edge','symbols','behavior','discipline','mindset','risk','training','review','coach','learn'];
  const {netPnl,wr,pf,sharpe,sortino,rr,exp,kelly,best,worst,maxDD,var95,recovery,score,pDays,lDays,bStr,wStr,total,avgWin,avgLoss,gProfit,gLoss}=S;

  const panel = {background:'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))',border:`1px solid ${T.border}`,borderRadius:4,position:'relative'};
  const gridLine = 'rgba(0,255,156,0.05)';
  const tick = {fill:T.muted,fontSize:9,fontFamily:T.mono};

  /* ─────────────────────────────────────────────
     RENDER
  ───────────────────────────────────────────── */
  return (
    <MoneyCtx.Provider value={money}>
    <div className="rpt-root">

      {/* background effects */}
      <div className="rpt-fx" aria-hidden="true"><MatrixRain /></div>
      <div className="rpt-scan" aria-hidden="true" />

      <div className="rpt-content" style={{padding:'24px 28px'}}>

      {/* ══ HEADER ══ */}
      <div className="rpt-fade" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:12,marginBottom:24}}>
        <div>
          <div style={{fontSize:10.5,color:T.muted,letterSpacing:'.04em',marginBottom:8}}>
            <span style={{color:T.green}}>trader@journal</span>:<span style={{color:T.blue}}>~</span>$ ./reports --range {range} --ccy {currency}
          </div>
          <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
            <h1 className="rpt-glitch" data-text="PERFORMANCE_ANALYTICS"
              style={{margin:0,fontFamily:T.mono,fontSize:26,fontWeight:800,letterSpacing:'.08em'}}>
              PERFORMANCE_ANALYTICS
            </h1>
            <span className="rpt-cur" style={{height:24,width:11}}/>
          </div>
          <p style={{color:T.muted,fontSize:10.5,letterSpacing:'.04em',marginTop:8}}>
            &gt; <span style={{color:T.text}}>{total}</span> trades in view <span style={{color:T.dim2}}>// {allTrades.length} closed in {currency}{openCount>0?` // ${openCount} without P&L excluded`:''}</span>
          </p>
        </div>
        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          {inrCount>0&&usdCount>0&&['USD','INR'].map(c=>(
            <Chip key={c} on={currency===c} onClick={()=>{setCurPick(c);setLogPage(0);}}>{c==='USD'?`$ Markets (${usdCount})`:`₹ Options (${inrCount})`}</Chip>
          ))}
          <div style={{display:'flex',background:T.card,border:`1px solid ${T.border}`,borderRadius:3,overflow:'hidden'}}>
            {RANGE_OPTS.map(r=>(
              <button key={r} onClick={()=>{setRange(r);setLogPage(0);}} style={{
                padding:'7px 13px',fontSize:11,fontFamily:T.mono,fontWeight:800,border:'none',cursor:'pointer',
                letterSpacing:'.06em',background:range===r?T.accent:'transparent',
                color:range===r?T.bg:T.sub,transition:'all .15s'}}>
                {r}
              </button>
            ))}
          </div>
          <button onClick={exportCSV} className="rpt-btn" style={{
            padding:'7px 14px',fontSize:11,fontFamily:T.mono,fontWeight:800,background:'transparent',letterSpacing:'.06em',
            border:`1px solid ${T.border}`,borderRadius:3,color:T.sub,cursor:'pointer',transition:'all .15s'}}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=T.accent;e.currentTarget.style.color=T.accent;}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.color=T.sub;}}>
            ↓ EXPORT CSV
          </button>
        </div>
      </div>

      {/* ══ HERO ROW ══ */}
      <div className="rpt-fade" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(260px,100%),1fr))',gap:16,marginBottom:16,animationDelay:'50ms'}}>

        {/* Net P&L card */}
        <div style={{...panel,background:netPnl>=0?`linear-gradient(135deg,${T.greenDim},rgba(5,9,9,.94))`:`linear-gradient(135deg,${T.redDim},rgba(5,9,9,.94))`,
          border:`1px solid ${netPnl>=0?T.green+'40':T.red+'40'}`,padding:22,
          display:'flex',flexDirection:'column',justifyContent:'space-between',gap:14}}>
          <Corners/>
          <p style={{fontFamily:T.sans,fontSize:9,color:T.muted,letterSpacing:'.14em',textTransform:'uppercase',fontWeight:700}}><span style={{color:T.green,marginRight:5}}>&gt;</span>NET_PNL</p>
          <div>
            <p style={{fontFamily:T.mono,fontSize:30,fontWeight:800,letterSpacing:'-.03em',color:netPnl>=0?T.green:T.red,lineHeight:1.1,textShadow:`0 0 20px ${netPnl>=0?T.green:T.red}66`}}>
              <AnimNum value={netPnl} fmt={v=>money(v)}/>
            </p>
            <p style={{fontFamily:T.sans,fontSize:10.5,color:T.muted,marginTop:8}}>{total} trades · {pDays}d profit / {lDays}d loss</p>
          </div>
        </div>

        {/* Score + key metrics */}
        <div style={{...panel,padding:22,display:'flex',alignItems:'center',flexWrap:'wrap',gap:28}}>
          <Corners/>
          <div style={{display:'flex',flexDirection:'column',alignItems:'center'}}>
            <ScoreGauge score={score}/>
            <p style={{fontFamily:T.sans,fontSize:8.5,color:T.muted,letterSpacing:'.14em',textTransform:'uppercase',marginTop:4}}>PERFORMANCE_SCORE</p>
          </div>
          <div style={{flex:1,display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16}}>
            {[
              {l:'Win Rate',      v:`${wr}%`,            c:wr>=50?T.green:T.yellow},
              {l:'Profit Factor', v:pf,                  c:pf>=1.5?T.green:T.yellow},
              {l:'Sharpe Ratio',  v:sharpe,              c:sharpe>=1?T.green:sharpe>=0?T.yellow:T.red},
              {l:'Expectancy',    v:money(exp), c:exp>=0?T.green:T.red},
              {l:'Avg R:R',       v:rr,                  c:rr>=1.5?T.green:T.yellow},
              {l:'Kelly %',       v:`${Math.max(0,kelly).toFixed(1)}%`, c:kelly>0?T.accent:T.red},
            ].map(({l,v,c})=>(
              <div key={l}>
                <p style={{fontFamily:T.sans,fontSize:8.5,color:T.muted,marginBottom:3,letterSpacing:'.1em',textTransform:'uppercase',fontWeight:700}}>{l}</p>
                <p style={{fontFamily:T.mono,fontSize:14,fontWeight:800,color:c,textShadow:`0 0 14px ${c}55`}}>{v}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Risk panel */}
        <div style={{...panel,padding:22,display:'flex',flexDirection:'column',gap:14}}>
          <Corners/>
          <p style={{fontFamily:T.sans,fontSize:9,color:T.muted,letterSpacing:'.14em',textTransform:'uppercase',fontWeight:700}}><span style={{color:T.green,marginRight:5}}>&gt;</span>RISK_METRICS</p>
          {[
            {l:'Max Drawdown', v:money(maxDD),        c:T.yellow},
            {l:'VaR (95%)',    v:money(var95),c:T.yellow},
            {l:'Sortino',      v:sortino,              c:sortino>=1?T.green:T.yellow},
            {l:'Recovery Factor', v:recovery,         c:recovery>=2?T.green:T.yellow},
          ].map(({l,v,c})=>(
            <div key={l} style={{display:'flex',alignItems:'baseline',gap:8}}>
              <span style={{fontFamily:T.sans,fontSize:11,color:T.sub}}>{l}</span>
              <i style={{flex:1,borderBottom:'1px dotted rgba(0,255,156,.2)',transform:'translateY(-3px)'}}/>
              <span style={{fontFamily:T.mono,fontSize:13,fontWeight:800,color:c}}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ══ SECONDARY KPIs ══ */}
      <div className="rpt-fade" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,marginBottom:22,animationDelay:'100ms'}}>
        <Pill delay={0}   label="Best Trade"   value={money(best)}  color={T.green}/>
        <Pill delay={40}  label="Worst Trade"  value={money(worst)} color={T.red}/>
        <Pill delay={80}  label="Best Streak"  value={`${bStr} wins`}        color={T.green} sub={`${wStr} worst loss streak`}/>
        <Pill delay={120} label="Avg Win"       value={money(avgWin)} color={T.green} sub={`Avg loss: ${money(avgLoss)}`}/>
        <Pill delay={160} label="Gross Profit"  value={money(gProfit)} color={T.blue} sub={`Gross loss: ${money(gLoss)}`}/>
      </div>

      {/* ══ TABS ══ */}
      <div style={{display:'flex',overflowX:'auto',borderBottom:`1px solid ${T.border}`,marginBottom:20}}>
        {TABS.map(t=>(
          <button key={t} onClick={()=>setTab(t)} style={{
            padding:'9px 16px',fontSize:10.5,fontFamily:T.mono,fontWeight:800,border:'none',cursor:'pointer',
            background:tab===t?'linear-gradient(to top,rgba(0,255,156,.08),transparent)':'transparent',textTransform:'uppercase',letterSpacing:'.1em',whiteSpace:'nowrap',
            color:tab===t?T.accent:T.muted,
            textShadow:tab===t?`0 0 12px ${T.accent}88`:'none',
            borderBottom:`2px solid ${tab===t?T.accent:'transparent'}`,
            marginBottom:-1,transition:'color .15s'}}>
            {tab===t?'> ':''}{t.replace(' ','_')}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════
          OVERVIEW
      ════════════════════════════════ */}
      {tab==='overview'&&(
        <div style={{display:'flex',flexDirection:'column',gap:16}}>

          {/* Equity curve */}
          <Card>
            <SectionLabel>Equity_Curve <span style={{color:T.muted,fontSize:9,marginLeft:8,fontWeight:500}}>drawdown overlaid (dashed, right axis)</span></SectionLabel>
            {!CD.equity.length?<Empty/>:(
              <div style={{filter:`drop-shadow(0 0 6px ${(netPnl>=0?T.green:T.red)}66)`}}>
              <ResponsiveContainer width="100%" height={230}>
                <ComposedChart data={CD.equity}>
                  <defs>
                    <linearGradient id="eqG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={netPnl>=0?T.green:T.red} stopOpacity={.35}/>
                      <stop offset="100%" stopColor={netPnl>=0?T.green:T.red} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                  <XAxis dataKey="date" tick={tick} axisLine={false} tickLine={false}/>
                  <YAxis yAxisId="l" tick={tick} axisLine={false} tickLine={false}/>
                  <YAxis yAxisId="r" orientation="right" tick={tick} axisLine={false} tickLine={false}/>
                  <Tooltip content={<ChartTip/>}/>
                  <ReferenceLine yAxisId="l" y={0} stroke={T.muted+'60'}/>
                  <Area yAxisId="l" type="monotone" dataKey="pnl" stroke={netPnl>=0?T.green:T.red}
                    strokeWidth={2.5} fill="url(#eqG)" dot={false}
                    activeDot={{r:5,fill:netPnl>=0?T.green:T.red}}/>
                  <Line yAxisId="r" type="monotone" dataKey="drawdown" stroke={T.red+'80'}
                    strokeWidth={1.5} dot={false} strokeDasharray="4 3"/>
                </ComposedChart>
              </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* Daily + Monthly */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(360px,100%),1fr))',gap:16}}>
            <Card>
              <SectionLabel>Daily_PnL</SectionLabel>
              {!CD.daily.length?<Empty/>:(
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={CD.daily} barSize={10}>
                    <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                    <XAxis dataKey="date" tick={tick} axisLine={false} tickLine={false}/>
                    <YAxis tick={tick} axisLine={false} tickLine={false}/>
                    <Tooltip content={<ChartTip/>}/>
                    <ReferenceLine y={0} stroke={T.border}/>
                    <Bar dataKey="pnl" radius={[2,2,0,0]}>
                      {CD.daily.map((e,i)=><Cell key={i} fill={e.pnl>=0?T.green:T.red}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>
            <Card>
              <SectionLabel>Monthly_PnL</SectionLabel>
              {!CD.monthly.length?<Empty/>:(
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={CD.monthly} barSize={22}>
                    <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                    <XAxis dataKey="month" tick={tick} axisLine={false} tickLine={false}/>
                    <YAxis tick={tick} axisLine={false} tickLine={false}/>
                    <Tooltip content={<ChartTip/>}/>
                    <ReferenceLine y={0} stroke={T.border}/>
                    <Bar dataKey="pnl" radius={[2,2,0,0]}>
                      {CD.monthly.map((e,i)=><Cell key={i} fill={e.pnl>=0?T.green:T.red}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>
          </div>

          {/* 52-week heatmap */}
          <Card>
            <SectionLabel>52_Week_PnL_Heatmap</SectionLabel>
            <Heatmap trades={trades}/>
          </Card>

          {/* DOW + distribution */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(360px,100%),1fr))',gap:16}}>
            <Card>
              <SectionLabel>Day_Of_Week_PnL</SectionLabel>
              {!CD.dow.some(d=>d.pnl!==0)?<Empty/>:(
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={CD.dow} barSize={36}>
                    <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                    <XAxis dataKey="day" tick={{fill:T.sub,fontSize:12,fontFamily:T.mono}} axisLine={false} tickLine={false}/>
                    <YAxis tick={tick} axisLine={false} tickLine={false}/>
                    <Tooltip content={<ChartTip/>}/>
                    <ReferenceLine y={0} stroke={T.border}/>
                    <Bar dataKey="pnl" radius={[2,2,0,0]}>
                      {CD.dow.map((e,i)=><Cell key={i} fill={e.pnl>=0?T.green:T.red}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>
            <Card>
              <SectionLabel>PnL_Distribution</SectionLabel>
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={CD.buckets} barSize={32}>
                  <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                  <XAxis dataKey="label" tick={{fill:T.muted,fontSize:8,fontFamily:T.mono}} axisLine={false} tickLine={false}/>
                  <YAxis tick={tick} axisLine={false} tickLine={false}/>
                  <Tooltip {...TIP} formatter={v=>[v,'Trades']}/>
                  <Bar dataKey="count" radius={[2,2,0,0]}>
                    {CD.buckets.map((e,i)=><Cell key={i} fill={e.color}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </div>
      )}

      {/* ════════════════════════════════
          DEEP DIVE
      ════════════════════════════════ */}
      {tab==='deep dive'&&(
        <div style={{display:'flex',flexDirection:'column',gap:16}}>

          {/* 8-metric grid */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12}}>
            {[
              {l:'Sharpe Ratio',  v:sharpe,              sub:'Risk-adj. return (>1 good)',    c:sharpe>=1?T.green:sharpe>=0?T.yellow:T.red},
              {l:'Sortino Ratio', v:sortino,             sub:'Downside-only risk (>1 good)',  c:sortino>=1?T.green:T.yellow},
              {l:'Recovery Factor',v:recovery,           sub:'Net P&L / max drawdown',        c:recovery>=2?T.green:T.yellow},
              {l:'VaR (95%)',     v:money(var95),sub:'5th percentile daily result',    c:T.red},
              {l:'Kelly %',       v:`${Math.max(0,kelly).toFixed(1)}%`,sub:'Theoretical, very aggressive',c:T.accent},
              {l:'Max Drawdown',  v:money(maxDD),        sub:'Peak-to-trough decline',        c:T.yellow},
              {l:'Expectancy',    v:money(exp), sub:'Avg dollar per trade',          c:exp>=0?T.green:T.red},
              {l:'Profit Factor', v:pf,                  sub:'Gross profit ÷ gross loss',     c:pf>=1.5?T.green:T.yellow},
            ].map(({l,v,sub,c})=>(
              <div key={l} style={{...panel,borderLeft:`2px solid ${c}`,padding:'14px 16px'}}>
                <p style={{fontFamily:T.sans,fontSize:8.5,color:T.muted,textTransform:'uppercase',letterSpacing:'.12em',marginBottom:6,fontWeight:700}}><span style={{color:c,marginRight:5}}>&gt;</span>{l}</p>
                <p style={{fontFamily:T.mono,fontSize:20,fontWeight:800,color:c,marginBottom:4,textShadow:`0 0 18px ${c}55`}}>{v}</p>
                <p style={{fontFamily:T.sans,fontSize:10,color:T.muted}}>{sub}</p>
              </div>
            ))}
          </div>

          {/* Drawdown chart */}
          <Card>
            <SectionLabel>Drawdown_Curve</SectionLabel>
            {!CD.equity.length?<Empty/>:(
              <ResponsiveContainer width="100%" height={190}>
                <AreaChart data={CD.equity}>
                  <defs>
                    <linearGradient id="ddG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={T.red} stopOpacity={.4}/>
                      <stop offset="100%" stopColor={T.red} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                  <XAxis dataKey="date" tick={tick} axisLine={false} tickLine={false}/>
                  <YAxis tick={tick} axisLine={false} tickLine={false}/>
                  <Tooltip {...TIP} formatter={v=>[money(v),'Drawdown']}/>
                  <Area type="monotone" dataKey="drawdown" stroke={T.red} strokeWidth={2} fill="url(#ddG)" dot={false}/>
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          {/* Top wins / losses */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(360px,100%),1fr))',gap:16}}>
            {[
              {title:'Top_5_Wins',   list:[...trades].sort((a,b)=>b.pnl-a.pnl).slice(0,5), color:T.green},
              {title:'Top_5_Losses', list:[...trades].sort((a,b)=>a.pnl-b.pnl).slice(0,5), color:T.red},
            ].map(({title,list,color})=>(
              <Card key={title}>
                <SectionLabel>{title}</SectionLabel>
                {!list.length?<Empty/>:list.map((t,i)=>(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 12px',
                    background:color+'10',borderRadius:3,marginBottom:8,border:`1px solid ${color}20`}}>
                    <span style={{color:T.muted,fontFamily:T.mono,fontSize:11,width:18}}>#{i+1}</span>
                    <div style={{flex:1}}>
                      <span style={{color:T.text,fontFamily:T.mono,fontSize:13,fontWeight:800}}>{t.symbol}</span>
                      <span style={{color:T.muted,fontFamily:T.sans,fontSize:11,marginLeft:8}}>{dayjs(dayKey(t)).format('MMM DD, YYYY')}</span>
                    </div>
                    {t.side&&<Badge color={t.side?.toLowerCase()==='long'?T.green:T.red}>{t.side?.toUpperCase()}</Badge>}
                    <span style={{fontFamily:T.mono,fontSize:14,fontWeight:800,color}}>{money(t.pnl)}</span>
                  </div>
                ))}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ════════════════════════════════
          SYMBOLS
      ════════════════════════════════ */}
      {tab==='symbols'&&(
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Card>
            <SectionLabel>Net_PnL_By_Symbol</SectionLabel>
            {!CD.symbols.length?<Empty/>:(
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={CD.symbols} barSize={24}>
                  <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                  <XAxis dataKey="symbol" tick={{fill:T.sub,fontSize:11,fontFamily:T.mono}} axisLine={false} tickLine={false}/>
                  <YAxis tick={tick} axisLine={false} tickLine={false}/>
                  <Tooltip content={<ChartTip/>}/>
                  <ReferenceLine y={0} stroke={T.border}/>
                  <Bar dataKey="pnl" radius={[2,2,0,0]}>
                    {CD.symbols.map((e,i)=><Cell key={i} fill={e.pnl>=0?T.green:T.red}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
          <div style={{...panel,overflow:'auto'}}>
            <Corners/>
            <div style={{padding:'14px 22px',borderBottom:`1px solid ${T.border}`}}>
              <SectionLabel>Symbol_Breakdown</SectionLabel>
            </div>
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead>
                <tr style={{borderBottom:`1px solid ${T.border}`}}>
                  {['Symbol','Trades','Wins','Losses','Win Rate','Net P&L','Avg P&L'].map(h=>(
                    <th key={h} style={{padding:'10px 22px',textAlign:'left',color:T.muted,fontFamily:T.sans,
                      fontSize:9,textTransform:'uppercase',letterSpacing:'.12em',fontWeight:700}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CD.symbols.map(({symbol,count,wins,losses,wr:swr,pnl,avg})=>(
                  <tr key={symbol} className="rpt-hover-row" style={{borderBottom:`1px solid ${T.border}`,background:'transparent',transition:'background .15s'}}>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,fontSize:13,fontWeight:800,color:T.text}}>{symbol}</td>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,color:T.sub}}>{count}</td>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,color:T.green}}>{wins}</td>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,color:T.red}}>{losses}</td>
                    <td style={{padding:'13px 22px'}}>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <div style={{width:56,height:4,background:'rgba(255,255,255,.06)',borderRadius:1,overflow:'hidden'}}>
                          <div style={{width:`${swr}%`,height:'100%',background:swr>=50?T.green:T.red,borderRadius:1,boxShadow:`0 0 6px ${swr>=50?T.green:T.red}`}}/>
                        </div>
                        <span style={{fontFamily:T.mono,fontSize:12,color:swr>=50?T.green:T.red}}>{swr}%</span>
                      </div>
                    </td>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,fontSize:13,fontWeight:800,color:pnl>=0?T.green:T.red}}>{money(pnl)}</td>
                    <td style={{padding:'13px 22px',fontFamily:T.mono,fontSize:12,color:avg>=0?T.green:T.red}}>{money(avg)}</td>
                  </tr>
                ))}
                {!CD.symbols.length&&<tr><td colSpan={7} style={{padding:40,textAlign:'center',color:T.dim2,fontSize:11,letterSpacing:'.1em'}}>NO SYMBOL DATA</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ════════════════════════════════
          BEHAVIOR
      ════════════════════════════════ */}
      {tab==='behavior'&&(
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Card>
            <SectionLabel>Behavioral_Patterns_Detected</SectionLabel>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              {behaviors.map((b,i)=>(
                <div key={i} style={{display:'flex',alignItems:'flex-start',gap:14,padding:'14px 18px',
                  background:b.color+'12',border:`1px solid ${b.color}30`,borderLeft:`2px solid ${b.color}`,borderRadius:3}}>
                  <span style={{fontSize:18,flexShrink:0,marginTop:1}}>{b.icon}</span>
                  <div>
                    <p style={{fontFamily:T.sans,fontSize:13,fontWeight:800,color:b.color,marginBottom:3}}>{b.label}</p>
                    <p style={{fontFamily:T.sans,fontSize:12,color:T.sub}}>{b.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* DOW avg */}
          <Card>
            <SectionLabel>Average_PnL_Per_Trade_By_Day</SectionLabel>
            {!CD.dow.some(d=>d.avg!==0)?<Empty/>:(
              <>
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={CD.dow} barSize={40}>
                    <CartesianGrid stroke={gridLine} strokeDasharray="2 4"/>
                    <XAxis dataKey="day" tick={{fill:T.sub,fontSize:12,fontFamily:T.mono}} axisLine={false} tickLine={false}/>
                    <YAxis tick={tick} axisLine={false} tickLine={false}/>
                    <Tooltip {...TIP} formatter={v=>[money(v),'Avg P&L']}/>
                    <ReferenceLine y={0} stroke={T.border}/>
                    <Bar dataKey="avg" radius={[2,2,0,0]}>
                      {CD.dow.map((e,i)=><Cell key={i} fill={e.avg>=0?T.green:T.red}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div style={{display:'flex',gap:12,marginTop:16,flexWrap:'wrap'}}>
                  {CD.dow.map(({day,avg,pnl})=>(
                    <div key={day} style={{flex:'1 1 90px',background:T.surface,borderRadius:3,padding:'10px 14px',
                      border:`1px solid ${avg>=0?T.green+'40':T.red+'40'}`}}>
                      <p style={{fontFamily:T.mono,fontSize:14,fontWeight:800,color:avg>=0?T.green:T.red}}>{day}</p>
                      <p style={{fontFamily:T.sans,fontSize:10,color:T.sub,marginTop:3}}>Avg: {money(avg)}</p>
                      <p style={{fontFamily:T.sans,fontSize:10,color:T.muted}}>Total: {money(pnl)}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* Streaks */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(360px,100%),1fr))',gap:16}}>
            {[{label:'Longest_Win_Streak',n:bStr,color:T.green,icon:'🔥',desc:'consecutive wins'},{label:'Longest_Loss_Streak',n:wStr,color:T.red,icon:'❄️',desc:'consecutive losses'}].map(({label,n,color,icon,desc})=>(
              <Card key={label}>
                <SectionLabel>{label}</SectionLabel>
                <div style={{display:'flex',alignItems:'center',gap:20}}>
                  <span style={{fontSize:40}}>{icon}</span>
                  <div>
                    <p style={{fontFamily:T.mono,fontSize:42,fontWeight:800,color,letterSpacing:'-3px',lineHeight:1,textShadow:`0 0 24px ${color}77`}}>{n}</p>
                    <p style={{fontFamily:T.sans,fontSize:12,color:T.sub,marginTop:4}}>{desc}</p>
                  </div>
                </div>
                <div style={{display:'flex',gap:5,marginTop:18,flexWrap:'wrap'}}>
                  {Array.from({length:Math.max(n,1)},(_,i)=>(
                    <div key={i} style={{width:26,height:26,borderRadius:3,background:color,
                      opacity:.12+(i/Math.max(n-1,1))*.88,transition:'opacity .3s'}}/>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ════════════════════════════════
          NEW LABS
      ════════════════════════════════ */}
      {tab==='edge'&&<EdgeLab trades={trades}/>}
      {tab==='discipline'&&<Discipline trades={trades}/>}
      {tab==='mindset'&&<Mindset trades={trades}/>}
      {tab==='risk'&&<RiskLab key={currency} trades={trades} currency={currency}/>}
      {tab==='training'&&(
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Drills trades={trades}/>
          <BlindReplay key={`replay-${currency}-${range}`} trades={trades} fetchImages={fetchTradeImages}/>
          <EdgeQuiz key={`quiz-${currency}-${range}`} trades={trades}/>
          <WhatIf key={`whatif-${currency}`} trades={trades}/>
        </div>
      )}
      {tab==='review'&&<Review key={currency} trades={allTrades}/>}
      {tab==='learn'&&<Learn S={S}/>}

      {/* ════════════════════════════════
          COACH
      ════════════════════════════════ */}
      {tab==='coach'&&(
        <Card>
          <SectionLabel action={<Chip on onClick={copyPrompt}>⧉ Copy prompt for Claude</Chip>}>Trading_Coach</SectionLabel>
          {copied&&<p style={{fontSize:12,color:T.accent,marginBottom:12}}>{copied}</p>}
          {!insights.length?<Empty/>:(
            <Grid min={300} gap={12}>
              {insights.map(i=>(
                <div key={i.title} style={{padding:16,borderRadius:3,background:i.color+'12',border:`1px solid ${i.color}35`,borderLeft:`2px solid ${i.color}`}}>
                  <p style={{fontSize:13,fontWeight:800,color:i.color,marginBottom:6}}>{i.title}</p>
                  <p style={{fontSize:12,lineHeight:1.7}}>{i.text}</p>
                </div>
              ))}
            </Grid>
          )}
          <Note>These findings are calculated in your browser from your own trades. For a written coaching session, copy the prompt and paste it into Claude.</Note>
        </Card>
      )}

      {/* ════════════════════════════════
          TRADE LOG (always visible)
      ════════════════════════════════ */}
      <div style={{...panel,marginTop:24,overflow:'hidden'}}>
        <Corners/>
        <div style={{padding:'14px 22px',borderBottom:`1px solid ${T.border}`,display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10}}>
          <SectionLabel>Trade_Log</SectionLabel>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <input value={logSym} onChange={e=>{setLogSym(e.target.value);setLogPage(0);}} placeholder="grep symbol…"
              style={{padding:'6px 12px',fontFamily:T.mono,fontSize:11,background:T.surface,
                border:`1px solid ${T.border}`,borderRadius:3,color:T.text,outline:'none',width:130}}/>
            {['all','winners','losers'].map(f=>(
              <button key={f} onClick={()=>{setLogFilter(f);setLogPage(0);}} style={{
                padding:'6px 12px',fontSize:10,fontFamily:T.mono,fontWeight:800,cursor:'pointer',
                textTransform:'uppercase',letterSpacing:'.08em',transition:'all .15s',
                background:logFilter===f?T.accent:T.surface,
                color:logFilter===f?T.bg:T.muted,
                border:`1px solid ${logFilter===f?T.accent:T.border}`,borderRadius:3}}>{f}</button>
            ))}
          </div>
        </div>
        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontFamily:T.mono,fontSize:12}}>
            <thead>
              <tr style={{borderBottom:`1px solid ${T.border}`}}>
                {[['date','Date'],['symbol','Symbol'],['side','Side'],['strategy','Strategy'],['pnl','P&L']].map(([k,h])=>(
                  <th key={k} onClick={()=>sortBy(k)} style={{padding:'10px 22px',textAlign:'left',cursor:'pointer',userSelect:'none',
                    color:logSort.key===k?T.accent:T.muted,fontFamily:T.sans,fontWeight:700,fontSize:9,
                    textTransform:'uppercase',letterSpacing:'.12em'}}>
                    {h} {sortArrow(k)}
                  </th>
                ))}
                <th style={{padding:'10px 22px',textAlign:'left',color:T.muted,fontFamily:T.sans,fontWeight:700,fontSize:9,textTransform:'uppercase',letterSpacing:'.12em'}}>R</th>
                <th style={{padding:'10px 22px',textAlign:'left',color:T.muted,fontFamily:T.sans,fontWeight:700,fontSize:9,textTransform:'uppercase',letterSpacing:'.12em'}}>Running P&L</th>
              </tr>
            </thead>
            <tbody>
              {logTrades.slice(page*PAGE,(page+1)*PAGE).map((t,i)=>{
                const run=running.get(t)??0, side=t.optionType||t.side;
                return (
                  <tr key={t._id||i} className="rpt-hover-row" style={{borderBottom:`1px solid ${T.border}`,background:'transparent',transition:'background .1s'}}>
                    <td style={{padding:'10px 22px',color:T.sub}}>{dayjs(dayKey(t)).format('MMM DD, YYYY')}</td>
                    <td style={{padding:'10px 22px',color:T.text,fontWeight:800}}>{t.symbol}</td>
                    <td style={{padding:'10px 22px'}}>
                      {side?<Badge color={['long','call'].includes(side.toLowerCase())?T.green:T.red}>{side.toUpperCase()}</Badge>
                        :<span style={{color:T.muted}}>—</span>}
                    </td>
                    <td style={{padding:'10px 22px',color:T.sub}}>{t.strategy||'—'}</td>
                    <td style={{padding:'10px 22px',fontWeight:800,color:t.pnl>=0?T.green:T.red}}>{money(t.pnl)}</td>
                    <td style={{padding:'10px 22px',color:toneFor(rOf(t)||0)}}>{fmtR(rOf(t))}</td>
                    <td style={{padding:'10px 22px',color:run>=0?T.green:T.red}}>{money(run)}</td>
                  </tr>
                );
              })}
              {!logTrades.length&&<tr><td colSpan={7} style={{padding:32,textAlign:'center',color:T.dim2,fontFamily:T.sans,fontSize:11,letterSpacing:'.1em'}}>NO TRADES MATCH FILTERS</td></tr>}
            </tbody>
          </table>
          {pages>1&&(
            <Row style={{padding:'10px 22px',justifyContent:'flex-end'}}>
              <span style={{fontSize:11,color:T.sub}}>Page {page+1} of {pages} · {logTrades.length} trades</span>
              <Chip on={false} onClick={()=>setLogPage(Math.max(0,page-1))}>← Prev</Chip>
              <Chip on={false} onClick={()=>setLogPage(Math.min(pages-1,page+1))}>Next →</Chip>
            </Row>
          )}
        </div>
      </div>

      {/* ══ FOOTER / STATUS BAR ══ */}
      <div style={{marginTop:24,display:'flex',flexWrap:'wrap',gap:'6px 18px',padding:'8px 12px',border:`1px solid ${T.border}`,
        background:'rgba(0,255,156,.04)',borderRadius:3,fontFamily:T.mono,fontSize:9.5,letterSpacing:'.08em',color:T.muted}}>
        <span style={{color:T.green}}>● ONLINE</span>
        <span>TRADES:{total}</span>
        <span>GROSS_PROFIT:{money(gProfit)}</span>
        <span>GROSS_LOSS:{money(gLoss)}</span>
        <span style={{marginLeft:'auto',color:T.dim2}}>
          LAST_TRADE:{S.sorted.length?dayjs(dayKey(S.sorted[S.sorted.length-1])).format('YYYY-MM-DD'):'—'}
        </span>
      </div>

      </div>
    </div>
    </MoneyCtx.Provider>
  );
};

export default Reports;