import { useState, useEffect } from 'react';
import {
  User, Shield,
  Save, Check, X, ChevronRight,
  AlertTriangle,
  Plus, Minus, Target, Brain, Flame,
  Sparkles, AlertCircle, CheckCircle2, Circle,
  RefreshCw, Award, LogOut,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { useAuth } from '../context/AuthContext';

/* ── Theme tokens ── */
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";
const G    = '#00ff9c';
const R    = '#ff3b5c';
const CY   = '#22d3ee';

/* ── Inject fonts + styles ── */
if (typeof document !== 'undefined' && !document.getElementById('__ac_hx__')) {
  const s = document.createElement('style');
  s.id = '__ac_hx__';
  s.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&display=swap');

    @keyframes ac-up    { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
    @keyframes ac-spin  { to{transform:rotate(360deg)} }
    @keyframes ac-pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
    @keyframes ac-blink { 50%{opacity:0} }
    @keyframes ac-sweep { to{transform:translateY(calc(100vh + 160px))} }
    @keyframes ac-shine { 0%,70%{transform:translateX(-120%)} 100%{transform:translateX(120%)} }
    @keyframes ac-flow  { to{background-position:24px 0} }
    @keyframes ac-ring  { 0%,100%{box-shadow:0 0 0 0 rgba(0,255,156,.55)} 50%{box-shadow:0 0 0 5px rgba(0,255,156,0)} }
    @keyframes ac-g1 { 0%,90%,100%{opacity:0;transform:none} 91%{opacity:.9;transform:translate(-3px,0);clip-path:inset(8% 0 58% 0)} 94%{opacity:.9;transform:translate(3px,1px);clip-path:inset(62% 0 6% 0)} 97%{opacity:0} }
    @keyframes ac-g2 { 0%,91%,100%{opacity:0;transform:none} 92%{opacity:.9;transform:translate(3px,0);clip-path:inset(40% 0 30% 0)} 95%{opacity:.9;transform:translate(-3px,-1px);clip-path:inset(5% 0 70% 0)} 98%{opacity:0} }

    .ac-root {
      position:relative; min-height:100vh; color:#c9ffe9; overflow-x:hidden; overflow-x:clip;
      background:
        radial-gradient(900px 500px at 8% -8%,rgba(0,255,156,.09),transparent 60%),
        radial-gradient(700px 420px at 100% 0%,rgba(34,211,238,.07),transparent 60%),
        linear-gradient(rgba(0,255,156,.03) 1px,transparent 1px),
        linear-gradient(90deg,rgba(0,255,156,.03) 1px,transparent 1px),
        #04080a;
      background-size:auto,auto,40px 40px,40px 40px,auto;
    }
    .ac-root button, .ac-root input, .ac-root select, .ac-root textarea { font-family:'JetBrains Mono','Fira Code',Consolas,monospace; }
    .ac-root ::selection { background:#00ff9c; color:#04080a; }
    .ac-root button:focus-visible { outline:1px solid #22d3ee; outline-offset:2px; }
    .ac-root input::placeholder, .ac-root textarea::placeholder { color:#2b4a3f; }
    .ac-root textarea:focus, .ac-root select:focus { border-color:#22d3ee !important; }

    /* background fx */
    .ac-sweep { position:fixed; top:-160px; left:0; right:0; height:160px; pointer-events:none; z-index:0;
      background:linear-gradient(to bottom,transparent,rgba(0,255,156,.055),transparent); animation:ac-sweep 8s linear infinite; }
    .ac-scan { position:fixed; inset:0; pointer-events:none; z-index:40;
      background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.12) 3px); }

    .ac-up { animation: ac-up .4s cubic-bezier(.16,1,.3,1) both; }
    .ac-cur { display:inline-block; width:.5em; height:.95em; background:#00ff9c; margin-left:6px; vertical-align:-.1em;
      animation:ac-blink 1s steps(1) infinite; box-shadow:0 0 8px #00ff9c; }
    .ac-dot { width:6px; height:6px; border-radius:50%; background:#00ff9c; display:inline-block; animation:ac-ring 1.8s ease-in-out infinite; }

    /* glitch title */
    .ac-glitch { position:relative; display:inline-block; color:#e8fff6; text-shadow:0 0 14px rgba(0,255,156,.55); }
    .ac-glitch::before, .ac-glitch::after { content:attr(data-text); position:absolute; left:0; top:0; opacity:0; pointer-events:none; }
    .ac-glitch::before { color:#22d3ee; animation:ac-g1 6s infinite steps(1); }
    .ac-glitch::after  { color:#ff3b5c; animation:ac-g2 6s infinite steps(1); }

    /* HUD corners */
    .ac-c { position:absolute; width:10px; height:10px; border:0 solid #00ff9c; pointer-events:none; }
    .ac-c.tl { top:-1px; left:-1px; border-top-width:2px; border-left-width:2px; }
    .ac-c.tr { top:-1px; right:-1px; border-top-width:2px; border-right-width:2px; }
    .ac-c.bl { bottom:-1px; left:-1px; border-bottom-width:2px; border-left-width:2px; }
    .ac-c.br { bottom:-1px; right:-1px; border-bottom-width:2px; border-right-width:2px; }

    /* panels */
    .ac-card, .ac-nav {
      position:relative; background:linear-gradient(160deg,rgba(9,19,16,.92),rgba(5,9,9,.95));
      border:1px solid rgba(0,255,156,.13); border-radius:4px; box-sizing:border-box; min-width:0;
    }
    .ac-card { padding:20px; transition:border-color .2s, box-shadow .2s; }
    .ac-card:hover { border-color:rgba(0,255,156,.3); box-shadow:0 0 32px rgba(0,255,156,.07); }

    /* stat strip */
    .ac-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-top:18px; }
    .ac-stat { position:relative; overflow:hidden; padding:11px 14px 12px; border:1px solid rgba(0,255,156,.12);
      border-left:2px solid var(--kc); border-radius:3px; background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94)); }
    .ac-stat::after { content:''; position:absolute; inset:0; pointer-events:none;
      background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.05) 50%,transparent 60%);
      transform:translateX(-120%); animation:ac-shine 6s ease-in-out infinite; }

    /* sidebar */
    .ac-layout { display:flex; gap:18px; align-items:flex-start; }
    .ac-side { width:210px; flex-shrink:0; position:sticky; top:20px; }
    .ac-nav { padding:8px; }
    .ac-tabs { display:flex; flex-direction:column; gap:3px; }
    .ac-tab { width:100%; display:flex; align-items:center; gap:9px; padding:10px; border-radius:3px; cursor:pointer;
      border:1px solid transparent; background:transparent; color:#6fa892; text-align:left; font-size:11px; font-weight:600;
      text-transform:uppercase; letter-spacing:.07em; white-space:nowrap; transition:all .15s; }
    .ac-tab:hover { background:rgba(0,255,156,.06); color:#c9ffe9; transform:translateX(2px); }
    .ac-tab.on { background:linear-gradient(90deg,rgba(0,255,156,.18),rgba(0,255,156,.03)); border-color:rgba(0,255,156,.35);
      color:#00ff9c; box-shadow:inset 3px 0 0 #00ff9c, 0 0 16px rgba(0,255,156,.12); text-shadow:0 0 8px rgba(0,255,156,.6); }
    .ac-tab.out { color:#ff3b5c; }
    .ac-tab.out:hover { background:rgba(255,59,92,.1); color:#ff3b5c; }

    /* inputs */
    .ac-inp, .ac-select { width:100%; min-width:0; background:#050b09; border:1px solid rgba(0,255,156,.18); border-radius:3px;
      color:#e8fff6; font-size:12px; padding:9px 12px; outline:none; box-sizing:border-box; transition:border-color .15s, box-shadow .15s; }
    .ac-inp:focus { border-color:#22d3ee; box-shadow:0 0 0 3px rgba(34,211,238,.12); }
    .ac-field:focus-within { box-shadow:0 0 0 3px rgba(34,211,238,.12); }

    .ac-scroll::-webkit-scrollbar { width:3px; }
    .ac-scroll::-webkit-scrollbar-thumb { background:#2b4a3f; border-radius:99px; }

    /* buttons */
    .ac-btn, .ac-logout-btn { position:relative; overflow:hidden; display:inline-flex; align-items:center; gap:6px; padding:9px 16px;
      border-radius:3px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; cursor:pointer;
      border:1px solid transparent; transition:all .15s; white-space:nowrap; }
    .ac-btn::after, .ac-logout-btn::after { content:''; position:absolute; inset:0; pointer-events:none;
      background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.18) 50%,transparent 70%); transform:translateX(-120%); }
    .ac-btn:hover:not(:disabled), .ac-logout-btn:hover { transform:translateY(-1px); filter:brightness(1.15); box-shadow:0 0 18px rgba(0,255,156,.22); }
    .ac-btn:hover:not(:disabled)::after, .ac-logout-btn:hover::after { transform:translateX(120%); transition:transform .6s ease; }
    .ac-btn:disabled { cursor:not-allowed; }
    .ac-logout-btn { background:rgba(255,59,92,.08); border-color:rgba(255,59,92,.35); color:#ff3b5c; }
    .ac-logout-btn:hover { background:rgba(255,59,92,.18); box-shadow:0 0 18px rgba(255,59,92,.3); }

    .ac-row { border:1px solid transparent; border-radius:3px; transition:all .15s; }
    .ac-row:hover { background:rgba(0,255,156,.05); border-color:rgba(0,255,156,.18); }
    .ac-habit-check { transition:all .15s; }
    .ac-habit-check:hover { transform:scale(1.15); filter:drop-shadow(0 0 6px #00ff9c); }

    /* segmented progress meter */
    .ac-meter { position:relative; }
    .ac-meter::after { content:''; position:absolute; inset:0; pointer-events:none;
      background:repeating-linear-gradient(90deg,transparent 0,transparent 8px,#04080a 8px,#04080a 10px); }
    .ac-fill { box-shadow:0 0 10px currentColor; background-image:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);
      background-size:24px 100%; animation:ac-flow 1.2s linear infinite; }

    /* grids */
    .ac-grid2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
    .ac-goalform { display:grid; grid-template-columns:2fr 1fr 80px 110px; gap:8px; margin-bottom:10px; }

    /* modals */
    .ac-overlay { position:fixed; inset:0; z-index:100; display:flex; align-items:center; justify-content:center;
      background:rgba(2,6,5,.88); backdrop-filter:blur(8px); padding:16px; }
    .ac-modal { position:relative; background:#07100d; border:1px solid rgba(0,255,156,.22); border-radius:4px; width:100%;
      padding:24px; box-sizing:border-box; max-height:90vh; overflow-y:auto;
      box-shadow:0 32px 96px rgba(0,0,0,.8), 0 0 40px rgba(0,255,156,.1); animation:ac-up .3s cubic-bezier(.16,1,.3,1) both; }

    @media (max-width:900px) {
      .ac-layout { flex-direction:column; align-items:stretch; }
      .ac-side { width:100%; position:static; }
      .ac-tabs { flex-direction:row; overflow-x:auto; }
      .ac-tab { width:auto; flex-shrink:0; }
      .ac-nav-extra { display:none; }
      .ac-stats { grid-template-columns:repeat(2,minmax(0,1fr)); }
    }
    @media (max-width:640px) {
      .ac-page { padding:18px 12px 40px !important; }
      .ac-card { padding:14px; }
      .ac-grid2, .ac-goalform { grid-template-columns:minmax(0,1fr); }
    }
    @media (prefers-reduced-motion:reduce) { .ac-root *, .ac-root *::before, .ac-root *::after { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

/* ── Constants ── */
const TABS = [
  { id: 'profile',  label: 'Profile',      icon: User        },
  { id: 'goals',    label: 'Goals',         icon: Target      },
  { id: 'habits',   label: 'Daily Habits',  icon: Flame       },
  { id: 'mindset',  label: 'Mindset',       icon: Brain       },
  { id: 'mistakes', label: 'Mistakes',      icon: AlertCircle },
  { id: 'risk',     label: 'Risk Rules',    icon: Shield      },
];

const AVATAR_COLORS = ['#00ff9c','#22d3ee','#a78bfa','#ec4899','#fbbf24','#ff3b5c','#3b82f6','#84cc16'];
const TIMEZONES     = ['America/New_York','America/Chicago','America/Denver','America/Los_Angeles','Europe/London','Europe/Berlin','Asia/Tokyo','Asia/Kolkata','Australia/Sydney'];
const BROKERS       = ['TD Ameritrade','Interactive Brokers','Webull','Robinhood','E*TRADE','Fidelity','Schwab','TradeStation','Other'];

const DEFAULT_HABITS = [
  { id:'h1', label:'Reviewed trading plan',        done:false },
  { id:'h2', label:'Checked economic calendar',    done:false },
  { id:'h3', label:'Defined max loss for the day', done:false },
  { id:'h4', label:'No revenge trading promise',   done:false },
  { id:'h5', label:'Journal entry written',        done:false },
  { id:'h6', label:'Closed all positions at EOD',  done:false },
];

const MOOD_OPTIONS = [
  { value:'focused',    label:'Focused',    emoji:'🎯', color:'#22d3ee' },
  { value:'confident',  label:'Confident',  emoji:'💪', color:'#00ff9c' },
  { value:'anxious',    label:'Anxious',    emoji:'😰', color:'#fbbf24' },
  { value:'frustrated', label:'Frustrated', emoji:'😤', color:'#ff3b5c' },
  { value:'neutral',    label:'Neutral',    emoji:'😐', color:'#6fa892' },
  { value:'greedy',     label:'Greedy',     emoji:'🤑', color:'#ec4899' },
];

const COMMON_MISTAKES = [
  'Moving stop loss','Overtrading','Revenge trading','FOMO entry',
  'Skipping entry rules','Oversizing position','Early exit','Late entry',
  'Trading news blindly','Not journaling',
];

/* ── Reusable UI ── */
const Corners = () => (
  <>
    <i className="ac-c tl"/><i className="ac-c tr"/><i className="ac-c bl"/><i className="ac-c br"/>
  </>
);

const Stat = ({ label, value, color }) => (
  <div className="ac-stat" style={{ '--kc': color }}>
    <div style={{ fontSize:9, color:'#4b7a69', textTransform:'uppercase', letterSpacing:'.12em', fontWeight:700, marginBottom:6 }}>
      <span style={{ color, marginRight:5 }}>&gt;</span>{label}
    </div>
    <div style={{ fontSize:18, fontWeight:800, color, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', textShadow:`0 0 16px ${color}77` }}>{value}</div>
  </div>
);

/* isolated so the page doesn't re-render every second */
const Clock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span style={{ color:G, fontWeight:800, fontVariantNumeric:'tabular-nums' }}>{now.toLocaleTimeString('en-GB')}</span>;
};

const Field = ({ label, children }) => (
  <div>
    <label style={{ display:'block', fontSize:10, textTransform:'uppercase', letterSpacing:'.1em', color:'#4b7a69', fontWeight:700, marginBottom:6, fontFamily:MONO }}>{label}</label>
    {children}
  </div>
);

const Input = ({ label, value, onChange, type='text', prefix, suffix, disabled, placeholder }) => (
  <Field label={label}>
    <div className="ac-field" style={{ display:'flex', alignItems:'center', background:'#050b09', border:'1px solid rgba(0,255,156,.18)', borderRadius:3, padding:'9px 13px', gap:8, transition:'border-color .15s' }}
      onFocusCapture={e => e.currentTarget.style.borderColor=CY}
      onBlurCapture={e  => e.currentTarget.style.borderColor='rgba(0,255,156,.18)'}
    >
      {prefix && <span style={{ color:'#4b7a69', fontSize:13 }}>{prefix}</span>}
      <input type={type} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} placeholder={placeholder}
        style={{ flex:1, minWidth:0, background:'transparent', color:'#e8fff6', fontFamily:MONO, fontSize:12, outline:'none', border:'none' }}
      />
      {suffix && <span style={{ color:'#4b7a69', fontSize:12 }}>{suffix}</span>}
    </div>
  </Field>
);

const Select = ({ label, value, onChange, options }) => (
  <Field label={label}>
    <select className="ac-select" value={value} onChange={e=>onChange(e.target.value)}
    >
      {options.map(o => <option key={o} value={o} style={{background:'#050b09'}}>{o}</option>)}
    </select>
  </Field>
);

const Card = ({ children, style }) => (
  <div className="ac-card" style={style}><Corners/>{children}</div>
);

const CardTitle = ({ icon:Icon, title, subtitle, action }) => (
  <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12, marginBottom:18, paddingBottom:14, borderBottom:'1px dashed rgba(0,255,156,.18)' }}>
    <div style={{ display:'flex', alignItems:'flex-start', gap:12 }}>
      <div style={{ width:34, height:34, borderRadius:3, background:'rgba(0,255,156,.12)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        <Icon size={15} color="#00ff9c"/>
      </div>
      <div>
        <div style={{ fontSize:13, fontWeight:800, color:G, textTransform:'uppercase', letterSpacing:'.12em', textShadow:'0 0 12px rgba(0,255,156,.4)' }}><b style={{ color:'#2b4a3f', marginRight:6 }}>//</b>{title}</div>
        {subtitle && <div style={{ fontFamily:MONO, fontSize:11, color:'#4b7a69', marginTop:2 }}>{subtitle}</div>}
      </div>
    </div>
    {action}
  </div>
);

/* ── Logout Confirm Modal ── */
const LogoutModal = ({ onConfirm, onCancel }) => (
  <div className="ac-overlay" onClick={e => e.target === e.currentTarget && onCancel()}>
    <div className="ac-modal" style={{ maxWidth:360 }}>
      <Corners/>
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
        <div style={{ width:40, height:40, borderRadius:3, background:'rgba(255,59,92,.12)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
          <LogOut size={18} color="#ff3b5c"/>
        </div>
        <div>
          <div style={{ fontFamily:MONO, fontSize:15, fontWeight:700, color:'#e8fff6' }}>SIGN_OUT?</div>
          <div style={{ fontFamily:MONO, fontSize:12, color:'#4b7a69', marginTop:2 }}>You'll be returned to the login screen.</div>
        </div>
      </div>
      <div style={{ display:'flex', gap:10 }}>
        <button onClick={onCancel} className="ac-btn" style={{ flex:1, justifyContent:'center', background:'rgba(0,255,156,.12)', color:'#6fa892' }}>Cancel</button>
        <button onClick={onConfirm} className="ac-btn" style={{ flex:1, justifyContent:'center', background:'rgba(255,59,92,.15)', border:'1px solid rgba(255,59,92,.25)', color:'#ff3b5c' }}>
          <LogOut size={13}/> Sign out
        </button>
      </div>
    </div>
  </div>
);

/* ── AI Coach Modal ── */
const AICoachModal = ({ account, draft, onClose }) => {
  const [text,    setText]    = useState('');
  const [loading, setLoading] = useState(false);
  const [err,     setErr]     = useState('');

  const run = async () => {
    setLoading(true); setText(''); setErr('');
    const tradePnl = (account.transactions||[]).filter(t=>t.type==='trade_pnl').reduce((s,t)=>s+t.amount,0);
    const pnlPct   = account.currentBalance > 0 ? ((tradePnl / account.currentBalance) * 100).toFixed(1) : '0.0';
    const prompt = `You are a professional trading performance coach. Analyze this trader's profile and give specific, actionable coaching.

Account: Current $${account.currentBalance} | Trade P&L ${tradePnl >= 0 ? '+' : ''}$${tradePnl.toFixed(2)} (${pnlPct}% return)
Risk per trade: ${draft.riskPerTrade}% | Max daily loss: ${draft.maxDailyLoss}% | Profit target: ${draft.targetProfit}%
Transactions: ${(account.transactions||[]).length} total
Broker: ${draft.broker || 'Unknown'} | Account type: ${draft.accountType || 'Unknown'}

Give exactly 4 coaching points numbered 1-4:
1. One specific thing they're doing right (or a foundation to build on)
2. Their most critical risk management improvement
3. A specific habit or process improvement
4. A mindset coaching point

Format each: **[Category]**: coaching advice. Be direct, personal, reference their specific numbers. Under 200 words total.`;

    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:1000, messages:[{role:'user',content:prompt}] }),
      });
      const d = await res.json();
      setText(d.content?.map(b=>b.text||'').join('') || 'No response.');
    } catch { setErr('Network error. Check connection.'); }
    setLoading(false);
  };

  return (
    <div onClick={e=>e.target===e.currentTarget&&onClose()} className="ac-overlay">
      <div className="ac-modal" style={{ maxWidth:520 }}>
        <Corners/>
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:18 }}>
          <div style={{ display:'flex',alignItems:'center',gap:10 }}>
            <div style={{ width:36,height:36,borderRadius:3,background:'rgba(34,211,238,.15)',display:'flex',alignItems:'center',justifyContent:'center' }}>
              <Sparkles size={16} color="#22d3ee"/>
            </div>
            <div>
              <div style={{ fontFamily:MONO,fontSize:15,fontWeight:700,color:'#e8fff6' }}>AI_PERFORMANCE_COACH</div>
              <div style={{ fontFamily:MONO,fontSize:11,color:'#4b7a69' }}>Personalized analysis based on your account</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background:'none',border:'none',color:'#4b7a69',cursor:'pointer' }}><X size={15}/></button>
        </div>
        {!text && !loading && (
          <div style={{ textAlign:'center',padding:'24px 0' }}>
            <div style={{ fontSize:32,marginBottom:12 }}>🧠</div>
            <p style={{ fontFamily:MONO,fontSize:13,color:'#6fa892',marginBottom:20,lineHeight:1.6 }}>
              Get a personalized coaching session based on your actual account data, risk settings, and transaction history.
            </p>
            <button onClick={run} className="ac-btn" style={{ background:'rgba(34,211,238,.15)',border:'1px solid rgba(34,211,238,.35)',color:'#22d3ee',padding:'10px 24px',fontSize:12 }}>
              <Sparkles size={13}/> Start My Coaching Session
            </button>
          </div>
        )}
        {loading && (
          <div style={{ textAlign:'center',padding:'32px 0' }}>
            <div style={{ display:'flex',flexDirection:'column',alignItems:'center',gap:12 }}>
              <div style={{ width:32,height:32,borderRadius:'50%',border:'2px solid rgba(0,255,156,.18)',borderTopColor:'#22d3ee',animation:'ac-spin .8s linear infinite' }}/>
              <p style={{ fontFamily:MONO,fontSize:12,color:'#4b7a69',animation:'ac-pulse 1.5s infinite' }}>Analyzing your trading profile…</p>
            </div>
          </div>
        )}
        {err && <p style={{ fontFamily:MONO,fontSize:12,color:'#ff3b5c',textAlign:'center' }}>{err}</p>}
        {text && (
          <div style={{ background:'rgba(34,211,238,.06)',border:'1px solid rgba(34,211,238,.15)',borderRadius:3,padding:16 }}>
            <div style={{ fontFamily:MONO,fontSize:13,color:'#9fe8cc',lineHeight:1.9,whiteSpace:'pre-wrap' }}>
              {text.split(/\*\*(.+?)\*\*/g).map((p,i) =>
                i%2===1 ? <strong key={i} style={{color:'#22d3ee',fontWeight:700}}>{p}</strong> : p
              )}
            </div>
            <button onClick={run} style={{ marginTop:14,background:'none',border:'none',color:'#4b7a69',cursor:'pointer',fontSize:11,fontFamily:MONO,display:'flex',alignItems:'center',gap:5 }}>
              <RefreshCw size={11}/> Re-analyze
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════ */
export default function AccountCenter() {
  const { account, updateAccount } = useAccount();
  const { user, logout } = useAuth();

  const [tab,         setTab]        = useState('profile');
  const [saved,       setSaved]      = useState(false);
  const [aiModal,     setAiModal]    = useState(false);
  const [logoutModal, setLogoutModal]= useState(false);

  const [draft, setDraft] = useState({
    ...account,
    name:        account.name        || user?.name  || 'Sathwik Reddy',
    email:       account.email       || user?.email || '',
    initials:    account.initials    || 'SR',
    avatarColor: account.avatarColor || G,
  });

  const set = (k, v) => setDraft(p => ({ ...p, [k]: v }));

  /* ── Goals ── */
  const [goals, setGoals] = useState([
    { id:'g1', label:'Monthly P&L Target', target:2000, current:0, unit:'$', period:'monthly' },
    { id:'g2', label:'Win Rate Target',     target:60,   current:0, unit:'%', period:'monthly' },
    { id:'g3', label:'Max Drawdown Limit',  target:5,    current:0, unit:'%', period:'weekly'  },
    { id:'g4', label:'Trades Per Week',     target:20,   current:0, unit:'',  period:'weekly'  },
  ]);
  const [newGoal, setNewGoal] = useState({ label:'', target:'', unit:'$', period:'monthly' });

  /* ── Habits ── */
  const [habits,      setHabits]      = useState(DEFAULT_HABITS);
  const [customHabit, setCustomHabit] = useState('');

  /* ── Mindset ── */
  const [moodLog,   setMoodLog]   = useState([]);
  const [todayMood, setTodayMood] = useState(null);
  const [moodNote,  setMoodNote]  = useState('');

  /* ── Mistakes ── */
  const [mistakes,    setMistakes]  = useState(COMMON_MISTAKES.slice(0,6).map((m,i)=>({ id:`m${i}`, label:m, count:0 })));
  const [newMistake,  setNewMistake]= useState('');

  /* ── Handlers ── */
  const handleSave = async () => {
    await updateAccount(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleLogout = async () => { await logout(); };

  const habitsCompleted = habits.filter(h => h.done).length;

  const logMood = () => {
    if (!todayMood) return;
    setMoodLog(p => [{ mood:todayMood, note:moodNote, date:new Date().toISOString() }, ...p.slice(0,29)]);
    setTodayMood(null); setMoodNote('');
  };

  const topMistakes = [...mistakes].sort((a,b) => b.count - a.count).slice(0,3);
  const mistakeHits = mistakes.reduce((s,m) => s + m.count, 0);
  const balance     = Number(account.currentBalance) || 0;
  const habitsPct   = habits.length ? Math.round((habitsCompleted / habits.length) * 100) : 0;
  const handle      = (user?.name || draft.name || 'trader').trim().toLowerCase().replace(/\s+/g,'_');

  /* ════════════════════════════════
     RENDER
  ════════════════════════════════ */
  return (
    <div className="ac-root" style={{ fontFamily:MONO }}>
      <div className="ac-sweep" aria-hidden="true"/>
      <div className="ac-scan" aria-hidden="true"/>

      <div className="ac-page" style={{ position:'relative',zIndex:1,maxWidth:1180,margin:'0 auto',padding:'28px 24px 60px' }}>

        {/* ── Header ── */}
        <div className="ac-up" style={{ marginBottom:20 }}>
          <div style={{ display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:8,fontSize:10.5,color:'#4b7a69',marginBottom:10 }}>
            <span style={{ wordBreak:'break-all' }}><span style={{ color:G }}>{handle}@journal</span>:<span style={{ color:CY }}>~</span>$ ./account --configure</span>
            <span style={{ display:'inline-flex',alignItems:'center',gap:8 }}><i className="ac-dot"/>SESSION ACTIVE · <Clock/></span>
          </div>
          <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:14 }}>
            <div style={{ minWidth:0 }}>
              <h1 className="ac-glitch" data-text="ACCOUNT_CENTER" style={{ fontSize:'clamp(20px, 5.5vw, 30px)',fontWeight:800,margin:0,letterSpacing:'.08em' }}>ACCOUNT_CENTER</h1>
              <span className="ac-cur" style={{ height:24,width:11 }}/>
              <p style={{ fontSize:11,color:'#4b7a69',marginTop:8,marginBottom:0,wordBreak:'break-word' }}>
                &gt; signed in as <span style={{ color:G }}>{user?.name || draft.name || 'Trader'}</span>
                {user?.email && <span> // {user.email}</span>}
              </p>
            </div>
            <div style={{ display:'flex',gap:10,flexWrap:'wrap' }}>
              <button onClick={() => setAiModal(true)} className="ac-btn" style={{ background:'rgba(34,211,238,.1)',border:'1px solid rgba(34,211,238,.4)',color:CY }}>
                <Sparkles size={13}/> AI Coach
              </button>
              <button onClick={handleSave} className="ac-btn" style={{ background:saved?'rgba(0,255,156,.12)':G,border:`1px solid ${G}`,color:saved?G:'#04080a',boxShadow:'0 0 18px rgba(0,255,156,.3)' }}>
                {saved ? <><Check size={13}/>Saved!</> : <><Save size={13}/>Save Changes</>}
              </button>
              <button onClick={() => setLogoutModal(true)} className="ac-logout-btn">
                <LogOut size={13}/> Sign out
              </button>
            </div>
          </div>
          <div className="ac-stats">
            <Stat label="Balance"       value={`$${balance.toLocaleString('en-US',{ minimumFractionDigits:2, maximumFractionDigits:2 })}`} color={balance < 0 ? R : G}/>
            <Stat label="Habits_Today"  value={`${habitsCompleted}/${habits.length} · ${habitsPct}%`} color={CY}/>
            <Stat label="Mistake_Hits"  value={mistakeHits} color={mistakeHits ? R : G}/>
            <Stat label="Risk_Per_Trade" value={`${draft.riskPerTrade||0}%`} color="#a78bfa"/>
          </div>
        </div>

        <div className="ac-layout">

          {/* ── Sidebar ── */}
          <div className="ac-side">
            <nav className="ac-nav">
              <Corners/>
              <div className="ac-nav-extra" style={{ fontSize:9,color:'#4b7a69',letterSpacing:'.14em',padding:'4px 10px 10px' }}>// MODULES</div>
              <div className="ac-tabs ac-scroll">
                {TABS.map(({ id, label, icon:Icon }, i) => (
                  <button key={id} onClick={() => setTab(id)} className={`ac-tab${tab===id ? ' on' : ''}`}>
                    <span style={{ fontSize:9,opacity:.5 }}>{String(i+1).padStart(2,'0')}</span>
                    <Icon size={14}/>{label}
                    {id==='habits' && habitsCompleted>0 && (
                      <span style={{ marginLeft:'auto',background:G,color:'#04080a',borderRadius:2,fontSize:9,fontWeight:800,padding:'1px 5px',textShadow:'none' }}>
                        {habitsCompleted}/{habits.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="ac-nav-extra" style={{ borderTop:'1px solid rgba(0,255,156,.12)', marginTop:8, paddingTop:8 }}>
                <button onClick={() => setLogoutModal(true)} className="ac-tab out">
                  <LogOut size={14}/> Sign out
                </button>
              </div>
            </nav>
          </div>

          {/* ── Content ── */}
          <div key={tab} className="ac-up ac-scroll" style={{ flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:14 }}>

            {/* ══ PROFILE ══ */}
            {tab === 'profile' && (
              <Card>
                <CardTitle icon={User} title="Profile Information" subtitle="Your personal trading identity"/>
                <div style={{ display:'flex',alignItems:'center',gap:20,marginBottom:24,paddingBottom:20,borderBottom:'1px solid rgba(0,255,156,.12)' }}>
                  <div style={{ width:72,height:72,borderRadius:3,background:draft.avatarColor||'#00ff9c',display:'flex',alignItems:'center',justifyContent:'center',fontSize:24,fontWeight:800,color:'#04080a',boxShadow:`0 0 24px ${draft.avatarColor||G}77`,flexShrink:0,fontFamily:MONO }}>
                    {draft.initials || draft.name?.[0]?.toUpperCase() || 'T'}
                  </div>
                  <div>
                    <div style={{ fontFamily:MONO,fontSize:16,fontWeight:700,color:'#e8fff6',marginBottom:2 }}>{draft.name}</div>
                    <div style={{ fontFamily:MONO,fontSize:11,color:'#4b7a69',marginBottom:10 }}>{draft.email}</div>
                    <div style={{ display:'flex',gap:6,flexWrap:'wrap' }}>
                      {AVATAR_COLORS.map(c => (
                        <button key={c} onClick={() => set('avatarColor', c)} style={{
                          width:22,height:22,borderRadius:2,boxShadow:`0 0 8px ${c}66`,background:c,border:'none',cursor:'pointer',
                          outline:draft.avatarColor===c?`2px solid ${c}`:'none',
                          outlineOffset:2,transform:draft.avatarColor===c?'scale(1.2)':'scale(1)',transition:'all .15s',
                        }}/>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="ac-grid2">
                  <Input label="Display Name"  value={draft.name}     onChange={v=>set('name',v)}    placeholder="Your name"/>
                  <Input label="Initials"       value={draft.initials} onChange={v=>set('initials',v.toUpperCase().slice(0,2))} placeholder="SR"/>
                  <div style={{ gridColumn:'1/-1' }}>
                    <Input label="Email Address" value={draft.email} onChange={v=>set('email',v)} type="email" placeholder="you@example.com"/>
                  </div>
                  <Input label="Account Type" value={draft.accountType||''} onChange={v=>set('accountType',v)} placeholder="Live / Paper"/>
                  <Select label="Timezone" value={draft.timezone||'Asia/Kolkata'} onChange={v=>set('timezone',v)} options={TIMEZONES}/>
                </div>
                <div style={{ marginTop:20,paddingTop:16,borderTop:'1px solid rgba(0,255,156,.12)' }}>
                  <p style={{ fontFamily:MONO,fontSize:10,fontWeight:700,color:'#4b7a69',textTransform:'uppercase',letterSpacing:'.1em',marginBottom:12 }}>Authenticated Account</p>
                  <div className="ac-grid2" style={{ gap:10 }}>
                    {[
                      { label:'Name',        value: user?.name  || '—' },
                      { label:'Email',        value: user?.email || '—' },
                      { label:'Role',         value: user?.role  || '—' },
                      { label:'Member since', value: user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US',{month:'short',year:'numeric'}) : '—' },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ background:'#050b09',border:'1px solid rgba(0,255,156,.18)',borderRadius:3,padding:'10px 12px' }}>
                        <div style={{ fontFamily:MONO,fontSize:9,color:'#4b7a69',textTransform:'uppercase',letterSpacing:'.08em',marginBottom:4 }}>{label}</div>
                        <div style={{ fontFamily:MONO,fontSize:12,color:'#c9ffe9',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            {/* ══ GOALS ══ */}
            {tab === 'goals' && (
              <Card>
                <CardTitle icon={Target} title="Trading Goals" subtitle="Set targets and track progress"/>
                <div style={{ display:'flex',flexDirection:'column',gap:14,marginBottom:20 }}>
                  {goals.map(g => {
                    const pct   = Math.min((g.current / g.target) * 100, 100);
                    const color = pct>=100?'#00ff9c':pct>=60?CY:pct>=30?'#fbbf24':'#ff3b5c';
                    return (
                      <div key={g.id} style={{ background:'#050b09',border:'1px solid rgba(0,255,156,.18)',borderRadius:3,padding:14 }}>
                        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10 }}>
                          <div>
                            <div style={{ fontFamily:MONO,fontSize:13,fontWeight:600,color:'#c9ffe9' }}>{g.label}</div>
                            <div style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69',marginTop:2,textTransform:'uppercase',letterSpacing:'.06em' }}>{g.period}</div>
                          </div>
                          <div style={{ textAlign:'right' }}>
                            <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                              <input type="number" value={g.current} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,current:parseFloat(e.target.value)||0}:x))}
                                style={{ width:72,background:'transparent',border:'none',color,fontFamily:MONO,fontSize:15,fontWeight:800,outline:'none',textAlign:'right' }}/>
                              <span style={{ fontFamily:MONO,fontSize:12,color:'#4b7a69' }}>/ {g.target}{g.unit}</span>
                            </div>
                            <div style={{ fontFamily:MONO,fontSize:10,color,marginTop:2,fontWeight:700 }}>{pct.toFixed(0)}%</div>
                          </div>
                        </div>
                        <div className="ac-meter" style={{ height:8,background:'rgba(0,255,156,.1)',overflow:'hidden' }}>
                          <div className="ac-fill" style={{ color,height:'100%',width:`${pct}%`,backgroundColor:color,borderRadius:3,transition:'width .6s cubic-bezier(.16,1,.3,1)' }}/>
                        </div>
                        {pct >= 100 && (
                          <div style={{ display:'flex',alignItems:'center',gap:6,marginTop:8 }}>
                            <Award size={12} color="#00ff9c"/>
                            <span style={{ fontFamily:MONO,fontSize:11,color:'#00ff9c',fontWeight:700 }}>Goal achieved!</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ background:'rgba(0,255,156,.06)',border:'1px solid rgba(0,255,156,.15)',borderRadius:3,padding:14 }}>
                  <p style={{ fontFamily:MONO,fontSize:11,fontWeight:700,color:'#00ff9c',textTransform:'uppercase',letterSpacing:'.08em',marginBottom:10 }}>Add New Goal</p>
                  <div className="ac-goalform">
                    <input value={newGoal.label}  onChange={e=>setNewGoal(p=>({...p,label:e.target.value}))}  placeholder="Goal name" className="ac-inp"/>
                    <input type="number" value={newGoal.target} onChange={e=>setNewGoal(p=>({...p,target:e.target.value}))} placeholder="Target" className="ac-inp"/>
                    <input value={newGoal.unit}   onChange={e=>setNewGoal(p=>({...p,unit:e.target.value}))}   placeholder="Unit"    className="ac-inp"/>
                    <select value={newGoal.period} onChange={e=>setNewGoal(p=>({...p,period:e.target.value}))} className="ac-select">
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                  <button onClick={()=>{
                    if (!newGoal.label || !newGoal.target) return;
                    setGoals(p=>[...p,{ id:`g${Date.now()}`,label:newGoal.label,target:parseFloat(newGoal.target),current:0,unit:newGoal.unit,period:newGoal.period }]);
                    setNewGoal({label:'',target:'',unit:'$',period:'monthly'});
                  }} className="ac-btn" style={{ background:'rgba(0,255,156,.15)',border:'1px solid rgba(0,255,156,.25)',color:'#00ff9c',fontSize:11 }}>
                    <Plus size={12}/> Add Goal
                  </button>
                </div>
              </Card>
            )}

            {/* ══ HABITS ══ */}
            {tab === 'habits' && (
              <Card>
                <CardTitle icon={Flame} title="Daily Trading Habits" subtitle="Your pre/post market routine checklist"
                  action={
                    <div style={{ display:'flex',alignItems:'center',gap:8,background:habitsCompleted===habits.length&&habits.length>0?'rgba(0,255,156,.1)':'rgba(0,255,156,.1)',border:`1px solid ${habitsCompleted===habits.length&&habits.length>0?'rgba(0,255,156,.25)':'rgba(0,255,156,.25)'}`,borderRadius:3,padding:'4px 12px' }}>
                      <Flame size={11} color={habitsCompleted===habits.length&&habits.length>0?'#00ff9c':'#00ff9c'}/>
                      <span style={{ fontFamily:MONO,fontSize:11,fontWeight:700,color:habitsCompleted===habits.length&&habits.length>0?'#00ff9c':'#00ff9c' }}>{habitsCompleted}/{habits.length}</span>
                    </div>
                  }
                />
                <div style={{ marginBottom:20 }}>
                  <div className="ac-meter" style={{ height:8,background:'rgba(0,255,156,.1)',overflow:'hidden',marginBottom:6 }}>
                    <div className="ac-fill" style={{ color:G,height:'100%',width:`${habits.length?habitsCompleted/habits.length*100:0}%`,backgroundColor:G,borderRadius:3,transition:'width .4s' }}/>
                  </div>
                  <p style={{ fontFamily:MONO,fontSize:11,color:'#4b7a69' }}>
                    {habitsCompleted===habits.length&&habits.length>0 ? '🎉 Full routine complete! Great discipline.' : `${habits.length-habitsCompleted} habits remaining today`}
                  </p>
                </div>
                <div style={{ display:'flex',flexDirection:'column',gap:6,marginBottom:20 }}>
                  {habits.map(h => (
                    <div key={h.id} className="ac-row" style={{ display:'flex',alignItems:'center',gap:12,padding:'10px 10px',cursor:'pointer' }}
                      onClick={() => setHabits(p=>p.map(x=>x.id===h.id?{...x,done:!x.done}:x))}>
                      <button className="ac-habit-check" style={{ background:'none',border:'none',cursor:'pointer',color:h.done?'#00ff9c':'#2b4a3f',flexShrink:0 }}>
                        {h.done ? <CheckCircle2 size={20}/> : <Circle size={20}/>}
                      </button>
                      <span style={{ fontFamily:MONO,fontSize:13,fontWeight:h.done?600:400,color:h.done?'#6fa892':'#c9ffe9',textDecoration:h.done?'line-through':'none',flex:1 }}>{h.label}</span>
                      <button onClick={e=>{e.stopPropagation();setHabits(p=>p.filter(x=>x.id!==h.id));}}
                        style={{ background:'none',border:'none',color:'#2b4a3f',cursor:'pointer',transition:'color .15s' }}
                        onMouseEnter={e=>e.currentTarget.style.color='#ff3b5c'} onMouseLeave={e=>e.currentTarget.style.color='#2b4a3f'}>
                        <X size={12}/>
                      </button>
                    </div>
                  ))}
                </div>
                <div style={{ display:'flex',gap:8 }}>
                  <input value={customHabit} onChange={e=>setCustomHabit(e.target.value)}
                    onKeyDown={e=>{if(e.key==='Enter'&&customHabit.trim()){setHabits(p=>[...p,{id:`h${Date.now()}`,label:customHabit.trim(),done:false}]);setCustomHabit('');}}}
                    placeholder="Add custom habit…" className="ac-inp" style={{ flex:1 }}/>
                  <button onClick={()=>{if(customHabit.trim()){setHabits(p=>[...p,{id:`h${Date.now()}`,label:customHabit.trim(),done:false}]);setCustomHabit('');}}}
                    className="ac-btn" style={{ background:'rgba(0,255,156,.15)',border:'1px solid rgba(0,255,156,.25)',color:'#00ff9c',padding:'9px 14px',flexShrink:0 }}>
                    <Plus size={13}/>
                  </button>
                </div>
                <button onClick={()=>setHabits(p=>p.map(h=>({...h,done:false})))}
                  style={{ marginTop:12,background:'none',border:'none',color:'#4b7a69',cursor:'pointer',fontSize:11,fontFamily:MONO,display:'flex',alignItems:'center',gap:5 }}>
                  <RefreshCw size={10}/> Reset for new day
                </button>
              </Card>
            )}

            {/* ══ MINDSET ══ */}
            {tab === 'mindset' && (
              <Card>
                <CardTitle icon={Brain} title="Mindset & Emotional Log" subtitle="Track how emotions affect your trading"/>
                <div style={{ background:'#050b09',border:'1px solid rgba(0,255,156,.18)',borderRadius:3,padding:16,marginBottom:16 }}>
                  <p style={{ fontFamily:MONO,fontSize:12,fontWeight:700,color:'#c9ffe9',marginBottom:12 }}>How are you feeling today?</p>
                  <div style={{ display:'flex',flexWrap:'wrap',gap:8,marginBottom:12 }}>
                    {MOOD_OPTIONS.map(m => (
                      <button key={m.value} onClick={()=>setTodayMood(m.value)} style={{
                        display:'flex',alignItems:'center',gap:6,padding:'7px 13px',borderRadius:3,boxShadow:todayMood===m.value?`0 0 14px ${m.color}55`:'none',
                        border:`1px solid ${todayMood===m.value?m.color:'rgba(0,255,156,.18)'}`,
                        background:todayMood===m.value?`${m.color}20`:'transparent',
                        color:todayMood===m.value?m.color:'#6fa892',
                        fontFamily:MONO,fontSize:12,fontWeight:600,cursor:'pointer',transition:'all .15s',
                      }}>
                        <span>{m.emoji}</span>{m.label}
                      </button>
                    ))}
                  </div>
                  <textarea value={moodNote} onChange={e=>setMoodNote(e.target.value)}
                    placeholder="Any notes about your mental state today? (optional)" rows={2}
                    style={{ width:'100%',background:'#07100d',border:'1px solid rgba(0,255,156,.12)',borderRadius:3,padding:'9px 13px',color:'#e8fff6',fontFamily:MONO,fontSize:12,outline:'none',resize:'vertical',boxSizing:'border-box',marginBottom:10 }}/>
                  <button onClick={logMood} disabled={!todayMood} className="ac-btn"
                    style={{ background:todayMood?'rgba(0,255,156,.15)':'transparent',border:`1px solid ${todayMood?'rgba(0,255,156,.3)':'rgba(0,255,156,.18)'}`,color:todayMood?'#00ff9c':'#2b4a3f',fontSize:11 }}>
                    <Check size={12}/> Log Mood
                  </button>
                </div>
                {moodLog.length > 0 ? (
                  <div>
                    <p style={{ fontFamily:MONO,fontSize:10,fontWeight:700,color:'#4b7a69',textTransform:'uppercase',letterSpacing:'.1em',marginBottom:10 }}>Recent Entries</p>
                    <div className="ac-scroll" style={{ maxHeight:280,overflowY:'auto',display:'flex',flexDirection:'column',gap:6 }}>
                      {moodLog.map((e,i) => {
                        const m = MOOD_OPTIONS.find(x=>x.value===e.mood) || MOOD_OPTIONS[4];
                        return (
                          <div key={i} style={{ display:'flex',alignItems:'flex-start',gap:10,padding:'10px 12px',background:'#050b09',border:'1px solid rgba(0,255,156,.18)',borderRadius:3 }}>
                            <span style={{ fontSize:18,flexShrink:0 }}>{m.emoji}</span>
                            <div style={{ flex:1 }}>
                              <div style={{ display:'flex',alignItems:'center',gap:8 }}>
                                <span style={{ fontFamily:MONO,fontSize:12,fontWeight:700,color:m.color }}>{m.label}</span>
                                <span style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69' }}>{new Date(e.date).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span>
                              </div>
                              {e.note && <p style={{ fontFamily:MONO,fontSize:11,color:'#6fa892',marginTop:3,lineHeight:1.5 }}>{e.note}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign:'center',padding:'24px 0',color:'#4b7a69' }}>
                    <Brain size={24} style={{ margin:'0 auto 8px',opacity:.3 }}/>
                    <p style={{ fontSize:12 }}>No mood entries yet. Log your first one above.</p>
                  </div>
                )}
              </Card>
            )}

            {/* ══ MISTAKES ══ */}
            {tab === 'mistakes' && (
              <Card>
                <CardTitle icon={AlertCircle} title="Mistake Tracker" subtitle="Log and eliminate recurring trading mistakes"/>
                {topMistakes.some(m=>m.count>0) && (
                  <div style={{ background:'rgba(255,59,92,.06)',border:'1px solid rgba(255,59,92,.15)',borderRadius:3,padding:14,marginBottom:16 }}>
                    <p style={{ fontFamily:MONO,fontSize:10,fontWeight:700,color:'#ff3b5c',textTransform:'uppercase',letterSpacing:'.1em',marginBottom:10 }}>🔥 Most Common Mistakes</p>
                    {topMistakes.filter(m=>m.count>0).map((m,i) => (
                      <div key={m.id} style={{ display:'flex',alignItems:'center',gap:10,marginBottom:i<2?8:0 }}>
                        <span style={{ fontFamily:MONO,fontSize:11,fontWeight:800,color:'#ff3b5c',width:16 }}>#{i+1}</span>
                        <span style={{ fontFamily:MONO,fontSize:12,color:'#c9ffe9',flex:1 }}>{m.label}</span>
                        <span style={{ fontFamily:MONO,fontSize:12,fontWeight:800,color:'#ff3b5c' }}>{m.count}×</span>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display:'flex',flexDirection:'column',gap:6,marginBottom:16 }}>
                  {mistakes.map(m => (
                    <div key={m.id} style={{ display:'flex',alignItems:'center',gap:10,padding:'10px 12px',background:'#050b09',border:'1px solid rgba(0,255,156,.18)',borderRadius:3 }}>
                      <div style={{ flex:1 }}>
                        <span style={{ fontFamily:MONO,fontSize:12,fontWeight:600,color:'#c9ffe9' }}>{m.label}</span>
                      </div>
                      <div style={{ display:'flex',alignItems:'center',gap:8 }}>
                        <button onClick={()=>setMistakes(p=>p.map(x=>x.id===m.id?{...x,count:Math.max(0,x.count-1)}:x))}
                          style={{ width:24,height:24,borderRadius:3,background:'rgba(0,255,156,.12)',border:'none',color:'#6fa892',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center' }}>
                          <Minus size={11}/>
                        </button>
                        <span style={{ fontFamily:MONO,fontSize:14,fontWeight:800,color:m.count>0?'#ff3b5c':'#2b4a3f',width:24,textAlign:'center' }}>{m.count}</span>
                        <button onClick={()=>setMistakes(p=>p.map(x=>x.id===m.id?{...x,count:x.count+1}:x))}
                          style={{ width:24,height:24,borderRadius:3,background:'rgba(255,59,92,.12)',border:'none',color:'#ff3b5c',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center' }}>
                          <Plus size={11}/>
                        </button>
                        <button onClick={()=>setMistakes(p=>p.filter(x=>x.id!==m.id))}
                          style={{ width:24,height:24,borderRadius:3,background:'transparent',border:'none',color:'#2b4a3f',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'color .15s' }}
                          onMouseEnter={e=>e.currentTarget.style.color='#ff3b5c'} onMouseLeave={e=>e.currentTarget.style.color='#2b4a3f'}>
                          <X size={11}/>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display:'flex',gap:8 }}>
                  <input value={newMistake} onChange={e=>setNewMistake(e.target.value)}
                    onKeyDown={e=>{if(e.key==='Enter'&&newMistake.trim()){setMistakes(p=>[...p,{id:`m${Date.now()}`,label:newMistake.trim(),count:0}]);setNewMistake('');}}}
                    placeholder="Add custom mistake…" className="ac-inp" style={{ flex:1 }}/>
                  <button onClick={()=>{if(newMistake.trim()){setMistakes(p=>[...p,{id:`m${Date.now()}`,label:newMistake.trim(),count:0}]);setNewMistake('');}}}
                    className="ac-btn" style={{ background:'rgba(255,59,92,.12)',border:'1px solid rgba(255,59,92,.2)',color:'#ff3b5c',padding:'9px 14px',flexShrink:0 }}>
                    <Plus size={13}/>
                  </button>
                </div>
                <div style={{ marginTop:14 }}>
                  <p style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69',textTransform:'uppercase',letterSpacing:'.1em',marginBottom:8 }}>Quick Add</p>
                  <div style={{ display:'flex',flexWrap:'wrap',gap:6 }}>
                    {COMMON_MISTAKES.filter(c=>!mistakes.some(m=>m.label===c)).map(c => (
                      <button key={c} onClick={()=>setMistakes(p=>[...p,{id:`m${Date.now()}`,label:c,count:0}])}
                        style={{ padding:'4px 10px',borderRadius:3,fontFamily:MONO,fontSize:11,fontWeight:600,background:'transparent',border:'1px solid rgba(0,255,156,.18)',color:'#6fa892',cursor:'pointer',transition:'all .15s' }}
                        onMouseEnter={e=>{e.currentTarget.style.borderColor='rgba(255,59,92,.3)';e.currentTarget.style.color='#ff3b5c';}}
                        onMouseLeave={e=>{e.currentTarget.style.borderColor='rgba(0,255,156,.18)';e.currentTarget.style.color='#6fa892';}}>
                        + {c}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            {/* ══ RISK ══ */}
            {tab === 'risk' && (
              <Card>
                <CardTitle icon={Shield} title="Risk Management Rules" subtitle="Discipline guardrails — personal tracking only"/>
                <div style={{ display:'flex',alignItems:'flex-start',gap:10,padding:'10px 14px',background:'rgba(251,191,36,.06)',border:'1px solid rgba(251,191,36,.2)',borderRadius:3,marginBottom:18 }}>
                  <AlertTriangle size={13} color="#fbbf24" style={{ flexShrink:0,marginTop:1 }}/>
                  <p style={{ fontFamily:MONO,fontSize:11,color:'rgba(251,191,36,.8)',lineHeight:1.6 }}>These limits are for self-discipline tracking only and are not enforced automatically.</p>
                </div>
                <div className="ac-grid2" style={{ marginBottom:20 }}>
                  <div>
                    <Input label="Risk Per Trade (%)" value={draft.riskPerTrade||0} onChange={v=>set('riskPerTrade',parseFloat(v)||0)} type="number" suffix="%"/>
                    <p style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69',marginTop:5 }}>= ${((account.currentBalance*(draft.riskPerTrade||0))/100).toFixed(2)} per trade</p>
                  </div>
                  <div>
                    <Input label="Max Daily Loss (%)" value={draft.maxDailyLoss||0} onChange={v=>set('maxDailyLoss',parseFloat(v)||0)} type="number" suffix="%"/>
                    <p style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69',marginTop:5 }}>= ${((account.currentBalance*(draft.maxDailyLoss||0))/100).toFixed(2)} max loss</p>
                  </div>
                  <div>
                    <Input label="Daily Profit Target (%)" value={draft.targetProfit||0} onChange={v=>set('targetProfit',parseFloat(v)||0)} type="number" suffix="%"/>
                    <p style={{ fontFamily:MONO,fontSize:10,color:'#4b7a69',marginTop:5 }}>= ${((account.currentBalance*(draft.targetProfit||0))/100).toFixed(2)} target</p>
                  </div>
                </div>
                <p style={{ fontFamily:MONO,fontSize:10,fontWeight:700,color:'#4b7a69',textTransform:'uppercase',letterSpacing:'.1em',marginBottom:12 }}>Risk at a Glance</p>
                {[
                  { label:'Risk Per Trade', pct:draft.riskPerTrade||0, color:CY },
                  { label:'Max Daily Loss', pct:draft.maxDailyLoss||0, color:'#ff3b5c' },
                  { label:'Profit Target',  pct:draft.targetProfit||0, color:'#00ff9c' },
                ].map(({label,pct,color}) => (
                  <div key={label} style={{ display:'flex',alignItems:'center',gap:12,marginBottom:10 }}>
                    <span style={{ fontFamily:MONO,fontSize:12,color:'#6fa892',width:'min(130px, 34%)',flexShrink:0 }}>{label}</span>
                    <div className="ac-meter" style={{ flex:1,height:8,background:'rgba(0,255,156,.1)',overflow:'hidden' }}>
                      <div className="ac-fill" style={{ color,height:'100%',width:`${Math.min(pct*10,100)}%`,backgroundColor:color,borderRadius:3,transition:'width .4s' }}/>
                    </div>
                    <span style={{ fontFamily:MONO,fontSize:11,color:'#e8fff6',width:28,textAlign:'right' }}>{pct}%</span>
                  </div>
                ))}
              </Card>
            )}

          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      {aiModal     && <AICoachModal account={account} draft={draft} onClose={()=>setAiModal(false)}/>}
      {logoutModal && <LogoutModal  onConfirm={handleLogout} onCancel={()=>setLogoutModal(false)}/>}
    </div>
  );
}