/**
 * Trades.jsx — HX//TRADE_LOG · hacker-terminal trading journal
 *
 * Everything from the previous version is kept:
 *   Recycle bin (30 days) · instant Edit · Strategy / Session / Followed-rules columns
 *   Notes + Tags synced with the Add/Edit modal (saved to DB) · screenshots · CSV import/export
 *
 * NEW IN THIS VERSION
 *   ▸ Dashboard-style terminal theme: matrix rain, scanlines, glitch title, boot screen, ticker tape, live clock, exchange sessions
 *   ▸ COMMAND CONSOLE  (Ctrl+K or `)  — type commands: find, filter, session, rules, range, sort, select, export, top, stats, stealth …
 *   ▸ QUERY LANGUAGE in the search box:  sym:eurusd  side:short  strat:breakout  tag:fomo  sess:london  rules:no  pnl>100  r>=2  is:loss
 *   ▸ VIM-STYLE KEYS:  j/k move · Enter expand · e edit · d delete · x select · A select all · p stealth · b bin · i intel · ? help
 *   ▸ INTEL FEED: auto-generated insights (best/worst session & weekday, rule-break cost, costly mistakes, overtrading, risk skew)
 *   ▸ Equity curve + drawdown, discipline edge, session ranking, weekday strip
 *   ▸ STEALTH MODE (masks every $ amount), COMPACT density, quick date ranges, RAW trade inspector, JSON export / copy
 *   ▸ Load-more pagination, event log + toasts, restore now re-applies the P&L to the account
 */
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useTrades } from '../hooks/useTrades';
import { useAccount } from '../context/AccountContext';
import { getTradeById } from '../services/tradeService';
import AddTradeModal from '../components/Trades/AddTradeModal';
import { MISTAKE_TAGS, POSITIVE_TAGS, TAG_META, MISTAKE_KEYS } from '../components/Trades/tagOptions';
import { formatCurrency } from '../utils/helpers';
import {
  AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, ReferenceLine,
} from 'recharts';
import {
  Plus, TrendingUp, TrendingDown, Search,
  Download, Upload, Tag, SlidersHorizontal,
  X, ChevronRight, BarChart2, FileText,
  Zap, Activity, Target, Calendar, Image, ZoomIn, Trash2,
  RotateCcw, Clock, AlertTriangle, Eraser, Pencil, Globe,
  ShieldCheck, Eye, EyeOff, Terminal, Copy, Gauge, ShieldAlert,
} from 'lucide-react';
import dayjs from 'dayjs';

/* ═══════════════════════════ DESIGN TOKENS ═══════════════════════════ */
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";
const G = '#00ff9c';   // profit / phosphor green
const R = '#ff3b5c';   // loss
const C = '#22d3ee';   // cyan accent
const DIM = '#4b7a69';
const DIM2 = '#2b4a3f';
const TXT = '#c9ffe9';

const T = {
  bg:       '#04080a',
  surface:  '#060d0c',
  card:     '#08130f',
  cardHigh: '#0b1914',
  border:   '#12302a',
  borderHi: '#1c4a3f',
  hover:    '#0d1f19',
  accent:   C,
  accentL:  'rgba(34,211,238,0.12)',
  accentG:  'rgba(34,211,238,0.06)',
  gold:     '#fbbf24',
  goldL:    'rgba(251,191,36,0.10)',
  green:    G,
  greenL:   'rgba(0,255,156,0.10)',
  greenG:   'rgba(0,255,156,0.05)',
  red:      R,
  redL:     'rgba(255,59,92,0.10)',
  redG:     'rgba(255,59,92,0.05)',
  yellow:   '#ffa53d',
  cyan:     '#7df9ff',
  purple:   '#a78bfa',
  text:     TXT,
  textSoft: '#8fd4b8',
  sub:      DIM,
  muted:    DIM2,
  mono:     MONO,
  sans:     MONO,
  head:     MONO,
};

const REDUCED =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BIN_EXPIRY_DAYS = 30;
const PAGE_SIZE = 40;

/* ═════════════════════════ TRADING SESSIONS ═════════════════════════ */
const SESSIONS = [
  { name: 'New York', icon: '🗽', color: T.accent, hours: '12:00 – 21:00 UTC' },
  { name: 'London',   icon: '🎡', color: T.gold,   hours: '07:00 – 16:00 UTC' },
  { name: 'Tokyo',    icon: '🗼', color: T.purple, hours: '00:00 – 09:00 UTC' },
  { name: 'Sydney',   icon: '🌉', color: T.cyan,   hours: '21:00 – 06:00 UTC' },
  { name: 'Indian',   icon: '🪔', color: T.yellow, hours: '03:45 – 10:00 UTC (NSE/BSE)' },
];
const SESSION_MAP = Object.fromEntries(SESSIONS.map(s => [s.name, s]));

const normalizeSession = (v) => {
  const q = String(v || '').trim().toLowerCase();
  if (!q) return null;
  const hit = SESSIONS.find(s => s.name.toLowerCase() === q || (q === 'ny' && s.name === 'New York') || (q === 'india' && s.name === 'Indian'));
  return hit ? hit.name : null;
};

/* Fields the table depends on and that must never "disappear" after a save (overlaid locally). */
const PATCH_KEYS = ['side', 'optionType', 'session', 'followedRules', 'mistakes', 'tags'];
const pickPatch = (p) =>
  Object.fromEntries(PATCH_KEYS.filter(k => p && p[k] !== undefined).map(k => [k, p[k]]));

/* ═════════════════════════ STYLES ═════════════════════════ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&display=swap');

.tj-root{position:relative;min-height:100vh;color:${TXT};font-family:${MONO};
  background:
    radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
    radial-gradient(700px 420px at 100% 0%,rgba(34,211,238,.06),transparent 60%),
    linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
    ${T.bg};
  background-size:auto,auto,40px 40px,40px 40px,auto;
  overflow-x:hidden;overflow-x:clip}
.tj-root *{box-sizing:border-box}
.tj-m{font-family:${MONO}}
.tj-content{position:relative;z-index:1}

/* background fx */
.tj-fx{position:sticky;top:0;height:0;z-index:0;pointer-events:none}
.tj-fx canvas{position:absolute;top:0;left:0;width:100%;height:100vh;opacity:.1}
.tj-sweep{position:absolute;top:-140px;left:0;right:0;height:140px;
  background:linear-gradient(to bottom,transparent,rgba(0,255,156,.05),transparent);animation:tjSweep 8s linear infinite}
@keyframes tjSweep{to{transform:translateY(calc(100vh + 140px))}}
.tj-scan{position:fixed;inset:0;pointer-events:none;z-index:3;
  background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px)}

/* keyframes */
@keyframes tjBlink{50%{opacity:0}}
@keyframes tjUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes tj-fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes tj-fadeIn{from{opacity:0}to{opacity:1}}
@keyframes tj-scaleIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
@keyframes tj-pop{0%{transform:scale(.94)}60%{transform:scale(1.03)}100%{transform:scale(1)}}
@keyframes tj-imgIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}
@keyframes tj-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes tj-shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
@keyframes tj-streak{0%{background-position:0% 50%}100%{background-position:200% 50%}}
@keyframes tj-confetti{0%{opacity:1;transform:translate(0,0) rotate(0deg) scale(1)}100%{opacity:0;transform:translate(var(--cx),var(--cy)) rotate(720deg) scale(0)}}
@keyframes tj-deleteRow{0%{opacity:1;transform:translateX(0)}100%{opacity:0;transform:translateX(24px)}}
@keyframes tj-urgentPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,59,92,.4)}50%{box-shadow:0 0 0 4px rgba(255,59,92,0)}}
@keyframes tjPulseG{0%,100%{box-shadow:0 0 0 0 rgba(0,255,156,.55)}50%{box-shadow:0 0 0 5px rgba(0,255,156,0)}}
@keyframes tjGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes tjShine{0%,70%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
@keyframes tjTicker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes tjG1{0%,90%,100%{opacity:0;transform:none}91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)}94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)}97%{opacity:0}}
@keyframes tjG2{0%,91%,100%{opacity:0;transform:none}92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)}95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)}98%{opacity:0}}
@keyframes tjToast{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}

.tj-fade{animation:tj-fadeUp .45s cubic-bezier(.16,1,.3,1) both}
.tj-scalein{animation:tj-scaleIn .28s cubic-bezier(.16,1,.3,1) both}
.tj-pop{animation:tj-pop .4s cubic-bezier(.34,1.56,.64,1) both}
.tj-imgIn{animation:tj-imgIn .35s cubic-bezier(.16,1,.3,1) both}
.tj-cur{display:inline-block;width:.5em;height:.95em;background:${G};margin-left:6px;vertical-align:-.1em;
  animation:tjBlink 1s steps(1) infinite;box-shadow:0 0 8px ${G}}
.tj-live{animation:tjPulseG 1.8s ease-in-out infinite}
.tj-bar{transform-origin:left;animation:tjGrow .9s cubic-bezier(.2,.8,.2,1) both}

/* glitch title */
.tj-glitch{position:relative;display:inline-block;color:#e8fff6;text-shadow:0 0 14px rgba(0,255,156,.55)}
.tj-glitch::before,.tj-glitch::after{content:attr(data-text);position:absolute;left:0;top:0;opacity:0;pointer-events:none}
.tj-glitch::before{color:${C};animation:tjG1 6s infinite steps(1)}
.tj-glitch::after{color:${R};animation:tjG2 6s infinite steps(1)}

/* panels */
.tj-frame{position:relative}
.tj-panel{position:relative;background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));
  border:1px solid rgba(0,255,156,.13);border-radius:4px;padding:14px 16px;min-width:0;transition:border-color .2s,box-shadow .2s}
.tj-panel:hover{border-color:rgba(0,255,156,.32);box-shadow:0 0 28px rgba(0,255,156,.07)}
.tj-c{position:absolute;width:9px;height:9px;border:0 solid ${G};pointer-events:none;z-index:2}
.tj-c.tl{top:-1px;left:-1px;border-top-width:2px;border-left-width:2px}
.tj-c.tr{top:-1px;right:-1px;border-top-width:2px;border-right-width:2px}
.tj-c.bl{bottom:-1px;left:-1px;border-bottom-width:2px;border-left-width:2px}
.tj-c.br{bottom:-1px;right:-1px;border-bottom-width:2px;border-right-width:2px}
.tj-ph{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.tj-pt{font-size:10px;font-weight:700;letter-spacing:.12em;color:${G};text-transform:uppercase}
.tj-pt b{color:${DIM2};margin-right:6px}
.tj-tagx{font-size:8.5px;letter-spacing:.1em;color:${DIM};border:1px solid rgba(0,255,156,.18);padding:1px 6px;border-radius:2px;text-transform:uppercase;white-space:nowrap}
.tj-lbl{font-size:8.5px;font-weight:700;letter-spacing:.12em;color:${DIM};text-transform:uppercase}

/* kpi */
.tj-kpi{position:relative;padding:11px 14px 12px;border:1px solid rgba(0,255,156,.12);border-left:2px solid var(--kc);
  border-radius:3px;background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));animation:tjUp .5s ease both;min-width:0;overflow:hidden}
.tj-kpi::after{content:'';position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.04) 50%,transparent 60%);transform:translateX(-120%);animation:tjShine 6s ease-in-out infinite}
.tj-kl{font-size:8.5px;color:${DIM};letter-spacing:.12em;text-transform:uppercase;margin-bottom:6px;font-weight:700}
.tj-kl i{color:var(--kc);font-style:normal;margin-right:5px}
.tj-kv{font-size:20px;font-weight:800;color:var(--kc);letter-spacing:-.03em;font-variant-numeric:tabular-nums;display:flex;align-items:center;gap:6px;white-space:nowrap;
  text-shadow:0 0 18px color-mix(in srgb,var(--kc) 55%,transparent)}
.tj-ks{font-size:9px;color:${DIM};margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* chips / ticker */
.tj-chip{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border:1px solid rgba(0,255,156,.14);background:rgba(0,255,156,.03);border-radius:3px;font-size:9.5px;letter-spacing:.06em;white-space:nowrap}
.tj-chip b{color:${TXT}}
.tj-chip em{font-style:normal;color:${DIM};font-variant-numeric:tabular-nums}
.tj-ticker{overflow:hidden;white-space:nowrap;padding:7px 0;border-top:1px solid rgba(0,255,156,.12);border-bottom:1px solid rgba(0,255,156,.12);background:rgba(0,255,156,.025)}
.tj-ttrack{display:inline-flex;animation:tjTicker var(--dur,40s) linear infinite;will-change:transform}
.tj-ticker:hover .tj-ttrack{animation-play-state:paused}
.tj-tgroup{display:inline-flex;flex-shrink:0}
.tj-tick{display:inline-flex;align-items:center;gap:8px;padding:0 14px;font-size:11px}
.tj-tick b{color:${TXT}}
.tj-tick em{font-style:normal;color:${DIM};font-size:9.5px}
.tj-tick u{text-decoration:none;color:${DIM2}}

/* console */
.tj-term{position:relative;border:1px solid rgba(0,255,156,.2);border-radius:4px;background:rgba(3,8,7,.92);padding:10px 14px 10px;
  box-shadow:0 0 24px rgba(0,255,156,.05) inset}
.tj-term:focus-within{border-color:rgba(0,255,156,.55);box-shadow:0 0 28px rgba(0,255,156,.12),0 0 24px rgba(0,255,156,.05) inset}
.tj-ln{font-size:11px;line-height:1.55;white-space:pre-wrap;word-break:break-word;animation:tjUp .25s ease both}
.tj-ln.info{color:${DIM}} .tj-ln.cmd{color:${C}} .tj-ln.ok{color:${G}} .tj-ln.err{color:${R}} .tj-ln.warn{color:#fbbf24}
.tj-prompt{display:flex;align-items:center;gap:8px;font-size:12px}
.tj-prompt input{flex:1;background:transparent;border:none;outline:none;color:#e8fff6;font-family:${MONO};font-size:12px;caret-color:${G};padding:2px 0;min-width:0}
.tj-prompt input::placeholder{color:${DIM2}}

/* feed lines (intel) */
.tj-feedln{display:flex;gap:9px;align-items:baseline;padding:6px 8px;border-radius:3px;font-size:11px;border-left:2px solid transparent;animation:tjUp .4s ease both;transition:background .15s,border-color .15s;line-height:1.5}
.tj-feedln:hover{background:rgba(0,255,156,.06);border-left-color:${G}}

/* buttons / inputs */
.tj-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:3px;font-size:10.5px;font-weight:700;font-family:${MONO};
  cursor:pointer;border:none;transition:all .18s;letter-spacing:.06em;white-space:nowrap;text-transform:uppercase}
.tj-btn:hover{transform:translateY(-1px);filter:brightness(1.18)}
.tj-btn:active{transform:translateY(0)}
.tj-input{background:rgba(3,10,8,.85);border:1px solid ${T.border};border-radius:3px;color:${TXT};font-family:${MONO};font-size:12px;padding:8px 12px;outline:none;width:100%;transition:border-color .18s,box-shadow .18s}
.tj-input:focus{border-color:${G};box-shadow:0 0 0 3px rgba(0,255,156,.1)}
.tj-input::placeholder{color:${DIM2}}
.tj-check{appearance:none;width:15px;height:15px;border:1.5px solid ${DIM2};border-radius:3px;cursor:pointer;transition:all .15s;flex-shrink:0;margin:0;position:relative;display:grid;place-items:center}
.tj-check:hover{border-color:${G}}
.tj-check:checked{background:${G};border-color:${G}}
.tj-check:checked::after{content:'';display:block;width:4px;height:8px;border:2px solid #04080a;border-top:none;border-left:none;transform:rotate(45deg) translateY(-1px)}
.tj-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:3px;font-size:10px;font-weight:700;font-family:${MONO};cursor:pointer;transition:all .15s;letter-spacing:.03em}
.tj-tag:hover{opacity:.8;transform:scale(.97)}
.tj-sort{cursor:pointer;user-select:none;transition:color .15s}
.tj-sort:hover{color:${TXT} !important}
kbd.tj-k{background:rgba(0,255,156,.06);border:1px solid rgba(0,255,156,.25);border-bottom-width:2px;border-radius:3px;padding:1px 6px;font-family:${MONO};font-size:10px;color:${TXT}}

/* table rows */
.tj-row{transition:background .15s;cursor:pointer}
.tj-row:hover td{background:rgba(0,255,156,.04) !important}
.tj-row.selected td{background:rgba(34,211,238,.08) !important}
.tj-row.expanded td{background:rgba(0,255,156,.06) !important}
.tj-row.cursor td{background:rgba(0,255,156,.07) !important}
.tj-row.cursor td:first-child{box-shadow:inset 3px 0 0 ${G}}
.tj-row.deleting td{animation:tj-deleteRow .32s cubic-bezier(.4,0,.2,1) both}
.tj-row .tj-delete-btn{opacity:0;transition:opacity .15s}
.tj-row:hover .tj-delete-btn,.tj-row.cursor .tj-delete-btn{opacity:1}
.tj-compact .tj-row td{padding-top:6px !important;padding-bottom:6px !important}

/* images */
.tj-img-drop{border:2px dashed ${T.borderHi};border-radius:4px;background:rgba(3,10,8,.6);transition:all .2s;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:28px 16px;text-align:center;min-height:120px}
.tj-img-drop:hover,.tj-img-drop.drag-over{border-color:${G};background:rgba(0,255,156,.05)}
.tj-lightbox{position:fixed;inset:0;z-index:10000;background:rgba(2,5,5,.94);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(10px);animation:tj-fadeIn .2s ease both;cursor:zoom-out}
.tj-lightbox img{max-width:90vw;max-height:88vh;border-radius:4px;box-shadow:0 40px 120px rgba(0,0,0,.9),0 0 0 1px rgba(0,255,156,.3);animation:tj-imgIn .3s cubic-bezier(.16,1,.3,1) both;object-fit:contain;cursor:default}
.tj-lightbox-close{position:fixed;top:24px;right:24px;width:40px;height:40px;border-radius:4px;background:rgba(9,19,16,.95);border:1px solid ${T.borderHi};display:flex;align-items:center;justify-content:center;cursor:pointer;color:${T.textSoft};transition:all .15s}
.tj-lightbox-close:hover{background:rgba(255,59,92,.15);border-color:${R};color:${R}}
.tj-img-thumb{position:relative;border-radius:4px;overflow:hidden;border:1px solid ${T.border};cursor:zoom-in;transition:all .2s;background:${T.surface}}
.tj-img-thumb:hover{border-color:${G};transform:scale(1.02)}
.tj-img-thumb:hover .tj-img-overlay{opacity:1}
.tj-img-overlay{position:absolute;inset:0;background:rgba(2,5,5,.6);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .2s;gap:10px}
.tj-img-dot{width:6px;height:6px;border-radius:50%;background:${G};box-shadow:0 0 6px rgba(0,255,156,.7);display:inline-block;margin-left:5px;vertical-align:middle;animation:tj-pulse 2s ease infinite}

/* bin */
.tj-bin-panel{background:rgba(6,13,12,.85);border:1px solid rgba(255,59,92,.18);border-radius:4px;overflow:hidden;backdrop-filter:blur(10px)}
.tj-bin-row{transition:background .15s;border-bottom:1px solid rgba(18,48,42,.6)}
.tj-bin-row:hover td{background:rgba(255,59,92,.03) !important}
.tj-bin-row:last-child{border-bottom:none}
.tj-timer-urgent{animation:tj-urgentPulse 2s ease infinite;border-radius:4px}

/* tooltip */
.tj-tooltip-wrap{position:relative}
.tj-tooltip-wrap:hover .tj-tooltip{opacity:1;transform:translateX(-50%) translateY(-4px)}
.tj-tooltip{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);background:#050c0a;border:1px solid ${T.borderHi};border-radius:3px;padding:4px 9px;font-family:${MONO};font-size:10px;color:${T.textSoft};white-space:nowrap;opacity:0;transition:all .18s;pointer-events:none;z-index:100}

/* toasts / overlays */
.tj-toasts{position:fixed;right:18px;bottom:46px;z-index:9000;display:flex;flex-direction:column;gap:8px;pointer-events:none}
.tj-toast{pointer-events:auto;min-width:220px;max-width:360px;padding:9px 13px;border-radius:3px;background:rgba(4,10,9,.97);border:1px solid;font-size:11px;animation:tjToast .28s cubic-bezier(.16,1,.3,1) both;box-shadow:0 0 22px rgba(0,0,0,.6)}
.tj-help{position:fixed;inset:0;z-index:9500;background:rgba(2,5,5,.88);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;animation:tj-fadeIn .18s ease both;padding:20px}
.tj-statusbar{display:flex;flex-wrap:wrap;gap:6px 18px;padding:8px 12px;border:1px solid rgba(0,255,156,.12);background:rgba(0,255,156,.04);border-radius:3px;font-size:9.5px;letter-spacing:.08em;color:${DIM}}

/* boot */
.tj-boot{position:fixed;inset:0;z-index:9999;background:#030606;display:flex;align-items:center;justify-content:center;transition:opacity .45s;cursor:pointer}
.tj-bl{display:flex;gap:8px;font-size:12px;color:#7fffc8;margin:6px 0;align-items:baseline}
.tj-bl i{flex:1;border-bottom:1px dotted rgba(0,255,156,.3)}

::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:${T.borderHi};border-radius:4px}
::-webkit-scrollbar-thumb:hover{background:${DIM2}}

@media (prefers-reduced-motion:reduce){.tj-root *{animation:none !important}}
`;

/* ═════════════════════════ HELPERS ═════════════════════════ */
const fix2  = n => +Number(n).toFixed(2);
const pct   = (a, b) => b ? +((a / b) * 100).toFixed(1) : 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pnlOf = t => { const v = Number(t?.pnl); return Number.isFinite(v) ? v : 0; };
const tidOf = t => t._id ?? t.id ?? `${t.symbol}_${t.date}_${t.pnl}`;
/* When the trade was saved. `trade.date` only holds the day you picked, so the time comes from
   createdAt, or from the timestamp built into the first 8 characters of a MongoDB _id. */
const savedAt = t => {
  if (t?.createdAt && dayjs(t.createdAt).isValid()) return dayjs(t.createdAt);
  const key = String(t?._id ?? t?.id ?? '');
  return /^[a-f\d]{24}$/i.test(key) ? dayjs(parseInt(key.slice(0, 8), 16) * 1000) : null;
};
const savedTime = t => savedAt(t)?.format('HH:mm') ?? '';
const pfText = v => (v === Infinity ? '∞' : Number(v).toFixed(2));
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pColor = v => (v >= 0 ? G : R);

const compact = v => {
  const a = Math.abs(v);
  const b = a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1000 ? `${(a / 1000).toFixed(1)}k` : a.toFixed(0);
  return `${v < 0 ? '-' : ''}$${b}`;
};

/* Planned Risk:Reward of one trade (reward ÷ risk from Entry / SL / TP). null when not available. */
const plannedRR = (t) => {
  let v = parseFloat(t.rr);
  if (!(v > 0)) {
    const e = parseFloat(t.entryPrice), s = parseFloat(t.sl), tp = parseFloat(t.tp);
    if (e && s && tp) {
      const isLong = (t.side || '').toLowerCase() !== 'short';
      const risk   = isLong ? e - s : s - e;
      const reward = isLong ? tp - e : e - tp;
      v = risk > 0 ? reward / risk : NaN;
    }
  }
  return v > 0 ? v : null;
};

const tagColor = (tag) =>
  TAG_META[tag]?.kind === 'bad'  ? [R, T.redL] :
  TAG_META[tag]?.kind === 'good' ? [G, T.greenL] :
  [DIM, `${DIM2}22`];

const RULES_FILTERS = [
  { key: 'All', label: 'All', color: C },
  { key: 'Yes', label: 'Yes', color: G },
  { key: 'No',  label: 'No',  color: R },
];

const RANGES = [
  { key: 'today', label: 'TODAY' },
  { key: '7d',    label: '7D' },
  { key: '30d',   label: '30D' },
  { key: '90d',   label: '90D' },
  { key: 'ytd',   label: 'YTD' },
  { key: 'all',   label: 'ALL' },
];

function daysRemaining(deletedAt) {
  const expires = dayjs(deletedAt).add(BIN_EXPIRY_DAYS, 'day');
  return Math.max(0, expires.diff(dayjs(), 'day'));
}
function timerColor(days) {
  if (days <= 3)  return R;
  if (days <= 7)  return T.yellow;
  if (days <= 14) return T.gold;
  return DIM;
}

/* Options show Call / Put, everything else shows Long / Short */
const sideOf    = (t) => t.optionType || t.side || '';
const isBullish = (t) => ['call', 'long'].includes(sideOf(t).toLowerCase());
const parseSide = (v) => {
  const q = String(v || '').trim().toLowerCase();
  if (q === 'call') return { side: 'Long', optionType: 'Call' };
  if (q === 'put')  return { side: 'Long', optionType: 'Put' };
  return { side: q === 'short' || q === 'sell' ? 'Short' : 'Long', optionType: null };
};

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].toLowerCase().split(',').map(h => h.trim().replace(/"/g, ''));
  return lines.slice(1).map(row => {
    const vals = row.split(',').map(v => v.trim().replace(/"/g, ''));
    const obj = {};
    headers.forEach((h, i) => obj[h] = vals[i] || '');
    return {
      date:    obj.date   || dayjs().format('YYYY-MM-DD'),
      symbol:  (obj.symbol || 'UNKNOWN').toUpperCase(),
      ...parseSide(obj.side || obj.type),
      pnl:     parseFloat(obj.pnl || obj['p&l'] || obj.profit || '0') || 0,
      session: normalizeSession(obj.session),
      notes:   obj.notes  || '',
    };
  }).filter(t => t.symbol && !isNaN(t.pnl));
}

/* ═════════════════════════ QUERY LANGUAGE ═════════════════════════
   sym:eur  side:short  strat:breakout  tag:fomo  sess:london  rules:yes|no
   pnl>100  pnl<=-50  r>=2  is:win|loss|be|long|short|call|put   (bare words match symbol / strategy)   */
const cmpOp = (op, a, b) =>
  op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : op === '<=' ? a <= b : a === b;

const parseQuery = (raw) => {
  const q = { text: [], sym: [], side: [], strat: [], tag: [], sess: [], rules: null, pnl: [], r: [], is: [] };
  String(raw || '').trim().split(/\s+/).filter(Boolean).forEach(tok => {
    let m;
    if ((m = tok.match(/^(?:sym|symbol):(.+)$/i)))        q.sym.push(m[1].toLowerCase());
    else if ((m = tok.match(/^side:(.+)$/i)))              q.side.push(m[1].toLowerCase());
    else if ((m = tok.match(/^(?:strat|strategy):(.+)$/i))) q.strat.push(m[1]);
    else if ((m = tok.match(/^tag:(.+)$/i)))               q.tag.push(m[1]);
    else if ((m = tok.match(/^(?:sess|session):(.+)$/i)))  q.sess.push(m[1].toLowerCase().replace(/_/g, ' '));
    else if ((m = tok.match(/^rules:(yes|no|y|n|true|false)$/i))) q.rules = /^(yes|y|true)$/i.test(m[1]);
    else if ((m = tok.match(/^pnl(>=|<=|>|<|=)(-?\d+(?:\.\d+)?)$/i))) q.pnl.push([m[1], parseFloat(m[2])]);
    else if ((m = tok.match(/^r(>=|<=|>|<|=)(-?\d+(?:\.\d+)?)$/i)))   q.r.push([m[1], parseFloat(m[2])]);
    else if ((m = tok.match(/^is:(win|loss|be|breakeven|long|short|call|put)$/i))) q.is.push(m[1].toLowerCase());
    else q.text.push(tok.toLowerCase());
  });
  return q;
};

const queryActive = q =>
  q.text.length || q.sym.length || q.side.length || q.strat.length || q.tag.length || q.sess.length ||
  q.rules !== null || q.pnl.length || q.r.length || q.is.length;

const matchQuery = (t, q, tags, r) => {
  const sym   = String(t.symbol || '').toLowerCase();
  const strat = String(t.strategy || '').toLowerCase();
  const side  = sideOf(t).toLowerCase();
  const p     = pnlOf(t);
  if (!q.text.every(x => sym.includes(x) || strat.includes(x))) return false;
  if (!q.sym.every(x => sym.includes(x))) return false;
  if (!q.side.every(x => side.includes(x))) return false;
  if (!q.strat.every(x => norm(strat).includes(norm(x)))) return false;
  if (!q.tag.every(x => tags.some(k => norm(k).includes(norm(x))))) return false;
  if (!q.sess.every(x => String(t.session || '').toLowerCase().includes(x))) return false;
  if (q.rules === true  && t.followedRules !== true)  return false;
  if (q.rules === false && t.followedRules !== false) return false;
  if (!q.pnl.every(([op, v]) => cmpOp(op, p, v))) return false;
  if (!q.r.every(([op, v]) => cmpOp(op, r, v))) return false;
  if (!q.is.every(x =>
    x === 'win' ? p > 0 : x === 'loss' ? p < 0 : (x === 'be' || x === 'breakeven') ? p === 0 : side.includes(x)
  )) return false;
  return true;
};

/* ═════════════════════════ CONSOLE ═════════════════════════ */
const COMMANDS = ['help', 'new', 'find', 'filter', 'session', 'rules', 'range', 'sort', 'select', 'export', 'top', 'stats',
  'bin', 'stealth', 'matrix', 'intel', 'density', 'clear', 'whoami', 'date', 'ls', 'sudo', 'rm'];

const HELP_LINES = [
  'commands:',
  '  new                         open the new-trade form',
  '  find <query>                search — sym:eur pnl>100 tag:fomo rules:no is:loss r>=2',
  '  filter <all|win|loss|long|short|call|put>',
  '  session <all|ny|london|tokyo|sydney|indian>',
  '  rules <all|yes|no>',
  '  range <today|7d|30d|90d|ytd|all>',
  '  sort <date|symbol|pnl|r|session|strategy|rules> [asc|desc]',
  '  select <all|none|winners|losers>',
  '  export <csv|json>           download the current view',
  '  top                         best / worst 3 trades in view',
  '  stats                       summary of the current view',
  '  bin · stealth · matrix · intel · density <compact|comfy>',
  '  clear                       reset every filter',
  'tab = autocomplete · ↑/↓ = history · esc = leave console',
];

const Console = React.forwardRef(function Console({ user, log, onRun }, ref) {
  const [val, setVal] = useState('');
  const hist = useRef([]);
  const hi   = useRef(-1);

  const onKey = e => {
    if (e.key === 'Enter') {
      const v = val.trim();
      hi.current = -1; setVal('');
      if (v) { hist.current = [v, ...hist.current].slice(0, 50); onRun(v); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hist.current.length) { hi.current = Math.min(hist.current.length - 1, hi.current + 1); setVal(hist.current[hi.current]); }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      hi.current = Math.max(-1, hi.current - 1);
      setVal(hi.current < 0 ? '' : hist.current[hi.current]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const w = val.trimStart().toLowerCase();
      if (!w || w.includes(' ')) return;
      const m = COMMANDS.filter(c => c.startsWith(w));
      if (m.length === 1) setVal(`${m[0]} `);
      else if (m.length > 1) {
        let p = m[0];
        m.forEach(c => { while (!c.startsWith(p)) p = p.slice(0, -1); });
        setVal(p);
      }
    } else if (e.key === 'Escape') {
      e.currentTarget.blur();
    }
  };

  const lines = log.slice(-6);
  return (
    <div className="tj-term tj-m">
      {lines.length > 0 && (
        <div style={{ marginBottom: 8, paddingBottom: 8, borderBottom: '1px dashed rgba(0,255,156,.12)' }}>
          {lines.map(l => <div key={l.id} className={`tj-ln ${l.type}`}>{l.text}</div>)}
        </div>
      )}
      <div className="tj-prompt">
        <span style={{ color: G, whiteSpace: 'nowrap' }}>{user}@journal</span>
        <span style={{ color: DIM }}>:</span><span style={{ color: C }}>~/trades</span><span style={{ color: DIM }}>$</span>
        <input ref={ref} value={val} onChange={e => setVal(e.target.value)} onKeyDown={onKey}
          placeholder="type 'help' · ctrl+k to focus · tab to complete" spellCheck={false} autoComplete="off" />
        <span style={{ fontSize: 9, color: DIM2, letterSpacing: '.1em', whiteSpace: 'nowrap' }}>CTRL+K</span>
      </div>
    </div>
  );
});

/* ═════════════════════════ SMALL UI PIECES ═════════════════════════ */
const Corners = () => (
  <>
    <i className="tj-c tl" /><i className="tj-c tr" /><i className="tj-c bl" /><i className="tj-c br" />
  </>
);

const Panel = ({ title, tag, right, children, style }) => (
  <section className="tj-panel tj-m" style={style}>
    <Corners />
    <header className="tj-ph">
      <span className="tj-pt"><b>//</b>{title}</span>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {right}
        {tag && <span className="tj-tagx">{tag}</span>}
      </span>
    </header>
    {children}
  </section>
);

const Empty = ({ text = 'NO DATA' }) => (
  <div className="tj-m" style={{ padding: '26px 0', textAlign: 'center', color: DIM2, fontSize: 11, letterSpacing: '.1em' }}>
    {text}<span className="tj-cur" />
  </div>
);

const Mini = ({ label, value, color }) => (
  <div>
    <div className="tj-lbl" style={{ marginBottom: 3 }}>{label}</div>
    <div style={{ fontSize: 13, fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
  </div>
);

const Kpi = ({ label, color, icon, sub, delay = 0, children }) => (
  <div className="tj-kpi tj-m" style={{ '--kc': color, animationDelay: `${delay}ms` }}>
    <div className="tj-kl"><i>&gt;</i>{label}</div>
    <div className="tj-kv">{icon}{children}</div>
    {sub && <div className="tj-ks">{sub}</div>}
  </div>
);

/* animated number */
const CountUp = ({ value, format, duration = 900 }) => {
  const [shown, setShown] = useState(REDUCED ? value : 0);
  const fromRef = useRef(REDUCED ? value : 0);
  useEffect(() => {
    if (REDUCED || typeof value !== 'number' || !Number.isFinite(value)) {
      setShown(value); fromRef.current = Number.isFinite(value) ? value : 0; return undefined;
    }
    const from = fromRef.current;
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

/* confetti */
function spawnConfetti() {
  if (typeof document === 'undefined') return;
  const colors = [G, C, '#fbbf24', '#fff', '#a78bfa'];
  for (let i = 0; i < 36; i++) {
    const el = document.createElement('div');
    const cx = (Math.random() - .5) * 340, cy = -(Math.random() * 260 + 80);
    el.style.cssText = `
      position:fixed;pointer-events:none;z-index:9999;
      width:${Math.random() * 9 + 3}px;height:${Math.random() * 9 + 3}px;
      border-radius:${Math.random() > .4 ? '50%' : '2px'};
      background:${colors[Math.floor(Math.random() * colors.length)]};
      left:${window.innerWidth / 2}px;top:${window.innerHeight / 3}px;
      --cx:${cx}px;--cy:${cy}px;
      animation:tj-confetti ${.7 + Math.random() * .9}s cubic-bezier(.25,.46,.45,.94) ${Math.random() * .2}s both;
    `;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1800);
  }
}

function Sparkline({ data, color, width = 80, height = 28 }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const xs = data.map((_, i) => (i / (data.length - 1)) * width);
  const ys = data.map(v => height - ((v - min) / range) * height);
  const pts = xs.map((x, i) => `${x},${ys[i]}`).join(' ');
  const fill = `${xs[0]},${height} ${pts} ${xs[xs.length - 1]},${height}`;
  const gid = `sg-${color.replace('#', '')}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible', filter: `drop-shadow(0 0 4px ${color}88)` }}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={fill} fill={`url(#${gid})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const MiniBar = ({ value, max, color }) => (
  <div style={{ height: 2, background: `${DIM2}50`, borderRadius: 2, overflow: 'hidden', marginTop: 5, width: '100%' }}>
    <div style={{
      height: '100%', width: `${max ? clamp((Math.abs(value) / max) * 100, 0, 100) : 0}%`,
      background: color, boxShadow: `0 0 6px ${color}`, borderRadius: 2, transition: 'width .6s cubic-bezier(.16,1,.3,1)',
    }} />
  </div>
);

const TagPill = ({ tag, onRemove }) => {
  const [fg, bg] = tagColor(tag);
  const icon = TAG_META[tag]?.icon;
  return (
    <span className="tj-tag" style={{ background: bg, color: fg, border: `1px solid ${fg}35` }}>
      {icon && <span style={{ fontSize: 11 }}>{icon}</span>}
      {tag}
      {onRemove && (
        <X size={8} onClick={e => { e.stopPropagation(); onRemove(tag); }} style={{ cursor: 'pointer', opacity: .7 }} />
      )}
    </span>
  );
};

const SessionPill = ({ session }) => {
  const meta = SESSION_MAP[session];
  if (!meta) return <span style={{ color: DIM2, fontFamily: MONO, fontSize: 10 }}>—</span>;
  return (
    <span title={meta.hours} style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: MONO, fontSize: 10, fontWeight: 700,
      padding: '3px 10px', borderRadius: 3, whiteSpace: 'nowrap',
      background: `${meta.color}1a`, color: meta.color, border: `1px solid ${meta.color}35`,
    }}>
      <span style={{ fontSize: 11 }}>{meta.icon}</span>{session}
    </span>
  );
};

const RulesPill = ({ followed }) => {
  if (followed !== true && followed !== false) return <span style={{ color: DIM2, fontFamily: MONO, fontSize: 10 }}>—</span>;
  const ok = followed === true;
  const c = ok ? G : R;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: MONO, fontSize: 10, fontWeight: 800,
      padding: '3px 10px', borderRadius: 3, whiteSpace: 'nowrap', letterSpacing: '.04em',
      background: ok ? T.greenL : T.redL, color: c, border: `1px solid ${c}35`,
    }}>
      {ok ? '✓ YES' : '✗ NO'}
    </span>
  );
};

const StreakBadge = ({ streak, type }) => {
  if (!streak || streak < 2) return null;
  const isWin = type === 'win';
  return (
    <span style={{
      fontSize: 9.5, fontWeight: 800, letterSpacing: '.08em', padding: '3px 9px', borderRadius: 3,
      color: isWin ? G : R, background: isWin ? 'rgba(0,255,156,.08)' : 'rgba(255,59,92,.08)',
      border: `1px solid ${isWin ? 'rgba(0,255,156,.3)' : 'rgba(255,59,92,.3)'}`,
    }}>
      {isWin ? `🔥 ${streak}-WIN STREAK` : `❄️ ${streak}-LOSS STREAK`}
    </span>
  );
};

/* horizontal bar list (sessions / symbols) */
const BarList = ({ rows, empty, money }) => {
  if (!rows.length) return <Empty text={empty} />;
  const maxAbs = Math.max(...rows.map(r => Math.abs(r.pnl)), 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {rows.map(r => {
        const c = pColor(r.pnl);
        const wr = r.n ? (r.w / r.n) * 100 : 0;
        return (
          <div key={r.k}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, marginBottom: 5 }}>
              <b style={{ color: TXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.k}</b>
              <span style={{ color: c, fontWeight: 800, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{money(r.pnl, true)}</span>
            </div>
            <div style={{ height: 5, background: 'rgba(255,255,255,.05)', borderRadius: 1, overflow: 'hidden' }}>
              <div className="tj-bar" style={{ width: `${Math.max(4, (Math.abs(r.pnl) / maxAbs) * 100)}%`, height: '100%', background: c, boxShadow: `0 0 8px ${c}` }} />
            </div>
            <div style={{ fontSize: 9, color: DIM, marginTop: 4 }}>{r.n} trades · {wr.toFixed(0)}% win</div>
          </div>
        );
      })}
    </div>
  );
};

/* tooltips for the equity chart */
const EquityTip = ({ active, payload, money }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: 'rgba(4,10,9,.96)', border: '1px solid rgba(0,255,156,.35)', borderRadius: 3, padding: '7px 10px', fontFamily: MONO, boxShadow: '0 0 18px rgba(0,255,156,.15)', minWidth: 120 }}>
      <p style={{ margin: '0 0 4px', fontSize: 9, color: DIM, letterSpacing: '.1em' }}>{d.date}</p>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: pColor(d.equity), display: 'flex', justifyContent: 'space-between', gap: 14 }}>
        <span style={{ color: DIM, fontSize: 9 }}>EQUITY</span><span>{money(d.equity, true)}</span>
      </p>
      {d.dd < 0 && (
        <p style={{ margin: '3px 0 0', fontSize: 12, fontWeight: 800, color: R, display: 'flex', justifyContent: 'space-between', gap: 14 }}>
          <span style={{ color: DIM, fontSize: 9 }}>DRAWDOWN</span><span>{money(d.dd)}</span>
        </p>
      )}
    </div>
  );
};
const axisTick = { fill: '#3d6355', fontSize: 9, fontFamily: MONO };

/* ── ticker tape ── */
const Ticker = ({ items, money }) => {
  if (!items.length) {
    return (
      <div className="tj-ticker tj-m" style={{ padding: '7px 14px', fontSize: 11, color: DIM }}>
        // AWAITING TRADE DATA<span className="tj-cur" />
      </div>
    );
  }
  const reps = Math.max(1, Math.ceil(14 / items.length));
  const base = Array.from({ length: reps }, () => items).flat();
  const group = k => (
    <div key={k} className="tj-tgroup">
      {base.map((t, i) => {
        const p = pnlOf(t);
        return (
          <span key={i} className="tj-tick">
            <b>{t.symbol || '—'}</b>
            <span style={{ color: pColor(p), fontWeight: 800 }}>{p >= 0 ? '▲' : '▼'} {money(p, true)}</span>
            <em>{dayjs(t.date).format('MM/DD')}</em>
            <u>///</u>
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="tj-ticker tj-m">
      <div className="tj-ttrack" style={{ '--dur': `${Math.max(26, base.length * 3.2)}s` }}>
        {group('a')}{group('b')}
      </div>
    </div>
  );
};

/* ── exchange sessions ── */
const EXCHANGES = [
  { name: 'SYDNEY',   ex: 'ASX',  tz: 'Australia/Sydney', open: 10 * 60,     close: 16 * 60 },
  { name: 'TOKYO',    ex: 'TSE',  tz: 'Asia/Tokyo',       open: 9 * 60,      close: 15 * 60 },
  { name: 'INDIA',    ex: 'NSE',  tz: 'Asia/Kolkata',     open: 9 * 60 + 15, close: 15 * 60 + 30 },
  { name: 'LONDON',   ex: 'LSE',  tz: 'Europe/London',    open: 8 * 60,      close: 16 * 60 + 30 },
  { name: 'NEW YORK', ex: 'NYSE', tz: 'America/New_York', open: 9 * 60 + 30, close: 16 * 60 },
];
const zoneParts = (date, tz) => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    const get = t => parts.find(p => p.type === t)?.value;
    return { wd: get('weekday'), h: Number(get('hour')), m: Number(get('minute')) };
  } catch { return null; }
};
const SessionBar = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  return (
    <div className="tj-m" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {EXCHANGES.map(x => {
        const z = zoneParts(now, x.tz);
        const mins = z ? z.h * 60 + z.m : 0;
        const open = !!z && z.wd !== 'Sat' && z.wd !== 'Sun' && mins >= x.open && mins < x.close;
        const hhmm = z ? `${String(z.h).padStart(2, '0')}:${String(z.m).padStart(2, '0')}` : '--:--';
        return (
          <div key={x.name} className="tj-chip" title={`${x.ex} regular hours (holidays not tracked)`}>
            <i className={open ? 'tj-live' : ''} style={{ width: 6, height: 6, borderRadius: '50%', background: open ? G : '#27403a', display: 'inline-block' }} />
            <b>{x.name}</b><span style={{ color: DIM }}>{x.ex}</span><em>{hhmm}</em>
            <span style={{ color: open ? G : DIM2, fontWeight: 700 }}>{open ? 'OPEN' : 'CLOSED'}</span>
          </div>
        );
      })}
    </div>
  );
};

const LiveClock = ({ align }) => {
  const [now, setNow] = useState(() => new Date());
  const t0 = useRef(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const up  = Math.floor((now.getTime() - t0.current) / 1000);
  const hms = s => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':');
  const off = -now.getTimezoneOffset();
  const ao  = Math.abs(off);
  const tz  = `UTC${off >= 0 ? '+' : '-'}${String(Math.floor(ao / 60)).padStart(2, '0')}:${String(ao % 60).padStart(2, '0')}`;
  return (
    <div className="tj-m" style={{ textAlign: align }}>
      <div style={{ fontSize: 24, fontWeight: 800, color: G, letterSpacing: '.04em', fontVariantNumeric: 'tabular-nums', textShadow: '0 0 16px rgba(0,255,156,.55)' }}>
        {now.toLocaleTimeString('en-GB')}
      </div>
      <div style={{ fontSize: 9.5, color: DIM, letterSpacing: '.08em', marginTop: 3 }}>{dayjs(now).format('ddd DD MMM YYYY').toUpperCase()} · {tz}</div>
      <div style={{ fontSize: 9, color: DIM2, letterSpacing: '.1em', marginTop: 2 }}>UPTIME {hms(up)}</div>
    </div>
  );
};

const MatrixRain = () => {
  const ref = useRef(null);
  useEffect(() => {
    if (REDUCED) return undefined;
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789$₹€%#<>{}[]/+=*';
    const size = 14;
    let cols = 0, drops = [], w = 0, h = 0, raf = 0, last = 0;
    const resize = () => {
      w = canvas.width = canvas.clientWidth || window.innerWidth;
      h = canvas.height = canvas.clientHeight || window.innerHeight;
      cols = Math.floor(w / size);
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

const BOOT_LINES = ['initializing journal kernel', 'mounting trades.db', 'verifying session token', 'loading query engine', 'arming command console'];
const BootScreen = ({ onDone }) => {
  const [n, setN] = useState(0);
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
    <div className="tj-boot tj-m" style={{ opacity: out ? 0 : 1, pointerEvents: out ? 'none' : 'auto' }} onClick={() => cb.current()}>
      <div style={{ width: 'min(520px, 90%)' }}>
        <div style={{ color: '#e8fff6', fontWeight: 800, letterSpacing: '.2em', fontSize: 13, marginBottom: 14 }}>TRADE_LOG // BOOT v3</div>
        {BOOT_LINES.slice(0, Math.min(n, BOOT_LINES.length)).map(l => (
          <div className="tj-bl" key={l}><span style={{ color: DIM }}>&gt;</span><span>{l}</span><i /><b style={{ color: G }}>[ OK ]</b></div>
        ))}
        {n > BOOT_LINES.length && (
          <div style={{ marginTop: 16, color: G, fontWeight: 800, letterSpacing: '.3em', fontSize: 15, textShadow: '0 0 16px #00ff9c' }}>
            ACCESS GRANTED<span className="tj-cur" />
          </div>
        )}
        <div style={{ marginTop: 22, fontSize: 9, color: DIM2, letterSpacing: '.1em' }}>CLICK OR PRESS ANY KEY TO SKIP</div>
      </div>
    </div>
  );
};

/* ═════════════════════════ LIGHTBOX + IMAGES ═════════════════════════ */
function Lightbox({ src, onClose }) {
  useEffect(() => {
    const fn = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [onClose]);
  return (
    <div className="tj-lightbox" onClick={onClose}>
      <button className="tj-lightbox-close" onClick={onClose}><X size={18} /></button>
      <img src={src} alt="Trade screenshot" onClick={e => e.stopPropagation()} draggable={false} />
    </div>
  );
}

/* Resize + JPEG-compress a screenshot before it is stored (keeps DB payloads small) */
const compressImage = (file, maxW = 1600, quality = 0.8) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = reject;
  reader.onload = () => {
    const img = new window.Image();
    img.onerror = reject;
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

function TradeImagePanel({ tradeId, images, onImagesChange, loading }) {
  const [dragOver, setDragOver] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const fileRef = useRef();

  const handleFiles = useCallback((files) => {
    const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!imageFiles.length) return;
    imageFiles.forEach(file => {
      compressImage(file).then(src => {
        onImagesChange(prev => ({
          ...prev,
          [tradeId]: [...(prev[tradeId] || []), {
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            src, name: file.name, size: file.size, addedAt: new Date().toISOString(),
          }],
        }));
      }).catch(err => console.error('Image compress failed', err));
    });
  }, [tradeId, onImagesChange]);

  const removeImage = useCallback((imgId, e) => {
    e.stopPropagation();
    onImagesChange(prev => ({ ...prev, [tradeId]: (prev[tradeId] || []).filter(img => img.id !== imgId) }));
  }, [tradeId, onImagesChange]);

  const tradeImages = images[tradeId] || [];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 24, height: 24, borderRadius: 3, background: T.greenL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Image size={12} color={G} />
        </div>
        <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: T.textSoft, textTransform: 'uppercase', letterSpacing: '.1em' }}>// Trade Screenshots</span>
        {tradeImages.length > 0 && (
          <span style={{ fontFamily: MONO, fontSize: 10, fontWeight: 700, padding: '1px 8px', borderRadius: 3, background: T.greenL, color: G, border: `1px solid ${G}35` }}>{tradeImages.length}</span>
        )}
      </div>

      {loading && tradeImages.length === 0 && (
        <div style={{ aspectRatio: '16/9', borderRadius: 4, background: T.surface, border: `1px solid ${T.border}`, position: 'relative', overflow: 'hidden', marginBottom: 10 }}>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,transparent,rgba(0,255,156,.08),transparent)', animation: 'tj-shimmer 1.2s ease infinite' }} />
        </div>
      )}

      {tradeImages.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: tradeImages.length === 1 ? '1fr' : 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, marginBottom: 10 }}>
          {tradeImages.map(img => (
            <div key={img.id} className="tj-img-thumb tj-imgIn" onClick={() => setLightbox(img.src)} style={{ aspectRatio: tradeImages.length === 1 ? '16/9' : '4/3' }}>
              <img src={img.src} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              <div className="tj-img-overlay">
                <div style={{ width: 32, height: 32, borderRadius: 4, background: 'rgba(0,255,156,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ZoomIn size={15} color="#04080a" />
                </div>
                <div onClick={e => removeImage(img.id, e)} style={{ width: 32, height: 32, borderRadius: 4, background: 'rgba(255,59,92,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <Trash2 size={14} color="#fff" />
                </div>
              </div>
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(2,5,5,.88))', padding: '16px 8px 6px', fontSize: 9, fontFamily: MONO, color: 'rgba(201,255,233,.6)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {img.name}
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        className={`tj-img-drop${dragOver ? ' drag-over' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
        style={{ minHeight: tradeImages.length > 0 ? 60 : 120, padding: tradeImages.length > 0 ? '12px 16px' : '28px 16px' }}
      >
        <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />
        <div style={{ width: 32, height: 32, borderRadius: 4, background: dragOver ? 'rgba(0,255,156,.15)' : T.greenG, border: `1px solid ${G}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Upload size={14} color={G} />
        </div>
        <p style={{ fontFamily: MONO, fontSize: 11, color: T.textSoft, margin: 0 }}>
          {tradeImages.length > 0 ? '> add more screenshots' : '> drop chart screenshots here'}
        </p>
        {tradeImages.length === 0 && <p style={{ fontFamily: MONO, fontSize: 9, color: DIM2, margin: 0 }}>PNG, JPG, WEBP · multiple files supported</p>}
      </div>
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}

/* ═════════════════════════ RECYCLE BIN PANEL ═════════════════════════ */
function RecycleBinPanel({ deletedTrades, onRestore, onPermanentDelete, onEmptyBin, money }) {
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  const sorted = useMemo(() =>
    [...deletedTrades].sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt)), [deletedTrades]);

  if (deletedTrades.length === 0) {
    return (
      <div className="tj-m" style={{ padding: '32px 24px', textAlign: 'center' }}>
        <div style={{ width: 44, height: 44, borderRadius: 4, background: T.surface, border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
          <Eraser size={20} color={DIM2} />
        </div>
        <p style={{ color: DIM, fontSize: 13, fontWeight: 700, margin: 0 }}>// recycle bin is empty</p>
        <p style={{ color: DIM2, fontSize: 10, marginTop: 4 }}>deleted trades are kept here for {BIN_EXPIRY_DAYS} days</p>
      </div>
    );
  }

  return (
    <div className="tj-m">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px 10px', borderBottom: `1px solid ${T.border}` }}>
        <span style={{ fontSize: 10, color: DIM }}>
          {deletedTrades.length} item{deletedTrades.length > 1 ? 's' : ''} · auto-purged after {BIN_EXPIRY_DAYS} days
        </span>
        {confirmEmpty ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 10, color: R }}>delete all permanently?</span>
            <button className="tj-btn" onClick={() => { onEmptyBin(); setConfirmEmpty(false); }}
              style={{ background: T.redL, border: `1px solid ${R}30`, color: R, padding: '4px 12px', fontSize: 10 }}>yes, empty</button>
            <button className="tj-btn" onClick={() => setConfirmEmpty(false)}
              style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM, padding: '4px 10px', fontSize: 10 }}>cancel</button>
          </div>
        ) : (
          <button className="tj-btn" onClick={() => setConfirmEmpty(true)}
            style={{ background: 'transparent', border: `1px solid ${T.border}`, color: DIM2, padding: '4px 10px', fontSize: 9 }}>
            <Eraser size={9} /> empty bin
          </button>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Symbol', 'Side', 'P&L', 'Deleted', 'Expires in', ''].map(h => (
                <th key={h} style={{ padding: '9px 16px', textAlign: 'left', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: DIM2, borderBottom: `1px solid ${T.border}`, whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(trade => {
              const days = daysRemaining(trade.deletedAt);
              const tc = timerColor(days);
              const isUrgent = days <= 3;
              const isWin = trade.pnl > 0;
              const isConfirm = confirmId === trade.tid;
              return (
                <tr key={trade.tid} className="tj-bin-row">
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: isWin ? G : R, opacity: 0.5, flexShrink: 0 }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: `${TXT}70` }}>{trade.symbol}</span>
                    </div>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    {sideOf(trade) ? (
                      <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 3, background: isBullish(trade) ? 'rgba(0,255,156,0.06)' : 'rgba(255,59,92,0.06)', color: isBullish(trade) ? `${G}80` : `${R}80`, border: `1px solid ${isBullish(trade) ? `${G}18` : `${R}18`}` }}>
                        {sideOf(trade).toUpperCase()}
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: `${isWin ? G : R}70` }}>{money(trade.pnl, true)}</span>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <span style={{ fontSize: 10, color: DIM2 }}>{dayjs(trade.deletedAt).format('MMM D, YYYY')}</span>
                  </td>
                  <td style={{ padding: '10px 16px' }}>
                    <div className="tj-tooltip-wrap">
                      <div className={isUrgent ? 'tj-timer-urgent' : ''} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 3, fontSize: 10, fontWeight: 700, background: `${tc}12`, color: tc, border: `1px solid ${tc}25` }}>
                        <Clock size={9} />{days === 0 ? 'expiring today' : `${days}d left`}
                      </div>
                      <div className="tj-tooltip">expires {dayjs(trade.deletedAt).add(BIN_EXPIRY_DAYS, 'day').format('MMM D, YYYY')}</div>
                    </div>
                  </td>
                  <td style={{ padding: '10px 16px', textAlign: 'right', verticalAlign: 'bottom' }}>
                    {isConfirm ? (
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: 9, color: R }}>delete forever?</span>
                        <button className="tj-btn" onClick={() => { onPermanentDelete(trade.tid); setConfirmId(null); }}
                          style={{ background: T.redL, border: `1px solid ${R}30`, color: R, padding: '3px 10px', fontSize: 9 }}>delete</button>
                        <button className="tj-btn" onClick={() => setConfirmId(null)}
                          style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM, padding: '3px 8px', fontSize: 9 }}>no</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'flex-end', flexDirection: 'column', gap: 6 }}>
                        <button className="tj-btn" onClick={() => setConfirmId(trade.tid)} title="Delete permanently"
                          style={{ background: 'transparent', border: `1px solid ${T.border}`, color: DIM2, padding: '4px 8px', fontSize: 10 }}>
                          <X size={10} />
                        </button>
                        <button className="tj-btn" onClick={() => onRestore(trade.tid)} title="Restore this trade"
                          style={{ background: T.greenL, border: `1px solid ${G}30`, color: G, padding: '4px 12px', fontSize: 10 }}>
                          <RotateCcw size={10} /> restore
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ═════════════════════════ THEMED LOADER ═════════════════════════ */
const LOAD_STEPS = [
  'establishing secure connection',
  'authenticating session token',
  'fetching trades.db',
  'decrypting journal entries',
  'syncing account balance',
  'compiling intel feed',
];
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

const TerminalLoader = () => {
  const [step, setStep] = useState(0);
  const [pct, setPct]   = useState(0);
  const [spin, setSpin] = useState(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const s  = setInterval(() => setStep(n => Math.min(n + 1, LOAD_STEPS.length - 1)), 650);
    const p  = setInterval(() => setPct(v => (v >= 94 ? v : v + Math.max(0.4, (94 - v) * 0.06))), 80);
    const sp = setInterval(() => setSpin(n => (n + 1) % SPIN.length), 90);
    const w  = setTimeout(() => setSlow(true), 6000);
    return () => { clearInterval(s); clearInterval(p); clearInterval(sp); clearTimeout(w); };
  }, []);

  const BAR = 28;
  const filled = Math.round((pct / 100) * BAR);

  return (
    <div className="tj-root tj-m" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style>{CSS}</style>
      <style>{`
        .tj-ld-rain{position:fixed;inset:0;z-index:0;pointer-events:none}
        .tj-ld-rain canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.14}
      `}</style>

      <div className="tj-ld-rain" aria-hidden="true"><MatrixRain /></div>
      <div className="tj-scan" aria-hidden="true" />

      <div className="tj-content" style={{ width: 'min(520px, 90%)' }}>
        <div className="tj-panel" style={{ padding: '22px 24px' }}>
          <Corners />

          <div style={{ fontSize: 10.5, color: DIM, marginBottom: 10 }}>
            <span style={{ color: G }}>trader@journal</span>:<span style={{ color: C }}>~/trades</span>$ ./load --live
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <h1 className="tj-glitch" data-text="TRADE_LOG"
              style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '.1em' }}>TRADE_LOG</h1>
            <span className="tj-cur" style={{ height: 24, width: 10 }} />
          </div>

          {LOAD_STEPS.slice(0, step + 1).map((l, i) => {
            const done = i < step;
            return (
              <div className="tj-bl" key={l}>
                <span style={{ color: DIM }}>&gt;</span>
                <span style={{ color: done ? '#7fffc8' : TXT }}>{l}</span>
                <i />
                <b style={{ color: done ? G : C }}>{done ? '[ OK ]' : `[ ${SPIN[spin]} ]`}</b>
              </div>
            );
          })}

          {/* progress bar */}
          <div style={{ marginTop: 18, fontSize: 12, color: G, whiteSpace: 'nowrap', textShadow: '0 0 10px rgba(0,255,156,.5)' }}>
            [{'█'.repeat(filled)}<span style={{ color: DIM2 }}>{'░'.repeat(BAR - filled)}</span>]{' '}
            <span style={{ color: TXT }}>{Math.floor(pct)}%</span>
          </div>

          <div style={{ marginTop: 14, fontSize: 9.5, color: slow ? '#fbbf24' : DIM2, letterSpacing: '.08em', minHeight: 14 }}>
            {slow ? '[!] server is waking up — first load can take a few seconds' : 'LOADING JOURNAL DATA…'}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ═════════════════════════════════════════════════════════════
   MAIN COMPONENT
═════════════════════════════════════════════════════════════ */
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const readLS = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };

const Trades = () => {
  const {
    trades: rawTrades, loading, addTrade, editTrade,
    removeTrade: deleteTrade, fetchTradeImages,
  } = useTrades();
  const { account, applyTradePnl, removeTradePnl } = useAccount();

  // ── Local overlay for fields the table depends on (optionType / session / followedRules / tags …) ──
  const [patches, setPatches] = useState({});
  const trades = useMemo(() => (rawTrades || []).map(t => {
    const p = patches[t._id ?? t.id];
    return p ? { ...t, ...p } : t;
  }), [rawTrades, patches]);

  const [modalOpen,     setModalOpen]     = useState(false);
  const [editingTrade,  setEditingTrade]  = useState(null);
  const [filter,        setFilter]        = useState('All');
  const [sessionFilter, setSessionFilter] = useState('All');
  const [rulesFilter,   setRulesFilter]   = useState('All');
  const [search,        setSearch]        = useState('');
  const [searchFocus,   setSearchFocus]   = useState(false);
  const [dateFrom,      setDateFrom]      = useState('');
  const [dateTo,        setDateTo]        = useState('');
  const [range,         setRange]         = useState('all');
  const [tagFilter,     setTagFilter]     = useState([]);
  const [sort,          setSort]          = useState({ key: 'date', dir: -1 });   // last entered on top, first entered at the bottom
  const [selected,      setSelected]      = useState(new Set());
  const [expanded,      setExpanded]      = useState(null);
  const [cursor,        setCursor]        = useState(-1);
  const [visibleCount,  setVisibleCount]  = useState(PAGE_SIZE);
  const [tradeNotes,    setTradeNotes]    = useState({});
  const [tradeTags,     setTradeTags]     = useState({});
  const [tradeImages,   setTradeImages]   = useState({});
  const [rawOpen,       setRawOpen]       = useState({});
  const [showCols,      setShowCols]      = useState(false);
  const [showImport,    setShowImport]    = useState(false);
  const [importErr,     setImportErr]     = useState('');
  const [importOk,      setImportOk]      = useState('');
  const [dragOver,      setDragOver]      = useState(false);
  const [deletingId,    setDeletingId]    = useState(null);
  const [showIntel,     setShowIntel]     = useState(false);
  const [helpOpen,      setHelpOpen]      = useState(false);
  const [matrixOn,      setMatrixOn]      = useState(true);
  const [stealth,       setStealth]       = useState(() => readLS('tj_stealth', '0') === '1');
  const [density,       setDensity]       = useState(() => readLS('tj_density', 'comfy'));
  const [toasts,        setToasts]        = useState([]);
  const [log,           setLog]           = useState([
    { id: 1, type: 'ok',   text: '[ok] trade log mounted — type `help` for commands' },
    { id: 2, type: 'info', text: '[i] tip: search understands  sym:eur  pnl>100  tag:fomo  rules:no  is:loss' },
  ]);
  const [boot, setBoot] = useState(() => {
    try { return !REDUCED && !sessionStorage.getItem('hx_boot'); } catch { return false; }
  });
  const finishBoot = () => {
    try { sessionStorage.setItem('hx_boot', '1'); } catch { /* ignore */ }
    setBoot(false);
  };

  const [imgLoading, setImgLoading] = useState({});
  const imgFetched  = useRef(new Set());
  const imgInflight = useRef({});
  const hoverTimer  = useRef();
  const noteTimers  = useRef({});
  const fullCache   = useRef({});
  const logId       = useRef(10);
  const live        = useRef({});
  const fileRef     = useRef();
  const searchRef   = useRef();
  const consoleRef  = useRef();

  // ── Recycle Bin ──
  const [deletedTrades, setDeletedTrades] = useState(() => {
    try {
      const stored = localStorage.getItem('tj_recycle_bin');
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      const now = dayjs();
      return parsed.filter(t => dayjs(t.deletedAt).add(BIN_EXPIRY_DAYS, 'day').isAfter(now));
    } catch { return []; }
  });
  const [showBin, setShowBin] = useState(false);

  const [cols, setCols] = useState({
    date: true, symbol: true, side: true, session: true, strategy: true, pnl: true,
    rMultiple: true, rules: true, tags: true, notes: false,
  });

  /* ── money formatter (STEALTH mode masks every amount) ── */
  const money = useCallback((v, signed = false) => {
    if (stealth) return '█████';
    const n = Number(v) || 0;
    return `${signed && n > 0 ? '+' : ''}${formatCurrency(n)}`;
  }, [stealth]);

  /* ── event log + toasts ── */
  const say = useCallback((text, type = 'info') => {
    setLog(p => [...p.slice(-40), { id: ++logId.current, type, text }]);
  }, []);
  const notify = useCallback((text, type = 'ok') => {
    say(`${type === 'err' ? '[err]' : type === 'warn' ? '[!]' : '[ok]'} ${text}`, type);
    const id = ++logId.current;
    setToasts(p => [...p.slice(-3), { id, text, type }]);
    setTimeout(() => setToasts(p => p.filter(x => x.id !== id)), 3200);
  }, [say]);

  useEffect(() => { try { localStorage.setItem('tj_stealth', stealth ? '1' : '0'); } catch { /* ignore */ } }, [stealth]);
  useEffect(() => { try { localStorage.setItem('tj_density', density); } catch { /* ignore */ } }, [density]);
  useEffect(() => {
    try { localStorage.setItem('tj_recycle_bin', JSON.stringify(deletedTrades)); } catch { /* quota exceeded */ }
  }, [deletedTrades]);
  useEffect(() => {
    const purge = () => {
      const now = dayjs();
      setDeletedTrades(prev => prev.filter(t => dayjs(t.deletedAt).add(BIN_EXPIRY_DAYS, 'day').isAfter(now)));
    };
    purge();
    const id = setInterval(purge, 60_000);
    return () => clearInterval(id);
  }, []);

  // ── Hydrate tradeImages from DB ──
  useEffect(() => {
    if (!rawTrades || !rawTrades.length) return;
    setTradeImages(prev => {
      const next = { ...prev };
      rawTrades.forEach((t) => {
        if (t.images?.length && !next[t._id]?.some(img => img.src)) next[t._id] = t.images;
      });
      return next;
    });
  }, [rawTrades]);

  /* ── Notes / Tags: page edits win, otherwise what's saved on the trade ── */
  const noteOf = useCallback((t, tid) => {
    const local = tradeNotes[tid];
    return local !== undefined ? local : (t?.notes || '');
  }, [tradeNotes]);
  const tagsOf = useCallback((t, tid) => {
    const local = tradeTags[tid];
    return local !== undefined ? local : (Array.isArray(t?.tags) ? t.tags : []);
  }, [tradeTags]);

  const saveNote = useCallback((dbId, text, immediate = false) => {
    if (!dbId) return;
    clearTimeout(noteTimers.current[dbId]);
    const run = () => {
      delete noteTimers.current[dbId];
      delete fullCache.current[dbId];
      Promise.resolve(editTrade(dbId, { notes: text || null })).catch(e => console.error('Failed to save notes', e));
    };
    if (immediate) run(); else noteTimers.current[dbId] = setTimeout(run, 600);
  }, [editTrade]);

  /* ── Full-trade fetch with cache ── */
  const getFull = useCallback((id) => {
    if (!fullCache.current[id]) {
      fullCache.current[id] = getTradeById(id)
        .then(res => res?.data)
        .catch(err => { delete fullCache.current[id]; throw err; });
    }
    return fullCache.current[id];
  }, []);
  const prefetchEdit = useCallback((trade) => {
    const id = trade?._id ?? trade?.id;
    if (id) getFull(id).catch(() => {});
  }, [getFull]);

  /* ── Modal open / close ── */
  const editRequest = useRef(null);
  const openNew = useCallback(() => { editRequest.current = null; setEditingTrade(null); setModalOpen(true); }, []);

  const openEdit = useCallback(async (e, trade) => {
    e?.stopPropagation();
    if (!trade) return;
    const id = trade._id ?? trade.id;
    editRequest.current = id;

    const cachedImgs = tradeImages[id];
    const localImgs  = cachedImgs?.length ? cachedImgs : (trade.images || []);

    setEditingTrade({
      ...trade,
      notes: tradeNotes[id] ?? trade.notes,
      images: localImgs,
      screenshot: localImgs[0]?.src || trade.screenshot || '',
      _hydrating: true,
    });
    setModalOpen(true);

    try {
      const full = await getFull(id);
      if (!full) throw new Error('Trade not found');
      if (editRequest.current !== id) return;

      let imgs = full.images?.length ? full.images : null;
      if (!imgs) imgs = localImgs.some(i => i.src) ? localImgs : await fetchTradeImages(id);
      if (!imgs?.length && full.screenshot) {
        imgs = [{ id: `img_${id}`, src: full.screenshot, name: `${full.symbol}_chart.png`, addedAt: full.createdAt }];
      }
      imgs = imgs || [];
      if (editRequest.current !== id) return;

      setTradeImages(prev => ({ ...prev, [id]: imgs }));
      setEditingTrade({
        ...trade, ...full,
        notes: tradeNotes[id] ?? full.notes,
        images: imgs,
        screenshot: imgs[0]?.src || '',
        _hydrating: false,
      });
    } catch (err) {
      console.error('Failed to load trade for edit', err);
      if (editRequest.current === id) setEditingTrade(prev => (prev ? { ...prev, _hydrating: false } : prev));
    }
  }, [fetchTradeImages, tradeNotes, tradeImages, getFull]);

  const closeModal = useCallback(() => { editRequest.current = null; setModalOpen(false); setEditingTrade(null); }, []);

  /* ── Delete trade → Recycle Bin ── */
  const handleDelete = useCallback((e, trade) => {
    e?.stopPropagation();
    if (!trade) return;
    const tid = tidOf(trade);
    setDeletingId(tid);
    setTimeout(() => {
      setDeletingId(null);
      setDeletedTrades(prev => {
        if (prev.find(t => t.tid === tid)) return prev;
        return [...prev, {
          ...trade, tid, deletedAt: new Date().toISOString(),
          notes: noteOf(trade, tid), tags: tagsOf(trade, tid), imgs: tradeImages[tid] || [],
        }];
      });
      setSelected(s => { const n = new Set(s); n.delete(tid); return n; });
      if (typeof deleteTrade === 'function') deleteTrade(trade._id || trade.id);
      if (trade._id || trade.id) removeTradePnl(trade._id || trade.id);
      delete fullCache.current[trade._id || trade.id];
      setExpanded(cur => cur === tid ? null : cur);
      notify(`${trade.symbol || 'trade'} moved to recycle bin`, 'warn');
    }, 320);
  }, [noteOf, tagsOf, tradeImages, deleteTrade, removeTradePnl, notify]);

  /* ── Restore from bin (now also re-applies the P&L to the account) ── */
  const handleRestore = useCallback(async (tid) => {
    const trade = deletedTrades.find(t => t.tid === tid);
    if (!trade) return;
    const { deletedAt, tid: _tid, notes, tags, imgs, ...tradeData } = trade;
    try {
      const saved = await addTrade({
        ...tradeData,
        notes: notes || null,
        tags: tags || [],
        mistakes: (tags || []).filter(k => MISTAKE_KEYS.includes(k)),
      });
      const newId = saved?._id || tid;
      if (saved?._id) await applyTradePnl(saved.pnl, saved._id, saved.symbol);
      if (imgs?.length) setTradeImages(prev => ({ ...prev, [newId]: imgs }));
      setDeletedTrades(prev => prev.filter(t => t.tid !== tid));
      spawnConfetti();
      notify(`${trade.symbol || 'trade'} restored`, 'ok');
    } catch (err) {
      console.error('Restore failed', err);
      notify('restore failed — trade kept in bin', 'err');
    }
  }, [deletedTrades, addTrade, applyTradePnl, notify]);

  const handlePermanentDelete = useCallback((tid) => {
    setDeletedTrades(prev => prev.filter(t => t.tid !== tid));
    notify('trade permanently deleted', 'warn');
  }, [notify]);

  const handleEmptyBin = useCallback(() => {
    setDeletedTrades([]); setShowBin(false);
    notify('recycle bin emptied', 'warn');
  }, [notify]);

  /* ── R-Multiple ── */
  const avgLossAbs = useMemo(() => {
    const l = trades.filter(t => pnlOf(t) < 0);
    return l.length ? Math.abs(l.reduce((s, t) => s + pnlOf(t), 0) / l.length) : 1;
  }, [trades]);

  const rOf = useCallback((t) => {
    const risk = parseFloat(t.riskAmount);
    const base = risk > 0 ? risk : avgLossAbs;
    return base ? fix2(pnlOf(t) / base) : 0;
  }, [avgLossAbs]);

  /* ── Query ── */
  const Q = useMemo(() => parseQuery(search), [search]);
  const qActive = !!queryActive(Q);

  /* ── Filtered + sorted trades ── */
  const filteredTrades = useMemo(() => {
    const binIds = new Set(deletedTrades.map(t => t.tid));
    return trades
      .filter(t => {
        const tid = tidOf(t);
        if (binIds.has(tid)) return false;
        const p = pnlOf(t);
        const outcome = p > 0 ? 'Winners' : p < 0 ? 'Losers' : 'Breakeven';
        if (filter !== 'All' && filter !== outcome && sideOf(t) !== filter) return false;
        if (sessionFilter !== 'All' && t.session !== sessionFilter) return false;
        if (rulesFilter === 'Yes' && t.followedRules !== true)  return false;
        if (rulesFilter === 'No'  && t.followedRules !== false) return false;
        if (dateFrom && dayjs(t.date).isBefore(dayjs(dateFrom))) return false;
        if (dateTo   && dayjs(t.date).isAfter(dayjs(dateTo).endOf('day'))) return false;
        const tTags = tagsOf(t, tid);
        if (tagFilter.length && !tagFilter.every(tf => tTags.includes(tf))) return false;
        if (qActive && !matchQuery(t, Q, tTags, rOf(t))) return false;
        return true;
      })
      .sort((a, b) => {
        let va = a[sort.key], vb = b[sort.key];
        if (sort.key === 'date') { va = dayjs(a.date).format('YYYY-MM-DD'); vb = dayjs(b.date).format('YYYY-MM-DD'); }
        if (sort.key === 'pnl') { va = pnlOf(a); vb = pnlOf(b); }
        if (sort.key === 'symbol') { va = (a.symbol || '').toLowerCase(); vb = (b.symbol || '').toLowerCase(); }
        if (sort.key === 'strategy') { va = (a.strategy || '').toLowerCase(); vb = (b.strategy || '').toLowerCase(); }
        if (sort.key === 'session') { va = (a.session || '').toLowerCase(); vb = (b.session || '').toLowerCase(); }
        if (sort.key === 'rules') {
          const rank = t => t.followedRules === true ? 2 : t.followedRules === false ? 1 : 0;
          va = rank(a); vb = rank(b);
        }
        if (sort.key === 'rMultiple') { va = rOf(a); vb = rOf(b); }
        const main = va > vb ? 1 : va < vb ? -1 : 0;
        if (main) return sort.dir * main;
        // same value: order by when each trade was saved (follows the arrow on the Date column)
        const entered = (savedAt(a)?.valueOf() ?? 0) - (savedAt(b)?.valueOf() ?? 0);
        return sort.key === 'date' ? sort.dir * entered : entered;
      });
  }, [trades, filter, sessionFilter, rulesFilter, Q, qActive, dateFrom, dateTo, tagFilter, tagsOf, sort, deletedTrades, rOf]);

  const rows = useMemo(() => filteredTrades.slice(0, visibleCount), [filteredTrades, visibleCount]);

  /* ── counts for chips ── */
  const sessionCounts = useMemo(() => {
    const binIds = new Set(deletedTrades.map(t => t.tid));
    const counts = { All: 0 };
    SESSIONS.forEach(s => { counts[s.name] = 0; });
    trades.forEach(t => {
      if (binIds.has(tidOf(t))) return;
      counts.All += 1;
      if (t.session && counts[t.session] !== undefined) counts[t.session] += 1;
    });
    return counts;
  }, [trades, deletedTrades]);

  const rulesCounts = useMemo(() => {
    const binIds = new Set(deletedTrades.map(t => t.tid));
    const counts = { All: 0, Yes: 0, No: 0 };
    trades.forEach(t => {
      if (binIds.has(tidOf(t))) return;
      counts.All += 1;
      if (t.followedRules === true)  counts.Yes += 1;
      if (t.followedRules === false) counts.No  += 1;
    });
    return counts;
  }, [trades, deletedTrades]);

  /* ── Bulk delete ── */
  const handleBulkDelete = useCallback(() => {
    const toDelete = filteredTrades.filter(t => selected.has(tidOf(t)));
    toDelete.forEach(t => {
      const tid = tidOf(t);
      setDeletedTrades(prev => {
        if (prev.find(x => x.tid === tid)) return prev;
        return [...prev, { ...t, tid, deletedAt: new Date().toISOString(), notes: noteOf(t, tid), tags: tagsOf(t, tid), imgs: tradeImages[tid] || [] }];
      });
      if (typeof deleteTrade === 'function') deleteTrade(t._id || t.id);
      if (t._id || t.id) removeTradePnl(t._id || t.id);
    });
    setSelected(new Set());
    if (toDelete.length) notify(`${toDelete.length} trade${toDelete.length > 1 ? 's' : ''} moved to recycle bin`, 'warn');
  }, [selected, filteredTrades, noteOf, tagsOf, tradeImages, deleteTrade, removeTradePnl, notify]);

  /* ── Stats ── */
  const stats = useMemo(() => {
    const L = filteredTrades;
    const wnrs  = L.filter(t => pnlOf(t) > 0);
    const losrs = L.filter(t => pnlOf(t) < 0);
    const net   = L.reduce((s, t) => s + pnlOf(t), 0);
    const gW    = wnrs.reduce((s, t) => s + pnlOf(t), 0);
    const gL    = Math.abs(losrs.reduce((s, t) => s + pnlOf(t), 0));
    const wr    = pct(wnrs.length, L.length);
    const avgW  = wnrs.length ? gW / wnrs.length : 0;
    const avgL  = losrs.length ? gL / losrs.length : 0;
    const pf    = gL ? fix2(gW / gL) : gW > 0 ? Infinity : 0;
    const avgPnl = L.length ? fix2(net / L.length) : 0;

    // Planned RR (Entry/SL/TP) vs realized (avg win ÷ avg loss)
    const plannedList = L.map(plannedRR).filter(v => v !== null);
    const rrCount     = plannedList.length;
    const avgRR       = rrCount ? fix2(plannedList.reduce((s, v) => s + v, 0) / rrCount) : 0;
    const realizedRR  = avgL ? fix2(avgW / avgL) : 0;

    // equity + drawdown (chronological, whatever the table sort is)
    const chronoF = [...L].sort((a, b) => new Date(a.date) - new Date(b.date));
    let run = 0, peak = 0, maxDD = 0;
    const equity = [];
    const series = [{ i: 0, date: 'START', equity: 0, dd: 0 }];
    chronoF.forEach((t, i) => {
      run += pnlOf(t); peak = Math.max(peak, run);
      const dd = run - peak; maxDD = Math.min(maxDD, dd);
      equity.push(run);
      series.push({ i: i + 1, date: dayjs(t.date).format('MM/DD'), equity: +run.toFixed(2), dd: +dd.toFixed(2) });
    });

    // streak over ALL trades
    const chrono = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
    let cur = 0, streakType = 'win';
    chrono.forEach(t => {
      const p = pnlOf(t);
      if (p > 0)      { cur = (cur > 0 ? cur : 0) + 1; streakType = 'win'; }
      else if (p < 0) { cur = (cur < 0 ? cur : 0) - 1; streakType = 'loss'; }
    });

    const withRule = L.filter(t => t.followedRules === true || t.followedRules === false);
    const followedPct = withRule.length ? pct(withRule.filter(t => t.followedRules === true).length, withRule.length) : null;

    const maxAbsPnl = Math.max(...L.map(t => Math.abs(pnlOf(t))), 1);
    return {
      net, wr, avgW, avgL, pf, avgPnl, avgRR, rrCount, realizedRR, streak: Math.abs(cur), streakType,
      wnrs, losrs, maxAbsPnl, equity, series, maxDD, peak, followedPct, ruleCount: withRule.length,
    };
  }, [filteredTrades, trades]);

  /* ── Intel feed (auto-generated insights over the current view) ── */
  const intel = useMemo(() => {
    const L = filteredTrades;
    if (L.length < 2) return [{ lvl: 'info', tag: 'STANDBY', text: () => 'need 2+ trades in view to generate intel' }];
    const out = [];
    const grp = (keyFn) => {
      const m = {};
      L.forEach(t => {
        const k = keyFn(t); if (!k) return;
        const g = m[k] || (m[k] = { k, pnl: 0, n: 0, w: 0 });
        g.pnl += pnlOf(t); g.n += 1; if (pnlOf(t) > 0) g.w += 1;
      });
      return Object.values(m);
    };
    const best  = a => a.reduce((x, y) => (y.pnl > x.pnl ? y : x), a[0]);
    const worst = a => a.reduce((x, y) => (y.pnl < x.pnl ? y : x), a[0]);

    const sess = grp(t => t.session);
    if (sess.length) {
      const b = best(sess);
      out.push({ lvl: b.pnl > 0 ? 'ok' : 'info', tag: 'ALPHA_SESSION', text: m => `${b.k} leads — ${m(b.pnl, true)} over ${b.n} trades (${pct(b.w, b.n)}% win)` });
      const w = worst(sess);
      if (sess.length > 1 && w.pnl < 0) out.push({ lvl: 'warn', tag: 'LEAK_SESSION', text: m => `${w.k} is bleeding — ${m(w.pnl)} over ${w.n} trades (${pct(w.w, w.n)}% win)` });
    }

    const wd = grp(t => WEEKDAYS[dayjs(t.date).day()]);
    if (wd.length > 1) {
      const b = best(wd), w = worst(wd);
      if (b.pnl > 0) out.push({ lvl: 'ok', tag: 'BEST_WEEKDAY', text: m => `${b.k} is your edge — ${m(b.pnl, true)} across ${b.n} trades` });
      if (w.pnl < 0) out.push({ lvl: 'warn', tag: 'WORST_WEEKDAY', text: m => `${w.k} costs you ${m(w.pnl)} across ${w.n} trades` });
    }

    const strat = grp(t => t.strategy);
    if (strat.length) {
      const b = best(strat);
      if (b.pnl > 0) out.push({ lvl: 'ok', tag: 'TOP_STRATEGY', text: m => `"${b.k}" — ${m(b.pnl, true)} · ${b.n} trades · ${pct(b.w, b.n)}% win` });
    }

    const broken   = L.filter(t => t.followedRules === false);
    const followed = L.filter(t => t.followedRules === true);
    if (broken.length) {
      const cost = broken.reduce((s, t) => s + pnlOf(t), 0);
      out.push({ lvl: cost < 0 ? 'warn' : 'info', tag: 'RULE_BREAK_COST', text: m => `${broken.length} trade${broken.length > 1 ? 's' : ''} broke the rules — net ${m(cost, true)}` });
    }
    if (broken.length && followed.length) {
      const fa = followed.reduce((s, t) => s + pnlOf(t), 0) / followed.length;
      const ba = broken.reduce((s, t) => s + pnlOf(t), 0) / broken.length;
      out.push({ lvl: fa > ba ? 'ok' : 'warn', tag: 'DISCIPLINE_EDGE', text: m => `avg trade when following rules ${m(fa, true)} vs breaking them ${m(ba, true)}` });
    }

    const mist = {};
    L.forEach(t => {
      tagsOf(t, tidOf(t)).filter(k => MISTAKE_KEYS.includes(k)).forEach(k => {
        const g = mist[k] || (mist[k] = { k, pnl: 0, n: 0 });
        g.pnl += pnlOf(t); g.n += 1;
      });
    });
    const mArr = Object.values(mist);
    if (mArr.length) {
      const w = worst(mArr);
      if (w.pnl < 0) out.push({ lvl: 'warn', tag: 'COSTLY_MISTAKE', text: m => `${w.k} — ${w.n}x, cost ${m(w.pnl)}` });
    }

    // overtrading: days with many trades vs normal days
    const days = {};
    L.forEach(t => { const k = dayjs(t.date).format('YYYY-MM-DD'); (days[k] || (days[k] = [])).push(pnlOf(t)); });
    const dArr = Object.values(days);
    if (dArr.length >= 3) {
      const avgCount = dArr.reduce((s, d) => s + d.length, 0) / dArr.length;
      const thr = Math.max(3, Math.ceil(avgCount * 1.5));
      const heavy = dArr.filter(d => d.length >= thr);
      const normal = dArr.filter(d => d.length < thr);
      if (heavy.length && normal.length) {
        const hAvg = heavy.reduce((s, d) => s + d.reduce((a, b) => a + b, 0), 0) / heavy.length;
        const nAvg = normal.reduce((s, d) => s + d.reduce((a, b) => a + b, 0), 0) / normal.length;
        if (hAvg < nAvg) out.push({ lvl: 'warn', tag: 'OVERTRADING', text: m => `days with ${thr}+ trades avg ${m(hAvg, true)} vs ${m(nAvg, true)} on normal days` });
      }
    }

    if (stats.wr >= 50 && stats.avgL > stats.avgW && stats.avgW > 0) {
      out.push({ lvl: 'warn', tag: 'RISK_SKEW', text: m => `win rate ${stats.wr}% but avg loss ${m(stats.avgL)} > avg win ${m(stats.avgW)} — cut losers faster` });
    }
    if (!out.length) out.push({ lvl: 'info', tag: 'NO_SIGNAL', text: () => 'not enough tagged data yet (session / strategy / rules / tags)' });
    return out;
  }, [filteredTrades, tagsOf, stats.wr, stats.avgL, stats.avgW]);

  const sessionRank = useMemo(() => {
    const m = {};
    filteredTrades.forEach(t => {
      if (!t.session) return;
      const g = m[t.session] || (m[t.session] = { k: t.session, pnl: 0, n: 0, w: 0 });
      g.pnl += pnlOf(t); g.n += 1; if (pnlOf(t) > 0) g.w += 1;
    });
    return Object.values(m).sort((a, b) => b.pnl - a.pnl);
  }, [filteredTrades]);

  const weekdayStrip = useMemo(() => {
    const d = WEEKDAYS.map(day => ({ day, pnl: 0, n: 0 }));
    filteredTrades.forEach(t => { const i = dayjs(t.date).day(); d[i].pnl += pnlOf(t); d[i].n += 1; });
    return [1, 2, 3, 4, 5, 6, 0].map(i => d[i]).filter((x, idx) => idx < 5 || x.n > 0);
  }, [filteredTrades]);

  const tape = useMemo(() =>
    [...trades].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 12), [trades]);

  const hl = Q.text[0] || '';
  const highlight = useCallback((text) => {
    if (!text || !hl) return text;
    const str = String(text);
    const idx = str.toLowerCase().indexOf(hl);
    if (idx === -1) return str;
    return (
      <>
        {str.slice(0, idx)}
        <span style={{ color: C, background: T.accentL, borderRadius: 2, padding: '0 2px' }}>{str.slice(idx, idx + hl.length)}</span>
        {str.slice(idx + hl.length)}
      </>
    );
  }, [hl]);

  /* ── Toggle a tag in the expanded row → updates the table AND saves to the DB ── */
  const toggleTag = useCallback((trade, tid, tag) => {
    const dbId = trade._id ?? trade.id;
    const current = tagsOf(trade, tid);
    const updated = current.includes(tag) ? current.filter(x => x !== tag) : [...current, tag];
    const mistakes = updated.filter(k => MISTAKE_KEYS.includes(k));
    setTradeTags(prev => ({ ...prev, [tid]: updated }));
    setPatches(prev => ({ ...prev, [dbId]: { ...prev[dbId], tags: updated, mistakes } }));
    delete fullCache.current[dbId];
    Promise.resolve(editTrade(dbId, { tags: updated, mistakes })).catch(e => console.error('Failed to save tags', e));
  }, [tagsOf, editTrade]);

  const sortBy = key => setSort(s => ({ key, dir: s.key === key ? -s.dir : -1 }));
  const sortArrow = col => sort.key !== col
    ? <span style={{ color: DIM2, fontSize: 9, marginLeft: 4 }}>↕</span>
    : <span style={{ color: G, fontSize: 10, marginLeft: 4 }}>{sort.dir === -1 ? '↓' : '↑'}</span>;

  /* ── Selection ── */
  const toggleSelect = useCallback((e, id) => {
    e?.stopPropagation();
    setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }, []);
  const selectAll = useCallback(() => setSelected(new Set(filteredTrades.map(tidOf))), [filteredTrades]);
  const clearSel  = useCallback(() => setSelected(new Set()), []);
  const allSelected = filteredTrades.length > 0 && filteredTrades.every(t => selected.has(tidOf(t)));

  /* ── Load a trade's images once ── */
  const loadImages = useCallback((id) => {
    if (imgFetched.current.has(id)) return Promise.resolve();
    if ((tradeImages[id] || []).some(img => img.src)) { imgFetched.current.add(id); return Promise.resolve(); }
    if (imgInflight.current[id]) return imgInflight.current[id];

    setImgLoading(p => ({ ...p, [id]: true }));
    const p = (async () => {
      try {
        let imgs = await fetchTradeImages(id);
        if (!imgs?.length) {
          const full = await getFull(id);
          if (full?.screenshot) {
            imgs = [{ id: `img_${id}`, src: full.screenshot, name: `${full.symbol}_chart.png`, addedAt: full.createdAt }];
          }
        }
        if (imgs?.length) setTradeImages(prev => ({ ...prev, [id]: imgs }));
        imgFetched.current.add(id);
      } catch (e) {
        console.error('Failed to load images', e);
      } finally {
        delete imgInflight.current[id];
        setImgLoading(p2 => ({ ...p2, [id]: false }));
      }
    })();
    imgInflight.current[id] = p;
    return p;
  }, [tradeImages, fetchTradeImages, getFull]);

  const toggleExpand = useCallback((id) => {
    setExpanded(cur => cur === id ? null : id);
    if (expanded !== id) loadImages(id);
  }, [expanded, loadImages]);

  const prefetchOnHover = useCallback((id) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => loadImages(id), 250);
  }, [loadImages]);
  const cancelPrefetch = useCallback(() => clearTimeout(hoverTimer.current), []);

  /* ── Export ── */
  const download = (blob, name) => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    a.click(); URL.revokeObjectURL(a.href);
  };
  const exportCSV = (subset = null) => {
    const list = subset || filteredTrades;
    const out = list.map(t => {
      const tid = tidOf(t);
      const rules = t.followedRules === true ? 'Yes' : t.followedRules === false ? 'No' : '';
      return `${t.date},${t.symbol},${sideOf(t)},"${t.session || ''}","${(t.strategy || '').replace(/"/g, "'")}",${t.pnl},${rOf(t)},${rules},"${noteOf(t, tid).replace(/"/g, "'").replace(/\r?\n/g, ' ')}","${tagsOf(t, tid).join(';')}"`;
    });
    download(new Blob([['Date,Symbol,Side,Session,Strategy,PnL,R-Multiple,Followed Rules,Notes,Tags', ...out].join('\n')], { type: 'text/csv' }), `trades_${dayjs().format('YYYY-MM-DD')}.csv`);
    notify(`exported ${list.length} rows → CSV`, 'ok');
  };
  const buildJSON = (subset = null) => (subset || filteredTrades).map(t => {
    const tid = tidOf(t);
    const { images, screenshot, ...rest } = t;
    return { ...rest, notes: noteOf(t, tid), tags: tagsOf(t, tid), rMultiple: rOf(t) };
  });
  const exportJSON = (subset = null) => {
    const data = buildJSON(subset);
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `trades_${dayjs().format('YYYY-MM-DD')}.json`);
    notify(`exported ${data.length} rows → JSON`, 'ok');
  };
  const copyJSON = (subset = null) => {
    const data = buildJSON(subset);
    Promise.resolve(navigator.clipboard?.writeText(JSON.stringify(data, null, 2)))
      .then(() => notify(`copied ${data.length} trade${data.length > 1 ? 's' : ''} as JSON`, 'ok'))
      .catch(() => notify('clipboard blocked by the browser', 'err'));
  };

  /* ── Import ── */
  const handleImport = async file => {
    setImportErr(''); setImportOk('');
    if (!file || !file.name.endsWith('.csv')) { setImportErr('Please select a .csv file'); return; }
    try {
      const text = await file.text();
      const parsed = parseCSV(text);
      if (!parsed.length) { setImportErr('No valid rows found. Check CSV format.'); return; }
      parsed.forEach(r => addTrade(r));
      setImportOk(`✓ Imported ${parsed.length} trade${parsed.length > 1 ? 's' : ''}`);
      notify(`imported ${parsed.length} trades`, 'ok');
      setTimeout(() => { setShowImport(false); setImportOk(''); }, 2000);
    } catch (e) { setImportErr('Parse error: ' + e.message); }
  };

  /* ── Add trade ── */
  const handleAdd = useCallback(async (trade) => {
    const saved = await addTrade(trade);
    if (saved?.pnl > 0) setTimeout(spawnConfetti, 100);
    if (saved?._id) {
      setPatches(prev => ({ ...prev, [saved._id]: pickPatch(trade) }));
      await applyTradePnl(saved.pnl, saved._id, saved.symbol);
    }
    const src = saved?.screenshot;
    if (src && saved?._id) {
      const image = { id: `img_${Date.now()}_${Math.random().toString(36).slice(2)}`, src, name: `${saved.symbol}_chart.png`, addedAt: new Date().toISOString() };
      setTradeImages(prev => ({ ...prev, [saved._id]: [image] }));
    }
    notify(`${saved?.symbol || trade?.symbol || 'trade'} logged`, 'ok');
  }, [addTrade, applyTradePnl, notify]);

  /* ── Update (edit) trade ── */
  const handleUpdate = useCallback(async (id, payload) => {
    const old = trades.find(t => (t._id ?? t.id) === id);
    const current = tradeImages[id] || old?.images || [];
    let nextImages;
    if (typeof payload.screenshot === 'string') {
      const image = { id: `img_${id}`, src: payload.screenshot, name: `${payload.symbol}_chart.png`, addedAt: new Date().toISOString() };
      nextImages = [image, ...current.slice(1)];
    } else if (payload.screenshot === null) {
      nextImages = current.slice(1);
    }

    await editTrade(id, nextImages
      ? { ...payload, images: nextImages, screenshot: nextImages[0]?.src || null }
      : payload);

    delete fullCache.current[id];
    setPatches(prev => ({ ...prev, [id]: pickPatch(payload) }));
    if (payload.notes !== undefined) setTradeNotes(prev => ({ ...prev, [id]: payload.notes || '' }));
    if (payload.tags !== undefined)  setTradeTags(prev => ({ ...prev, [id]: payload.tags || [] }));

    const pnlChanged    = (Number(old?.pnl) || 0) !== (Number(payload.pnl) || 0);
    const symbolChanged = !!old && old.symbol !== payload.symbol;
    if (pnlChanged || symbolChanged) {
      await removeTradePnl(id);
      if (payload.pnl !== null && payload.pnl !== undefined) await applyTradePnl(payload.pnl, id, payload.symbol);
    }
    if (nextImages) setTradeImages(prev => ({ ...prev, [id]: nextImages }));
    notify(`${payload.symbol || 'trade'} updated`, 'ok');
  }, [trades, tradeImages, editTrade, applyTradePnl, removeTradePnl, notify]);

  /* ── Quick date ranges ── */
  const applyRange = useCallback((key) => {
    const today = dayjs();
    const from = {
      today: today.format('YYYY-MM-DD'),
      '7d':  today.subtract(6, 'day').format('YYYY-MM-DD'),
      '30d': today.subtract(29, 'day').format('YYYY-MM-DD'),
      '90d': today.subtract(89, 'day').format('YYYY-MM-DD'),
      ytd:   today.startOf('year').format('YYYY-MM-DD'),
    };
    if (key === 'all') { setDateFrom(''); setDateTo(''); }
    else { setDateFrom(from[key]); setDateTo(''); }
    setRange(key);
  }, []);

  const resetFilters = useCallback(() => {
    setFilter('All'); setSessionFilter('All'); setRulesFilter('All'); setSearch('');
    setDateFrom(''); setDateTo(''); setRange('all'); setTagFilter([]); setVisibleCount(PAGE_SIZE);
  }, []);

  /* ── Keep the keyboard handler pointing at the latest state ── */
  useEffect(() => {
    if (cursor < 0) return;
    document.querySelector(`[data-tjrow="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  live.current = {
    rows, cursor, modalOpen, openNew, openEdit, closeModal, handleDelete, toggleExpand,
    toggleSelect, selectAll, clearSel,
  };

  /* ── Global keyboard shortcuts ── */
  useEffect(() => {
    const fn = e => {
      const L = live.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); consoleRef.current?.focus(); return; }
      const el = e.target;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (L.modalOpen) { if (e.key === 'Escape') L.closeModal(); return; }

      const key = e.key;
      const tr  = L.rows[L.cursor];
      if (key === 'Enter' && el?.tagName === 'BUTTON') return;

      switch (key) {
        case 'n': case 'N': L.openNew(); break;
        case '/': e.preventDefault(); searchRef.current?.focus(); break;
        case ':': case '`': e.preventDefault(); consoleRef.current?.focus(); break;
        case '?': setHelpOpen(v => !v); break;
        case 'Escape': setHelpOpen(false); setExpanded(null); setShowBin(false); break;
        case 'j': case 'ArrowDown':
          if (!L.rows.length) break;
          e.preventDefault(); setCursor(c => Math.min(L.rows.length - 1, c + 1)); break;
        case 'k': case 'ArrowUp':
          if (!L.rows.length) break;
          e.preventDefault(); setCursor(c => Math.max(0, c - 1)); break;
        case 'g': setCursor(0); break;
        case 'G': setCursor(L.rows.length - 1); break;
        case 'Enter': if (tr) { e.preventDefault(); L.toggleExpand(tidOf(tr)); } break;
        case 'e': if (tr) L.openEdit(null, tr); break;
        case 'd': if (tr) L.handleDelete(null, tr); break;
        case 'x': if (tr) L.toggleSelect(null, tidOf(tr)); break;
        case 'A': L.selectAll(); break;
        case 'u': L.clearSel(); break;
        case 'p': setStealth(v => !v); break;
        case 'b': setShowBin(v => !v); break;
        case 'i': setShowIntel(v => !v); break;
        default: break;
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

if (loading) return <TerminalLoader />;
  /* ── derived (render-only) ── */
  const user = typeof account?.name === 'string' && account.name.trim()
    ? account.name.trim().toLowerCase().replace(/\s+/g, '_') : 'trader';
  const popularTags = (() => {
    const c = {};
    trades.forEach(t => { tagsOf(t, tidOf(t)).forEach(k => { c[k] = (c[k] || 0) + 1; }); });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  })();
  const urgentBinCount = deletedTrades.filter(t => daysRemaining(t.deletedAt) <= 3).length;
  const binHasItems = deletedTrades.length > 0;
  const colSpanN = Object.values(cols).filter(Boolean).length + 3;
  const eqColor = pColor(stats.net);
  const pfColor = !filteredTrades.length ? DIM : stats.pf >= 1.5 ? G : stats.pf >= 1 ? C : R;
  const selTrades = selected.size ? filteredTrades.filter(t => selected.has(tidOf(t))) : [];
  const selNet = selTrades.reduce((s, t) => s + pnlOf(t), 0);

  const renderTH = (col, label, { sortable = true, align = 'left' } = {}) => (
    <th key={col} className={sortable ? 'tj-sort' : ''} onClick={sortable ? () => sortBy(col) : undefined}
      style={{
        padding: '12px 16px', textAlign: align, fontFamily: MONO, fontSize: 10, fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: '.1em', color: sort.key === col ? G : DIM,
        background: T.surface, whiteSpace: 'nowrap', borderBottom: `1px solid ${T.border}`,
      }}>
      {label}{sortable && sortArrow(col)}
    </th>
  );

  /* ── Console command runner ── */
  const runCommand = (raw) => {
    say(`$ ${raw}`, 'cmd');
    const [cmd, ...args] = raw.trim().split(/\s+/);
    const a0 = (args[0] || '').toLowerCase();
    const rest = args.join(' ');
    const view = filteredTrades;
    switch (cmd.toLowerCase()) {
      case 'help': HELP_LINES.forEach(l => say(l, 'info')); break;
      case 'new': openNew(); say('[ok] opening new-trade form', 'ok'); break;
      case 'find':
        setSearch(rest); setVisibleCount(PAGE_SIZE);
        say(rest ? `[ok] query set: ${rest}` : '[ok] query cleared', 'ok'); break;
      case 'filter': {
        const map = { all: 'All', win: 'Winners', winners: 'Winners', loss: 'Losers', losers: 'Losers', long: 'Long', short: 'Short', call: 'Call', put: 'Put' };
        if (!map[a0]) { say('usage: filter <all|win|loss|long|short|call|put>', 'err'); break; }
        setFilter(map[a0]); say(`[ok] outcome/side filter → ${map[a0]}`, 'ok'); break;
      }
      case 'session': {
        const hit = a0 === 'all' ? { name: 'All' }
          : SESSIONS.find(s => s.name.toLowerCase().replace(/\s/g, '') === a0)
            || (a0 === 'ny' ? SESSIONS[0] : null) || (a0 === 'india' ? SESSIONS[4] : null);
        if (!hit) { say('usage: session <all|ny|london|tokyo|sydney|indian>', 'err'); break; }
        setSessionFilter(hit.name); say(`[ok] session filter → ${hit.name}`, 'ok'); break;
      }
      case 'rules': {
        const map = { all: 'All', yes: 'Yes', y: 'Yes', no: 'No', n: 'No' };
        if (!map[a0]) { say('usage: rules <all|yes|no>', 'err'); break; }
        setRulesFilter(map[a0]); say(`[ok] rules filter → ${map[a0]}`, 'ok'); break;
      }
      case 'range':
        if (!RANGES.some(r => r.key === a0)) { say('usage: range <today|7d|30d|90d|ytd|all>', 'err'); break; }
        applyRange(a0); say(`[ok] range → ${a0}`, 'ok'); break;
      case 'sort': {
        const map = { date: 'date', symbol: 'symbol', pnl: 'pnl', r: 'rMultiple', session: 'session', strategy: 'strategy', rules: 'rules' };
        if (!map[a0]) { say('usage: sort <date|symbol|pnl|r|session|strategy|rules> [asc|desc]', 'err'); break; }
        const dir = (args[1] || '').toLowerCase() === 'asc' ? 1 : -1;
        setSort({ key: map[a0], dir }); say(`[ok] sorted by ${a0} ${dir === 1 ? 'asc' : 'desc'}`, 'ok'); break;
      }
      case 'select': {
        if (a0 === 'all') setSelected(new Set(view.map(tidOf)));
        else if (a0 === 'none') setSelected(new Set());
        else if (a0 === 'winners') setSelected(new Set(view.filter(t => pnlOf(t) > 0).map(tidOf)));
        else if (a0 === 'losers') setSelected(new Set(view.filter(t => pnlOf(t) < 0).map(tidOf)));
        else { say('usage: select <all|none|winners|losers>', 'err'); break; }
        say(`[ok] selection → ${a0}`, 'ok'); break;
      }
      case 'export':
        if (a0 === 'json') exportJSON(); else exportCSV(); break;
      case 'top': {
        const s = [...view].sort((a, b) => pnlOf(b) - pnlOf(a));
        if (!s.length) { say('no trades in view', 'warn'); break; }
        say('best 3:', 'ok');
        s.slice(0, 3).forEach(t => say(`  ${dayjs(t.date).format('MM/DD')}  ${String(t.symbol).padEnd(8)} ${money(pnlOf(t), true)}`, 'ok'));
        say('worst 3:', 'err');
        s.slice(-3).reverse().forEach(t => say(`  ${dayjs(t.date).format('MM/DD')}  ${String(t.symbol).padEnd(8)} ${money(pnlOf(t), true)}`, 'err'));
        break;
      }
      case 'stats':
        say(`trades ${view.length} · net ${money(stats.net, true)} · win ${stats.wr}% (${stats.wnrs.length}W/${stats.losrs.length}L)`, 'info');
        say(`pf ${pfText(stats.pf)} · avg win ${money(stats.avgW)} · avg loss ${money(stats.avgL)} · maxDD ${money(stats.maxDD)}`, 'info');
        say(`planned RR 1:${stats.avgRR} · realized RR 1:${stats.realizedRR} · rules followed ${stats.followedPct == null ? '—' : `${stats.followedPct}%`}`, 'info');
        break;
      case 'bin': setShowBin(v => !v); say('[ok] toggled recycle bin', 'ok'); break;
      case 'stealth': setStealth(v => !v); say(`[ok] stealth mode ${stealth ? 'OFF' : 'ON'}`, 'ok'); break;
      case 'matrix': setMatrixOn(v => !v); say('[ok] toggled matrix rain', 'ok'); break;
      case 'intel': setShowIntel(v => !v); say('[ok] toggled intel panel', 'ok'); break;
      case 'density':
        if (a0 !== 'compact' && a0 !== 'comfy') { say('usage: density <compact|comfy>', 'err'); break; }
        setDensity(a0); say(`[ok] density → ${a0}`, 'ok'); break;
      case 'clear': resetFilters(); say('[ok] all filters reset', 'ok'); break;
      case 'whoami': say(`${user} — uid=1000(trader) gid=1000(journal)`, 'info'); break;
      case 'date': say(new Date().toString(), 'info'); break;
      case 'ls': say(`${trades.length} trades · ${view.length} in view · ${deletedTrades.length} in bin`, 'info'); break;
      case 'sudo': say('permission denied — nice try, the market is not root-accessible', 'warn'); break;
      case 'rm': say("careful! deleting goes through the recycle bin — use 'd' on a row or 'select' + Move to Bin", 'warn'); break;
      default: say(`command not found: ${cmd} — type 'help'`, 'err');
    }
  };

  /* ═════════════════════════ RENDER ═════════════════════════ */
  return (
    <div className={`tj-root${density === 'compact' ? ' tj-compact' : ''}`}>
      <style>{CSS}</style>

      {/* background effects */}
      <div className="tj-fx" aria-hidden="true">
        {matrixOn && <MatrixRain />}
        {!REDUCED && <div className="tj-sweep" />}
      </div>
      <div className="tj-scan" aria-hidden="true" />
      {boot && <BootScreen onDone={finishBoot} />}

      <div className="tj-content" style={{ maxWidth: 1480, margin: '0 auto', padding: '22px 24px 40px' }}>

        {/* ══ HEADER ══ */}
        <div className="tj-m tj-fade" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10.5, color: DIM, letterSpacing: '.04em', marginBottom: 8 }}>
              <span style={{ color: G }}>{user}@journal</span>:<span style={{ color: C }}>~/trades</span>$ cat trades.db --live
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 className="tj-glitch" data-text="TRADE_LOG" style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: '.1em' }}>TRADE_LOG</h1>
              <span className="tj-cur" style={{ height: 28, width: 12 }} />
              <StreakBadge streak={stats.streak} type={stats.streakType} />
              {stealth && (
                <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.08em', padding: '3px 9px', borderRadius: 3, color: '#fbbf24', border: '1px solid rgba(251,191,36,.35)', background: 'rgba(251,191,36,.08)' }}>
                  ▓ STEALTH
                </span>
              )}
            </div>
            <div style={{ fontSize: 10.5, color: DIM, marginTop: 8 }}>
              &gt; <span style={{ color: TXT }}>{filteredTrades.length}</span> of {trades.length} trades in view
              <span style={{ color: DIM2 }}> // {deletedTrades.length} in bin · press <kbd className="tj-k">?</kbd> for shortcuts</span>
            </div>
          </div>
          <LiveClock align="right" />
        </div>

        <div style={{ marginBottom: 12 }}><SessionBar /></div>
        <div style={{ marginBottom: 14 }}><Ticker items={tape} money={money} /></div>

        {/* ══ COMMAND CONSOLE ══ */}
        <div style={{ marginBottom: 14 }}>
          <Console ref={consoleRef} user={user} log={log} onRun={runCommand} />
        </div>

        {/* ══ ACTION BAR ══ */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
          <button className="tj-btn tj-pop" onClick={openNew}
            style={{ background: `linear-gradient(135deg,${G},${C})`, color: '#04080a', boxShadow: '0 4px 20px rgba(0,255,156,.3)', padding: '8px 18px' }}>
            <Plus size={14} /> New Trade
          </button>
          <div style={{ width: 1, height: 26, background: T.border }} />
          <button className="tj-btn" onClick={() => setShowImport(v => !v)}
            style={{ background: showImport ? T.greenL : T.card, border: `1px solid ${showImport ? G : T.border}`, color: showImport ? G : DIM }}>
            <Upload size={13} /> Import
          </button>
          <button className="tj-btn" onClick={() => exportCSV()} style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM }}>
            <Download size={13} /> CSV
          </button>
          <button className="tj-btn" onClick={() => exportJSON()} style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM }}>
            <Download size={13} /> JSON
          </button>
          <button className="tj-btn" onClick={() => copyJSON()} style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM }}>
            <Copy size={13} /> Copy
          </button>
          <div style={{ width: 1, height: 26, background: T.border }} />
          <button className="tj-btn" onClick={() => setShowCols(v => !v)} title="Columns"
            style={{ background: showCols ? T.greenL : T.card, border: `1px solid ${showCols ? G : T.border}`, color: showCols ? G : DIM }}>
            <SlidersHorizontal size={13} />
          </button>
          <button className="tj-btn" onClick={() => setDensity(d => d === 'compact' ? 'comfy' : 'compact')} title="Toggle row density"
            style={{ background: density === 'compact' ? T.greenL : T.card, border: `1px solid ${density === 'compact' ? G : T.border}`, color: density === 'compact' ? G : DIM }}>
            {density === 'compact' ? 'Compact' : 'Comfy'}
          </button>
          <button className="tj-btn" onClick={() => setStealth(v => !v)} title="Stealth mode — mask all amounts (P)"
            style={{ background: stealth ? 'rgba(251,191,36,.1)' : T.card, border: `1px solid ${stealth ? 'rgba(251,191,36,.4)' : T.border}`, color: stealth ? '#fbbf24' : DIM }}>
            {stealth ? <EyeOff size={13} /> : <Eye size={13} />} Stealth
          </button>
          <button className="tj-btn" onClick={() => setShowIntel(v => !v)} title="Intel + analytics (I)"
            style={{ background: showIntel ? T.accentL : T.card, border: `1px solid ${showIntel ? C : T.border}`, color: showIntel ? C : DIM }}>
            <Gauge size={13} /> Intel
          </button>
          <button className="tj-btn" onClick={() => consoleRef.current?.focus()} title="Focus console (Ctrl+K)"
            style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM }}>
            <Terminal size={13} />
          </button>
          <button className="tj-btn" onClick={() => setHelpOpen(true)} title="Shortcuts (?)"
            style={{ background: T.card, border: `1px solid ${T.border}`, color: DIM }}>?</button>
          <div style={{ flex: 1 }} />
          <div className="tj-tooltip-wrap">
            <button className="tj-btn" onClick={() => setShowBin(v => !v)}
              style={{ background: showBin ? 'rgba(255,59,92,.1)' : T.card, border: `1px solid ${showBin ? `${R}50` : T.border}`, color: showBin ? R : DIM, position: 'relative' }}>
              <Trash2 size={13} /> Bin{binHasItems ? ` (${deletedTrades.length})` : ''}
            </button>
            <div className="tj-tooltip">Recycle Bin{binHasItems ? ` · ${deletedTrades.length} item${deletedTrades.length > 1 ? 's' : ''}` : ' · empty'}</div>
          </div>
        </div>

        {/* ══ RECYCLE BIN ══ */}
        {showBin && (
          <div className="tj-scalein tj-bin-panel" style={{ marginBottom: 14 }}>
            <div style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: `1px solid ${T.border}` }}>
              <Trash2 size={12} color={R} />
              <span className="tj-m" style={{ fontSize: 11, fontWeight: 700, color: R, letterSpacing: '.1em' }}>// RECYCLE_BIN</span>
              {urgentBinCount > 0 && (
                <span className="tj-m" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 3, background: T.redL, color: R, border: `1px solid ${R}25` }}>
                  <AlertTriangle size={8} />{urgentBinCount} expiring soon
                </span>
              )}
              <button onClick={() => setShowBin(false)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: DIM2, cursor: 'pointer', display: 'flex' }}><X size={13} /></button>
            </div>
            <RecycleBinPanel deletedTrades={deletedTrades} onRestore={handleRestore} onPermanentDelete={handlePermanentDelete} onEmptyBin={handleEmptyBin} money={money} />
          </div>
        )}

        {/* ══ KPI STRIP ══ */}
        <div style={{ display: 'grid', gap: 10, marginBottom: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          <Kpi label="NET_PNL" color={eqColor} delay={0} icon={stats.net >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
            sub={<span style={{ display: 'inline-block', height: 22 }}><Sparkline data={stats.equity} color={eqColor} width={110} height={20} /></span>}>
            <CountUp value={stats.net} format={v => money(v, true)} />
          </Kpi>
          <Kpi label="WIN_RATE" color="#a78bfa" delay={60} icon={<Target size={15} />} sub={`${stats.wnrs.length}W / ${stats.losrs.length}L`}>
            <CountUp value={stats.wr} format={v => `${v.toFixed(1)}%`} />
          </Kpi>
          <Kpi label="PROFIT_FACTOR" color={pfColor} delay={120} icon={<BarChart2 size={15} />} sub="gross win ÷ gross loss">
            <CountUp value={stats.pf} format={pfText} />
          </Kpi>
          <Kpi label="AVG_RR" color={C} delay={180} icon={<Activity size={15} />}
            sub={`realized 1:${stats.realizedRR} · ${stats.rrCount}/${filteredTrades.length} planned`}>
            {stats.rrCount ? `1 : ${stats.avgRR}` : '—'}
          </Kpi>
          <Kpi label="EXPECTANCY" color={pColor(stats.avgPnl)} delay={240} icon={<Zap size={15} />} sub={`per trade · ${filteredTrades.length} in view`}>
            <CountUp value={stats.avgPnl} format={v => money(v, true)} />
          </Kpi>
          <Kpi label="MAX_DRAWDOWN" color={stats.maxDD < 0 ? R : DIM} delay={300} icon={<ShieldAlert size={15} />} sub="peak-to-trough">
            <CountUp value={stats.maxDD} format={v => money(v)} />
          </Kpi>
          <Kpi label="DISCIPLINE" color={stats.followedPct == null ? DIM : stats.followedPct >= 80 ? G : stats.followedPct >= 50 ? T.yellow : R} delay={360}
            icon={<ShieldCheck size={15} />} sub={stats.ruleCount ? `${stats.ruleCount} trades with rules logged` : 'no rules data yet'}>
            {stats.followedPct == null ? '—' : <CountUp value={stats.followedPct} format={v => `${v.toFixed(0)}%`} />}
          </Kpi>
        </div>

        {/* ══ INTEL + ANALYTICS ══ */}
        {showIntel && (
          <div style={{ display: 'grid', gap: 14, marginBottom: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
            <Panel title="EQUITY_CURVE" tag="CUMULATIVE P&L">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, marginBottom: 10 }}>
                <div>
                  <div className="tj-lbl" style={{ marginBottom: 4 }}>NET_PNL</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: eqColor, letterSpacing: '-.03em', textShadow: `0 0 20px ${eqColor}66`, fontVariantNumeric: 'tabular-nums' }}>
                    {money(stats.net, true)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 18 }}>
                  <Mini label="PEAK" value={money(stats.peak, true)} color={G} />
                  <Mini label="MAX_DD" value={money(stats.maxDD)} color={stats.maxDD < 0 ? R : DIM} />
                  <Mini label="TRADES" value={filteredTrades.length} color={C} />
                </div>
              </div>
              {stats.series.length > 1 ? (
                <div style={{ filter: `drop-shadow(0 0 6px ${eqColor}88)` }}>
                  <ResponsiveContainer width="100%" height={170}>
                    <AreaChart data={stats.series} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="tjEq" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={eqColor} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={eqColor} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(0,255,156,0.05)" strokeDasharray="2 4" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
                      <YAxis hide domain={['auto', 'auto']} />
                      <ReferenceLine y={0} stroke="rgba(201,255,233,0.2)" strokeDasharray="3 3" />
                      <Tooltip content={<EquityTip money={money} />} cursor={{ stroke: 'rgba(0,255,156,.35)', strokeDasharray: '3 3' }} />
                      <Area type="monotone" dataKey="equity" stroke={eqColor} strokeWidth={2} fill="url(#tjEq)" dot={false}
                        activeDot={{ r: 4, fill: eqColor, stroke: '#04080a', strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : <Empty text="NO TRADES IN VIEW" />}

              <div className="tj-lbl" style={{ margin: '12px 0 6px' }}>// WEEKDAY_EDGE</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${weekdayStrip.length}, 1fr)`, gap: 6 }}>
                {weekdayStrip.map(d => {
                  const maxA = Math.max(...weekdayStrip.map(x => Math.abs(x.pnl)), 1);
                  const a = d.n ? 0.15 + 0.7 * (Math.abs(d.pnl) / maxA) : 0.04;
                  const rgb = d.pnl >= 0 ? '0,255,156' : '255,59,92';
                  return (
                    <div key={d.day} title={`${d.day} · ${d.n} trades · ${money(d.pnl, true)}`}
                      style={{ background: d.n ? `rgba(${rgb},${a.toFixed(2)})` : 'rgba(255,255,255,.04)', border: `1px solid ${d.n ? `rgba(${rgb},.3)` : 'transparent'}`, borderRadius: 3, padding: '6px 4px', textAlign: 'center' }}>
                      <div style={{ fontSize: 9, color: DIM, letterSpacing: '.08em' }}>{d.day}</div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: d.n ? pColor(d.pnl) : DIM2, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {d.n ? (stealth ? '█' : compact(d.pnl)) : '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel title="INTEL_FEED" tag="AUTO-GENERATED">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 14 }}>
                {intel.map((it, i) => (
                  <div key={it.tag + i} className="tj-feedln" style={{ animationDelay: `${i * 50}ms` }}>
                    <span style={{ color: it.lvl === 'ok' ? G : it.lvl === 'warn' ? '#fbbf24' : C, fontWeight: 800 }}>
                      {it.lvl === 'ok' ? '[+]' : it.lvl === 'warn' ? '[!]' : '[i]'}
                    </span>
                    <span>
                      <b style={{ color: it.lvl === 'warn' ? '#fbbf24' : TXT, letterSpacing: '.04em' }}>{it.tag}</b>
                      <span style={{ color: DIM }}> → </span>
                      <span style={{ color: T.textSoft }}>{it.text(money)}</span>
                    </span>
                  </div>
                ))}
              </div>
              {sessionRank.length > 0 && (
                <>
                  <div className="tj-lbl" style={{ marginBottom: 8 }}>// SESSION_RANKING</div>
                  <BarList rows={sessionRank} empty="NO SESSIONS" money={money} />
                </>
              )}
            </Panel>
          </div>
        )}

        {/* ══ IMPORT ══ */}
        {showImport && (
          <Panel title="IMPORT_CSV" style={{ marginBottom: 14 }}
            right={<button onClick={() => setShowImport(false)} style={{ background: 'none', border: 'none', color: DIM, cursor: 'pointer', display: 'flex' }}><X size={14} /></button>}>
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); handleImport(e.dataTransfer.files[0]); }}
              onClick={() => fileRef.current?.click()}
              style={{ border: `2px dashed ${dragOver ? G : T.borderHi}`, borderRadius: 4, padding: '36px 24px', textAlign: 'center', cursor: 'pointer', background: dragOver ? T.greenG : 'transparent', transition: 'all .2s' }}>
              <Upload size={28} style={{ color: dragOver ? G : DIM, marginBottom: 12 }} />
              <p style={{ color: T.textSoft, fontSize: 13, marginBottom: 6 }}>&gt; drag & drop a CSV, or click to browse</p>
              <p style={{ color: DIM2, fontSize: 10 }}>columns: Date, Symbol, Side, PnL — Session, Notes optional</p>
            </div>
            <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => handleImport(e.target.files[0])} />
            {importErr && <p style={{ color: R, fontSize: 11, marginTop: 12 }}>⚠ {importErr}</p>}
            {importOk  && <p style={{ color: G, fontSize: 11, marginTop: 12 }}>{importOk}</p>}
          </Panel>
        )}

        {/* ══ COLUMN TOGGLE ══ */}
        {showCols && (
          <div className="tj-scalein tj-m" style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 4, padding: '12px 18px', marginBottom: 12, display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: G, textTransform: 'uppercase', letterSpacing: '.1em' }}>// visible columns</span>
            {Object.entries(cols).map(([k, v]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                <input type="checkbox" className="tj-check" checked={v} onChange={() => setCols(c => ({ ...c, [k]: !c[k] }))} />
                <span style={{ fontSize: 11, color: v ? TXT : DIM, userSelect: 'none' }}>{k}</span>
              </label>
            ))}
          </div>
        )}

        {/* ══ FILTER BAR ══ */}
        <div className="tj-frame" style={{ marginBottom: 10 }}>
          <Corners />
          <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 4, padding: '12px 16px', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 2, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 3, padding: 3 }}>
              {['All', 'Long', 'Short', 'Call', 'Put', 'Winners', 'Losers'].map(f => (
                <button key={f} onClick={() => setFilter(f)} style={{ padding: '5px 12px', fontSize: 10, fontFamily: MONO, fontWeight: 700, border: 'none', cursor: 'pointer', borderRadius: 2, letterSpacing: '.04em', background: filter === f ? G : 'transparent', color: filter === f ? '#04080a' : DIM, transition: 'all .15s', boxShadow: filter === f ? '0 0 12px rgba(0,255,156,.35)' : 'none' }}>{f}</button>
              ))}
            </div>

            <div style={{ width: 1, height: 28, background: T.border }} />

            {/* query box */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={12} style={{ position: 'absolute', left: 10, color: qActive ? G : DIM, pointerEvents: 'none' }} />
              <input ref={searchRef} value={search} onChange={e => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE); }}
                onFocus={() => setSearchFocus(true)} onBlur={() => setSearchFocus(false)}
                placeholder="sym:eur pnl>100 tag:fomo  ( / )" className="tj-input"
                style={{ paddingLeft: 30, paddingRight: 26, width: 290, height: 34, borderColor: qActive ? `${G}80` : undefined }} />
              {search && (
                <button onClick={() => setSearch('')} style={{ position: 'absolute', right: 8, background: 'none', border: 'none', color: DIM2, cursor: 'pointer', padding: 0 }}><X size={11} /></button>
              )}
            </div>

            {/* quick ranges */}
            <div style={{ display: 'flex', gap: 2, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 3, padding: 3 }}>
              {RANGES.map(r => (
                <button key={r.key} onClick={() => applyRange(r.key)} style={{ padding: '5px 9px', fontSize: 9.5, fontFamily: MONO, fontWeight: 700, border: 'none', cursor: 'pointer', borderRadius: 2, letterSpacing: '.05em', background: range === r.key ? T.accentL : 'transparent', color: range === r.key ? C : DIM }}>{r.label}</button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calendar size={12} color={DIM} />
              <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setRange('custom'); }} className="tj-input" style={{ width: 140, height: 34, colorScheme: 'dark' }} />
              <span style={{ color: DIM2, fontSize: 12 }}>—</span>
              <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setRange('custom'); }} className="tj-input" style={{ width: 140, height: 34, colorScheme: 'dark' }} />
              {(dateFrom || dateTo) && (
                <button onClick={() => applyRange('all')} style={{ background: 'none', border: 'none', color: R, cursor: 'pointer', fontSize: 10, fontFamily: MONO }}>clear</button>
              )}
            </div>

            <div style={{ flex: 1 }} />

            {/* followed rules */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} title="Did you follow all your rules?">
                <ShieldCheck size={12} color={DIM} />
                <span style={{ fontSize: 10, fontWeight: 700, color: DIM, textTransform: 'uppercase', letterSpacing: '.1em' }}>Rules</span>
              </div>
              <div style={{ display: 'flex', gap: 2, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 3, padding: 3 }}>
                {RULES_FILTERS.map(r => {
                  const active = rulesFilter === r.key;
                  return (
                    <button key={r.key} onClick={() => setRulesFilter(r.key)}
                      title={r.key === 'All' ? 'All trades' : r.key === 'Yes' ? 'Followed all rules' : 'Broke a rule'}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 11px', fontSize: 10, fontFamily: MONO, fontWeight: 700, border: 'none', cursor: 'pointer', borderRadius: 2, background: active ? `${r.color}25` : 'transparent', color: active ? r.color : DIM, boxShadow: active ? `0 0 10px ${r.color}25` : 'none' }}>
                      {r.key === 'Yes' ? '✓ ' : r.key === 'No' ? '✗ ' : ''}{r.label}
                      <span style={{ fontSize: 9, fontWeight: 800, padding: '0 6px', borderRadius: 8, background: active ? `${r.color}30` : `${DIM2}40`, color: active ? r.color : DIM }}>{rulesCounts[r.key] ?? 0}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ width: 1, height: 28, background: T.border }} />

            {/* tags */}
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
              <Tag size={11} color={DIM} />
              {tagFilter.map(t => (
                <span key={t} className="tj-tag" style={{ background: T.accentL, color: C, border: `1px solid ${C}35` }} onClick={() => setTagFilter(f => f.filter(x => x !== t))}>
                  {TAG_META[t]?.icon && <span style={{ fontSize: 11 }}>{TAG_META[t].icon}</span>}{t} <X size={8} />
                </span>
              ))}
              {popularTags.filter(t => !tagFilter.includes(t)).slice(0, 8).map(t => {
                const [fg] = tagColor(t);
                return (
                  <button key={t} onClick={() => setTagFilter(f => [...f, t])}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 9px', fontSize: 9, fontFamily: MONO, fontWeight: 700, background: 'transparent', border: `1px solid ${T.border}`, borderRadius: 3, color: DIM2, cursor: 'pointer', transition: 'all .15s' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = `${fg}60`; e.currentTarget.style.color = fg; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = T.border; e.currentTarget.style.color = DIM2; }}>
                    +{TAG_META[t]?.icon ? `${TAG_META[t].icon} ` : ''}{t}
                  </button>
                );
              })}
              {popularTags.length === 0 && tagFilter.length === 0 && <span style={{ fontSize: 9, color: DIM2 }}>no tags yet</span>}
            </div>
          </div>
          {(searchFocus || qActive) && (
            <div className="tj-m" style={{ padding: '6px 14px', fontSize: 9.5, color: DIM, background: 'rgba(0,255,156,.03)', border: `1px solid ${T.border}`, borderTop: 'none', borderRadius: '0 0 4px 4px' }}>
              <span style={{ color: G }}>syntax</span> &nbsp;
              <b style={{ color: TXT }}>sym:</b> <b style={{ color: TXT }}>side:</b> <b style={{ color: TXT }}>strat:</b> <b style={{ color: TXT }}>tag:</b> <b style={{ color: TXT }}>sess:</b> <b style={{ color: TXT }}>rules:yes|no</b> <b style={{ color: TXT }}>pnl&gt;100</b> <b style={{ color: TXT }}>r&gt;=2</b> <b style={{ color: TXT }}>is:win|loss|long|short|call|put</b>
              {qActive && <span style={{ color: G }}> &nbsp;· {filteredTrades.length} match{filteredTrades.length === 1 ? '' : 'es'}</span>}
            </div>
          )}
        </div>

        {/* ══ SESSION FILTER ══ */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 4, padding: '10px 16px', marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginRight: 4 }}>
            <Globe size={12} color={DIM} />
            <span style={{ fontSize: 10, fontWeight: 700, color: DIM, textTransform: 'uppercase', letterSpacing: '.1em' }}>Session</span>
          </div>
          {[{ name: 'All', icon: '', color: G, hours: 'All sessions' }, ...SESSIONS].map(s => {
            const active = sessionFilter === s.name;
            return (
              <button key={s.name} title={s.hours} onClick={() => setSessionFilter(s.name)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', fontSize: 10, fontFamily: MONO, fontWeight: 700, borderRadius: 3, cursor: 'pointer', letterSpacing: '.03em', transition: 'all .15s', background: active ? `${s.color}22` : 'transparent', color: active ? s.color : DIM, border: `1px solid ${active ? `${s.color}60` : T.border}`, boxShadow: active ? `0 0 12px ${s.color}25` : 'none' }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.borderColor = `${s.color}50`; e.currentTarget.style.color = s.color; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.borderColor = T.border; e.currentTarget.style.color = DIM; } }}>
                {s.icon && <span style={{ fontSize: 12 }}>{s.icon}</span>}{s.name}
                <span style={{ fontSize: 9, fontWeight: 800, padding: '0 6px', borderRadius: 8, background: active ? `${s.color}30` : `${DIM2}40`, color: active ? s.color : DIM }}>{sessionCounts[s.name] ?? 0}</span>
              </button>
            );
          })}
          {sessionFilter !== 'All' && (
            <button onClick={() => setSessionFilter('All')} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: R, cursor: 'pointer', fontSize: 10, fontFamily: MONO }}>clear</button>
          )}
        </div>

        {/* ══ BULK ACTIONS ══ */}
        {selected.size > 0 && (
          <div className="tj-pop tj-m" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 16px', background: T.accentL, border: `1px solid ${C}35`, borderRadius: 4, marginBottom: 12 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: C, animation: 'tj-pulse 1.5s ease infinite' }} />
            <span style={{ fontSize: 12, color: C, fontWeight: 700 }}>{selected.size} selected</span>
            <span style={{ fontSize: 11, color: pColor(selNet), fontWeight: 800 }}>Σ {money(selNet, true)}</span>
            <button className="tj-btn" onClick={() => exportCSV(selTrades)} style={{ background: T.card, border: `1px solid ${T.border}`, color: T.textSoft, padding: '5px 12px', fontSize: 10 }}>
              <Download size={11} /> CSV
            </button>
            <button className="tj-btn" onClick={() => exportJSON(selTrades)} style={{ background: T.card, border: `1px solid ${T.border}`, color: T.textSoft, padding: '5px 12px', fontSize: 10 }}>
              <Download size={11} /> JSON
            </button>
            <button className="tj-btn" onClick={() => copyJSON(selTrades)} style={{ background: T.card, border: `1px solid ${T.border}`, color: T.textSoft, padding: '5px 12px', fontSize: 10 }}>
              <Copy size={11} /> Copy
            </button>
            <button className="tj-btn" onClick={handleBulkDelete} style={{ background: T.redL, border: `1px solid ${R}30`, color: R, padding: '5px 12px', fontSize: 10 }}>
              <Trash2 size={11} /> Move to bin
            </button>
            <button onClick={clearSel} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: DIM, cursor: 'pointer' }}><X size={14} /></button>
          </div>
        )}

        {/* ══ TRADE TABLE ══ */}
        <div className="tj-frame">
          <Corners />
          <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '12px 16px', background: T.surface, width: 44, borderBottom: `1px solid ${T.border}` }}>
                      <input type="checkbox" className="tj-check" checked={allSelected}
                        onChange={e => { e.stopPropagation(); allSelected ? clearSel() : selectAll(); }} />
                    </th>
                    {cols.date      && renderTH('date', 'Date')}
                    {cols.symbol    && renderTH('symbol', 'Symbol')}
                    {cols.side      && renderTH('side', 'Side', { sortable: false })}
                    {cols.session   && renderTH('session', 'Session')}
                    {cols.strategy  && renderTH('strategy', 'Strategy')}
                    {cols.pnl       && renderTH('pnl', 'P&L')}
                    {cols.rMultiple && renderTH('rMultiple', 'R×')}
                    {cols.rules     && renderTH('rules', 'Rules')}
                    {cols.tags      && renderTH('tags', 'Tags', { sortable: false })}
                    {cols.notes     && renderTH('notes', 'Notes', { sortable: false })}
                    {renderTH('img', '📷', { sortable: false, align: 'center' })}
                    <th style={{ padding: '12px 16px', background: T.surface, width: 110, borderBottom: `1px solid ${T.border}` }} />
                  </tr>
                </thead>

                <tbody>
                  {rows.map((trade, idx) => {
                    const tid   = tidOf(trade);
                    const dbId  = trade._id ?? trade.id;
                    const p     = pnlOf(trade);
                    const isWin = p > 0;
                    const r     = rOf(trade);
                    const plannedR = plannedRR(trade);
                    const isExp = expanded === tid;
                    const isSel = selected.has(tid);
                    const isCur = cursor === idx;
                    const tags  = tagsOf(trade, tid);
                    const note  = noteOf(trade, tid);
                    const imgs  = tradeImages[tid] || [];
                    const hasImages = imgs.length > 0;
                    const isDeleting = deletingId === tid;
                    const sessionMeta = SESSION_MAP[trade.session];
                    const rulesVal = trade.followedRules;
                    const mistakes = Array.isArray(trade.mistakes) ? trade.mistakes : [];
                    const winColor = isWin ? G : R;

                    const metrics = [
                      { l: 'P&L', v: money(p, true), c: winColor },
                      { l: 'R×', v: `${r >= 0 ? '+' : ''}${r}R`, c: r >= 1 ? G : r >= 0 ? C : R },
                      { l: 'Planned RR', v: plannedR ? `1 : ${fix2(plannedR)}` : '—', c: plannedR ? T.cyan : DIM2 },
                      { l: 'Date', v: dayjs(trade.date).format('MMM D'), c: T.textSoft },
                      ...(savedTime(trade) ? [{ l: 'Saved At', v: savedTime(trade), c: C }] : []),
                      { l: 'Side', v: (sideOf(trade) || '—').toUpperCase(), c: isBullish(trade) ? G : R },
                      { l: 'Strategy', v: trade.strategy || '—', c: trade.strategy ? T.purple : DIM2 },
                      { l: 'Session', v: sessionMeta ? `${sessionMeta.icon} ${sessionMeta.name}` : '—', c: sessionMeta ? sessionMeta.color : DIM2 },
                      { l: 'Timeframe', v: trade.timeframe || '—', c: trade.timeframe ? T.textSoft : DIM2 },
                      { l: 'Followed Rules', v: rulesVal === true ? '✓ Yes' : rulesVal === false ? '✗ No' : '—', c: rulesVal === true ? G : rulesVal === false ? R : DIM2 },
                      ...(parseFloat(trade.entryPrice) ? [{ l: 'Entry', v: String(trade.entryPrice), c: T.textSoft }] : []),
                      ...(parseFloat(trade.sl) ? [{ l: 'Stop Loss', v: String(trade.sl), c: R }] : []),
                      ...(parseFloat(trade.tp) ? [{ l: 'Take Profit', v: String(trade.tp), c: G }] : []),
                      ...(parseFloat(trade.riskAmount) ? [{ l: 'Risk $', v: money(parseFloat(trade.riskAmount)), c: T.yellow }] : []),
                    ];

                    return (
                      <React.Fragment key={tid}>
                        <tr
                          data-tjrow={idx}
                          className={`tj-row${isSel ? ' selected' : ''}${isExp ? ' expanded' : ''}${isDeleting ? ' deleting' : ''}${isCur ? ' cursor' : ''}`}
                          onClick={() => { setCursor(idx); toggleExpand(tid); }}
                          onMouseEnter={() => prefetchOnHover(tid)}
                          onMouseLeave={cancelPrefetch}
                          style={{ borderBottom: `1px solid ${T.border}` }}
                        >
                          <td style={{ padding: '12px 16px' }} onClick={e => e.stopPropagation()}>
                            <input type="checkbox" className="tj-check" checked={isSel} onChange={e => toggleSelect(e, tid)} />
                          </td>

                          {cols.date && (
                            <td style={{ padding: '12px 16px', fontFamily: MONO, whiteSpace: 'nowrap' }}>
                              <span style={{ display: 'block', fontSize: 13, color: T.textSoft, fontWeight: 600 }}>{dayjs(trade.date).format('MMM DD')}</span>
                              <span style={{ fontSize: 10, color: DIM }}>
                                {dayjs(trade.date).format('YYYY')}
                                {savedTime(trade) && (
                                  <span
                                    title={`Saved ${savedAt(trade).format('DD MMM YYYY, HH:mm:ss')}`}
                                    style={{ marginLeft: 7, fontSize: 9.5, color: C, opacity: 0.85 }}
                                  >
                                    {savedTime(trade)}
                                  </span>
                                )}
                              </span>
                            </td>
                          )}

                          {cols.symbol && (
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: winColor, boxShadow: `0 0 8px ${winColor}80` }} />
                                <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 800, color: TXT, letterSpacing: '-0.3px' }}>{highlight(trade.symbol)}</span>
                                {hasImages && <span className="tj-img-dot" title={`${imgs.length} screenshot${imgs.length > 1 ? 's' : ''}`} />}
                              </div>
                            </td>
                          )}

                          {cols.side && (
                            <td style={{ padding: '12px 16px' }}>
                              {sideOf(trade) ? (
                                <span style={{ fontFamily: MONO, fontSize: 10, fontWeight: 800, padding: '3px 10px', borderRadius: 3, letterSpacing: '.06em', background: isBullish(trade) ? T.greenL : T.redL, color: isBullish(trade) ? G : R, border: `1px solid ${isBullish(trade) ? `${G}30` : `${R}30`}` }}>
                                  {sideOf(trade).toUpperCase()}
                                </span>
                              ) : <span style={{ color: DIM2 }}>—</span>}
                            </td>
                          )}

                          {cols.session && <td style={{ padding: '12px 16px' }}><SessionPill session={trade.session} /></td>}

                          {cols.strategy && (
                            <td style={{ padding: '12px 16px' }}>
                              {trade.strategy ? (
                                <span style={{ display: 'inline-block', fontFamily: MONO, fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 3, whiteSpace: 'nowrap', background: 'rgba(167,139,250,.12)', color: T.purple, border: `1px solid ${T.purple}35` }}>
                                  {highlight(trade.strategy)}
                                </span>
                              ) : <span style={{ color: DIM2, fontFamily: MONO, fontSize: 10 }}>—</span>}
                            </td>
                          )}

                          {cols.pnl && (
                            <td style={{ padding: '12px 16px', minWidth: 110 }}>
                              <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 800, color: winColor, letterSpacing: '-0.5px', textShadow: `0 0 14px ${winColor}44` }}>{money(p, true)}</span>
                              <MiniBar value={p} max={stats.maxAbsPnl} color={winColor} />
                            </td>
                          )}

                          {cols.rMultiple && (
                            <td style={{ padding: '12px 16px' }}>
                              <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 3, background: r >= 2 ? T.greenL : r >= 0 ? T.accentL : T.redL, color: r >= 2 ? G : r >= 0 ? C : R, border: `1px solid ${r >= 2 ? `${G}30` : r >= 0 ? `${C}30` : `${R}30`}` }}>
                                {r >= 0 ? '+' : ''}{r}R
                              </span>
                            </td>
                          )}

                          {cols.rules && (
                            <td style={{ padding: '12px 16px' }} title={rulesVal === false && mistakes.length ? mistakes.join(', ') : undefined}>
                              <RulesPill followed={rulesVal} />
                            </td>
                          )}

                          {cols.tags && (
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                                {tags.length ? (
                                  <>
                                    {tags.slice(0, 3).map(tag => <TagPill key={tag} tag={tag} />)}
                                    {tags.length > 3 && <span title={tags.slice(3).join(', ')} style={{ color: DIM, fontFamily: MONO, fontSize: 10 }}>+{tags.length - 3}</span>}
                                  </>
                                ) : <span style={{ color: DIM2, fontFamily: MONO, fontSize: 10 }}>—</span>}
                              </div>
                            </td>
                          )}

                          {cols.notes && (
                            <td style={{ padding: '12px 16px', maxWidth: 180 }}>
                              <span style={{ fontFamily: MONO, fontSize: 11, color: DIM, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {note || <span style={{ color: DIM2 }}>—</span>}
                              </span>
                            </td>
                          )}

                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            {hasImages ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: MONO, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 3, background: T.greenL, color: G, border: `1px solid ${G}35` }}>
                                <Image size={9} />{imgs.length}
                              </span>
                            ) : <span style={{ color: DIM2, fontFamily: MONO, fontSize: 10 }}>—</span>}
                          </td>

                          <td style={{ padding: '12px 16px', textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                              <div className="tj-delete-btn tj-tooltip-wrap">
                                <button onClick={e => openEdit(e, trade)}
                                  style={{ width: 28, height: 28, borderRadius: 3, background: 'transparent', border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: DIM, transition: 'all .15s' }}
                                  onMouseEnter={e => { prefetchEdit(trade); e.currentTarget.style.background = T.accentL; e.currentTarget.style.borderColor = `${C}40`; e.currentTarget.style.color = C; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = T.border; e.currentTarget.style.color = DIM; }}>
                                  <Pencil size={12} />
                                </button>
                                <div className="tj-tooltip">Edit trade (e)</div>
                              </div>

                              <div className="tj-delete-btn tj-tooltip-wrap">
                                <button onClick={e => handleDelete(e, trade)}
                                  style={{ width: 28, height: 28, borderRadius: 3, background: 'transparent', border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: DIM, transition: 'all .15s' }}
                                  onMouseEnter={e => { e.currentTarget.style.background = T.redL; e.currentTarget.style.borderColor = `${R}40`; e.currentTarget.style.color = R; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = T.border; e.currentTarget.style.color = DIM; }}>
                                  <Trash2 size={12} />
                                </button>
                                <div className="tj-tooltip">Move to bin (d)</div>
                              </div>

                              <div onClick={() => toggleExpand(tid)}
                                style={{ width: 26, height: 26, borderRadius: 3, background: isExp ? T.greenL : 'transparent', border: `1px solid ${isExp ? `${G}40` : 'transparent'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all .2s', cursor: 'pointer' }}>
                                <ChevronRight size={14} color={isExp ? G : DIM} style={{ transition: 'transform .22s', transform: isExp ? 'rotate(90deg)' : 'none' }} />
                              </div>
                            </div>
                          </td>
                        </tr>

                        {/* ── EXPANDED DETAIL ── */}
                        {isExp && (
                          <tr key={`${tid}_exp`}>
                            <td colSpan={colSpanN} style={{ padding: 0, background: T.cardHigh }}>
                              <div className="tj-scalein" style={{ padding: '22px 24px 26px', borderTop: `1px solid ${T.border}`, borderBottom: `1px solid ${T.border}` }}>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }} onClick={e => e.stopPropagation()}>
                                  <span className="tj-m" style={{ fontSize: 10, color: DIM, letterSpacing: '.08em' }}>
                                    &gt; inspect <span style={{ color: G }}>{trade.symbol}</span> · {dayjs(trade.date).format('YYYY-MM-DD')}{savedTime(trade) && ` · saved ${savedTime(trade)}`}
                                  </span>
                                  <div style={{ display: 'flex', gap: 8 }}>
                                    <button className="tj-btn" onClick={() => setRawOpen(o => ({ ...o, [tid]: !o[tid] }))}
                                      style={{ background: rawOpen[tid] ? T.greenL : 'transparent', border: `1px solid ${rawOpen[tid] ? G : T.border}`, color: rawOpen[tid] ? G : DIM, padding: '5px 12px', fontSize: 10 }}>
                                      <Terminal size={11} /> Raw
                                    </button>
                                    <button className="tj-btn" onClick={() => copyJSON([trade])}
                                      style={{ background: 'transparent', border: `1px solid ${T.border}`, color: DIM, padding: '5px 12px', fontSize: 10 }}>
                                      <Copy size={11} /> Copy JSON
                                    </button>
                                    <button className="tj-btn" onClick={e => openEdit(e, trade)} onMouseEnter={() => prefetchEdit(trade)}
                                      style={{ background: T.accentL, border: `1px solid ${C}35`, color: C, padding: '5px 14px', fontSize: 10 }}>
                                      <Pencil size={11} /> Edit Trade
                                    </button>
                                  </div>
                                </div>

                                {rawOpen[tid] && (
                                  <pre className="tj-m" onClick={e => e.stopPropagation()}
                                    style={{ margin: '0 0 20px', padding: 14, background: '#02060a', border: `1px solid ${T.border}`, borderRadius: 3, color: '#7fffc8', fontSize: 11, lineHeight: 1.6, overflow: 'auto', maxHeight: 260 }}>
                                    {JSON.stringify(trade, (k, v) => {
                                      if (k === 'images' && Array.isArray(v)) return `[${v.length} image(s)]`;
                                      if (typeof v === 'string' && v.length > 120) return `${v.slice(0, 40)}…[${v.length} chars]`;
                                      return v;
                                    }, 2)}
                                  </pre>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
                                  {/* Notes */}
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                      <div style={{ width: 24, height: 24, borderRadius: 3, background: T.greenL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <FileText size={12} color={G} />
                                      </div>
                                      <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: T.textSoft, textTransform: 'uppercase', letterSpacing: '.1em' }}>// Trade Notes</span>
                                    </div>
                                    <textarea
                                      value={note}
                                      onChange={e => { const v = e.target.value; setTradeNotes(n => ({ ...n, [tid]: v })); saveNote(dbId, v); }}
                                      onBlur={e => saveNote(dbId, e.target.value, true)}
                                      onClick={e => e.stopPropagation()}
                                      placeholder="> what went well? what would you do differently? key lessons..."
                                      rows={5} className="tj-input"
                                      style={{ resize: 'vertical', lineHeight: 1.7, fontSize: 12 }}
                                    />
                                  </div>

                                  {/* Tags + metrics */}
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                      <div style={{ width: 24, height: 24, borderRadius: 3, background: T.greenL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Tag size={12} color={G} />
                                      </div>
                                      <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: T.textSoft, textTransform: 'uppercase', letterSpacing: '.1em' }}>// Trade Tags</span>
                                    </div>

                                    <div style={{ marginBottom: 8 }}>
                                      {[['What went wrong', MISTAKE_TAGS], ['What went right', POSITIVE_TAGS]].map(([title, list]) => (
                                        <div key={title} style={{ marginBottom: 12 }}>
                                          <p style={{ fontFamily: MONO, fontSize: 9, color: DIM2, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 6 }}>{title}</p>
                                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                            {list.map(({ key, icon }) => {
                                              const active = tags.includes(key);
                                              const [fg, bg] = tagColor(key);
                                              return (
                                                <button key={key} className="tj-tag"
                                                  onClick={e => { e.stopPropagation(); toggleTag(trade, tid, key); }}
                                                  style={{ background: active ? bg : 'transparent', color: active ? fg : DIM, border: `1px solid ${active ? `${fg}50` : `${DIM2}60`}`, cursor: 'pointer' }}>
                                                  <span style={{ fontSize: 11 }}>{icon}</span>{key}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ))}

                                      {tags.filter(k => !TAG_META[k]).length > 0 && (
                                        <div style={{ marginBottom: 12 }}>
                                          <p style={{ fontFamily: MONO, fontSize: 9, color: DIM2, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 6 }}>Other tags</p>
                                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                            {tags.filter(k => !TAG_META[k]).map(k => <TagPill key={k} tag={k} onRemove={() => toggleTag(trade, tid, k)} />)}
                                          </div>
                                        </div>
                                      )}
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                                      {metrics.map(({ l, v, c }) => (
                                        <div key={l} style={{ background: T.card, borderRadius: 3, padding: '10px 12px', border: `1px solid ${T.border}`, minWidth: 0 }}>
                                          <p style={{ fontFamily: MONO, fontSize: 9, color: DIM2, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 4 }}>{l}</p>
                                          <p style={{ fontFamily: MONO, fontSize: 13, fontWeight: 800, color: c, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={String(v)}>{v}</p>
                                        </div>
                                      ))}
                                    </div>

                                    {rulesVal === false && mistakes.length > 0 && (
                                      <div style={{ marginTop: 12 }}>
                                        <p style={{ fontFamily: MONO, fontSize: 9, color: R, opacity: .8, textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 6 }}>What went wrong</p>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                          {mistakes.map(m => (
                                            <span key={m} className="tj-tag" style={{ cursor: 'default', background: T.redL, color: R, border: `1px solid ${R}35` }}>{m}</span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${T.borderHi}, transparent)`, marginBottom: 24 }} />

                                <div onClick={e => e.stopPropagation()}>
                                  <TradeImagePanel
                                    tradeId={tid}
                                    images={tradeImages}
                                    loading={!!imgLoading[tid]}
                                    onImagesChange={(updaterFn) => {
                                      setTradeImages(prev => {
                                        const next = typeof updaterFn === 'function' ? updaterFn(prev) : updaterFn;
                                        const list = next[tid] || [];
                                        delete fullCache.current[dbId];
                                        editTrade(dbId, { images: list, screenshot: list[0]?.src || null });
                                        return next;
                                      });
                                    }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {!filteredTrades.length && (
                    <tr>
                      <td colSpan={colSpanN} style={{ padding: '72px 24px', textAlign: 'center' }}>
                        <div className="tj-m" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                          <div style={{ width: 56, height: 56, borderRadius: 4, background: T.surface, border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <BarChart2 size={24} color={DIM2} />
                          </div>
                          <p style={{ color: T.textSoft, fontSize: 15, fontWeight: 700, margin: 0 }}>// 0 rows returned</p>
                          <p style={{ color: DIM, fontSize: 12, margin: 0 }}>
                            adjust filters, type <kbd className="tj-k">clear</kbd> in the console, or press <kbd className="tj-k">N</kbd> to log a trade<span className="tj-cur" />
                          </p>
                          {deletedTrades.length > 0 && (
                            <button className="tj-btn" onClick={() => setShowBin(true)} style={{ background: 'transparent', border: `1px solid ${T.border}`, color: DIM, marginTop: 4, fontSize: 10 }}>
                              <Trash2 size={10} /> {deletedTrades.length} trade{deletedTrades.length > 1 ? 's' : ''} in recycle bin
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* load more */}
            {filteredTrades.length > rows.length && (
              <div className="tj-m" style={{ padding: '12px 20px', borderTop: `1px solid ${T.border}`, display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center', background: T.surface }}>
                <span style={{ fontSize: 10, color: DIM }}>-- showing {rows.length} of {filteredTrades.length} --</span>
                <button className="tj-btn" onClick={() => setVisibleCount(c => c + PAGE_SIZE)} style={{ background: T.greenL, border: `1px solid ${G}30`, color: G, padding: '4px 12px', fontSize: 10 }}>load +{PAGE_SIZE}</button>
                <button className="tj-btn" onClick={() => setVisibleCount(filteredTrades.length)} style={{ background: 'transparent', border: `1px solid ${T.border}`, color: DIM, padding: '4px 12px', fontSize: 10 }}>load all</button>
              </div>
            )}

            {filteredTrades.length > 0 && (
              <div className="tj-m" style={{ padding: '10px 20px', borderTop: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: T.surface, flexWrap: 'wrap', gap: 8 }}>
                <span style={{ color: DIM2, fontSize: 10 }}>
                  {filteredTrades.length} rows
                  {selected.size > 0 && ` · ${selected.size} selected`}
                  {sessionFilter !== 'All' && ` · ${sessionFilter} session`}
                  {rulesFilter !== 'All' && ` · rules ${rulesFilter === 'Yes' ? 'followed' : 'broken'}`}
                  {' · '}Avg R: <span style={{ color: T.textSoft }}>{fix2(filteredTrades.reduce((s, t) => s + rOf(t), 0) / filteredTrades.length)}</span>
                  {stats.rrCount > 0 && <>{' · '}Avg RR: <span style={{ color: T.cyan }}>1 : {stats.avgRR}</span></>}
                  {deletedTrades.length > 0 && (
                    <span style={{ marginLeft: 12 }}>
                      ·{' '}
                      <button onClick={() => setShowBin(v => !v)} style={{ background: 'none', border: 'none', color: DIM2, cursor: 'pointer', fontFamily: MONO, fontSize: 10, padding: 0, textDecoration: 'underline', textDecorationStyle: 'dotted' }}>
                        {deletedTrades.length} in bin
                      </button>
                    </span>
                  )}
                </span>
                <span style={{ fontSize: 10, color: DIM2 }}>
                  Net: <span style={{ color: pColor(stats.net), fontWeight: 700 }}>{money(stats.net, true)}</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ══ KEYBOARD HINTS ══ */}
        <div className="tj-m" style={{ marginTop: 18, display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          {[['N', 'new'], ['/', 'search'], ['^K', 'console'], ['J/K', 'move'], ['↵', 'expand'], ['E', 'edit'], ['D', 'delete'], ['X', 'select'], ['P', 'stealth'], ['?', 'help']].map(([k, l]) => (
            <span key={k} style={{ fontSize: 10, color: DIM2, display: 'flex', gap: 6, alignItems: 'center' }}><kbd className="tj-k">{k}</kbd>{l}</span>
          ))}
        </div>

        {/* ══ STATUS BAR ══ */}
        <div className="tj-statusbar tj-m" style={{ marginTop: 16 }}>
          <span style={{ color: G }}>● ONLINE</span>
          <span>VIEW:{filteredTrades.length}/{trades.length}</span>
          <span>NET:{money(stats.net, true)}</span>
          <span>WR:{stats.wr}%</span>
          <span>PF:{filteredTrades.length ? pfText(stats.pf) : '—'}</span>
          <span>MAX_DD:{money(stats.maxDD)}</span>
          <span>BIN:{deletedTrades.length}</span>
          <span style={{ color: stealth ? '#fbbf24' : DIM }}>STEALTH:{stealth ? 'ON' : 'OFF'}</span>
          <span>DENSITY:{density.toUpperCase()}</span>
          <span style={{ marginLeft: 'auto', color: DIM2 }}>HX//TRADE_LOG v3 · {dayjs().format('YYYY-MM-DD')}</span>
        </div>
      </div>

      {/* ══ TOASTS ══ */}
      <div className="tj-toasts tj-m">
        {toasts.map(t => {
          const c = t.type === 'err' ? R : t.type === 'warn' ? '#fbbf24' : G;
          return (
            <div key={t.id} className="tj-toast" style={{ borderColor: `${c}60`, color: c }}>
              <span style={{ opacity: .7 }}>{t.type === 'err' ? '[err] ' : t.type === 'warn' ? '[!] ' : '[ok] '}</span>{t.text}
            </div>
          );
        })}
      </div>

      {/* ══ HELP OVERLAY ══ */}
      {helpOpen && (
        <div className="tj-help tj-m" onClick={() => setHelpOpen(false)}>
          <div className="tj-panel" onClick={e => e.stopPropagation()} style={{ width: 'min(760px, 100%)', maxHeight: '88vh', overflow: 'auto', borderColor: 'rgba(0,255,156,.4)' }}>
            <Corners />
            <header className="tj-ph">
              <span className="tj-pt"><b>//</b>MAN trade_log(1)</span>
              <button onClick={() => setHelpOpen(false)} style={{ background: 'none', border: 'none', color: DIM, cursor: 'pointer', display: 'flex' }}><X size={14} /></button>
            </header>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 22, fontSize: 11 }}>
              <div>
                <div className="tj-lbl" style={{ marginBottom: 8 }}>// KEYBOARD</div>
                {[
                  ['N', 'new trade'], ['/', 'focus search'], ['Ctrl+K  or  `', 'focus console'], ['J / K  or  ↓ / ↑', 'move cursor'],
                  ['G / Shift+G', 'jump top / bottom'], ['Enter', 'expand row'], ['E', 'edit row'], ['D', 'move row to bin'],
                  ['X', 'select row'], ['Shift+A', 'select all in view'], ['U', 'clear selection'], ['P', 'stealth mode'],
                  ['B', 'recycle bin'], ['I', 'intel panel'], ['Esc', 'close / collapse'], ['?', 'this screen'],
                ].map(([k, d]) => (
                  <div key={k} className="tj-diag" style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '3px 0' }}>
                    <kbd className="tj-k">{k}</kbd><i style={{ flex: 1, borderBottom: '1px dotted rgba(0,255,156,.2)' }} /><span style={{ color: DIM }}>{d}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="tj-lbl" style={{ marginBottom: 8 }}>// SEARCH SYNTAX</div>
                {[
                  ['eurusd', 'symbol or strategy contains'], ['sym:btc', 'symbol'], ['side:short', 'long / short / call / put'],
                  ['strat:breakout', 'strategy'], ['tag:fomo', 'tag (partial match)'], ['sess:london', 'session'],
                  ['rules:no', 'broke rules (yes / no)'], ['pnl>100', 'also <, >=, <=, ='], ['r>=2', 'R multiple'], ['is:loss', 'win / loss / be / long / short'],
                ].map(([k, d]) => (
                  <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '3px 0' }}>
                    <code style={{ color: G }}>{k}</code><i style={{ flex: 1, borderBottom: '1px dotted rgba(0,255,156,.2)' }} /><span style={{ color: DIM }}>{d}</span>
                  </div>
                ))}
                <div className="tj-lbl" style={{ margin: '14px 0 8px' }}>// COMBINE THEM</div>
                <code style={{ color: C, display: 'block', lineHeight: 1.7 }}>sym:eur is:loss rules:no<br />tag:fomo pnl&lt;-50 sess:london</code>
                <div className="tj-lbl" style={{ margin: '14px 0 8px' }}>// CONSOLE</div>
                <div style={{ color: DIM, lineHeight: 1.7 }}>type <code style={{ color: G }}>help</code> for the full command list — try <code style={{ color: G }}>top</code>, <code style={{ color: G }}>stats</code>, <code style={{ color: G }}>range 7d</code>, <code style={{ color: G }}>export json</code></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL (new + edit) ══ */}
      <AddTradeModal
        isOpen={modalOpen}
        onClose={closeModal}
        onAdd={handleAdd}
        onUpdate={handleUpdate}
        editingTrade={editingTrade}
      />
    </div>
  );
};

export default Trades;