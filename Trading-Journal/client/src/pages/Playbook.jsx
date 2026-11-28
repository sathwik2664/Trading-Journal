/**
 * Playbook.jsx — Trading Strategy Playbook
 * Select a strategy → see all trades + live win rate & P&L
 *
 * Data comes from the shared useSetups store (server = source of truth),
 * so setups added here appear instantly in the Add Trade modal and on
 * every other device after a sync.
 *
 * Theme: "hacker" terminal look (matches CalendarView). Responsive:
 *  - < 1024px  setup list becomes a horizontal strip above the detail panel
 *  - < 640px   stat grids collapse to 2 columns, trades table scrolls sideways
 */

import { Plus, Trash2, Edit3, Check, X, BookMarked, AlertCircle, Sparkles, ArrowUpRight, ArrowDownRight, RefreshCw } from 'lucide-react';
import { useTrades } from '../hooks/useTrades';
import { useSetups, errMsg } from '../hooks/useSetups';
import { useBreakpoint } from '../hooks/useBreakpoint';
import dayjs from 'dayjs';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
/* ── Tokens ── */
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";
const PANEL = 'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))';

const C = {
  bg: '#050909', surface: '#070d0b', card: PANEL, border: 'rgba(0,255,156,0.13)',
  accent: '#22d3ee', accentL: 'rgba(34,211,238,0.09)', accentB: 'rgba(34,211,238,0.3)',
  green: '#00ff9c', greenL: 'rgba(0,255,156,0.08)',
  red: '#ff3b5c', redL: 'rgba(255,59,92,0.1)',
  yellow: '#fbbf24',
  text: '#c9ffe9', soft: '#9fe8cc', sub: '#4b7a69', muted: '#2b4a3f',
  mono: MONO,
  sans: MONO,
};

const glow = c => `0 0 12px ${c}55`;

const PRIMARY = { background: 'rgba(0,255,156,0.1)', border: '1px solid rgba(0,255,156,0.4)', color: C.green };
const GHOST   = { background: C.card, border: `1px solid ${C.border}`, color: C.sub };

/* ── Inject styles once ── */
if (typeof document !== 'undefined' && !document.getElementById('__pb_hx_v2__')) {
  const s = document.createElement('style');
  s.id = '__pb_hx_v2__';
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
    @keyframes pb-spin  { to { transform: rotate(360deg); } }
    @keyframes pb-up    { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
    @keyframes pb-blink { 50% { opacity:0; } }
    .pb-up  { animation: pb-up .35s cubic-bezier(.16,1,.3,1) both; }
    .pb-in  { animation: pb-up .25s cubic-bezier(.16,1,.3,1) both; }
    .pb-inp {
      width:100%; background:#050909; border:1px solid rgba(0,255,156,0.18); border-radius:3px;
      color:#c9ffe9; font-family:'JetBrains Mono','Fira Code',Consolas,monospace; font-size:12px;
      padding:9px 12px; outline:none; box-sizing:border-box;
      transition:border-color .15s, box-shadow .15s;
    }
    .pb-inp:focus { border-color:#22d3ee; box-shadow:0 0 0 3px rgba(34,211,238,.1); }
    .pb-inp::placeholder { color:#2b4a3f; }
    .pb-ta  { resize:vertical; min-height:72px; }
    .pb-btn {
      display:inline-flex; align-items:center; gap:6px; padding:8px 16px;
      border-radius:3px; font-size:10.5px; font-weight:700;
      font-family:'JetBrains Mono','Fira Code',Consolas,monospace;
      text-transform:uppercase; cursor:pointer; border:none; transition:all .15s; letter-spacing:.08em;
    }
    .pb-btn:hover { transform:translateY(-1px); filter:brightness(1.15); }
    .pb-row:hover { background:rgba(0,255,156,.04); }
    .pb-scroll::-webkit-scrollbar { width:3px; height:3px; }
    .pb-scroll::-webkit-scrollbar-thumb { background:#2b4a3f; border-radius:99px; }

    /* ── Sync button ── */
    .pb-sync {
      position:relative; overflow:hidden; isolation:isolate;
      background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));
      border:1px solid rgba(0,255,156,.28); color:#00ff9c;
      text-shadow:0 0 8px rgba(0,255,156,.55);
    }
    /* HUD corner brackets */
    .pb-sync-c { position:absolute; width:7px; height:7px; border:0 solid #00ff9c; pointer-events:none; transition:width .18s, height .18s; }
    .pb-sync-c.tl { top:0; left:0; border-top-width:2px; border-left-width:2px; }
    .pb-sync-c.br { bottom:0; right:0; border-bottom-width:2px; border-right-width:2px; }
    /* light sweep */
    .pb-sync::after {
      content:''; position:absolute; inset:0; z-index:-1; pointer-events:none;
      background:linear-gradient(115deg,transparent 30%,rgba(0,255,156,.22) 50%,transparent 70%);
      transform:translateX(-120%);
    }
    .pb-sync svg { filter:drop-shadow(0 0 4px rgba(0,255,156,.8)); transition:transform .35s cubic-bezier(.16,1,.3,1); }
    .pb-sync:hover:not(:disabled) { border-color:#00ff9c; box-shadow:0 0 18px rgba(0,255,156,.28), inset 0 0 12px rgba(0,255,156,.1); }
    .pb-sync:hover:not(:disabled) .pb-sync-c { width:11px; height:11px; }
    .pb-sync:hover:not(:disabled) svg { transform:rotate(180deg); }
    .pb-sync:hover:not(:disabled)::after { transform:translateX(120%); transition:transform .6s ease; }
    .pb-sync:active:not(:disabled) { transform:translateY(0) scale(.97); }
    .pb-sync:focus-visible { outline:1px solid #22d3ee; outline-offset:2px; }
    /* syncing state: switches to cyan */
    .pb-sync:disabled { cursor:wait; transform:none; filter:none; }
    .pb-sync.is-syncing { color:#22d3ee; border-color:rgba(34,211,238,.6); text-shadow:0 0 8px rgba(34,211,238,.6); box-shadow:0 0 18px rgba(34,211,238,.22); }
    .pb-sync.is-syncing .pb-sync-c { border-color:#22d3ee; }
    .pb-sync.is-syncing svg { animation:pb-spin .7s linear infinite; filter:drop-shadow(0 0 4px rgba(34,211,238,.9)); }
    .pb-sync.is-syncing::after {
      background:linear-gradient(90deg,transparent,rgba(34,211,238,.25),transparent);
      animation:pb-sweep 1s linear infinite;
    }
    @keyframes pb-sweep { from { transform:translateX(-100%); } to { transform:translateX(100%); } }
    @media (prefers-reduced-motion:reduce) {
      .pb-sync svg, .pb-sync::after, .pb-sync.is-syncing svg, .pb-sync.is-syncing::after { animation:none; transition:none; }
    }
  `;
  document.head.appendChild(s);
}

/* ── Utils ── */
const fmt = n => {
  if (n == null) return '—';
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n >= 0 ? '+' : '-'}$${s}`;
};

const TIMEFRAMES = ['1m','5m','15m','30m','1h','4h','1D','1W'];
const CONDITIONS = ['Any','Trending','Ranging','Volatile'];
const CATEGORIES = ['Momentum','Breakout','Reversal','Scalp','Swing','Mean Reversion','Supply & Demand','ICT / SMC','News','Other'];
const EMPTY = { name:'', description:'', rules:'', tags:'', timeframes:[], marketCondition:'Any', notes:'', category:'' };

const fieldLabel = { fontSize:10, textTransform:'uppercase', letterSpacing:'.12em', color:C.sub, fontWeight:700, display:'block' };

/* ── Setup Modal ── */
const Modal = ({ init, title, onSave, onClose, existingNames }) => {
  const [f, setF] = useState(init || EMPTY);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const set = useCallback((k, v) => setF(p => ({ ...p, [k]: v })), []);

  useEffect(() => {
    const fn = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [onClose]);

  const save = async () => {
    const name = f.name.trim();
    if (!name) { setErr('Name required'); return; }
    if (existingNames.includes(name.toLowerCase())) { setErr('A setup with this name already exists.'); return; }
    setLoading(true); setErr('');
    try {
      await onSave({
        name, description: f.description.trim(),
        rules: f.rules.split('\n').map(r => r.trim()).filter(Boolean),
        tags: f.tags.split(',').map(t => t.trim()).filter(Boolean),
        timeframes: f.timeframes, marketCondition: f.marketCondition,
        notes: f.notes.trim(), category: f.category,
      });
      onClose();
    } catch (e) {
      console.error('Save setup failed:', e);
      setErr(errMsg(e));
    } finally { setLoading(false); }
  };

  const toggleTf = tf => set('timeframes', f.timeframes.includes(tf) ? f.timeframes.filter(t => t !== tf) : [...f.timeframes, tf]);

  const chip = (val, active, onClick) => (
    <button key={val} onClick={onClick} style={{
      padding:'4px 10px', borderRadius:2, fontSize:11, fontWeight:700,
      fontFamily:C.mono, cursor:'pointer', border:`1px solid ${active ? C.accentB : C.border}`,
      background: active ? C.accentL : 'transparent',
      color: active ? C.accent : C.sub, transition:'all .12s',
    }}>{val}</button>
  );

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{
      position:'fixed', inset:0, zIndex:50, display:'flex', alignItems:'center',
      justifyContent:'center', background:'rgba(2,6,5,.88)', backdropFilter:'blur(8px)', padding:12,
    }}>
      <div className="pb-in pb-scroll" style={{
        background:'#07100d', border:`1px solid ${C.border}`, borderRadius:4,
        width:'100%', maxWidth:500, maxHeight:'90vh', display:'flex', flexDirection:'column',
        boxShadow:'0 32px 96px rgba(0,0,0,.7), 0 0 24px rgba(0,255,156,0.06)', overflowY:'auto',
        fontFamily:C.mono, color:C.text,
      }}>
        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderBottom:`1px solid ${C.border}` }}>
          <span style={{ fontSize:13, fontWeight:700, color:C.green, textTransform:'uppercase', letterSpacing:'.12em' }}>
            <b style={{ color:C.muted, marginRight:6 }}>//</b>{title}
          </span>
          <button onClick={onClose} style={{ background:'none', border:'none', color:C.sub, cursor:'pointer' }}><X size={15}/></button>
        </div>

        {/* Body */}
        <div style={{ padding:'18px 20px', display:'flex', flexDirection:'column', gap:14 }}>
          {/* Name */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:5 }}>Setup Name *</label>
            <input value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. VWAP Bounce" className="pb-inp" autoFocus />
            <p style={{ fontSize:10, color:C.sub, marginTop:4 }}>Must match strategy name used in trade logs to auto-link stats.</p>
          </div>

          {/* Category */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:6 }}>Category</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
              {CATEGORIES.map(c => chip(c, f.category === c, () => set('category', c === f.category ? '' : c)))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:5 }}>Description</label>
            <input value={f.description} onChange={e => set('description', e.target.value)} placeholder="When and why you take this trade" className="pb-inp" />
          </div>

          {/* Rules */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:5 }}>Entry Rules (one per line)</label>
            <textarea value={f.rules} onChange={e => set('rules', e.target.value)} rows={4} placeholder="Rule 1&#10;Rule 2&#10;Rule 3" className="pb-inp pb-ta" />
          </div>

          {/* Timeframes */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:6 }}>Timeframes</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
              {TIMEFRAMES.map(tf => chip(tf, f.timeframes.includes(tf), () => toggleTf(tf)))}
            </div>
          </div>

          {/* Market Condition */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:6 }}>Market Condition</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:5 }}>
              {CONDITIONS.map(c => chip(c, f.marketCondition === c, () => set('marketCondition', c)))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:5 }}>Tags (comma-separated)</label>
            <input value={f.tags} onChange={e => set('tags', e.target.value)} placeholder="ES, Futures, VWAP…" className="pb-inp" />
          </div>

          {/* Notes */}
          <div>
            <label style={{ ...fieldLabel, marginBottom:5 }}>Notes</label>
            <textarea value={f.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Psychology tips, lessons learned…" className="pb-inp pb-ta" style={{ minHeight:50 }} />
          </div>

          {err && (
            <div style={{ display:'flex', gap:8, padding:'9px 12px', background:C.redL, border:'1px solid rgba(255,59,92,.3)', borderRadius:3 }}>
              <AlertCircle size={13} color={C.red} style={{ flexShrink:0, marginTop:1 }} /><span style={{ fontSize:12, color:C.red, lineHeight:1.5 }}>{err}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ display:'flex', gap:8, padding:'14px 20px', borderTop:`1px solid ${C.border}` }}>
          <button onClick={onClose} className="pb-btn" style={{ flex:1, justifyContent:'center', ...GHOST }}>Cancel</button>
          <button onClick={save} disabled={loading} className="pb-btn" style={{ flex:1, justifyContent:'center', ...PRIMARY, opacity:loading?.6:1 }}>
            {loading ? <span style={{ width:13, height:13, borderRadius:'50%', border:'2px solid rgba(0,255,156,.3)', borderTopColor:C.green, animation:'pb-spin .7s linear infinite', display:'inline-block' }} /> : <><Check size={13}/>Save</>}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── AI Coach Panel ── */
const AICoach = ({ setup, stats }) => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const run = async () => {
    setLoading(true); setText(''); setErr('');
    const prompt = `You are an elite trading coach. Give 3 short numbered coaching points for this setup.
Setup: ${setup.name} | WR: ${stats.winRate.toFixed(1)}% | Trades: ${stats.count} (${stats.winners}W/${stats.losers}L) | P&L: ${fmt(stats.pnl)} | PF: ${stats.pf}
Rules: ${(setup.rules||[]).join('; ')||'None'}
Be direct, reference numbers, under 150 words. Format: **[Label]**: insight`;
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:1000, messages:[{role:'user',content:prompt}] }),
      });
      if (!res.ok) throw new Error(`AI request failed (${res.status})`);
      const d = await res.json();
      setText(d.content?.map(b=>b.text||'').join('')||'No response.');
    } catch (e) { setErr(e?.message?.startsWith('AI request') ? e.message : 'Network error.'); }
    setLoading(false);
  };

  return (
    <div style={{ background:C.accentL, border:`1px solid ${C.accentB}`, borderRadius:4, padding:14 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom: text||loading||err ? 12 : 0, gap:8 }}>
        <div style={{ display:'flex', alignItems:'center', gap:7 }}>
          <Sparkles size={12} color={C.accent}/><span style={{ fontSize:11, fontWeight:700, color:C.accent, textTransform:'uppercase', letterSpacing:'.12em' }}>AI Coach</span>
        </div>
        <button onClick={run} disabled={loading} className="pb-btn" style={{ padding:'4px 12px', fontSize:10, background:C.accentL, border:`1px solid ${C.accentB}`, color:loading?C.sub:C.accent }}>
          {loading ? <><span style={{ width:9,height:9,borderRadius:'50%',border:`1.5px solid ${C.sub}`,borderTopColor:C.accent,animation:'pb-spin .7s linear infinite',display:'inline-block' }}/>Analyzing…</> : '✦ Analyze'}
        </button>
      </div>
      {err && <p style={{ fontSize:12, color:C.red }}>{err}</p>}
      {text && (
        <div style={{ fontSize:12, color:C.soft, lineHeight:1.8, whiteSpace:'pre-wrap', wordBreak:'break-word' }}>
          {text.split(/\*\*(.+?)\*\*/g).map((p,i) => i%2===1 ? <strong key={i} style={{color:C.accent,fontWeight:700}}>{p}</strong> : p)}
        </div>
      )}
    </div>
  );
};
/* ── Themed loader (same look as the Trades page) ── */
const REDUCED =
  typeof window !== 'undefined' && !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const REVEAL_CSS = `
  @keyframes pb-reveal { from { opacity:0; transform:translateY(10px); filter:blur(3px); } to { opacity:1; transform:none; filter:none; } }
  .pb-reveal { animation: pb-reveal .55s cubic-bezier(.16,1,.3,1) both; }
  @media (prefers-reduced-motion:reduce) { .pb-reveal { animation:none; } }
`;

const LOAD_STEPS = [
  'establishing secure connection',
  'authenticating session token',
  'fetching setups',
  'linking trades to strategies',
  'computing win rates',
  'rendering playbook',
];
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

const LoaderRain = () => {
  const ref = useRef(null);
  useEffect(() => {
    if (REDUCED) return undefined;
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const chars = 'アイウエオカキクケコサシスセソ0123456789$%#<>{}[]/+=*';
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
      ctx.fillStyle = 'rgba(5,9,9,0.12)';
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
  return <canvas ref={ref} aria-hidden="true" style={{ position:'absolute', inset:0, width:'100%', height:'100%', opacity:.14 }} />;
};

const PlaybookLoader = () => {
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
  const corner = (pos) => ({
    position:'absolute', width:9, height:9, border:'0 solid #00ff9c', pointerEvents:'none',
    ...(pos === 'tl' && { top:-1, left:-1, borderTopWidth:2, borderLeftWidth:2 }),
    ...(pos === 'tr' && { top:-1, right:-1, borderTopWidth:2, borderRightWidth:2 }),
    ...(pos === 'bl' && { bottom:-1, left:-1, borderBottomWidth:2, borderLeftWidth:2 }),
    ...(pos === 'br' && { bottom:-1, right:-1, borderBottomWidth:2, borderRightWidth:2 }),
  });

  return (
    <div style={{ position:'relative', minHeight:'100vh', background:C.bg, fontFamily:C.mono, color:C.text, display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden' }}>
      <style>{`
        @keyframes pbl-blink { 50% { opacity:0; } }
        @keyframes pbl-g1 { 0%,90%,100%{opacity:0;transform:none} 91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)} 94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)} 97%{opacity:0} }
        @keyframes pbl-g2 { 0%,91%,100%{opacity:0;transform:none} 92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)} 95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)} 98%{opacity:0} }
        .pbl-glitch { position:relative; display:inline-block; color:#e8fff6; text-shadow:0 0 14px rgba(0,255,156,.55); }
        .pbl-glitch::before, .pbl-glitch::after { content:attr(data-text); position:absolute; left:0; top:0; opacity:0; pointer-events:none; }
        .pbl-glitch::before { color:#22d3ee; animation:pbl-g1 6s infinite steps(1); }
        .pbl-glitch::after  { color:#ff3b5c; animation:pbl-g2 6s infinite steps(1); }
        .pbl-scan { position:fixed; inset:0; pointer-events:none; z-index:3; background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px); }
        @media (prefers-reduced-motion:reduce) { .pbl-glitch::before, .pbl-glitch::after { animation:none; } }
      `}</style>

      <LoaderRain />
      <div className="pbl-scan" aria-hidden="true" />

      <div style={{ position:'relative', zIndex:1, width:'min(520px, 90%)' }}>
        <div style={{ position:'relative', background:PANEL, border:`1px solid ${C.border}`, borderRadius:4, padding:'22px 24px', boxShadow:'0 0 40px rgba(0,255,156,.06)' }}>
          {['tl','tr','bl','br'].map(p => <i key={p} style={corner(p)} />)}

          <div style={{ fontSize:10.5, color:C.sub, marginBottom:10 }}>
            <span style={{ color:C.green }}>trader@journal</span>:<span style={{ color:C.accent }}>~/playbook</span>$ ./load --live
          </div>

          <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:18 }}>
            <h1 className="pbl-glitch" data-text="PLAYBOOK" style={{ margin:0, fontSize:26, fontWeight:800, letterSpacing:'.1em' }}>PLAYBOOK</h1>
            <span style={{ display:'inline-block', width:10, height:24, background:C.green, boxShadow:`0 0 8px ${C.green}`, animation:'pbl-blink 1s steps(1) infinite' }} />
          </div>

          {LOAD_STEPS.slice(0, step + 1).map((l, i) => {
            const done = i < step;
            return (
              <div key={l} style={{ display:'flex', gap:8, fontSize:12, margin:'6px 0', alignItems:'baseline', color:'#7fffc8' }}>
                <span style={{ color:C.sub }}>&gt;</span>
                <span style={{ color: done ? '#7fffc8' : C.text }}>{l}</span>
                <i style={{ flex:1, borderBottom:'1px dotted rgba(0,255,156,.3)' }} />
                <b style={{ color: done ? C.green : C.accent }}>{done ? '[ OK ]' : `[ ${SPIN[spin]} ]`}</b>
              </div>
            );
          })}

          <div style={{ marginTop:18, fontSize:12, color:C.green, whiteSpace:'nowrap', textShadow:'0 0 10px rgba(0,255,156,.5)' }}>
            [{'█'.repeat(filled)}<span style={{ color:C.muted }}>{'░'.repeat(BAR - filled)}</span>]{' '}
            <span style={{ color:C.text }}>{Math.floor(pct)}%</span>
          </div>

          <div style={{ marginTop:14, fontSize:9.5, color: slow ? C.yellow : C.muted, letterSpacing:'.08em', minHeight:14 }}>
            {slow ? '[!] server is waking up — first load can take a few seconds' : 'LOADING PLAYBOOK DATA…'}
          </div>
        </div>
      </div>
    </div>
  );
};
/* ── Main ── */
export default function Playbook() {
const { trades, loading: tradesLoading } = useTrades();  const { setups, loading, error, refresh, addSetup, updateSetup, removeSetup } = useSetups();
  const { isMobile, isStacked } = useBreakpoint();
  const [selected, setSelected] = useState(null); // setup._id
  const [modal, setModal] = useState(null);        // null | 'add' | setup obj (edit)
  const [delId, setDelId] = useState(null);
  const [pageErr, setPageErr] = useState('');
  const [syncing, setSyncing] = useState(false);

  /* Keep a valid selection as the shared list changes (initial load, delete, sync from other device) */
  useEffect(() => {
    if (!setups.length) { if (selected !== null) setSelected(null); return; }
    if (!selected || !setups.some(s => s._id === selected)) setSelected(setups[0]._id);
  }, [setups, selected]);

  /* Stats per setup */
  const statsMap = useMemo(() => {
    const m = {};
    setups.forEach(s => {
      const linked = trades.filter(t => t.strategy?.toLowerCase() === s.name.toLowerCase() && t.pnl != null);
      if (!linked.length) { m[s._id] = null; return; }
      const sorted = [...linked].sort((a,b) => new Date(a.date)-new Date(b.date));
      const winners = linked.filter(t => t.pnl > 0);
      const losers  = linked.filter(t => t.pnl < 0);
      const pnl     = linked.reduce((s,t) => s+t.pnl, 0);
      const gw = winners.reduce((s,t)=>s+t.pnl,0);
      const gl = Math.abs(losers.reduce((s,t)=>s+t.pnl,0));
      m[s._id] = {
        count: linked.length, winners: winners.length, losers: losers.length,
        winRate: (winners.length/linked.length)*100, pnl,
        avgPnl: pnl/linked.length,
        avgWin: winners.length ? gw/winners.length : 0,
        avgLoss: losers.length ? gl/losers.length : 0,
        best: Math.max(...linked.map(t=>t.pnl)),
        worst: Math.min(...linked.map(t=>t.pnl)),
        pf: gl ? +(gw/gl).toFixed(2) : (winners.length?99:0),
        trades: sorted,
      };
    });
    return m;
  }, [setups, trades]);

  /* Summary across all setups */
  const summary = useMemo(() => {
    const active = setups.filter(s => statsMap[s._id]);
    const totalPnl = active.reduce((s,x)=>s+(statsMap[x._id]?.pnl??0),0);
    const avgWR = active.length ? active.reduce((s,x)=>s+(statsMap[x._id]?.winRate??0),0)/active.length : null;
    const totalTrades = active.reduce((s,x)=>s+(statsMap[x._id]?.count??0),0);
    return { totalPnl, avgWR, totalTrades };
  }, [setups, statsMap]);

  /* CRUD (all go through the shared store → server → other devices) */
  const add = async data => { const item = await addSetup(data); if (item?._id) setSelected(item._id); };
  const update = async (id, data) => { await updateSetup(id, data); };
  const del = async id => {
    try { await removeSetup(id); setPageErr(''); }
    catch (e) { console.error('Delete setup failed:', e); setPageErr(errMsg(e)); }
    setDelId(null);
  };

  const manualSync = async () => {
    setSyncing(true);
    try { await refresh(); }
    finally { setSyncing(false); }
  };

  const activeSetup = setups.find(s => s._id === selected);
  const activeStats = selected ? statsMap[selected] : null;
  const nameSet = (excludeId) => setups.filter(s => s._id !== excludeId).map(s => s.name.toLowerCase());
  const bannerErr = pageErr || error;

  const padX = isMobile ? 12 : 24;

  if (loading || tradesLoading) return <PlaybookLoader />;
  return (
  <div className="pb-reveal" style={{ minHeight:'100vh', background:C.bg, fontFamily:C.mono, color:C.text, display:'flex', flexDirection:'column', overflowX:'hidden' }}>
    <style>{REVEAL_CSS}</style>
      {/* ── Header ── */}
      <div className="pb-up" style={{ borderBottom:`1px solid ${C.border}`, padding:`${isMobile?14:18}px ${padX}px`, display:'flex', alignItems:'center', justifyContent:'space-between', gap:10 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0 }}>
          <BookMarked size={18} color={C.green} style={{ filter:`drop-shadow(0 0 4px ${C.green}99)`, flexShrink:0 }}/>
          <span style={{ fontSize:isMobile?15:17, fontWeight:800, color:C.green, textTransform:'uppercase', letterSpacing:'.14em', textShadow:'0 0 14px rgba(0,255,156,0.4)' }}>
            <b style={{ color:C.muted, marginRight:6 }}>//</b>Playbook
          </span>
        </div>
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <button
            type="button"
            onClick={manualSync}
            disabled={syncing}
            aria-busy={syncing}
            className={`pb-btn pb-sync${syncing ? ' is-syncing' : ''}`}
            title="Sync from server"
            style={{ padding: isMobile ? '8px 10px' : '8px 16px' }}
          >
            <i className="pb-sync-c tl" aria-hidden="true"/>
            <i className="pb-sync-c br" aria-hidden="true"/>
            <RefreshCw size={13}/> {syncing ? 'Syncing' : 'Sync'}
          </button>
          <button onClick={() => setModal('add')} className="pb-btn" style={{ ...PRIMARY, padding: isMobile ? '8px 10px' : '8px 16px' }}>
            <Plus size={14}/> {isMobile ? 'New' : 'New Setup'}
          </button>
        </div>
      </div>

      {/* ── Error banner ── */}
      {bannerErr && (
        <div className="pb-in" style={{ margin:`14px ${padX}px 0`, display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:C.redL, border:'1px solid rgba(255,59,92,.3)', borderRadius:3 }}>
          <AlertCircle size={14} color={C.red} style={{ flexShrink:0 }}/>
          <span style={{ flex:1, fontSize:12, color:C.red, lineHeight:1.5, minWidth:0, wordBreak:'break-word' }}>{bannerErr}</span>
          <button onClick={() => { setPageErr(''); refresh(); }} className="pb-btn" style={{ padding:'4px 12px', fontSize:10, background:'transparent', border:'1px solid rgba(255,59,92,.4)', color:C.red }}>Retry</button>
        </div>
      )}

      {/* ── Summary Stats ── */}
      <div className="pb-up" style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:isMobile?8:10, padding:`16px ${padX}px 0`, animationDelay:'40ms' }}>
        {[
          { label:'Avg Win Rate', value: summary.avgWR!=null ? `${summary.avgWR.toFixed(1)}%` : '—', color: summary.avgWR!=null ? (summary.avgWR>=50?C.green:C.red) : C.sub },
          { label:'Total P&L',    value: setups.some(s=>statsMap[s._id]) ? fmt(summary.totalPnl) : '—', color: summary.totalPnl>=0?C.green:C.red },
          { label:'Total Trades', value: summary.totalTrades||'—', color: C.text },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:4, boxShadow:'inset 0 2px 0 rgba(0,255,156,0.22)', padding:isMobile?'10px 10px':'12px 16px', minWidth:0 }}>
            <div style={{ fontSize:isMobile?8:9, color:C.sub, textTransform:'uppercase', letterSpacing:isMobile?'.06em':'.12em', marginBottom:5, whiteSpace:'nowrap' }}>{label}</div>
            <div style={{ fontSize:isMobile?14:20, fontWeight:800, color, whiteSpace:'nowrap', letterSpacing:'-0.04em', textShadow:glow(color) }}>{value}</div>
          </div>
        ))}
      </div>

      {/* ── Main content ── */}
      <div style={{
        display:'flex', flexDirection: isStacked ? 'column' : 'row', flex:1,
        overflow: isStacked ? 'visible' : 'hidden',
        padding:`16px ${padX}px`, gap: isMobile ? 12 : 16,
      }}>

        {/* Sidebar — strategy list (vertical on desktop, horizontal strip when stacked) */}
        <div className="pb-scroll" style={isStacked ? {
          display:'flex', flexDirection:'row', gap:6, overflowX:'auto', paddingBottom:4, flexShrink:0,
        } : {
          width:200, flexShrink:0, overflowY:'auto', display:'flex', flexDirection:'column', gap:4,
        }}>
          {setups.length === 0 ? (
            <div style={{ fontSize:12, color:C.sub, padding:'20px 0', textAlign:'center', width:'100%' }}>No setups yet</div>
          ) : setups.map(s => {
            const st = statsMap[s._id];
            const isActive = s._id === selected;
            return (
              <button key={s._id} onClick={() => setSelected(s._id)} style={{
                width: isStacked ? 'auto' : '100%',
                minWidth: isStacked ? 140 : undefined,
                flexShrink: 0,
                textAlign:'left', background: isActive ? C.accentL : 'transparent',
                border: `1px solid ${isActive ? C.accentB : isStacked ? C.border : 'transparent'}`,
                boxShadow: isActive ? 'inset 2px 0 0 #22d3ee' : 'none',
                borderRadius:3, padding:'10px 12px', cursor:'pointer', transition:'all .15s',
                fontFamily:C.mono,
              }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background='rgba(0,255,156,.05)'; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background='transparent'; }}
              >
                <div style={{ fontSize:12, fontWeight:700, color: isActive?C.accent:C.text, marginBottom:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.name}</div>
                {st ? (
                  <div style={{ display:'flex', gap:6 }}>
                    <span style={{ fontSize:10, color:st.winRate>=50?C.green:C.red, fontWeight:700 }}>{st.winRate.toFixed(0)}%</span>
                    <span style={{ fontSize:10, color:st.pnl>=0?C.green:C.red }}>{fmt(st.pnl)}</span>
                  </div>
                ) : (
                  <span style={{ fontSize:10, color:C.sub }}>No trades</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Detail panel */}
        <div className="pb-scroll" style={{ flex: isStacked ? 'none' : 1, overflowY: isStacked ? 'visible' : 'auto', minWidth:0 }}>
          {!activeSetup ? (
            <div style={{ textAlign:'center', padding:'60px 0', color:C.sub, fontSize:13 }}>
              {setups.length === 0 ? 'Create your first setup with “New Setup”' : 'Select a setup to view details'}
              <span style={{ display:'inline-block', width:'0.5em', height:'0.95em', background:C.green, marginLeft:6, verticalAlign:'-0.1em', boxShadow:`0 0 8px ${C.green}`, animation:'pb-blink 1s steps(1) infinite' }} />
            </div>
          ) : (
            <div className="pb-up" key={activeSetup._id}>

              {/* Setup header */}
              <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:16, gap:10 }}>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:isMobile?16:18, fontWeight:800, color:'#e8fff6', textTransform:'uppercase', letterSpacing:'.06em', wordBreak:'break-word' }}>{activeSetup.name}</div>
                  {activeSetup.description && <div style={{ fontSize:12, color:C.sub, marginTop:3 }}>{activeSetup.description}</div>}
                  <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginTop:8 }}>
                    {activeSetup.category && <span style={{ padding:'3px 9px', borderRadius:2, fontSize:10, fontWeight:700, background:C.accentL, color:C.accent, border:`1px solid ${C.accentB}` }}>{activeSetup.category}</span>}
                    {activeSetup.marketCondition && activeSetup.marketCondition !== 'Any' && <span style={{ padding:'3px 9px', borderRadius:2, fontSize:10, fontWeight:700, background:C.greenL, color:C.green, border:'1px solid rgba(0,255,156,.25)' }}>{activeSetup.marketCondition}</span>}
                    {activeSetup.timeframes?.map(tf => <span key={tf} style={{ padding:'3px 9px', borderRadius:2, fontSize:10, fontWeight:700, background:C.accentL, color:C.accent, border:`1px solid ${C.accentB}` }}>{tf}</span>)}
                    {activeSetup.tags?.map(t => <span key={t} style={{ padding:'3px 9px', borderRadius:2, fontSize:10, color:C.sub, border:`1px solid ${C.border}` }}>{t}</span>)}
                  </div>
                </div>
                <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                  <button onClick={() => setModal({ _id:activeSetup._id, name:activeSetup.name, description:activeSetup.description||'', rules:(activeSetup.rules||[]).join('\n'), tags:(activeSetup.tags||[]).join(', '), timeframes:activeSetup.timeframes||[], marketCondition:activeSetup.marketCondition||'Any', notes:activeSetup.notes||'', category:activeSetup.category||'' })}
                    aria-label="Edit setup"
                    style={{ width:30,height:30,borderRadius:3,border:`1px solid ${C.border}`,background:'transparent',color:C.sub,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all .15s' }}
                    onMouseEnter={e=>{e.currentTarget.style.background=C.accentL;e.currentTarget.style.color=C.accent;}}
                    onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color=C.sub;}}>
                    <Edit3 size={13}/>
                  </button>
                  <button onClick={() => setDelId(activeSetup._id)}
                    aria-label="Delete setup"
                    style={{ width:30,height:30,borderRadius:3,border:`1px solid ${C.border}`,background:'transparent',color:C.sub,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all .15s' }}
                    onMouseEnter={e=>{e.currentTarget.style.background=C.redL;e.currentTarget.style.color=C.red;}}
                    onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color=C.sub;}}>
                    <Trash2 size={13}/>
                  </button>
                </div>
              </div>

              {/* Stats row */}
              {activeStats ? (
                <>
                  <div style={{ display:'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap:8, marginBottom:12 }}>
                    {[
                      { label:'Win Rate', value:`${activeStats.winRate.toFixed(1)}%`, color: activeStats.winRate>=50?C.green:C.red },
                      { label:'Total P&L', value:fmt(activeStats.pnl), color:activeStats.pnl>=0?C.green:C.red },
                      { label:'Avg P&L', value:fmt(activeStats.avgPnl), color:activeStats.avgPnl>=0?C.green:C.red },
                      { label:'Profit Factor', value:activeStats.pf>=99?'∞':activeStats.pf, color:activeStats.pf>=1.5?C.green:activeStats.pf>=1?C.yellow:C.red },
                    ].map(({ label, value, color }) => (
                      <div key={label} style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:4, boxShadow:'inset 0 2px 0 rgba(0,255,156,0.22)', padding:'10px 12px', textAlign:'center', minWidth:0 }}>
                        <div style={{ fontSize:9, color:C.sub, textTransform:'uppercase', letterSpacing:'.1em', marginBottom:4 }}>{label}</div>
                        <div style={{ fontSize:14, fontWeight:800, color, textShadow:glow(color) }}>{value}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(3,1fr)', gap:8, marginBottom:16 }}>
                    {[
                      { label:'Trades', value:`${activeStats.count} (${activeStats.winners}W / ${activeStats.losers}L)`, color:C.text },
                      { label:'Best Trade', value:`+$${activeStats.best.toFixed(2)}`, color:C.green },
                      { label:'Worst Trade', value:`$${activeStats.worst.toFixed(2)}`, color:C.red },
                    ].map(({ label, value, color }, i) => (
                      <div key={label} style={{ gridColumn: isMobile && i === 0 ? 'span 2' : undefined, background:C.card, border:`1px solid ${C.border}`, borderRadius:4, boxShadow:'inset 0 2px 0 rgba(0,255,156,0.22)', padding:'10px 12px', textAlign:'center', minWidth:0 }}>
                        <div style={{ fontSize:9, color:C.sub, textTransform:'uppercase', letterSpacing:'.1em', marginBottom:4 }}>{label}</div>
                        <div style={{ fontSize:12, fontWeight:800, color, textShadow:glow(color) }}>{value}</div>
                      </div>
                    ))}
                  </div>

                  {/* AI Coach */}
                  <div style={{ marginBottom:16 }}>
                    <AICoach setup={activeSetup} stats={activeStats}/>
                  </div>

                  {/* Trades table */}
                  <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:4, overflow:'hidden', marginBottom:16 }}>
                    <div style={{ padding:'11px 14px', borderBottom:`1px solid ${C.border}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                      <span style={{ fontSize:11, fontWeight:700, color:C.green, textTransform:'uppercase', letterSpacing:'.12em' }}>
                        <b style={{ color:C.muted, marginRight:6 }}>//</b>Trades ({activeStats.count})
                      </span>
                    </div>
                    {/* sideways scroll on narrow screens; header + rows share one min-width */}
                    <div className="pb-scroll" style={{ overflowX:'auto' }}>
                      <div style={{ minWidth:520 }}>
                        {/* Table header */}
                        <div style={{ display:'grid', gridTemplateColumns:'1fr 80px 80px 90px 90px 80px', gap:4, padding:'8px 14px', borderBottom:`1px solid ${C.border}` }}>
                          {['Date','Symbol','Side','Entry','Exit','P&L'].map(h => (
                            <span key={h} style={{ fontSize:9, color:C.sub, textTransform:'uppercase', letterSpacing:'.1em' }}>{h}</span>
                          ))}
                        </div>
                        {/* Rows */}
                        <div className="pb-scroll" style={{ maxHeight:320, overflowY:'auto' }}>
                          {activeStats.trades.map((t, i) => (
                            <div key={t._id || t.id || i} className="pb-row" style={{ display:'grid', gridTemplateColumns:'1fr 80px 80px 90px 90px 80px', gap:4, padding:'9px 14px', borderBottom:`1px solid ${C.border}`, alignItems:'center' }}>
                              <span style={{ fontSize:11, color:C.soft }}>{dayjs(t.date).format('MMM D, YY')}</span>
                              <span style={{ fontSize:11, color:C.text, fontWeight:700 }}>{t.symbol||'—'}</span>
                              <span style={{ fontSize:11, color: t.side?.toLowerCase()==='long'?C.green:C.red }}>{t.side||'—'}</span>
                              <span style={{ fontSize:11, color:C.soft }}>{t.entryPrice!=null?`$${t.entryPrice}`:'—'}</span>
                              <span style={{ fontSize:11, color:C.soft }}>{t.exitPrice!=null?`$${t.exitPrice}`:'—'}</span>
                              <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                                {t.pnl > 0 ? <ArrowUpRight size={11} color={C.green}/> : t.pnl < 0 ? <ArrowDownRight size={11} color={C.red}/> : null}
                                <span style={{ fontSize:11, fontWeight:700, color:t.pnl>0?C.green:t.pnl<0?C.red:C.sub }}>{fmt(t.pnl)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ display:'flex', gap:10, padding:'14px 16px', background:C.card, border:`1px solid ${C.border}`, borderRadius:4, marginBottom:16 }}>
                  <AlertCircle size={15} color={C.sub} style={{ flexShrink:0 }}/>
                  <div>
                    <div style={{ fontSize:13, fontWeight:700, color:C.soft, marginBottom:3 }}>No trades linked yet</div>
                    <div style={{ fontSize:11, color:C.sub, lineHeight:1.5 }}>
                      Log trades in the <span style={{ color:C.accent }}>Trades</span> page with strategy name <span style={{ color:C.accent, fontWeight:700 }}>"{activeSetup.name}"</span> to see live stats here.
                    </div>
                  </div>
                </div>
              )}

              {/* Rules */}
              {activeSetup.rules?.length > 0 && (
                <div style={{ marginBottom:14 }}>
                  <div style={{ fontSize:10, fontWeight:700, color:C.sub, textTransform:'uppercase', letterSpacing:'.12em', marginBottom:8 }}>Entry Rules</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                    {activeSetup.rules.map((rule, i) => (
                      <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
                        <div style={{ width:20,height:20,borderRadius:2,background:C.accentL,border:`1px solid ${C.accentB}`,color:C.accent,fontSize:10,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0 }}>{i+1}</div>
                        <span style={{ fontSize:12, color:C.soft, lineHeight:1.6, minWidth:0, wordBreak:'break-word' }}>{rule}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {activeSetup.notes && (
                <div style={{ background:'rgba(251,191,36,.07)', border:'1px solid rgba(251,191,36,.22)', borderRadius:3, padding:'11px 14px' }}>
                  <div style={{ fontSize:9, fontWeight:700, textTransform:'uppercase', letterSpacing:'.12em', color:'rgba(251,191,36,.65)', marginBottom:4 }}>📌 Notes</div>
                  <div style={{ fontSize:12, color:C.soft, lineHeight:1.7, wordBreak:'break-word' }}>{activeSetup.notes}</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ── */}
      {modal === 'add' && (
        <Modal title="New Setup" existingNames={nameSet(null)} onClose={() => setModal(null)} onSave={add}/>
      )}
      {modal && modal !== 'add' && (
        <Modal title="Edit Setup" init={modal} existingNames={nameSet(modal._id)} onClose={() => setModal(null)} onSave={d => update(modal._id, d)}/>
      )}
      {delId && (
        <div onClick={e => e.target===e.currentTarget && setDelId(null)} style={{ position:'fixed',inset:0,zIndex:50,display:'flex',alignItems:'center',justifyContent:'center',background:'rgba(2,6,5,.88)',backdropFilter:'blur(8px)',padding:16 }}>
          <div className="pb-in" style={{ background:'#07100d',border:`1px solid ${C.border}`,borderRadius:4,padding:24,width:'100%',maxWidth:340,boxShadow:'0 24px 80px rgba(0,0,0,.7)',fontFamily:C.mono }}>
            <div style={{ width:38,height:38,borderRadius:3,background:C.redL,border:'1px solid rgba(255,59,92,.3)',display:'flex',alignItems:'center',justifyContent:'center',marginBottom:12 }}>
              <Trash2 size={16} color={C.red}/>
            </div>
            <p style={{ fontSize:14,fontWeight:700,color:C.text,marginBottom:6,textTransform:'uppercase',letterSpacing:'.08em' }}>Delete Setup?</p>
            <p style={{ fontSize:12,color:C.sub,marginBottom:18,lineHeight:1.6 }}>
              <span style={{ color:C.text,fontWeight:600 }}>"{setups.find(s=>s._id===delId)?.name}"</span> will be permanently removed. Trade history is unaffected.
            </p>
            <div style={{ display:'flex',gap:8 }}>
              <button onClick={() => setDelId(null)} className="pb-btn" style={{ flex:1,justifyContent:'center',...GHOST }}>Cancel</button>
              <button onClick={() => del(delId)} className="pb-btn" style={{ flex:1,justifyContent:'center',background:'rgba(255,59,92,.15)',border:'1px solid rgba(255,59,92,.4)',color:C.red }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}