import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNotes } from '../hooks/useNotes';
import { useTrades } from '../hooks/useTrades';
import PreMarketChecklist from '../components/Notebook/PreMarketChecklist';
import { formatCurrency } from '../utils/helpers';
import dayjs from 'dayjs';
import {
  BookOpen, FileText, ClipboardList, CheckSquare,
  Plus, Search, X, ChevronDown,
  Calendar, Trash2, Save, AlertCircle, BarChart2,
  Link2, TrendingUp, TrendingDown,
} from 'lucide-react';

/* ═══════════════════════════ HACKER THEME (matches Dashboard) ════════════════════════════ */
const G    = '#00ff9c';   // profit / phosphor green
const R    = '#ff3b5c';   // loss
const CY   = '#22d3ee';   // cyan accent
const DIM  = '#4b7a69';
const DIM2 = '#2b4a3f';
const TXT  = '#c9ffe9';
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";

const C = {
  bg:         '#04080a',
  surface:    '#060d0c',
  card:       '#08120f',
  cardHi:     '#0a1713',
  border:     'rgba(0,255,156,0.12)',
  borderHi:   'rgba(0,255,156,0.30)',
  accent:     G,
  accentSoft: 'rgba(0,255,156,0.10)',
  accentGlow: 'rgba(0,255,156,0.05)',
  accentLine: 'rgba(0,255,156,0.35)',
  cyan:       CY,
  green:      G,
  greenSoft:  'rgba(0,255,156,0.10)',
  greenLine:  'rgba(0,255,156,0.30)',
  red:        R,
  redSoft:    'rgba(255,59,92,0.10)',
  redLine:    'rgba(255,59,92,0.30)',
  gold:       '#fbbf24',
  text:       TXT,
  textSoft:   '#7fbfa5',
  muted:      DIM,
  dim2:       DIM2,
  mono:       MONO,
  sans:       MONO,   // everything is monospace in the hacker theme
};

const REDUCED =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═══════════════════════════ STYLES ════════════════════════════ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700;800&display=swap');

.nb-root{
  position:relative;display:flex;height:100vh;overflow:hidden;color:${TXT};font-family:${MONO};
  background:
    radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
    radial-gradient(700px 420px at 100% 0%,rgba(34,211,238,.06),transparent 60%),
    linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
    #04080a;
  background-size:auto,auto,40px 40px,40px 40px,auto;
}
.nb-root *{box-sizing:border-box}
.nb-scan{position:absolute;inset:0;pointer-events:none;z-index:50;
  background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px)}

@keyframes nbBlink{50%{opacity:0}}
@keyframes nbUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes nbScale{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
@keyframes nbPulse{0%,100%{box-shadow:0 0 0 0 rgba(0,255,156,.55)}50%{box-shadow:0 0 0 5px rgba(0,255,156,0)}}
@keyframes nbG1{0%,90%,100%{opacity:0;transform:none}91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)}94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)}97%{opacity:0}}
@keyframes nbG2{0%,91%,100%{opacity:0;transform:none}92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)}95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)}98%{opacity:0}}
@keyframes nbSweep{to{transform:translateY(calc(100vh + 140px))}}
@keyframes nbStripe{from{background-position:0 0}to{background-position:28px 0}}

.nb-fade{animation:nbUp .35s ease both}
.nb-scale{animation:nbScale .22s ease both}
.nb-pulse{animation:nbPulse 1.8s ease-in-out infinite}
.nb-cur{display:inline-block;width:.5em;height:.95em;background:${G};margin-left:6px;vertical-align:-.1em;
  animation:nbBlink 1s steps(1) infinite;box-shadow:0 0 8px ${G}}

.nb-glitch{position:relative;display:inline-block;color:#e8fff6;text-shadow:0 0 14px rgba(0,255,156,.55)}
.nb-glitch::before,.nb-glitch::after{content:attr(data-text);position:absolute;left:0;top:0;opacity:0;pointer-events:none}
.nb-glitch::before{color:${CY};animation:nbG1 6s infinite steps(1)}
.nb-glitch::after{color:${R};animation:nbG2 6s infinite steps(1)}

.nb-c{position:absolute;width:9px;height:9px;border:0 solid ${G};pointer-events:none;z-index:2}
.nb-c.tl{top:-1px;left:-1px;border-top-width:2px;border-left-width:2px}
.nb-c.tr{top:-1px;right:-1px;border-top-width:2px;border-right-width:2px}
.nb-c.bl{bottom:-1px;left:-1px;border-bottom-width:2px;border-left-width:2px}
.nb-c.br{bottom:-1px;right:-1px;border-bottom-width:2px;border-right-width:2px}

.nb-folder-btn{transition:background .15s}
.nb-folder-btn:hover{background:rgba(0,255,156,.05)!important}
.nb-note-row{transition:background .15s,border-color .15s;cursor:pointer}
.nb-note-row:hover{background:rgba(0,255,156,.06)!important}
.nb-trade-row{cursor:pointer;transition:background .15s}
.nb-trade-row:hover{background:rgba(0,255,156,.07)!important}
.nb-btn{transition:all .15s}
.nb-btn:hover{box-shadow:0 0 14px rgba(0,255,156,.18)}

textarea.nb-editor{resize:none;outline:none;caret-color:${G}}
textarea.nb-editor:focus{border-color:rgba(0,255,156,.4)!important;box-shadow:0 0 0 3px rgba(0,255,156,.06)}
.nb-root input{caret-color:${G}}
.nb-root ::placeholder{color:${DIM2}}
.nb-root ::selection{background:rgba(0,255,156,.25);color:#fff}

::-webkit-scrollbar{width:4px;height:4px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(0,255,156,.25);border-radius:2px}

/* loader */
.nb-load{position:relative;height:100vh;width:100%;display:flex;align-items:center;justify-content:center;
  overflow:hidden;color:${TXT};font-family:${MONO};
  background:
    radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.08),transparent 60%),
    linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
    #030606;
  background-size:auto,40px 40px,40px 40px,auto}
.nb-load canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.1}
.nb-load-sweep{position:absolute;top:-140px;left:0;right:0;height:140px;pointer-events:none;
  background:linear-gradient(to bottom,transparent,rgba(0,255,156,.06),transparent);animation:nbSweep 6s linear infinite}
.nb-load-line{display:flex;gap:8px;font-size:12px;color:#7fffc8;margin:6px 0;align-items:baseline;animation:nbUp .3s ease both}
.nb-load-line i{flex:1;border-bottom:1px dotted rgba(0,255,156,.3)}
.nb-load-track{height:6px;border:1px solid rgba(0,255,156,.3);background:rgba(0,255,156,.04);border-radius:1px;overflow:hidden}
.nb-load-fill{height:100%;background:repeating-linear-gradient(90deg,${G} 0 10px,rgba(0,255,156,.55) 10px 14px);
  box-shadow:0 0 10px ${G};transition:width .35s ease;animation:nbStripe .6s linear infinite}

@media (prefers-reduced-motion:reduce){.nb-root *,.nb-load *{animation:none!important}}
`;

const Styles = () => <style>{CSS}</style>;

/* ═══════════════════════════ CONSTANTS ════════════════════════════ */
const FOLDERS = [
  { id: 'trade_notes',   label: 'TRADE_NOTES',   Icon: FileText,      color: CY },
  { id: 'session_recap', label: 'SESSION_RECAP', Icon: ClipboardList, color: G  },
];
const PRE_MARKET_ID = 'pre_market';

/* ═══════════════════════════ HELPERS ════════════════════════════ */
const isWin     = t => (t.pnl ?? 0) > 0;
const isLoss    = t => (t.pnl ?? 0) < 0;
const getNoteId = n => n?._id || n?.id || null;

function getTodayPremarketPct() {
  try {
    const key = new Date().toISOString().split('T')[0];
    const raw = localStorage.getItem(`premarket_${key}`);
    if (!raw) return null;
    const { state } = JSON.parse(raw);
    const items = [
      state.emotion !== '', state.sleepQuality > 0, state.readyToTrade !== null,
      state.marketBias !== '', state.volatility !== '',
      ...(state.marketChecks  || []),
      state.maxDailyLoss !== '', state.maxTrades !== '', state.riskPerTrade !== '',
      ...(state.strategyRules || []),
      state.sessionGoals !== '',
    ];
    return Math.round((items.filter(Boolean).length / items.length) * 100);
  } catch { return null; }
}

/* ═══════════════════════════ SMALL UI PIECES ════════════════════════════ */
const Corners = () => (
  <>
    <i className="nb-c tl" /><i className="nb-c tr" /><i className="nb-c bl" /><i className="nb-c br" />
  </>
);

const Label = ({ children, style }) => (
  <span style={{ fontFamily:MONO, fontSize:9, fontWeight:700, letterSpacing:'.12em', color:DIM, textTransform:'uppercase', ...style }}>
    {children}
  </span>
);

/* ── tiny progress ring ── */
const Ring = ({ pct }) => {
  const SZ = 26, SW = 2.6, RAD = (SZ - SW * 2) / 2;
  const circ = 2 * Math.PI * RAD;
  const fill = circ * Math.min(pct, 100) / 100;
  const done = pct >= 100;
  return (
    <svg width={SZ} height={SZ} viewBox={`0 0 ${SZ} ${SZ}`} style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
      <circle cx={SZ/2} cy={SZ/2} r={RAD} fill="none" stroke={done ? 'rgba(0,255,156,0.18)' : 'rgba(34,211,238,0.14)'} strokeWidth={SW} />
      <circle cx={SZ/2} cy={SZ/2} r={RAD} fill="none" stroke={done ? G : CY} strokeWidth={SW}
        strokeDasharray={`${fill} ${circ - fill}`} strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease', filter:`drop-shadow(0 0 3px ${done ? G : CY})` }} />
    </svg>
  );
};

/* ═══════════════════════════ MATRIX RAIN + LOADER ════════════════════════════ */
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
  'mounting notes.db',
  'indexing trade_notes',
  'syncing session_recaps',
  'linking trade references',
  'decrypting journal entries',
];

const NotebookLoader = () => {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN(x => (x < LOAD_LINES.length + 1 ? x + 1 : x)), 380);
    return () => clearInterval(id);
  }, []);

  const shown   = Math.min(n, LOAD_LINES.length);
  const allDone = n > LOAD_LINES.length;
  const pct     = allDone ? 96 : Math.round((Math.max(0, n - 1) / LOAD_LINES.length) * 92) + 4;

  return (
    <div className="nb-load">
      <Styles />
      <MatrixRain />
      {!REDUCED && <div className="nb-load-sweep" />}
      <div className="nb-scan" />
      <div style={{ position:'relative', zIndex:2, width:'min(520px, 90%)' }}>
        <div style={{ fontSize:10.5, color:DIM, letterSpacing:'.04em', marginBottom:10 }}>
          <span style={{ color:G }}>trader@journal</span>:<span style={{ color:CY }}>~</span>$ ./notebook --load
        </div>
        <div className="nb-glitch" data-text="NOTEBOOK" style={{ fontSize:26, fontWeight:800, letterSpacing:'.14em', marginBottom:18 }}>
          NOTEBOOK
        </div>

        {LOAD_LINES.slice(0, shown).map((l, i) => {
          const ok = i < n - 1 || allDone;
          return (
            <div className="nb-load-line" key={l}>
              <span style={{ color:DIM }}>&gt;</span><span>{l}</span><i />
              <b style={{ color: ok ? G : CY }}>{ok ? '[ OK ]' : '[ .. ]'}</b>
            </div>
          );
        })}

        <div style={{ marginTop:18 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:9.5, color:DIM, letterSpacing:'.1em', marginBottom:6 }}>
            <span>LOADING_ENTRIES</span>
            <span style={{ color:G, fontVariantNumeric:'tabular-nums' }}>{pct}%</span>
          </div>
          <div className="nb-load-track">
            <div className="nb-load-fill" style={{ width:`${pct}%` }} />
          </div>
        </div>

        <div style={{ marginTop:16, color:G, fontWeight:800, letterSpacing:'.28em', fontSize:12, textShadow:'0 0 14px #00ff9c' }}>
          {allDone ? 'AWAITING SERVER RESPONSE' : 'ACCESSING JOURNAL'}<span className="nb-cur" />
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════ TRADE PICKER MODAL ════════════════════════════ */
const TradePicker = ({ trades, linkedIds, onToggle, onClose }) => {
  const [q, setQ] = useState('');

  const visible = useMemo(() => {
    const arr = [...trades].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!q.trim()) return arr;
    const lq = q.toLowerCase();
    return arr.filter(t =>
      (t.symbol || '').toLowerCase().includes(lq) ||
      (t.side   || '').toLowerCase().includes(lq)
    );
  }, [trades, q]);

  useEffect(() => {
    const fn = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [onClose]);

  return (
    <div
      style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(3,6,6,0.9)', backdropFilter:'blur(10px)', display:'flex', alignItems:'center', justifyContent:'center' }}
      onClick={onClose}
    >
      <div className="nb-scale" onClick={e => e.stopPropagation()}
        style={{ position:'relative', background:`linear-gradient(160deg,${C.cardHi},${C.bg})`, border:`1px solid ${C.borderHi}`, borderRadius:4, width:540, maxWidth:'94vw', maxHeight:'76vh', display:'flex', flexDirection:'column', boxShadow:'0 0 60px rgba(0,255,156,0.10), 0 40px 100px rgba(0,0,0,0.75)', fontFamily:MONO }}>
        <Corners />

        {/* header */}
        <div style={{ padding:'16px 18px 14px', borderBottom:`1px solid ${C.border}` }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:9 }}>
              <Link2 size={13} color={G} />
              <span style={{ fontSize:11, fontWeight:800, color:G, letterSpacing:'.12em' }}>
                <b style={{ color:DIM2, marginRight:6 }}>//</b>LINK_TRADES
              </span>
            </div>
            <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:DIM, display:'flex', padding:4 }}>
              <X size={16} />
            </button>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8, background:C.surface, border:`1px solid ${C.border}`, borderRadius:3, padding:'7px 12px' }}>
            <span style={{ color:G, fontSize:12, fontWeight:800 }}>&gt;</span>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)}
              placeholder="grep symbol|side…"
              style={{ background:'transparent', border:'none', outline:'none', color:TXT, fontSize:12, fontFamily:MONO, width:'100%' }} />
            {q && <button onClick={() => setQ('')} style={{ background:'none', border:'none', cursor:'pointer', color:DIM, padding:0, display:'flex' }}><X size={11} /></button>}
          </div>
        </div>

        {/* list */}
        <div style={{ flex:1, overflowY:'auto', padding:'8px 12px 12px' }}>
          {visible.length === 0 ? (
            <div style={{ textAlign:'center', padding:'40px 0', color:DIM2, fontSize:11, letterSpacing:'.08em' }}>
              {trades.length === 0 ? 'NO TRADES — ADD TRADES IN THE TRADES PAGE FIRST' : 'NO MATCHES'}<span className="nb-cur" />
            </div>
          ) : visible.map(t => {
            const tid    = t._id || t.id;
            const linked = linkedIds.includes(tid);
            const win    = isWin(t);
            return (
              <div key={tid} className="nb-trade-row" onClick={() => onToggle(tid)}
                style={{ display:'flex', alignItems:'center', gap:12, padding:'9px 10px', borderRadius:3, marginBottom:4, background:linked ? C.accentSoft : 'transparent', border:`1px solid ${linked ? C.accentLine : 'transparent'}`, borderLeft:`2px solid ${linked ? G : 'transparent'}` }}>
                {/* checkbox */}
                <div style={{ width:16, height:16, borderRadius:2, flexShrink:0, background:linked ? G : 'transparent', border:`1.5px solid ${linked ? G : DIM2}`, display:'flex', alignItems:'center', justifyContent:'center', transition:'all .15s', boxShadow:linked ? `0 0 8px ${G}80` : 'none' }}>
                  {linked && <span style={{ color:'#04080a', fontSize:10, fontWeight:800, lineHeight:1 }}>✓</span>}
                </div>
                {/* dot */}
                <div style={{ width:6, height:6, borderRadius:'50%', flexShrink:0, background:win ? G : R, boxShadow:`0 0 6px ${win ? G : R}` }} />
                {/* info */}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:7 }}>
                    <span style={{ fontSize:13, fontWeight:800, color:TXT }}>{t.symbol}</span>
                    {t.side && (
                      <span style={{ fontSize:8.5, fontWeight:800, letterSpacing:'.06em', padding:'1px 6px', borderRadius:2, border:`1px solid ${t.side.toLowerCase()==='long' ? C.greenLine : C.redLine}`, color:t.side.toLowerCase()==='long' ? G : R }}>
                        {t.side.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize:10, color:DIM, marginTop:2 }}>
                    {dayjs(t.date).format('ddd, MMM D YYYY')}
                    {t.strategy ? ` · ${t.strategy}` : ''}
                  </div>
                </div>
                {/* pnl */}
                <span style={{ fontSize:13, fontWeight:800, color:win ? G : R, flexShrink:0, fontVariantNumeric:'tabular-nums' }}>
                  {win ? '+' : ''}{formatCurrency(t.pnl)}
                </span>
              </div>
            );
          })}
        </div>

        {/* footer */}
        <div style={{ padding:'12px 18px', borderTop:`1px solid ${C.border}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <Label>{linkedIds.length} trade{linkedIds.length !== 1 ? 's' : ''} linked</Label>
          <button onClick={onClose} className="nb-btn"
            style={{ background:C.accentSoft, border:`1px solid ${C.accentLine}`, borderRadius:3, padding:'7px 20px', cursor:'pointer', color:G, fontFamily:MONO, fontSize:11, fontWeight:800, letterSpacing:'.1em' }}>
            [ DONE ]
          </button>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════ SESSION DATE PICKER ════════════════════════════ */
const SessionDatePicker = ({ value, onChange, recapDates = [] }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);
  return (
    <div ref={ref} style={{ position:'relative' }}>
      <button onClick={() => setOpen(v => !v)} className="nb-btn"
        style={{ display:'flex', alignItems:'center', gap:7, background:open ? C.accentSoft : C.surface, border:`1px solid ${open ? C.accentLine : C.border}`, borderRadius:3, padding:'7px 13px', cursor:'pointer', color:open ? G : C.textSoft, fontFamily:MONO, fontSize:11, fontWeight:700, letterSpacing:'.04em' }}>
        <Calendar size={12} />
        {value ? dayjs(value).format('MMM D, YYYY').toUpperCase() : 'PICK DATE'}
        <ChevronDown size={11} style={{ transform:open ? 'rotate(180deg)' : 'none', transition:'transform .2s' }} />
      </button>
      {open && (
        <div className="nb-scale"
          style={{ position:'absolute', top:'calc(100% + 6px)', left:0, zIndex:100, background:C.cardHi, border:`1px solid ${C.borderHi}`, borderRadius:4, padding:'10px 8px', minWidth:230, maxHeight:300, overflowY:'auto', boxShadow:'0 0 30px rgba(0,255,156,0.08), 0 20px 60px rgba(0,0,0,0.7)' }}>
          <div style={{ padding:'0 6px 8px' }}><Label>// select session date</Label></div>
          {Array.from({ length: 60 }, (_, i) => {
            const d   = dayjs().subtract(i, 'day');
            const key = d.format('YYYY-MM-DD');
            const isSel = value === key;
            return (
              <button key={key} onClick={() => { onChange(key); setOpen(false); }}
                style={{ width:'100%', textAlign:'left', padding:'7px 10px', borderRadius:2, border:'none', borderLeft:`2px solid ${isSel ? G : 'transparent'}`, display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer', marginBottom:2, background:isSel ? C.accentSoft : 'transparent', color:isSel ? G : C.textSoft, fontWeight:isSel ? 800 : 500, fontSize:11, fontFamily:MONO }}>
                <span>{i===0 ? 'TODAY — ' : i===1 ? 'YESTERDAY — ' : ''}{d.format('ddd, MMM D')}</span>
                {recapDates.includes(key) && <span style={{ width:6, height:6, borderRadius:'50%', background:G, display:'inline-block', flexShrink:0, boxShadow:`0 0 6px ${G}` }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ═══════════════════════════ DAY TRADE SUMMARY ════════════════════════════ */
const DayTradeSummary = ({ dayTrades }) => {
  if (!dayTrades.length) {
    return (
      <div style={{ display:'flex', alignItems:'center', gap:10, padding:'13px 16px', borderRadius:3, background:C.surface, border:`1px dashed ${C.border}`, marginBottom:16 }}>
        <BarChart2 size={14} color={DIM} />
        <span style={{ fontFamily:MONO, fontSize:11, color:DIM, letterSpacing:'.08em' }}>NO TRADES LOGGED FOR THIS DAY</span>
      </div>
    );
  }
  const wins   = dayTrades.filter(isWin);
  const losses = dayTrades.filter(isLoss);
  const net    = dayTrades.reduce((s, t) => s + (t.pnl || 0), 0);
  const wr     = Math.round((wins.length / dayTrades.length) * 100);
  return (
    <div style={{ marginBottom:16 }}>
      <div style={{ display:'flex', borderRadius:3, overflow:'hidden', border:`1px solid ${C.border}`, background:C.surface, marginBottom:10 }}>
        {[
          { label:'NET_PNL',  value:`${net >= 0 ? '+' : ''}${formatCurrency(net)}`, color:net >= 0 ? G : R },
          { label:'WIN_RATE', value:`${wr}%`,                                        color:wr  >= 50 ? G : C.gold },
          { label:'TRADES',   value:dayTrades.length,                                color:TXT },
          { label:'W / L',    value:`${wins.length} / ${losses.length}`,             color:C.textSoft },
        ].map((cell, i, arr) => (
          <div key={cell.label} style={{ flex:1, padding:'10px 10px', textAlign:'center', borderRight:i < arr.length-1 ? `1px solid ${C.border}` : 'none' }}>
            <div style={{ marginBottom:4 }}><Label style={{ fontSize:8 }}>{cell.label}</Label></div>
            <div style={{ fontFamily:MONO, fontSize:14, fontWeight:800, color:cell.color, letterSpacing:'-0.03em', fontVariantNumeric:'tabular-nums', textShadow:`0 0 14px ${cell.color}55` }}>{cell.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
        {dayTrades.map(t => {
          const win = isWin(t);
          return (
            <div key={t._id || t.id} style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'4px 10px', borderRadius:3, background:win ? C.greenSoft : C.redSoft, border:`1px solid ${win ? C.greenLine : C.redLine}` }}>
              <div style={{ width:5, height:5, borderRadius:'50%', background:win ? G : R, flexShrink:0, boxShadow:`0 0 5px ${win ? G : R}` }} />
              <span style={{ fontFamily:MONO, fontSize:11, fontWeight:800, color:win ? G : R }}>{t.symbol}</span>
              {t.side && <span style={{ fontFamily:MONO, fontSize:8.5, color:DIM }}>{t.side.toUpperCase()}</span>}
              <span style={{ fontFamily:MONO, fontSize:10, color:win ? G : R, opacity:.75 }}>
                {win ? '+' : ''}{formatCurrency(t.pnl)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ═══════════════════════════ SHARED EDITOR BITS ════════════════════════════ */
const DeleteBtn = ({ onClick }) => (
  <button onClick={onClick}
    style={{ display:'flex', alignItems:'center', gap:5, background:'transparent', border:`1px solid ${C.border}`, borderRadius:3, padding:'6px 12px', cursor:'pointer', color:DIM, fontFamily:MONO, fontSize:11, fontWeight:700, transition:'all .15s' }}
    onMouseEnter={e => { e.currentTarget.style.borderColor=C.redLine; e.currentTarget.style.color=R; e.currentTarget.style.boxShadow='0 0 12px rgba(255,59,92,.2)'; }}
    onMouseLeave={e => { e.currentTarget.style.borderColor=C.border; e.currentTarget.style.color=DIM; e.currentTarget.style.boxShadow='none'; }}>
    <Trash2 size={12} />
  </button>
);

const SaveBtn = ({ onClick, saving, color = G, soft = C.accentSoft, line = C.accentLine }) => (
  <button onClick={onClick} disabled={saving} className="nb-btn"
    style={{ display:'flex', alignItems:'center', gap:6, background:soft, border:`1px solid ${line}`, borderRadius:3, padding:'6px 14px', cursor:'pointer', color, fontFamily:MONO, fontSize:10.5, fontWeight:800, letterSpacing:'.1em', opacity:saving ? 0.6 : 1 }}>
    <Save size={12} /> {saving ? 'SAVING…' : 'SAVE'}
  </button>
);

const EmptyEditor = ({ Icon, title, hint }) => (
  <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:14, padding:40 }}>
    <div style={{ position:'relative', width:52, height:52, borderRadius:4, background:C.surface, border:`1px solid ${C.border}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
      <Corners />
      <Icon size={22} color={DIM} />
    </div>
    <div style={{ textAlign:'center', fontFamily:MONO }}>
      <p style={{ fontSize:12, fontWeight:800, color:C.textSoft, margin:'0 0 6px', letterSpacing:'.12em' }}>{title}<span className="nb-cur" /></p>
      <p style={{ fontSize:11, color:DIM, margin:0 }}>{hint}</p>
    </div>
  </div>
);

/* ═══════════════════════════ TRADE NOTE EDITOR ════════════════════════════ */
const TradeNoteEditor = ({ note, trades, onSave, onDelete }) => {
  const noteId = getNoteId(note);
  const [title,      setTitle]      = useState(note?.title      || '');
  const [content,    setContent]    = useState(note?.content    || '');
  const [linkedIds,  setLinkedIds]  = useState(note?.linkedTradeIds || []);
  const [showPicker, setShowPicker] = useState(false);
  const [dirty,      setDirty]      = useState(false);
  const [saving,     setSaving]     = useState(false);

  /* reset when note changes */
  useEffect(() => {
    setTitle(note?.title           || '');
    setContent(note?.content       || '');
    setLinkedIds(note?.linkedTradeIds || []);
    setDirty(false);
  }, [noteId]); // eslint-disable-line

  const handleSave = useCallback(async () => {
    if (!noteId || saving) return;
    setSaving(true);
    try {
      await onSave(noteId, { title, content, linkedTradeIds: linkedIds });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }, [noteId, title, content, linkedIds, onSave, saving]);

  const toggleLink = useCallback(tid => {
    setLinkedIds(prev => prev.includes(tid) ? prev.filter(x => x !== tid) : [...prev, tid]);
    setDirty(true);
  }, []);

  const handleBlur = () => { if (dirty) handleSave(); };

  const linkedTrades = useMemo(() => trades.filter(t => linkedIds.includes(t._id || t.id)), [trades, linkedIds]);

  const linkedStats = useMemo(() => {
    if (!linkedTrades.length) return null;
    const wins   = linkedTrades.filter(isWin);
    const losses = linkedTrades.filter(isLoss);
    const net    = linkedTrades.reduce((s, t) => s + (t.pnl || 0), 0);
    return { net, wr: Math.round((wins.length / linkedTrades.length) * 100), wins, losses };
  }, [linkedTrades]);

  if (!note) {
    return <EmptyEditor Icon={FileText} title="NO NOTE SELECTED" hint="Create a new note or pick one from the list" />;
  }

  return (
    <div className="nb-fade" style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', padding:'22px 28px' }}>

      {/* top bar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div className="nb-pulse" style={{ width:7, height:7, borderRadius:'50%', background:CY, boxShadow:`0 0 8px ${CY}` }} />
          <Label style={{ color:CY }}>// trade_note</Label>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {dirty && <SaveBtn onClick={handleSave} saving={saving} />}
          <DeleteBtn onClick={() => onDelete(noteId)} />
        </div>
      </div>

      {/* title */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6, flexShrink:0 }}>
        <span style={{ color:G, fontSize:20, fontWeight:800, textShadow:`0 0 10px ${G}` }}>&gt;</span>
        <input value={title} onChange={e => { setTitle(e.target.value); setDirty(true); }} onBlur={handleBlur}
          placeholder="note_title…"
          style={{ background:'transparent', border:'none', outline:'none', fontFamily:MONO, fontSize:20, fontWeight:800, color:'#e8fff6', letterSpacing:'-0.02em', width:'100%', textShadow:'0 0 14px rgba(0,255,156,.25)' }} />
      </div>

      <div style={{ fontSize:10, color:DIM, fontFamily:MONO, marginBottom:18, flexShrink:0, letterSpacing:'.06em' }}>
        {dayjs(note.createdAt || Date.now()).format('ddd DD MMM YYYY · HH:mm').toUpperCase()}
        {dirty && <span style={{ color:C.gold, marginLeft:10 }}>● UNSAVED</span>}
      </div>

      {/* ── LINKED TRADES ── */}
      <div style={{ marginBottom:18, flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
          <Link2 size={12} color={DIM} />
          <Label>
            Linked_Trades
            {linkedTrades.length > 0 && (
              <span style={{ marginLeft:8, padding:'1px 7px', borderRadius:2, border:`1px solid ${C.accentLine}`, color:G, fontSize:9 }}>
                {linkedTrades.length}
              </span>
            )}
          </Label>
          <div style={{ flex:1, height:1, background:C.border }} />
          <button onClick={() => setShowPicker(true)} className="nb-btn"
            style={{ display:'flex', alignItems:'center', gap:5, background:C.accentGlow, border:`1px solid ${C.accentLine}`, borderRadius:3, padding:'5px 11px', cursor:'pointer', color:G, fontFamily:MONO, fontSize:10, fontWeight:800, letterSpacing:'.08em' }}>
            <Plus size={10} /> LINK
          </button>
        </div>

        {linkedTrades.length === 0 ? (
          <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', borderRadius:3, border:`1px dashed ${C.border}` }}>
            <AlertCircle size={13} color={DIM} />
            <span style={{ fontFamily:MONO, fontSize:11, color:DIM }}>Click "LINK" to connect trades from your journal to this note</span>
          </div>
        ) : (
          <>
            <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
              {linkedTrades.map(t => {
                const win = isWin(t);
                const tid = t._id || t.id;
                return (
                  <div key={tid} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'5px 11px', borderRadius:3, background:win ? C.greenSoft : C.redSoft, border:`1px solid ${win ? C.greenLine : C.redLine}` }}>
                    <div style={{ width:5, height:5, borderRadius:'50%', background:win ? G : R, flexShrink:0, boxShadow:`0 0 5px ${win ? G : R}` }} />
                    <span style={{ fontFamily:MONO, fontSize:12, fontWeight:800, color:win ? G : R }}>{t.symbol}</span>
                    {t.side && <span style={{ fontFamily:MONO, fontSize:8.5, color:DIM }}>{t.side.toUpperCase()}</span>}
                    <span style={{ fontFamily:MONO, fontSize:11, color:win ? G : R }}>{win?'+':''}{formatCurrency(t.pnl)}</span>
                    <span style={{ fontFamily:MONO, fontSize:10, color:DIM }}>{dayjs(t.date).format('MM/DD')}</span>
                    <button onClick={() => toggleLink(tid)}
                      style={{ background:'none', border:'none', cursor:'pointer', color:DIM, display:'flex', padding:0 }}
                      onMouseEnter={e => e.currentTarget.style.color=R}
                      onMouseLeave={e => e.currentTarget.style.color=DIM}>
                      <X size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
            {linkedStats && (
              <div style={{ display:'flex', gap:12, marginTop:10, padding:'9px 14px', borderRadius:3, background:C.surface, border:`1px solid ${C.border}`, alignItems:'center' }}>
                <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                  {linkedStats.net >= 0 ? <TrendingUp size={12} color={G}/> : <TrendingDown size={12} color={R}/>}
                  <span style={{ fontFamily:MONO, fontSize:11, fontWeight:800, color:linkedStats.net >= 0 ? G : R }}>
                    {linkedStats.net >= 0 ? '+' : ''}{formatCurrency(linkedStats.net)}
                  </span>
                </div>
                <div style={{ width:1, alignSelf:'stretch', background:C.border }} />
                <span style={{ fontFamily:MONO, fontSize:10, color:DIM }}>
                  <span style={{ color:linkedStats.wr >= 50 ? G : C.gold, fontWeight:800 }}>{linkedStats.wr}%</span> WIN
                </span>
                <div style={{ width:1, alignSelf:'stretch', background:C.border }} />
                <span style={{ fontFamily:MONO, fontSize:10, color:DIM }}>
                  <span style={{ color:G }}>{linkedStats.wins.length}W</span>{' / '}<span style={{ color:R }}>{linkedStats.losses.length}L</span>
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* divider */}
      <div style={{ height:1, background:`linear-gradient(90deg,transparent,${C.borderHi} 30%,${C.borderHi} 70%,transparent)`, marginBottom:18, flexShrink:0 }} />

      {/* content */}
      <textarea className="nb-editor" value={content}
        onChange={e => { setContent(e.target.value); setDirty(true); }}
        onBlur={handleBlur}
        placeholder={`// write your trade experience here…\n\nWhat was the setup? What was your reasoning? How did you manage the trade? What emotions did you feel? What would you do differently?`}
        style={{ flex:1, background:'transparent', border:`1px solid transparent`, borderRadius:3, color:TXT, fontFamily:MONO, fontSize:13, lineHeight:1.8, padding:'12px 4px', transition:'border-color .2s, box-shadow .2s' }} />

      {showPicker && (
        <TradePicker trades={trades} linkedIds={linkedIds} onToggle={toggleLink}
          onClose={() => { setShowPicker(false); if (dirty) handleSave(); }} />
      )}
    </div>
  );
};

/* ═══════════════════════════ SESSION RECAP EDITOR ════════════════════════════ */
const SessionRecapEditor = ({ note, trades, onSave, onDelete, allRecapDates }) => {
  const noteId = getNoteId(note);
  const [title,   setTitle]   = useState(note?.title       || '');
  const [content, setContent] = useState(note?.content     || '');
  const [date,    setDate]    = useState(note?.sessionDate || dayjs().format('YYYY-MM-DD'));
  const [dirty,   setDirty]   = useState(false);
  const [saving,  setSaving]  = useState(false);

  useEffect(() => {
    setTitle(note?.title        || '');
    setContent(note?.content    || '');
    setDate(note?.sessionDate   || dayjs().format('YYYY-MM-DD'));
    setDirty(false);
  }, [noteId]); // eslint-disable-line

  const handleSave = useCallback(async () => {
    if (!noteId || saving) return;
    setSaving(true);
    try {
      await onSave(noteId, { title, content, sessionDate: date });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }, [noteId, title, content, date, onSave, saving]);

  const handleBlur = () => { if (dirty) handleSave(); };

  const dayTrades = useMemo(
    () => trades.filter(t => dayjs(t.date).format('YYYY-MM-DD') === date),
    [trades, date]
  );

  if (!note) {
    return <EmptyEditor Icon={ClipboardList} title="NO RECAP SELECTED" hint="Create a new recap or pick one from the list" />;
  }

  return (
    <div className="nb-fade" style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', padding:'22px 28px' }}>

      {/* top bar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexShrink:0 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div className="nb-pulse" style={{ width:7, height:7, borderRadius:'50%', background:G, boxShadow:`0 0 8px ${G}` }} />
          <Label style={{ color:G }}>// session_recap</Label>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {dirty && <SaveBtn onClick={handleSave} saving={saving} />}
          <DeleteBtn onClick={() => onDelete(noteId)} />
        </div>
      </div>

      {/* title */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:14, flexShrink:0 }}>
        <span style={{ color:G, fontSize:20, fontWeight:800, textShadow:`0 0 10px ${G}` }}>&gt;</span>
        <input value={title} onChange={e => { setTitle(e.target.value); setDirty(true); }} onBlur={handleBlur}
          placeholder="session_recap_title…"
          style={{ background:'transparent', border:'none', outline:'none', fontFamily:MONO, fontSize:20, fontWeight:800, color:'#e8fff6', letterSpacing:'-0.02em', width:'100%', textShadow:'0 0 14px rgba(0,255,156,.25)' }} />
      </div>

      {/* date picker */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16, flexShrink:0 }}>
        <Label>session_date:</Label>
        <SessionDatePicker value={date} onChange={d => { setDate(d); setDirty(true); }} recapDates={allRecapDates} />
        {dirty && <span style={{ fontFamily:MONO, fontSize:10, color:C.gold, letterSpacing:'.06em' }}>● UNSAVED</span>}
      </div>

      {/* trades summary */}
      <DayTradeSummary dayTrades={dayTrades} />

      {/* divider */}
      <div style={{ height:1, background:`linear-gradient(90deg,transparent,${C.borderHi} 30%,${C.borderHi} 70%,transparent)`, marginBottom:18, flexShrink:0 }} />

      {/* content */}
      <textarea className="nb-editor" value={content}
        onChange={e => { setContent(e.target.value); setDirty(true); }}
        onBlur={handleBlur}
        placeholder={`// write your session recap here…\n\nHow did the session go overall? What was the market environment like? What went well? Key takeaways for tomorrow?`}
        style={{ flex:1, background:'transparent', border:`1px solid transparent`, borderRadius:3, color:TXT, fontFamily:MONO, fontSize:13, lineHeight:1.8, padding:'12px 4px', transition:'border-color .2s, box-shadow .2s' }} />
    </div>
  );
};

/* ═══════════════════════════ NOTE LIST PANEL ════════════════════════════ */
const NoteListPanel = ({ notes, selectedId, onSelect, onNew, folderType, searchQuery, trades }) => {
  const isRecap = folderType === 'session_recap';

  const tradesByDate = useMemo(() => {
    const map = {};
    trades.forEach(t => {
      const d = dayjs(t.date).format('YYYY-MM-DD');
      if (!map[d]) map[d] = [];
      map[d].push(t);
    });
    return map;
  }, [trades]);

  const filtered = useMemo(() => {
    let arr = notes.filter(n => n.folder === folderType);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      arr = arr.filter(n => (n.title||'').toLowerCase().includes(q) || (n.content||'').toLowerCase().includes(q));
    }
    return arr.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  }, [notes, folderType, searchQuery]);

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      {/* header */}
      <div style={{ padding:'12px 14px', borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <Label>
            {filtered.length} {isRecap ? 'recap' : 'note'}{filtered.length !== 1 ? 's' : ''}
          </Label>
          <button onClick={onNew} className="nb-btn"
            style={{ display:'flex', alignItems:'center', gap:5, background:C.accentGlow, border:`1px solid ${C.accentLine}`, borderRadius:3, padding:'5px 12px', cursor:'pointer', color:G, fontFamily:MONO, fontSize:10, fontWeight:800, letterSpacing:'.1em' }}>
            <Plus size={11} /> NEW
          </button>
        </div>
      </div>

      {/* list */}
      <div style={{ flex:1, overflowY:'auto', padding:'6px' }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign:'center', padding:'40px 16px' }}>
            <p style={{ fontFamily:MONO, fontSize:11, color:DIM2, margin:0, letterSpacing:'.08em' }}>
              {searchQuery ? 'NO MATCHES FOUND' : `NO ${isRecap ? 'RECAPS' : 'NOTES'} YET — CLICK NEW`}<span className="nb-cur" />
            </p>
          </div>
        ) : filtered.map((note, idx) => {
          const id    = getNoteId(note);
          const isSel = selectedId === id;
          const preview = (note.content || '').replace(/\n/g,' ').slice(0,80) || 'no content yet…';
          const dateStr = isRecap && note.sessionDate
            ? dayjs(note.sessionDate).format('MMM D, YYYY')
            : dayjs(note.updatedAt || note.createdAt).format('MMM D');

          const dayTs  = isRecap && note.sessionDate ? (tradesByDate[note.sessionDate] || []) : [];
          const dayNet = dayTs.reduce((s, t) => s + (t.pnl || 0), 0);

          return (
            <div key={id} className="nb-note-row nb-fade" onClick={() => onSelect(note)}
              style={{ animationDelay:`${Math.min(idx, 10) * 30}ms`, padding:'10px 10px', borderRadius:3, marginBottom:2, background:isSel ? C.accentSoft : 'transparent', border:`1px solid ${isSel ? C.accentLine : 'transparent'}`, position:'relative' }}>
              {isSel && <div style={{ position:'absolute', left:0, top:'18%', height:'64%', width:2.5, borderRadius:2, background:G, boxShadow:`0 0 8px ${G}` }} />}
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4, paddingLeft:isSel ? 5 : 0 }}>
                <span style={{ fontFamily:MONO, fontSize:12, fontWeight:isSel ? 800 : 500, color:isSel ? TXT : C.textSoft, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginRight:6 }}>
                  {note.title || 'untitled'}
                </span>
                <span style={{ fontFamily:MONO, fontSize:9, color:DIM, flexShrink:0 }}>{dateStr}</span>
              </div>
              <p style={{ fontFamily:MONO, fontSize:10.5, color:DIM, margin:0, paddingLeft:isSel ? 5 : 0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                {preview}
              </p>
              {!isRecap && note.linkedTradeIds?.length > 0 && (
                <div style={{ display:'flex', alignItems:'center', gap:4, marginTop:5, paddingLeft:isSel ? 5 : 0 }}>
                  <Link2 size={9} color={CY} />
                  <span style={{ fontFamily:MONO, fontSize:9, color:CY }}>{note.linkedTradeIds.length} trade{note.linkedTradeIds.length !== 1 ? 's' : ''} linked</span>
                </div>
              )}
              {isRecap && note.sessionDate && (
                <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:5, paddingLeft:isSel ? 5 : 0 }}>
                  <Calendar size={9} color={G} />
                  <span style={{ fontFamily:MONO, fontSize:9, color:G }}>{dayjs(note.sessionDate).format('ddd, MMM D')}</span>
                  {dayTs.length > 0 && (
                    <>
                      <span style={{ fontSize:9, color:DIM }}>·</span>
                      <span style={{ fontFamily:MONO, fontSize:9, fontWeight:800, color:dayNet >= 0 ? G : R }}>
                        {dayNet >= 0 ? '+' : ''}{formatCurrency(dayNet)}
                      </span>
                      <span style={{ fontFamily:MONO, fontSize:9, color:DIM }}>({dayTs.length}T)</span>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ═══════════════════════════ SIDEBAR ════════════════════════════ */
const Sidebar = ({ activeFolder, onSelectFolder, notes, searching, setSearching, searchQuery, setSearchQuery, todayPct }) => {
  const isPremarket = activeFolder === PRE_MARKET_ID;
  const countFor = id => notes.filter(n => n.folder === id).length;

  return (
    <aside style={{ width:200, flexShrink:0, display:'flex', flexDirection:'column', background:'rgba(4,8,10,0.85)', borderRight:`1px solid ${C.border}`, overflow:'hidden' }}>
      <div style={{ padding:'16px 13px 12px', borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:searching ? 10 : 0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:26, height:26, borderRadius:3, background:C.accentSoft, border:`1px solid ${C.accentLine}`, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 12px rgba(0,255,156,0.2)', flexShrink:0 }}>
              <BookOpen size={12} color={G} />
            </div>
            <span className="nb-glitch" data-text="JOURNAL" style={{ fontSize:13, fontWeight:800, letterSpacing:'.12em', fontFamily:MONO }}>JOURNAL</span>
          </div>
          <button onClick={() => { setSearching(!searching); if (searching) setSearchQuery(''); }}
            style={{ background:searching ? C.accentSoft : 'rgba(0,255,156,0.03)', border:`1px solid ${searching ? C.accentLine : C.border}`, borderRadius:3, width:26, height:26, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:searching ? G : DIM, transition:'all .18s', flexShrink:0 }}>
            {searching ? <X size={12} /> : <Search size={12} />}
          </button>
        </div>
        {searching && (
          <div style={{ display:'flex', alignItems:'center', gap:7, background:C.surface, border:`1px solid ${C.accentLine}`, borderRadius:3, padding:'5px 9px' }}>
            <span style={{ color:G, fontSize:11, fontWeight:800 }}>&gt;</span>
            <input autoFocus value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="grep notes…"
              style={{ background:'transparent', border:'none', outline:'none', color:TXT, fontSize:11, width:'100%', fontFamily:MONO }} />
          </div>
        )}
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:'10px 8px 16px' }}>
        {/* Pre-Market */}
        <div style={{ marginBottom:12 }}>
          <button onClick={() => onSelectFolder(PRE_MARKET_ID)} className="nb-btn"
            style={{ width:'100%', display:'flex', alignItems:'center', gap:10, padding:'10px 11px', borderRadius:3, border:`1px solid ${isPremarket ? C.accentLine : C.border}`, borderLeft:`2px solid ${isPremarket ? G : C.border}`, background:isPremarket ? 'linear-gradient(135deg,rgba(0,255,156,0.12),rgba(0,255,156,0.03))' : 'rgba(0,255,156,0.02)', cursor:'pointer', textAlign:'left', boxShadow:isPremarket ? '0 0 20px rgba(0,255,156,0.08)' : 'none' }}>
            <div style={{ width:28, height:28, borderRadius:3, background:isPremarket ? C.accentSoft : 'rgba(0,255,156,0.04)', border:`1px solid ${isPremarket ? C.accentLine : C.border}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <CheckSquare size={13} color={isPremarket ? G : DIM} />
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <p style={{ fontSize:10.5, fontWeight:800, color:isPremarket ? TXT : C.textSoft, margin:'0 0 2px', fontFamily:MONO, letterSpacing:'.06em' }}>PRE_MARKET</p>
              <p style={{ fontSize:9, color:isPremarket ? G : DIM, margin:0, fontWeight:700, fontFamily:MONO }}>
                {todayPct !== null ? (todayPct === 100 ? '✓ COMPLETE' : `${todayPct}% DONE`) : 'NOT STARTED'}
              </p>
            </div>
            {todayPct !== null && <Ring pct={todayPct} />}
          </button>
        </div>

        <div style={{ display:'flex', alignItems:'center', gap:8, margin:'0 4px 8px' }}>
          <Label style={{ whiteSpace:'nowrap' }}>// sections</Label>
          <div style={{ flex:1, height:1, background:C.border }} />
        </div>

        {FOLDERS.map(f => {
          const isActive = activeFolder === f.id && !isPremarket;
          const FolderIcon = f.Icon;
          const count = countFor(f.id);
          return (
            <button key={f.id} className="nb-folder-btn" onClick={() => onSelectFolder(f.id)}
              style={{ width:'100%', display:'flex', alignItems:'center', gap:9, padding:'8px 12px', borderRadius:3, border:'none', background:isActive ? `linear-gradient(90deg,${f.color}18 0%,transparent 100%)` : 'transparent', cursor:'pointer', position:'relative', marginBottom:1, textAlign:'left' }}>
              {isActive && <div style={{ position:'absolute', left:0, top:'20%', height:'60%', width:2.5, borderRadius:2, background:f.color, boxShadow:`0 0 8px ${f.color}` }} />}
              <FolderIcon size={13} style={{ color:isActive ? f.color : DIM, flexShrink:0, transition:'color .18s' }} />
              <span style={{ flex:1, fontSize:11, fontWeight:isActive ? 800 : 500, letterSpacing:'.04em', color:isActive ? TXT : DIM, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', fontFamily:MONO, transition:'color .18s' }}>
                {f.label}
              </span>
              {count > 0 && (
                <span style={{ fontSize:9.5, fontWeight:800, color:isActive ? f.color : DIM, border:`1px solid ${isActive ? `${f.color}55` : C.border}`, padding:'0 5px', borderRadius:2, fontFamily:MONO }}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
};

/* ═══════════════════════════ MAIN NOTEBOOK ════════════════════════════ */
const Notebook = () => {
  const { notes, loading: notesLoading, addNote, editNote, removeNote } = useNotes();
  const { trades, loading: tradesLoading }                              = useTrades();

  const [activeFolder, setActiveFolder] = useState('trade_notes');
  const [selectedNote, setSelectedNote] = useState(null);
  const [searching,    setSearching]    = useState(false);
  const [searchQuery,  setSearchQuery]  = useState('');

  const loading     = notesLoading || tradesLoading;
  const isPremarket = activeFolder === PRE_MARKET_ID;
  const todayPct    = getTodayPremarketPct();

  const recapDates = useMemo(
    () => notes.filter(n => n.folder === 'session_recap' && n.sessionDate).map(n => n.sessionDate),
    [notes]
  );

  const currentFolder = useMemo(() => FOLDERS.find(f => f.id === activeFolder) || null, [activeFolder]);

  const handleSelectFolder = useCallback(id => {
    setActiveFolder(id);
    setSelectedNote(null);
    setSearching(false);
    setSearchQuery('');
  }, []);

  const handleNewNote = useCallback(async () => {
    const isRecap = activeFolder === 'session_recap';
    const payload = {
      title:          '',
      content:        '',
      folder:         activeFolder,           // 'trade_notes' | 'session_recap'
      tags:           [],
      linkedTradeIds: [],
      sessionDate:    isRecap ? dayjs().format('YYYY-MM-DD') : '',
    };
    try {
      const created = await addNote(payload);  // addNote returns res.data which is the saved Mongoose doc
      setSelectedNote(created);
    } catch (err) {
      console.error('Failed to create note:', err);
    }
  }, [activeFolder, addNote]);

  const handleSave = useCallback(async (id, data) => {
    await editNote(id, data);
    setSelectedNote(prev =>
      prev && (prev._id === id || prev.id === id) ? { ...prev, ...data } : prev
    );
  }, [editNote]);

  const handleDelete = useCallback(async id => {
    await removeNote(id);
    setSelectedNote(null);
  }, [removeNote]);

  if (loading) return <NotebookLoader />;

  return (
    <div className="nb-root">
      <Styles />
      <div className="nb-scan" aria-hidden="true" />

      <Sidebar
        activeFolder={activeFolder}
        onSelectFolder={handleSelectFolder}
        notes={notes}
        searching={searching}
        setSearching={setSearching}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        todayPct={todayPct}
      />

      {isPremarket ? (
        <div style={{ flex:1, overflow:'auto' }}>
          <PreMarketChecklist />
        </div>
      ) : (
        <>
          {/* middle column */}
          <div style={{ width:264, flexShrink:0, display:'flex', flexDirection:'column', background:'rgba(6,13,12,0.82)', borderRight:`1px solid ${C.border}`, overflow:'hidden' }}>
            <div style={{ padding:'13px 14px 11px', borderBottom:`1px solid ${C.border}`, flexShrink:0, display:'flex', alignItems:'center', gap:8 }}>
              {currentFolder && (() => {
                const LabelIcon = currentFolder.Icon;
                return (
                  <>
                    <LabelIcon size={13} color={currentFolder.color} />
                    <span style={{ fontFamily:MONO, fontSize:10.5, fontWeight:800, color:currentFolder.color, letterSpacing:'.12em', textShadow:`0 0 12px ${currentFolder.color}66` }}>
                      <b style={{ color:DIM2, marginRight:5 }}>//</b>{currentFolder.label}
                    </span>
                  </>
                );
              })()}
            </div>
            <NoteListPanel
              notes={notes}
              selectedId={getNoteId(selectedNote)}
              onSelect={setSelectedNote}
              onNew={handleNewNote}
              folderType={activeFolder}
              searchQuery={searching ? searchQuery : ''}
              trades={trades}
            />
          </div>

          {/* right: editor */}
          <div style={{ flex:1, overflow:'hidden', display:'flex', flexDirection:'column', minWidth:0 }}>
            {activeFolder === 'trade_notes' ? (
              <TradeNoteEditor
                key={getNoteId(selectedNote) || 'empty-trade'}
                note={selectedNote}
                trades={trades}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ) : (
              <SessionRecapEditor
                key={getNoteId(selectedNote) || 'empty-recap'}
                note={selectedNote}
                trades={trades}
                onSave={handleSave}
                onDelete={handleDelete}
                allRecapDates={recapDates}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Notebook;