import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useSetups } from '../../hooks/useSetups';
import { compressImage } from '../../utils/compressImage';
import Modal from '../shared/Modal';
import { MISTAKE_TAGS, POSITIVE_TAGS, TAG_META, MISTAKE_KEYS } from './tagOptions';

const SYMBOL_DB = [
  { s:'BTC', label:'Bitcoin', type:'crypto' },
  { s:'ETH', label:'Ethereum', type:'crypto' },
  { s:'BNB', label:'BNB', type:'crypto' },
  { s:'SOL', label:'Solana', type:'crypto' },
  { s:'XRP', label:'XRP', type:'crypto' },
  { s:'ADA', label:'Cardano', type:'crypto' },
  { s:'DOGE', label:'Dogecoin', type:'crypto' },
  { s:'AVAX', label:'Avalanche', type:'crypto' },
  { s:'MATIC', label:'Polygon', type:'crypto' },
  { s:'DOT', label:'Polkadot', type:'crypto' },
  { s:'LINK', label:'Chainlink', type:'crypto' },
  { s:'LTC', label:'Litecoin', type:'crypto' },
  { s:'UNI', label:'Uniswap', type:'crypto' },
  { s:'ATOM', label:'Cosmos', type:'crypto' },
  { s:'NEAR', label:'NEAR Protocol', type:'crypto' },
  { s:'ARB', label:'Arbitrum', type:'crypto' },
  { s:'OP', label:'Optimism', type:'crypto' },
  { s:'SUI', label:'Sui', type:'crypto' },
  { s:'APT', label:'Aptos', type:'crypto' },
  { s:'INJ', label:'Injective', type:'crypto' },
  { s:'TON', label:'Toncoin', type:'crypto' },
  { s:'PEPE', label:'Pepe', type:'crypto' },
  { s:'WIF', label:'dogwifhat', type:'crypto' },
  { s:'EURUSD', label:'Euro / USD', type:'forex' },
  { s:'GBPUSD', label:'Pound / USD', type:'forex' },
  { s:'USDJPY', label:'USD / Yen', type:'forex' },
  { s:'AUDUSD', label:'AUD / USD', type:'forex' },
  { s:'USDCAD', label:'USD / CAD', type:'forex' },
  { s:'NZDUSD', label:'NZD / USD', type:'forex' },
  { s:'USDCHF', label:'USD / CHF', type:'forex' },
  { s:'GBPJPY', label:'Pound / Yen', type:'forex' },
  { s:'EURJPY', label:'Euro / Yen', type:'forex' },
  { s:'EURGBP', label:'Euro / Pound', type:'forex' },
  { s:'AUDJPY', label:'AUD / Yen', type:'forex' },
  { s:'CADJPY', label:'CAD / Yen', type:'forex' },
  { s:'XAUUSD', label:'Gold (Spot)', type:'commodities' },
  { s:'XAGUSD', label:'Silver (Spot)', type:'commodities' },
  { s:'USDINR', label:'USD / INR', type:'forex' },
  { s:'AAPL', label:'Apple', type:'stocks' },
  { s:'TSLA', label:'Tesla', type:'stocks' },
  { s:'MSFT', label:'Microsoft', type:'stocks' },
  { s:'AMZN', label:'Amazon', type:'stocks' },
  { s:'GOOGL', label:'Alphabet', type:'stocks' },
  { s:'META', label:'Meta', type:'stocks' },
  { s:'NVDA', label:'NVIDIA', type:'stocks' },
  { s:'AMD', label:'AMD', type:'stocks' },
  { s:'NFLX', label:'Netflix', type:'stocks' },
  { s:'DIS', label:'Disney', type:'stocks' },
  { s:'BABA', label:'Alibaba', type:'stocks' },
  { s:'COIN', label:'Coinbase', type:'stocks' },
  { s:'MSTR', label:'MicroStrategy', type:'stocks' },
  { s:'ES', label:'S&P 500 Futures', type:'futures' },
  { s:'NQ', label:'Nasdaq Futures', type:'futures' },
  { s:'MES', label:'Micro S&P 500', type:'futures' },
  { s:'MNQ', label:'Micro Nasdaq', type:'futures' },
  { s:'YM', label:'Dow Futures', type:'futures' },
  { s:'RTY', label:'Russell Futures', type:'futures' },
  { s:'CL', label:'Crude Oil', type:'futures' },
  { s:'GC', label:'Gold Futures', type:'futures' },
  { s:'SI', label:'Silver Futures', type:'futures' },
  { s:'SPX', label:'S&P 500', type:'indices' },
  { s:'NDX', label:'Nasdaq 100', type:'indices' },
  { s:'DJI', label:'Dow Jones', type:'indices' },
  { s:'VIX', label:'Volatility Idx', type:'indices' },
  { s:'NIFTY', label:'Nifty 50', type:'indices' },
  { s:'BANKNIFTY', label:'Bank Nifty', type:'indices' },
  { s:'SENSEX', label:'BSE Sensex', type:'indices' },
];

const TYPE_META = {
  forex:       { icon: '💱', color: '#60a5fa' },
  crypto:      { icon: '₿',  color: '#f59e0b' },
  stocks:      { icon: '📈', color: '#34d399' },
  futures:     { icon: '📊', color: '#a78bfa' },
  indices:     { icon: '🏦', color: '#fb923c' },
  commodities: { icon: '🥇', color: '#fbbf24' },
};

/* ── Trading sessions (hours shown in UTC, tooltip only) ── */
const SESSIONS = [
  { name: 'New York', icon: '🗽', color: '#4f8ef7', hours: '12:00 – 21:00 UTC' },
  { name: 'London',   icon: '🎡', color: '#f5c842', hours: '07:00 – 16:00 UTC' },
  { name: 'Tokyo',    icon: '🗼', color: '#b57bee', hours: '00:00 – 09:00 UTC' },
  { name: 'Sydney',   icon: '🌉', color: '#00d4ff', hours: '21:00 – 06:00 UTC' },
  { name: 'Indian',   icon: '🪔', color: '#ffa53d', hours: '03:45 – 10:00 UTC (NSE/BSE)' },
];

/* Built-in fallback strategies (constant, identical on every device).
   Anything you add yourself lives in the Playbook (server) and syncs everywhere. */
const DEFAULT_STRATEGIES = [
  'Breakout','Reversal','Trend Following','Scalp','Swing Trade',
  'News / FOMC','Supply & Demand','Order Block','VWAP Bounce',
  'Gap Fill','Liquidity Grab','ICT / SMC','Mean Reversion',
];

/* ── Options (Indian index options) ──
   Only these symbols switch the form into Call / Put mode.
   Lot sizes are defaults and stay editable in the form (NSE/BSE revise them from time to time). */
const OPTION_SYMBOLS = {
  NIFTY:     { exchange: 'NSE', lotSize: 65 },
  BANKNIFTY: { exchange: 'NSE', lotSize: 30 },
  SENSEX:    { exchange: 'BSE', lotSize: 20 },
};

/* Charge rates — change them here if your broker / exchange revises anything */
const CHARGE_CONFIG = {
  brokeragePerOrder: 10,                    // ₹ per executed order (buy = 1 order, sell = 1 order)
  sttSellPct:        0.15,                  // % on SELL premium
  stampBuyPct:       0.003,                 // % on BUY premium
  sebiPerCrore:      10,                    // ₹ per crore of turnover
  gstPct:            18,                    // % on brokerage + exchange + SEBI
  exchangePct:       { NSE: 0.03553, BSE: 0.0325 }, // % of premium turnover (buy + sell). Verify BSE on your contract note.
};

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* Indian grouping for ₹, US grouping for $ */
const fmtNum = (n, inr = true) =>
  Number(n).toLocaleString(inr ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (n) => fmtNum(n, true);

/* Option bought at `entry`, sold at `exit`, for `qty` units. Same maths for Call and Put. */
const calcOptionCharges = (entry, exit, qty, exchange) => {
  if (!(entry > 0) || !(exit > 0) || !(qty > 0)) return null;
  const C = CHARGE_CONFIG;
  const buyTurnover  = entry * qty;
  const sellTurnover = exit  * qty;
  const turnover     = buyTurnover + sellTurnover;

  const brokerage = r2(C.brokeragePerOrder * 2);
  const stt       = r2(sellTurnover * C.sttSellPct / 100);
  const exch      = r2(turnover * (C.exchangePct[exchange] ?? C.exchangePct.NSE) / 100);
  const sebi      = r2(turnover * C.sebiPerCrore / 10000000);
  const stamp     = r2(buyTurnover * C.stampBuyPct / 100);
  const gst       = r2((brokerage + exch + sebi) * C.gstPct / 100);
  const total     = r2(brokerage + stt + exch + sebi + stamp + gst);

  return { buyTurnover, sellTurnover, brokerage, stt, exch, sebi, stamp, gst, total };
};

/* For options, SL / TP / entry are premium prices, and you always BUY first (Call or Put),
   so risk:reward is always calculated as a "Long" on the premium. */
const calcRR = (entry, sl, tp, side) => {
  const e = parseFloat(entry), s = parseFloat(sl), t = parseFloat(tp);
  if (!e || !s || !t) return null;
  if (side === 'Long') {
    const risk = e - s, reward = t - e;
    if (risk <= 0) return null;
    return (reward / risk).toFixed(2);
  } else {
    const risk = s - e, reward = e - t;
    if (risk <= 0) return null;
    return (reward / risk).toFixed(2);
  }
};

/* ── Exit price comes from the levels you already entered — never typed twice ──
   Win → Take Profit · Loss → Stop Loss · Breakeven → Entry */
const exitFromOutcome = (outcome, entry, sl, tp) => {
  if (outcome === 'Win')       return tp    > 0 ? tp    : null;
  if (outcome === 'Loss')      return sl    > 0 ? sl    : null;
  if (outcome === 'Breakeven') return entry > 0 ? entry : null;
  return null;
};

/* ── Single source of truth for every number on the form ──
   Takes form-shaped values (strings) and returns risk, reward, exit, charges and P&L.
   Used by the live UI, by the submit payload, and by edit-mode loading. */
const computeTrade = (f) => {
  const opt = OPTION_SYMBOLS[f.symbol] || null;
  const e = parseFloat(f.entryPrice);
  const s = parseFloat(f.sl);
  const t = parseFloat(f.tp);

  const rr    = calcRR(e, s, t, opt ? 'Long' : f.side);
  const rrNum = rr !== null ? parseFloat(rr) : null;

  const out = {
    isOption: !!opt, rr, rrNum,
    exit: null, exitSource: null,
    qty: null, risk: null, reward: null,
    gross: null, charges: null, pnl: null,
  };

  if (opt) {
    const qty = parseFloat(f.lots) * parseFloat(f.lotSize);
    const hasQty = qty > 0;
    if (hasQty) {
      out.qty = qty;
      if (e > 0 && s > 0 && e > s) out.risk   = r2((e - s) * qty);
      if (e > 0 && t > 0 && t > e) out.reward = r2((t - e) * qty);
    }

    // `f.exitPrice` is only ever filled when editing an older trade whose saved exit
    // differs from TP / SL / Entry. It is cleared as soon as outcome or levels change.
    const saved = parseFloat(f.exitPrice);
    if (saved > 0) {
      out.exit = saved; out.exitSource = 'Saved exit';
    } else if (f.outcome === 'Win'       && t > 0) { out.exit = t; out.exitSource = 'Take Profit'; }
    else if (f.outcome === 'Loss'        && s > 0) { out.exit = s; out.exitSource = 'Stop Loss'; }
    else if (f.outcome === 'Breakeven'   && e > 0) { out.exit = e; out.exitSource = 'Entry'; }

    if (out.exit && hasQty && e > 0) {
      const ch = calcOptionCharges(e, out.exit, qty, opt.exchange);
      if (ch) {
        out.charges = ch;
        out.gross   = r2((out.exit - e) * qty);
        out.pnl     = r2(out.gross - ch.total);
      }
    }
  } else {
    const risk = parseFloat(f.riskAmount);
    if (risk > 0) {
      out.risk = risk;
      if (rrNum > 0) out.reward = r2(risk * rrNum);
      if      (f.outcome === 'Win' && rrNum > 0) out.pnl = r2(risk * rrNum);
      else if (f.outcome === 'Loss')             out.pnl = -risk;
      else if (f.outcome === 'Breakeven')        out.pnl = 0;
    }
  }
  return out;
};

/* What is still missing for the chosen outcome (shown when P&L can't be calculated yet) */
const getMissing = (f, calc) => {
  const e = parseFloat(f.entryPrice), s = parseFloat(f.sl), t = parseFloat(f.tp);
  const m = [];
  if (calc.isOption) {
    if (!(e > 0)) m.push('Entry');
    if (f.outcome === 'Win'  && !(t > 0)) m.push('Take Profit');
    if (f.outcome === 'Loss' && !(s > 0)) m.push('Stop Loss');
    if (!(calc.qty > 0)) m.push('Lots & Lot Size');
  } else {
    if (!(parseFloat(f.riskAmount) > 0)) m.push('Risk Amount');
    if (f.outcome === 'Win' && !(calc.rrNum > 0)) m.push('valid Entry / SL / TP');
  }
  return m;
};

/* Manual total: the sign follows the outcome (Win → +, Loss → −), unless you type a minus yourself */
const applyManualSign = (raw, outcome) => {
  const v = parseFloat(raw);
  if (isNaN(v)) return null;
  if (v < 0) return v;
  if (outcome === 'Loss') return v === 0 ? 0 : -v;
  return v;
};

const TONES = {
  pos:  { box: 'border-[#00ff9c]/40 bg-gradient-to-br from-[#00ff9c]/15 to-[#00ff9c]/[0.02] shadow-[0_0_22px_rgba(0,255,156,0.14)]', text: 'text-[#00ff9c]', sub: 'text-[#00ff9c]/60' },
  neg:  { box: 'border-[#ff3b5c]/40 bg-gradient-to-br from-[#ff3b5c]/15 to-[#ff3b5c]/[0.02] shadow-[0_0_22px_rgba(255,59,92,0.14)]', text: 'text-[#ff3b5c]', sub: 'text-[#ff3b5c]/60' },
  flat: { box: 'border-[#8fd9bd]/30 bg-gradient-to-br from-[#8fd9bd]/15 to-[#8fd9bd]/[0.02]', text: 'text-[#c9ffe9]', sub: 'text-[#5f9a85]' },
};
const toneOf = (n) => (n > 0 ? TONES.pos : n < 0 ? TONES.neg : TONES.flat);

const TIMEFRAMES = ['1m','5m','15m','30m','1h','4h','1D','1W','1M'];

const todayStr = () => new Date().toISOString().split('T')[0];

const initialForm = {
  symbol:'', tradeType:'', side:'Long',
  tp:'', entryPrice:'', sl:'',
  exitPrice:'',              // hidden: only used to keep an older trade's saved exit while editing
  lots:'1', lotSize:'',
  timeframe:'', session:'', strategy:'', outcome:'',
  followedRules:'',
  tags:[],                   // array of tag keys (mistakes + positives + any older custom tags)
  riskAmount:'', manualPnl:'',
  notes:'', screenshot:null,
  date: todayStr(),
};
const freshForm = () => ({ ...initialForm, tags: [], date: todayStr() });

/* ── Edit mode helpers ── */
const numStr = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? '' : String(v));

// If the saved P&L is exactly what auto-calc would give, leave the override field blank
// so the total keeps following outcome / levels / size when the user edits them.
const deriveManualPnl = (trade, f) => {
  if (trade.pnl === null || trade.pnl === undefined || isNaN(Number(trade.pnl))) return '';
  const pnl  = Number(trade.pnl);
  const auto = computeTrade(f).pnl;
  if (auto !== null && Math.abs(auto - pnl) < 0.005) return '';
  const keepAbs = (f.outcome === 'Win' && pnl > 0) || (f.outcome === 'Loss' && pnl < 0);
  return String(keepAbs ? Math.abs(pnl) : pnl);
};

const tradeToForm = (trade) => {
  const d = trade.date ? new Date(trade.date) : null;
  const opt = OPTION_SYMBOLS[trade.symbol];
  const e = Number(trade.entryPrice);
  const s = Number(trade.sl);

  // Options → Call / Put (only trust saved optionType; old trades have none → blank so you choose)
  // Everything else → Long / Short
  const side = opt
    ? (trade.optionType === 'Call' || trade.optionType === 'Put' ? trade.optionType : '')
    : (trade.side === 'Short' ? 'Short' : 'Long');

  // Lots: use saved value, otherwise recover it from saved quantity / risk amount
  const lotSizeNum = Number(trade.lotSize) || opt?.lotSize || 0;
  let lots = numStr(trade.lots);
  if (opt && !lots && lotSizeNum > 0) {
    const qty =
      Number(trade.quantity) > 0 ? Number(trade.quantity)
      : (Number(trade.riskAmount) > 0 && e > s && s > 0) ? Number(trade.riskAmount) / (e - s)
      : 0;
    if (qty > 0) {
      const l = qty / lotSizeNum;
      lots = String(Math.abs(l - Math.round(l)) < 0.02 ? Math.round(l) : r2(l));
    }
  }

  // Screenshot: single field, or first item of the images array
  const shot = trade.screenshot || trade.images?.[0]?.src || '';

  // Tags: saved tags + any older "mistakes" array (merged, de-duplicated)
  const legacyTags = Array.isArray(trade.tags)
    ? trade.tags
    : (trade.tags ? String(trade.tags).split(',').map(t => t.trim()).filter(Boolean) : []);
  const oldMistakes = Array.isArray(trade.mistakes) ? trade.mistakes : [];
  const tags = [...new Set([...legacyTags, ...oldMistakes])];

  const base = {
    symbol:     trade.symbol || '',
    tradeType:  trade.tradeType || SYMBOL_DB.find(r => r.s === trade.symbol)?.type || '',
    side,
    tp:         numStr(trade.tp),
    entryPrice: numStr(trade.entryPrice),
    sl:         numStr(trade.sl),
    exitPrice:  '',
    lots,
    lotSize:    numStr(trade.lotSize) || (opt ? String(opt.lotSize) : ''),
    timeframe:  trade.timeframe || '',
    session:    trade.session   || '',
    strategy:   trade.strategy  || '',
    outcome:    trade.outcome   || '',
    followedRules: trade.followedRules === true ? 'Yes' : trade.followedRules === false ? 'No' : '',
    tags,
    riskAmount: numStr(trade.riskAmount),
    manualPnl:  '',
    notes:      trade.notes || '',
    screenshot: shot ? { existing: true, previewUrl: shot } : null,
    date:       d && !isNaN(d) ? d.toISOString().split('T')[0] : todayStr(),
  };

  // Older option trades may have an exit that isn't TP / SL / Entry — keep it so editing never changes it silently
  if (opt && Number(trade.exitPrice) > 0) {
    const derived = exitFromOutcome(
      base.outcome, parseFloat(base.entryPrice), parseFloat(base.sl), parseFloat(base.tp)
    );
    if (derived === null || Math.abs(derived - Number(trade.exitPrice)) > 0.00001) {
      base.exitPrice = numStr(trade.exitPrice);
    }
  }

  base.manualPnl = deriveManualPnl(trade, base);
  return base;
};

const inputCls =
  'w-full bg-[#050b09] border border-[#00ff9c]/20 rounded-sm px-3 py-2.5 text-white text-sm ' +
  'focus:outline-none focus:border-[#22d3ee]/70 focus:ring-1 focus:ring-[#22d3ee]/20 ' +
  'placeholder-[#2f5a4a] transition-all no-spinner';

const Field = ({ label, children, className='' }) => (
  <div className={className}>
    {label && (
      <label className="atm-label">
        <span aria-hidden="true">//</span>{label}
      </label>
    )}
    {children}
  </div>
);

/* ── Tag chip (icon + label), used for both mistakes and positives ── */
const TagChip = ({ tag, icon, kind, active, onClick }) => {
  const activeCls =
    kind === 'good' ? 'bg-[#00ff9c]/20 text-[#00ff9c] border-[#00ff9c]/50 shadow-[0_0_14px_rgba(0,255,156,0.28)]'
    : kind === 'bad' ? 'bg-[#ff3b5c]/20 text-[#ff3b5c] border-[#ff3b5c]/50 shadow-[0_0_14px_rgba(255,59,92,0.28)]'
    : 'bg-[#22d3ee]/20 text-[#22d3ee] border-[#22d3ee]/60 shadow-[0_0_14px_rgba(34,211,238,0.28)]';
  const hoverCls =
    kind === 'good' ? 'hover:border-[#00ff9c]/40'
    : kind === 'bad' ? 'hover:border-[#ff3b5c]/40'
    : 'hover:border-[#22d3ee]/40';
  return (
    <button type="button" onClick={onClick}
      className={`px-3.5 py-2 rounded-sm text-xs font-medium border transition-all flex items-center gap-2
        ${active ? activeCls : `bg-[#07100d] text-[#8fd9bd] border-[#00ff9c]/20 ${hoverCls} hover:text-[#e8fff6]`}`}>
      {icon && <span className="text-sm leading-none">{icon}</span>}
      <span>{tag}</span>
    </button>
  );
};

/* ── Price Ladder ── */
const PriceLadder = ({ tp, entryPrice, sl, onChange }) => {
  const e = parseFloat(entryPrice) || 0;
  const s = parseFloat(sl) || 0;
  const t = parseFloat(tp) || 0;

  const risk      = e && s ? Math.abs(e - s) : 0;
  const reward    = e && t ? Math.abs(t - e) : 0;
  const total     = risk + reward;
  const rewardPct = total ? Math.max((reward / total) * 100, 15) : 50;
  const riskPct   = total ? Math.max((risk   / total) * 100, 15) : 50;

  const numInput = (colorCls, placeholderCls) =>
    `w-full bg-transparent ${colorCls} atm-glow text-2xl font-black focus:outline-none ${placeholderCls} no-spinner`;

  return (
    <div className="atm-hud flex gap-3 items-stretch">
      <div className="flex flex-col w-1.5 rounded-sm overflow-hidden flex-shrink-0" style={{ minHeight: 168 }}>
        <div style={{ height: `${rewardPct}%`, backgroundColor: '#00ff9c', opacity: 0.7, borderRadius: '4px 4px 0 0' }} />
        <div style={{ height: `${riskPct}%`,   backgroundColor: '#ff3b5c', opacity: 0.7, borderRadius: '0 0 4px 4px' }} />
      </div>
      <div className="flex-1 flex flex-col gap-px">
        {/* TP */}
        <div className="bg-[#00ff9c]/[0.08] border border-[#00ff9c]/20 rounded-t-sm px-4 py-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] uppercase tracking-widest text-[#00ff9c]/60 font-medium">Take Profit</span>
            {e && t ? <span className="text-[#00ff9c]/50 text-[10px] font-semibold">+{Math.abs(t - e).toFixed(2)} pts</span> : null}
          </div>
          <input type="number" value={tp} onChange={ev => onChange('tp', ev.target.value)} onWheel={ev => ev.target.blur()} placeholder="0.00" className={numInput('text-[#00ff9c]','placeholder-[#00ff9c]/20')} />
        </div>
        {/* Entry */}
        <div className="bg-[#08130f] border border-[#00ff9c]/25 px-4 py-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] uppercase tracking-widest text-[#5f9a85] font-medium">Entry Price *</span>
            <span className="text-[10px] text-[#4b7a69]">required</span>
          </div>
          <input type="number" value={entryPrice} onChange={ev => onChange('entryPrice', ev.target.value)} onWheel={ev => ev.target.blur()} placeholder="0.00" className={numInput('text-white','placeholder-[#2b4a3f]')} />
        </div>
        {/* SL */}
        <div className="bg-[#ff3b5c]/[0.08] border border-[#ff3b5c]/20 rounded-b-sm px-4 py-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] uppercase tracking-widest text-[#ff3b5c]/60 font-medium">Stop Loss</span>
            {e && s ? <span className="text-[#ff3b5c]/50 text-[10px] font-semibold">-{Math.abs(e - s).toFixed(2)} pts</span> : null}
          </div>
          <input type="number" value={sl} onChange={ev => onChange('sl', ev.target.value)} onWheel={ev => ev.target.blur()} placeholder="0.00" className={numInput('text-[#ff3b5c]','placeholder-[#ff3b5c]/25')} />
        </div>
      </div>
    </div>
  );
};

const LEVEL_KEYS = ['entryPrice', 'sl', 'tp'];

/* ── Main Component ──
   Props:
   - onAdd(tradePayload)           → create mode
   - editingTrade + onUpdate(id, tradePayload) → edit mode (pass the trade object to edit)
*/
const AddTradeModal = ({ isOpen, onClose, onAdd, onUpdate, editingTrade = null }) => {
  const isEdit = !!editingTrade;

  // ── Theme the shared <Modal> frame around this form only (other modals are untouched) ──
  const shellRef  = useRef([]);
  const themeShell = useCallback((node) => {
    shellRef.current.forEach(([el, cls]) => el.classList.remove(cls));
    shellRef.current = [];
    if (!node) return;
    const tag = (el, cls) => { el.classList.add(cls); shellRef.current.push([el, cls]); };

    // climb until the first element that holds more than the form's wrapper: that is the modal card
    let body = node;
    let card = node.parentElement;
    while (card && card !== document.body && [...card.children].filter(el => el.tagName !== 'STYLE').length < 2) {
      body = card;
      card = card.parentElement;
    }
    if (!card || card === document.body) return;
    tag(card, 'atm-shell');
    if (body !== node) tag(body, 'atm-shell-body');
    [...card.children]
      .filter(el => el !== body && el.tagName !== 'STYLE')
      .forEach(el => tag(el, 'atm-shell-head'));
  }, []);

  const [form,        setForm]        = useState(freshForm);
  const [loading,     setLoading]     = useState(false);
  const [imgDrag,     setImgDrag]     = useState(false);
  const [symQuery,    setSymQuery]    = useState('');
  const [symOpen,     setSymOpen]     = useState(false);
  const [stratPicker, setStratPicker] = useState(false);
  const [showCharges, setShowCharges] = useState(false);
  const symRef      = useRef(null);
  const fileRef     = useRef(null);
  const wasEditing  = useRef(false);

  // ── Playbook setups: shared, server-backed store (same data as the Playbook page) ──
  const { groupedSetups, setups, loading: setupsLoading, error: setupsError, refresh } = useSetups();

  // Pull the latest setups from the server every time the modal opens
  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen, refresh]);

  // Names that exist in Playbook → used to deduplicate the built-in list
  const playbookNameSet = useMemo(
    () => new Set(setups.map(s => (s.name || '').toLowerCase())),
    [setups]
  );

  // Built-in strategies that are NOT already covered by a Playbook setup
  const localOnly = useMemo(
    () => DEFAULT_STRATEGIES.filter(s => !playbookNameSet.has(s.toLowerCase())),
    [playbookNameSet]
  );

  const hasPlaybookSetups = setups.length > 0;
  const hasLocalOnly      = localOnly.length > 0;

  // Changing Entry / SL / TP drops any carried-over saved exit so everything follows the levels
  const set = useCallback((key, val) => {
    setForm(prev =>
      LEVEL_KEYS.includes(key) && prev.exitPrice
        ? { ...prev, [key]: val, exitPrice: '' }
        : { ...prev, [key]: val }
    );
  }, []);

  // Clicking an outcome (or clearing it) re-derives the exit from the levels
  const pickOutcome = (label) => {
    setForm(prev => ({ ...prev, outcome: prev.outcome === label ? '' : label, exitPrice: '' }));
  };

  // ── Options mode (NIFTY / BANKNIFTY / SENSEX) ──
  const optionCfg = OPTION_SYMBOLS[form.symbol] || null;
  const isOption  = !!optionCfg;
  const cur       = isOption ? '₹' : '$';
  const inr       = isOption;

  // Switching symbol: flip Long/Short ⇄ Call/Put and load the default lot size
  const applySymbol = (prev, symbol, type) => {
    const opt = OPTION_SYMBOLS[symbol];
    let side = prev.side;
    if (opt) {
      if (side === 'Long')  side = 'Call';
      if (side === 'Short') side = 'Put';
    } else {
      if (side === 'Call') side = 'Long';
      if (side === 'Put')  side = 'Short';
      if (side !== 'Long' && side !== 'Short') side = 'Long';
    }
    return {
      ...prev,
      symbol,
      tradeType: type ?? prev.tradeType,
      side,
      lotSize: opt ? (prev.symbol === symbol && prev.lotSize ? prev.lotSize : String(opt.lotSize)) : '',
      exitPrice: prev.symbol === symbol ? prev.exitPrice : '',
    };
  };

  // ── Load the trade into the form when opened in edit mode; reset when going back to add mode ──
  useEffect(() => {
    if (!isOpen) return;
    if (editingTrade) {
      setForm(tradeToForm(editingTrade));
      setSymQuery(editingTrade.symbol || '');
      setSymOpen(false);
      setStratPicker(false);
      wasEditing.current = true;
    } else if (wasEditing.current) {
      setForm(freshForm());
      setSymQuery('');
      wasEditing.current = false;
    }
  }, [isOpen, editingTrade]);

  // ── Everything numeric comes from one calculation ──
  const calc = useMemo(() => computeTrade(form), [form]);
  const { rr, rrNum } = calc;

  // "If Win" / "If Loss" previews, shown until an outcome is picked
  const scenarios = useMemo(() => ({
    win:  computeTrade({ ...form, outcome: 'Win',  exitPrice: '' }).pnl,
    loss: computeTrade({ ...form, outcome: 'Loss', exitPrice: '' }).pnl,
  }), [form]);

  const manualSigned = form.manualPnl !== '' ? applyManualSign(form.manualPnl, form.outcome) : null;
  const overridden   = manualSigned !== null;
  const finalPnl     = overridden ? manualSigned : calc.pnl;

  const missing = form.outcome && calc.pnl === null ? getMissing(form, calc) : [];

  const symResults = useMemo(() => {
    const q = symQuery.toUpperCase().trim();
    if (!q) return [];
    return SYMBOL_DB.filter(r => r.s.startsWith(q) || r.s.includes(q) || r.label.toUpperCase().includes(q)).slice(0, 8);
  }, [symQuery]);

  useEffect(() => {
    const h = (e) => { if (symRef.current && !symRef.current.contains(e.target)) setSymOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const selectSymbol = (row) => {
    setForm(prev => applySymbol(prev, row.s, row.type));
    setSymQuery(row.s);
    setSymOpen(false);
  };

  const handleSymbolInput = (e) => {
    const val = e.target.value.toUpperCase();
    const match = SYMBOL_DB.find(r => r.s === val);
    setSymQuery(val);
    setForm(prev => applySymbol(prev, val, match?.type));
    setSymOpen(true);
  };

  // ── Discipline: Yes / No only (tags live in the Tags section below) ──
  const setFollowedRules = (val) => {
    setForm(prev => ({ ...prev, followedRules: prev.followedRules === val ? '' : val }));
  };

  // ── Tags ──
  const toggleTag = (key) => {
    setForm(prev => ({
      ...prev,
      tags: prev.tags.includes(key) ? prev.tags.filter(t => t !== key) : [...prev.tags, key],
    }));
  };

  // Older custom tags that aren't in the built-in lists — still shown so they can be removed
  const extraTags = useMemo(
    () => form.tags.filter(t => !TAG_META[t]),
    [form.tags]
  );

  const handleScreenshot = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const base64 = await compressImage(file);
      set('screenshot', { file, previewUrl: base64, base64, sizeKB: Math.round(base64.length * 0.75 / 1024) });
    } catch (err) {
      console.error('Image compress failed', err);
      alert('Could not process that image. Try another file.');
    }
  }, [set]);

  const handleFileChange  = (e) => { if (e.target.files?.[0]) handleScreenshot(e.target.files[0]); };
  const handleDrop        = (e) => { e.preventDefault(); setImgDrag(false); if (e.dataTransfer.files?.[0]) handleScreenshot(e.dataTransfer.files[0]); };
  const pasteHandler      = useCallback((e) => {
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (item) handleScreenshot(item.getAsFile());
  }, [handleScreenshot]);

  const handleSubmit = async () => {
    // Edit mode only needs a symbol (older / imported trades may not have entry price or type)
    if (!form.symbol || (!isEdit && (!form.tradeType || !form.entryPrice))) {
      alert(isEdit ? 'Symbol is required.' : 'Please fill: Symbol, Trade Type, and Entry Price.');
      return;
    }
    if (isOption && form.side !== 'Call' && form.side !== 'Put') {
      alert('Please choose Call or Put.');
      return;
    }
    setLoading(true);
    try {
      const now = form.date ? new Date(form.date).toISOString() : new Date().toISOString();
      const payload = {
        symbol:     form.symbol,
        tradeType:  form.tradeType || undefined,
        // Options are always bought first, so side stays 'Long' (keeps old stats/enums working);
        // Call / Put is stored separately in optionType.
        side:       isOption ? 'Long' : form.side,
        optionType: isOption ? form.side : null,
        entryPrice: parseFloat(form.entryPrice) || null,
        sl:         parseFloat(form.sl)         || null,
        tp:         parseFloat(form.tp)         || null,
        rr:         rrNum,
        // Exit is derived from the outcome: Win → TP · Loss → SL · Breakeven → Entry
        exitPrice:  isOption ? (calc.exit ?? null)                   : null,
        lots:       isOption ? (parseFloat(form.lots)    || null)    : null,
        lotSize:    isOption ? (parseFloat(form.lotSize) || null)    : null,
        quantity:   isOption ? (calc.qty ?? null)                    : null,
        grossPnl:   isOption ? (calc.gross ?? null)                  : null,
        charges:    isOption ? (calc.charges?.total ?? null)         : null,
        timeframe:  form.timeframe  || null,
        session:    form.session    || null,
        strategy:   form.strategy   || null,
        outcome:    form.outcome    || null,
        followedRules: form.followedRules === 'Yes' ? true : form.followedRules === 'No' ? false : null,
        // Tags: everything selected. Mistake tags are also mirrored into `mistakes` (keeps old stats working).
        tags:       form.tags,
        mistakes:   form.tags.filter(t => MISTAKE_KEYS.includes(t)),
        // Options: risk is auto (lots × lot size × Entry→SL). Other markets: the amount you typed.
        riskAmount: isOption
          ? (calc.risk ?? (parseFloat(form.riskAmount) || null))
          : (parseFloat(form.riskAmount) || null),
        pnl:        finalPnl,
        notes:      form.notes || null,
        date:       now,
      };

      if (isEdit) {
        // new image → send it · removed image → send null · untouched → don't send the field
        if (form.screenshot?.base64)                          payload.screenshot = form.screenshot.base64;
        else if (!form.screenshot && (editingTrade.screenshot || editingTrade.images?.length)) payload.screenshot = null;
        await onUpdate(editingTrade._id ?? editingTrade.id, payload);
      } else {
        await onAdd({ ...payload, screenshot: form.screenshot?.base64 || null });
        setForm(freshForm());
        setSymQuery('');
      }
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (!isEdit) { setForm(freshForm()); setSymQuery(''); }
    onClose();
  };

  const typeMeta = form.tradeType ? TYPE_META[form.tradeType] : null;
  const rrColor  = rrNum === null ? '#4b7a69' : rrNum <= 0 ? '#ff3b5c' : rrNum < 1 ? '#fb923c' : rrNum < 2 ? '#fbbf24' : '#00ff9c';

  const signed = (n) => `${n >= 0 ? '+' : '-'}${cur}${fmtNum(Math.abs(n), inr)}`;

  const chargeRows = calc.charges ? [
    [`Brokerage (2 × ₹${CHARGE_CONFIG.brokeragePerOrder})`, calc.charges.brokerage],
    [`STT (${CHARGE_CONFIG.sttSellPct}% on sell)`,          calc.charges.stt],
    [`Exchange txn (${CHARGE_CONFIG.exchangePct[optionCfg.exchange]}%)`, calc.charges.exch],
    ['SEBI fee (₹10 / crore)',                              calc.charges.sebi],
    [`Stamp duty (${CHARGE_CONFIG.stampBuyPct}% on buy)`,   calc.charges.stamp],
    [`GST (${CHARGE_CONFIG.gstPct}%)`,                      calc.charges.gst],
  ] : [];

  const resultTone = calc.pnl !== null ? toneOf(calc.pnl) : TONES.flat;

  const selectedMistakes  = form.tags.filter(t => TAG_META[t]?.kind === 'bad').length;
  const selectedPositives = form.tags.filter(t => TAG_META[t]?.kind === 'good').length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Edit Trade' : 'New Trade'}>
      <div ref={themeShell} className="atm-root space-y-4 max-h-[82vh] overflow-y-auto custom-scroll" onPaste={pasteHandler}>

        <div className="atm-prompt">
          <span className="min-w-0 truncate">
            <b>trader@journal</b>:~$ ./trade {isEdit ? '--edit' : '--new'}{form.symbol ? ` ${form.symbol}` : ''}
            <i className="atm-cur" aria-hidden="true" />
          </span>
          <span className="atm-live"><i aria-hidden="true" />REC</span>
        </div>

        {/* Date */}
        <Field label="Trade Date">
          <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className={inputCls} />
        </Field>

        {/* Symbol */}
        <Field label="Symbol *">
          <div className="relative" ref={symRef}>
            <div className="relative">
              {typeMeta && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base pointer-events-none select-none">{typeMeta.icon}</span>}
              <input
                value={symQuery}
                onChange={handleSymbolInput}
                onFocus={() => symQuery.length > 0 && setSymOpen(true)}
                placeholder="Type symbol or name…"
                autoComplete="off"
                className={inputCls + (typeMeta ? ' pl-9' : '') + ' uppercase'}
              />
              {typeMeta && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold px-2 py-0.5 rounded-sm"
                  style={{ color: typeMeta.color, background: typeMeta.color + '1a', border: `1px solid ${typeMeta.color}33` }}>
                  {isOption ? 'OPTIONS' : form.tradeType.toUpperCase()}
                </span>
              )}
            </div>
            {symOpen && symResults.length > 0 && (
              <div className="absolute z-50 top-full mt-2 left-0 right-0 bg-[#07100d] border border-[#00ff9c]/20 rounded-sm shadow-2xl overflow-hidden">
                {symResults.map(r => {
                  const m = TYPE_META[r.type];
                  return (
                    <button key={r.s} type="button" onMouseDown={() => selectSymbol(r)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[#00ff9c]/10 transition-colors text-left">
                      <span className="text-lg">{m.icon}</span>
                      <div className="flex-1 min-w-0">
                        <span className="text-white text-sm font-bold">{r.s}</span>
                        <span className="text-[#5f9a85] text-xs ml-2 truncate">{r.label}</span>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-sm"
                        style={{ color: m.color, background: m.color + '1a' }}>{r.type}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Field>

        {/* Direction  /  Option type (Call / Put) */}
        <Field label={isOption ? 'Option Type *' : 'Direction *'}>
          <div className="flex gap-2">
            {(isOption ? ['Call', 'Put'] : ['Long', 'Short']).map(s => {
              const bullish = s === 'Long' || s === 'Call';
              const label =
                s === 'Long' ? '▲ Long' : s === 'Short' ? '▼ Short' :
                s === 'Call' ? '▲ Call (CE)' : '▼ Put (PE)';
              return (
                <button key={s} type="button" onClick={() => set('side', s)}
                  className={`flex-1 py-2.5 rounded-sm text-sm font-bold transition-all border
                    ${form.side === s
                      ? bullish
                        ? 'bg-[#00ff9c]/20 text-[#00ff9c] border-[#00ff9c]/50 shadow-[0_0_18px_rgba(0,255,156,.35)]'
                        : 'bg-[#ff3b5c]/20 text-[#ff3b5c] border-[#ff3b5c]/50 shadow-[0_0_18px_rgba(255,59,92,.35)]'
                      : 'bg-transparent text-[#5f9a85] border-[#00ff9c]/20 hover:border-[#00ff9c]/50 hover:text-[#c9ffe9]'}`}>
                  {label}
                </button>
              );
            })}
          </div>
          {isOption && !form.side && (
            <p className="text-[#fbbf24] text-[10px] mt-1.5">
              Select Call or Put for this trade.
            </p>
          )}
          {isOption && (
            <p className="text-[#4b7a69] text-[10px] mt-1.5">
              Call and Put are both bought first — enter your buy premium as Entry (SL &lt; Entry &lt; TP). The exit premium is taken from your Take Profit / Stop Loss / Entry based on the outcome you pick.
            </p>
          )}
        </Field>

        {/* Price Ladder */}
        <Field label={isOption ? 'Premium Levels' : 'Price Levels'}>
          <PriceLadder tp={form.tp} entryPrice={form.entryPrice} sl={form.sl} onChange={set} />
        </Field>

        {/* Options: quantity (the only extra inputs — no exit price) */}
        {isOption && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Lots">
              <input type="number" min="1" value={form.lots} onChange={e => set('lots', e.target.value)} onWheel={e => e.target.blur()} placeholder="1" className={inputCls} />
            </Field>
            <Field label="Lot Size">
              <input type="number" min="1" value={form.lotSize} onChange={e => set('lotSize', e.target.value)} onWheel={e => e.target.blur()} placeholder={String(optionCfg.lotSize)} className={inputCls} />
            </Field>
          </div>
        )}

        {/* RR Card */}
        {(form.entryPrice || form.sl || form.tp) && (
          <div className="rounded-sm px-4 py-3 border flex items-center justify-between transition-all"
            style={{ background: rrColor + '0d', borderColor: rrColor + '30' }}>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-[#5f9a85] font-medium mb-0.5">Risk : Reward</div>
              {rrNum === null || rrNum <= 0 ? (
                <div className="text-[#ff3b5c] text-xs flex items-center gap-1.5">
                  ⚠ Invalid — {isOption ? 'premium must satisfy SL < Entry < TP' : `check SL/TP for ${form.side}`}
                </div>
              ) : (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[#8fd9bd] text-sm">1 :</span>
                  <span className="atm-glow text-2xl font-black tabular-nums" style={{ color: rrColor }}>{rr}</span>
                  <span className="text-xs ml-1" style={{ color: rrColor }}>{rrNum >= 2 ? '✓ Great' : rrNum >= 1 ? 'Okay' : 'Poor'}</span>
                </div>
              )}
            </div>
            {rrNum !== null && rrNum > 0 && (
              <div className="flex gap-1 items-end h-8">
                <div className="w-3 rounded-sm bg-[#ff3b5c]/40" style={{ height: '40%' }} />
                <div className="w-3 rounded-sm" style={{ height: `${Math.min(rrNum * 40, 100)}%`, background: rrColor + 'aa' }} />
              </div>
            )}
          </div>
        )}

        {/* Outcome — drives the exit price and the money below */}
        <Field label="Outcome">
          <div className="flex gap-2">
            {[
              { label:'Win',       style:'bg-[#00ff9c]/20 text-[#00ff9c] border-[#00ff9c]/50 shadow-[0_0_14px_rgba(0,255,156,0.28)]' },
              { label:'Loss',      style:'bg-[#ff3b5c]/20 text-[#ff3b5c] border-[#ff3b5c]/50 shadow-[0_0_14px_rgba(255,59,92,0.28)]' },
              { label:'Breakeven', style:'bg-[#8fd9bd]/20 text-[#8fd9bd] border-[#00ff9c]/50/40' },
            ].map(o => (
              <button key={o.label} type="button"
                onClick={() => pickOutcome(o.label)}
                className={`flex-1 py-2 rounded-sm text-xs font-bold border transition-all
                  ${form.outcome === o.label ? o.style : 'bg-transparent text-[#5f9a85] border-[#00ff9c]/20 hover:border-[#00ff9c]/50'}`}>
                {o.label === 'Win' ? '✓ ' : o.label === 'Loss' ? '✗ ' : '→ '}{o.label}
              </button>
            ))}
          </div>

          {isOption && form.exitPrice !== '' && (
            <div className="mt-2 flex items-center justify-between gap-2 bg-[#fbbf24]/[0.08] border border-[#fbbf24]/20 rounded-sm px-3 py-2">
              <span className="text-[#fbbf24]/80 text-[11px] leading-snug">
                Using this trade's saved exit ({cur}{form.exitPrice}). Pick an outcome or edit the levels to recalculate from Entry / TP / SL.
              </span>
              <button type="button" onClick={() => set('exitPrice', '')}
                className="shrink-0 text-[10px] text-[#fbbf24] hover:text-white font-semibold">
                Use levels
              </button>
            </div>
          )}

          {isOption && form.exitPrice === '' && (
            <p className="text-[#4b7a69] text-[10px] mt-1.5">
              {calc.exit
                ? <>Exit auto-set to <span className="text-[#22d3ee] font-semibold">{cur}{calc.exit}</span> ({calc.exitSource}).</>
                : 'Exit comes from your levels: Win → Take Profit · Loss → Stop Loss · Breakeven → Entry.'}
            </p>
          )}
        </Field>

        {/* ── Risk & P&L — all automatic, with an optional override at the bottom ── */}
        <div className="atm-hud atm-panel border border-[#00ff9c]/20 rounded-sm p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest text-[#5f9a85] font-medium"><span aria-hidden="true" className="text-[#2b4a3f] mr-1.5">//</span>Risk & P&L</span>
            {isOption && <span className="text-[10px] text-[#4b7a69]">{optionCfg.exchange} options · auto</span>}
          </div>

          {/* Risk amount: auto for options, one input for other markets (needed for position sizing) */}
          {isOption ? (
            <div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-sm border border-[#ff3b5c]/20 bg-[#ff3b5c]/[0.06] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-[#ff3b5c]/60 mb-0.5">Risk Amount · auto</p>
                  <p className="text-[#ff3b5c] font-black text-lg tabular-nums">
                    {calc.risk !== null ? `₹${fmt(calc.risk)}` : '—'}
                  </p>
                </div>
                <div className="rounded-sm border border-[#00ff9c]/20 bg-[#00ff9c]/[0.06] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-[#00ff9c]/60 mb-0.5">Reward · auto</p>
                  <p className="text-[#00ff9c] font-black text-lg tabular-nums">
                    {calc.reward !== null ? `₹${fmt(calc.reward)}` : '—'}
                  </p>
                </div>
              </div>
              <p className="text-[#4b7a69] text-[10px] mt-1.5">
                {calc.qty ? <>Qty {form.lots} × {form.lotSize} = <span className="text-[#8fd9bd] font-semibold">{calc.qty}</span> · </> : null}
                From Entry → SL / TP, before charges.
              </p>
            </div>
          ) : (
            <div>
              <label className="text-[10px] text-[#5f9a85] uppercase tracking-widest block mb-1.5">Risk Amount ({cur})</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5f9a85] text-sm font-bold">{cur}</span>
                <input type="number" value={form.riskAmount} onChange={e => set('riskAmount', e.target.value)} onWheel={e => e.target.blur()} placeholder="How much are you risking?" className={inputCls + ' pl-7'} />
              </div>
              <p className="text-[#4b7a69] text-[10px] mt-1">
                Position size for this market — profit and loss are calculated from this and your Entry / SL / TP.
              </p>
            </div>
          )}

          {/* Calculated result */}
          {form.outcome && calc.pnl !== null ? (
            <div className={`rounded-sm border p-4 flex items-center justify-between ${resultTone.box}`}>
              <div>
                <p className={`text-[10px] uppercase tracking-widest mb-1 ${resultTone.sub}`}>
                  Calculated P&L{isOption ? ' · net of charges' : ''}
                </p>
                <p className={`atm-glow font-black text-3xl tabular-nums ${resultTone.text}`}>{signed(calc.pnl)}</p>
              </div>
              <div className={`text-right text-[11px] ${resultTone.sub}`}>
                {isOption
                  ? <>
                      <div>Exit {cur}{calc.exit}</div>
                      <div className="opacity-70">{calc.exitSource}</div>
                      {calc.gross !== null && <div className="opacity-70 mt-1">Gross {signed(calc.gross)}</div>}
                    </>
                  : form.outcome === 'Win' && rr
                    ? <span className="text-3xl font-black opacity-40">1:{rr}</span>
                    : <span className="text-3xl font-black opacity-40">{form.outcome === 'Loss' ? '✗' : '→'}</span>}
              </div>
            </div>
          ) : form.outcome ? (
            <div className="rounded-sm border border-dashed border-[#00ff9c]/25 px-3 py-3 text-center">
              <p className="text-[#5f9a85] text-xs">
                {missing.length
                  ? <>Add <span className="text-[#22d3ee] font-semibold">{missing.join(', ')}</span> to calculate the P&L.</>
                  : 'P&L will be calculated once the levels are valid.'}
              </p>
            </div>
          ) : (scenarios.win !== null || scenarios.loss !== null) ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#00ff9c]/[0.08] border border-[#00ff9c]/20 rounded-sm p-2.5 text-center">
                <p className="text-[#00ff9c]/50 text-[10px] uppercase tracking-wider mb-1">If Win</p>
                <p className="text-[#00ff9c] font-black text-base tabular-nums">{scenarios.win !== null ? signed(scenarios.win) : '—'}</p>
              </div>
              <div className="bg-[#ff3b5c]/[0.08] border border-[#ff3b5c]/20 rounded-sm p-2.5 text-center">
                <p className="text-[#ff3b5c]/50 text-[10px] uppercase tracking-wider mb-1">If Loss</p>
                <p className="text-[#ff3b5c] font-black text-base tabular-nums">{scenarios.loss !== null ? signed(scenarios.loss) : '—'}</p>
              </div>
            </div>
          ) : (
            <p className="text-[#4b7a69] text-xs text-center py-1">
              Fill your levels{isOption ? ' and lots' : ' and risk amount'}, then pick an outcome — the P&L is calculated automatically.
            </p>
          )}

          {/* Options: charges breakdown */}
          {isOption && calc.charges && (
            <div className="rounded-sm border border-[#00ff9c]/15 overflow-hidden">
              <button type="button" onClick={() => setShowCharges(v => !v)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-[#07100d] transition-colors">
                <span className="text-[#8fd9bd] font-semibold">
                  Total charges <span className="text-[#fbbf24] font-bold tabular-nums ml-1">₹{fmt(calc.charges.total)}</span>
                </span>
                <span className="text-[#5f9a85] text-[10px]">{showCharges ? 'Hide ▲' : 'Breakdown ▼'}</span>
              </button>
              {showCharges && (
                <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-[#00ff9c]/15">
                  <div className="flex items-center justify-between text-[11px] text-[#5f9a85] pb-1">
                    <span>Turnover</span>
                    <span className="text-[#c9ffe9] font-semibold tabular-nums">₹{fmt(calc.charges.buyTurnover + calc.charges.sellTurnover)}</span>
                  </div>
                  {chargeRows.map(([label, amt]) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className="text-[#5f9a85]">{label}</span>
                      <span className="text-[#c9ffe9] tabular-nums">₹{fmt(amt)}</span>
                    </div>
                  ))}
                  <p className="text-[#3d6355] text-[10px] pt-1">
                    Assumes you sold before expiry. An in-the-money option left to be exercised attracts STT on intrinsic value instead.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Overall total — editable override */}
          <div className="border-t border-[#00ff9c]/15 pt-3">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] text-[#5f9a85] uppercase tracking-widest block">
                Overall Total P&L ({cur})
                <span className="ml-2 normal-case text-[#4b7a69]">edit to override</span>
              </label>
              {form.manualPnl !== '' && (
                <button type="button" onClick={() => set('manualPnl', '')}
                  className="text-[10px] text-[#22d3ee] hover:text-[#22d3ee] font-semibold">
                  ↺ Reset to auto
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5f9a85] text-sm font-bold">{cur}</span>
              <input
                type="number"
                value={form.manualPnl}
                onChange={e => set('manualPnl', e.target.value)}
                onWheel={e => e.target.blur()}
                placeholder={calc.pnl !== null ? `${fmtNum(Math.abs(calc.pnl), inr)} (auto)` : 'Enter total — sign applied automatically'}
                className={inputCls + ' pl-7 text-lg font-bold'}
              />
            </div>
            <p className="text-[#4b7a69] text-[10px] mt-1">
              {overridden && finalPnl !== null
                ? <>Will be saved as <span className={`font-semibold ${finalPnl >= 0 ? 'text-[#00ff9c]' : 'text-[#ff3b5c]'}`}>{signed(finalPnl)}</span>
                    {calc.pnl !== null && <> · calculated was {signed(calc.pnl)}</>}</>
                : 'Leave blank to use the calculated total · for Win / Loss the sign follows your outcome (type a minus to force a negative).'}
            </p>
          </div>
        </div>

        {/* Timeframe */}
        <Field label="Timeframe">
          <div className="flex flex-wrap gap-1.5">
            {TIMEFRAMES.map(tf => (
              <button key={tf} type="button" onClick={() => set('timeframe', form.timeframe === tf ? '' : tf)}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold border transition-all
                  ${form.timeframe === tf
                    ? 'bg-[#22d3ee]/20 text-[#22d3ee] border-[#22d3ee]/60 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                    : 'bg-transparent text-[#5f9a85] border-[#00ff9c]/20 hover:border-[#00ff9c]/50 hover:text-[#e8fff6]'}`}>
                {tf}
              </button>
            ))}
          </div>
        </Field>

        {/* Session */}
        <Field label="Session">
          <div className="flex flex-wrap gap-1.5">
            {SESSIONS.map(s => {
              const active = form.session === s.name;
              return (
                <button key={s.name} type="button"
                  title={s.hours}
                  onClick={() => set('session', active ? '' : s.name)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-semibold border transition-all flex items-center gap-1.5
                    ${active ? '' : 'bg-transparent text-[#5f9a85] border-[#00ff9c]/20 hover:border-[#00ff9c]/50 hover:text-[#e8fff6]'}`}
                  style={active ? {
                    color: s.color,
                    background: s.color + '22',
                    borderColor: s.color + '80',
                    boxShadow: `0 0 14px ${s.color}22`,
                  } : undefined}>
                  <span>{s.icon}</span>{s.name}
                </button>
              );
            })}
          </div>
          <p className="text-[#4b7a69] text-[10px] mt-1.5">
            {form.session
              ? `${form.session} session · ${SESSIONS.find(s => s.name === form.session)?.hours}`
              : 'Which market session did you take this trade in? (optional)'}
          </p>
        </Field>

        {/* ── Strategy Picker ── */}
        <Field label="Strategy">
          <div className="space-y-2">
            <div className="flex gap-2">
              <button type="button"
                onClick={() => setStratPicker(p => !p)}
                className={`flex-1 ${inputCls} text-left flex items-center justify-between`}>
                <span className={form.strategy ? 'text-white' : 'text-[#4b7a69]'}>
                  {form.strategy || 'Select strategy…'}
                </span>
                <span className="text-[#5f9a85] text-xs ml-2">{stratPicker ? '▲' : '▼'}</span>
              </button>
              {form.strategy && (
                <button type="button"
                  onClick={() => set('strategy', '')}
                  title="Clear strategy"
                  className="px-3 py-2 bg-[#050b09] border border-[#00ff9c]/20 rounded-sm text-[#5f9a85] hover:text-[#ff3b5c] hover:border-[#ff3b5c]/40 text-sm transition-all">
                  ✕
                </button>
              )}
              <button type="button"
                onClick={() => refresh()}
                title="Sync setups from Playbook"
                className="px-3 py-2 bg-[#050b09] border border-[#00ff9c]/20 rounded-sm text-[#5f9a85] hover:text-[#22d3ee] hover:border-[#22d3ee]/40 text-sm transition-all">
                ⟳
              </button>
            </div>

            {stratPicker && (
              <div className="bg-[#07100d] border border-[#00ff9c]/20 rounded-sm p-3 space-y-3">

                {/* ── Sync status / error ── */}
                {setupsError && (
                  <div className="flex items-start gap-2 bg-[#ff3b5c]/[0.08] border border-[#ff3b5c]/20 rounded-sm px-3 py-2">
                    <span className="text-[#ff3b5c] text-[11px] flex-1 leading-snug">Couldn't sync Playbook: {setupsError}</span>
                    <button type="button" onClick={() => refresh()} className="text-[10px] text-[#ff3b5c] hover:text-white font-semibold">Retry</button>
                  </div>
                )}
                {setupsLoading && (
                  <p className="text-[#5f9a85] text-[11px] px-1">Loading Playbook setups…</p>
                )}

                {/* ── Playbook setups grouped by category ── */}
                {hasPlaybookSetups && (
                  <>
                    <div className="flex items-center gap-2 px-1">
                      <span className="text-[10px] uppercase tracking-widest text-[#22d3ee]/80 font-semibold">📖 Playbook</span>
                      <div className="flex-1 h-px bg-[#22d3ee]/15" />
                    </div>

                    {Object.entries(groupedSetups).map(([cat, items]) => (
                      <div key={cat}>
                        <div className="text-[10px] uppercase tracking-widest text-[#5f9a85] font-medium mb-1.5 px-1">
                          {cat}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {items.map(s => (
                            <button key={s._id} type="button"
                              onClick={() => { set('strategy', s.name); setStratPicker(false); }}
                              title={s.description || s.name}
                              className={`px-3 py-1.5 rounded-sm text-xs font-medium border transition-all
                                ${form.strategy === s.name
                                  ? 'bg-[#22d3ee]/20 text-[#22d3ee] border-[#22d3ee]/60 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                                  : 'bg-[#07100d] text-[#8fd9bd] border-[#00ff9c]/20 hover:border-[#22d3ee]/40 hover:text-[#e8fff6]'}`}>
                              {s.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                )}

                {/* ── Built-in strategies not in Playbook ── */}
                {hasLocalOnly && (
                  <div>
                    {hasPlaybookSetups && (
                      <div className="flex items-center gap-2 px-1">
                        <span className="text-[10px] uppercase tracking-widest text-[#5f9a85]/60 font-semibold">Other</span>
                        <div className="flex-1 h-px bg-[#00ff9c]/20" />
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {localOnly.map(s => (
                        <button key={s} type="button"
                          onClick={() => { set('strategy', s); setStratPicker(false); }}
                          className={`px-3 py-1.5 rounded-sm text-xs font-medium border transition-all
                            ${form.strategy === s
                              ? 'bg-[#22d3ee]/20 text-[#22d3ee] border-[#22d3ee]/60 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                              : 'bg-[#07100d] text-[#8fd9bd] border-[#00ff9c]/20 hover:border-[#00ff9c]/50 hover:text-[#e8fff6]'}`}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Empty state ── */}
                {!setupsLoading && !hasPlaybookSetups && !hasLocalOnly && (
                  <div className="text-center py-4 space-y-1">
                    <p className="text-[#5f9a85] text-xs">No strategies yet.</p>
                    <p className="text-[#4b7a69] text-[10px]">
                      Add setups in the <span className="text-[#22d3ee]">Playbook</span> page — they appear here automatically.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </Field>

        {/* ── Discipline: Yes / No only ── */}
        <Field label="Did you follow all your rules?">
          <div className="flex gap-2">
            {[
              { label: 'Yes', icon: '✓', style: 'bg-[#00ff9c]/20 text-[#00ff9c] border-[#00ff9c]/50 shadow-[0_0_14px_rgba(0,255,156,0.28)]' },
              { label: 'No',  icon: '✗', style: 'bg-[#ff3b5c]/20 text-[#ff3b5c] border-[#ff3b5c]/50 shadow-[0_0_14px_rgba(255,59,92,0.28)]' },
            ].map(o => (
              <button key={o.label} type="button" onClick={() => setFollowedRules(o.label)}
                className={`flex-1 py-2 rounded-sm text-xs font-bold border transition-all
                  ${form.followedRules === o.label ? o.style : 'bg-transparent text-[#5f9a85] border-[#00ff9c]/20 hover:border-[#00ff9c]/50'}`}>
                {o.icon} {o.label}
              </button>
            ))}
          </div>
        </Field>

        {/* Screenshot */}
        <Field label="Trade Screenshot">
          {form.screenshot ? (
            <div className="relative rounded-sm overflow-hidden border border-[#00ff9c]/20 group">
              <img src={form.screenshot.previewUrl} alt="Trade screenshot" className="w-full max-h-52 object-cover" />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                <button type="button" onClick={() => fileRef.current?.click()} className="text-xs bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-sm backdrop-blur-sm">Replace</button>
                <button type="button" onClick={() => set('screenshot', null)} className="text-xs bg-[#ff3b5c]/20 hover:bg-[#ff3b5c]/40 text-[#ff3b5c] px-3 py-1.5 rounded-sm backdrop-blur-sm">Remove</button>
              </div>
              <div className="absolute bottom-2 right-2 bg-black/60 text-[#c9ffe9] text-[10px] px-2 py-1 rounded-sm backdrop-blur-sm">
                {form.screenshot.sizeKB ? `${form.screenshot.sizeKB} KB` : 'Saved'}
              </div>
            </div>
          ) : (
            <div
              onDragOver={e => { e.preventDefault(); setImgDrag(true); }}
              onDragLeave={() => setImgDrag(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-sm p-6 text-center cursor-pointer transition-all
                ${imgDrag ? 'border-[#22d3ee]/70 bg-[#22d3ee]/5' : 'border-[#00ff9c]/20 hover:border-[#22d3ee]/40 hover:bg-[#22d3ee]/5'}`}>
              <div className="text-3xl mb-2">📸</div>
              <p className="text-[#c9ffe9] text-sm font-medium">Drop image here</p>
              <p className="text-[#5f9a85] text-xs mt-1">or click to browse · or paste <span className="text-[#22d3ee]">Ctrl+V</span></p>
              <p className="text-[#3d6355] text-[10px] mt-2">Stored securely in MongoDB</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </Field>

        {/* ── Tags: what went wrong + what went right ── */}
        <Field label="Tags">
          <div className="space-y-3">
            {/* Mistakes */}
            <div className="bg-[#ff3b5c]/5 border border-[#ff3b5c]/15 rounded-sm p-3">
              <p className="text-[10px] uppercase tracking-widest text-[#ff3b5c]/80 font-semibold mb-2.5">
                What went wrong? <span className="normal-case tracking-normal font-normal text-[#4b7a69]">(select all that apply)</span>
                {selectedMistakes > 0 && <span className="ml-2 text-[#ff3b5c]">· {selectedMistakes}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {MISTAKE_TAGS.map(m => (
                  <TagChip key={m.key} tag={m.key} icon={m.icon} kind="bad"
                    active={form.tags.includes(m.key)} onClick={() => toggleTag(m.key)} />
                ))}
              </div>
            </div>

            {/* Positives */}
            <div className="bg-[#00ff9c]/5 border border-[#00ff9c]/15 rounded-sm p-3">
              <p className="text-[10px] uppercase tracking-widest text-[#00ff9c]/80 font-semibold mb-2.5">
                What went right? <span className="normal-case tracking-normal font-normal text-[#4b7a69]">(select all that apply)</span>
                {selectedPositives > 0 && <span className="ml-2 text-[#00ff9c]">· {selectedPositives}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {POSITIVE_TAGS.map(p => (
                  <TagChip key={p.key} tag={p.key} icon={p.icon} kind="good"
                    active={form.tags.includes(p.key)} onClick={() => toggleTag(p.key)} />
                ))}
              </div>
            </div>

            {/* Older custom tags (kept so nothing is lost; click to remove) */}
            {extraTags.length > 0 && (
              <div className="bg-[#050b09] border border-[#00ff9c]/20 rounded-sm p-3">
                <p className="text-[10px] uppercase tracking-widest text-[#5f9a85] font-semibold mb-2.5">
                  Other tags <span className="normal-case tracking-normal font-normal text-[#4b7a69]">(click to remove)</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {extraTags.map(t => (
                    <TagChip key={t} tag={t} icon="🏷️" kind="other" active onClick={() => toggleTag(t)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </Field>

        {/* Notes */}
        <Field label="Notes">
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} placeholder="Setup rationale, emotions, lessons learned…" className={inputCls + ' resize-none'} />
        </Field>

        {/* Actions */}
        <div className="atm-actions">
          <button type="button" className="atm-action atm-cancel" onClick={handleCancel}>
            ✕ Cancel
          </button>
          <button type="button" className="atm-action atm-save" onClick={handleSubmit} disabled={loading}>
            {loading
              ? <span className="flex items-center justify-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#04080a]/30 border-t-[#04080a] animate-spin" />
                  Saving…
                </span>
              : isEdit ? '▶ Update Trade' : '▶ Save Trade'
            }
          </button>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&display=swap');
        @keyframes atm-blink { 50% { opacity: 0; } }
        @keyframes atm-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(255,59,92,.6); } 50% { box-shadow: 0 0 0 4px rgba(255,59,92,0); } }

        .atm-root { position: relative; padding: 2px 6px 0 2px; color: #c9ffe9; color-scheme: dark; }

        /* ── modal frame ── */
        .atm-shell {
          background:
            radial-gradient(520px 260px at 0% 0%, rgba(0,255,156,.11), transparent 70%),
            radial-gradient(420px 240px at 100% 0%, rgba(34,211,238,.07), transparent 70%),
            linear-gradient(rgba(0,255,156,.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,255,156,.035) 1px, transparent 1px),
            #04080a !important;
          background-size: auto, auto, 32px 32px, 32px 32px, auto !important;
          border: 1px solid rgba(0,255,156,.35) !important;
          border-radius: 4px !important;
          box-shadow: 0 0 0 1px rgba(0,0,0,.6), 0 0 44px rgba(0,255,156,.16), 0 32px 96px rgba(0,0,0,.8) !important;
          scrollbar-width: thin; scrollbar-color: #2b4a3f transparent;
        }
        .atm-shell-body { background: transparent !important; }
        .atm-shell-head {
          background: linear-gradient(90deg, rgba(0,255,156,.1), rgba(0,255,156,.015)) #04080a !important;
          border-color: rgba(0,255,156,.22) !important;
          font-family: 'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace;
        }
        .atm-shell-head :is(h1,h2,h3,h4) {
          color: #00ff9c !important; font-family: inherit; font-weight: 800; text-transform: uppercase;
          letter-spacing: .14em; text-shadow: 0 0 14px rgba(0,255,156,.55);
        }
        .atm-shell-head :is(h1,h2,h3,h4)::before { content: '//'; margin-right: 8px; color: #2b4a3f; text-shadow: none; }
        .atm-shell-head button {
          color: #5f9a85 !important; border: 1px solid rgba(0,255,156,.2); border-radius: 3px;
          display: inline-flex; align-items: center; justify-content: center; min-width: 30px; min-height: 30px;
          transition: all .15s;
        }
        .atm-shell-head button:hover {
          color: #ff3b5c !important; border-color: rgba(255,59,92,.55); background: rgba(255,59,92,.1);
          box-shadow: 0 0 14px rgba(255,59,92,.25);
        }

        .atm-root, .atm-root button, .atm-root input, .atm-root textarea {
          font-family: 'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace;
        }
        .atm-root ::selection { background: #00ff9c; color: #04080a; }
        .atm-root button { transition: all .15s; }
        .atm-root button:hover:not(:disabled) { filter: brightness(1.2); }
        .atm-root button:active:not(:disabled) { transform: scale(.98); }
        .atm-root button:focus-visible { outline: 1px solid #22d3ee; outline-offset: 2px; }
        .atm-root input:not([type="file"]):focus-visible, .atm-root textarea:focus-visible { caret-color: #00ff9c; }
        .atm-root input[type="date"]::-webkit-calendar-picker-indicator {
          cursor: pointer; filter: invert(70%) sepia(80%) saturate(600%) hue-rotate(90deg);
        }

        .atm-prompt {
          display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px;
          font-size: 10.5px; color: #5f9a85; background: rgba(0,255,156,.05);
          border: 1px solid rgba(0,255,156,.18); border-radius: 3px;
        }
        .atm-prompt b { color: #00ff9c; }
        .atm-cur { display: inline-block; width: 6px; height: 11px; margin-left: 5px; vertical-align: -1px;
          background: #00ff9c; box-shadow: 0 0 6px #00ff9c; animation: atm-blink 1s steps(1) infinite; }
        .atm-live { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; color: #ff3b5c; font-weight: 800; letter-spacing: .12em; font-size: 9px; }
        .atm-live i { width: 6px; height: 6px; border-radius: 50%; background: #ff3b5c; animation: atm-pulse 1.6s ease-in-out infinite; }

        .atm-label { display: block; margin-bottom: 6px; font-size: 10px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #5f9a85; }
        .atm-label span { margin-right: 6px; color: #00ff9c; }

        .atm-hud { position: relative; }
        .atm-hud::before, .atm-hud::after { content: ''; position: absolute; width: 11px; height: 11px; border: 0 solid #00ff9c; pointer-events: none; z-index: 2; }
        .atm-hud::before { top: -2px; left: -2px; border-top-width: 2px; border-left-width: 2px; }
        .atm-hud::after  { bottom: -2px; right: -2px; border-bottom-width: 2px; border-right-width: 2px; }
        .atm-panel { background: linear-gradient(160deg, rgba(9,19,16,.95), rgba(5,9,9,.97)); }
        .atm-glow { text-shadow: 0 0 14px color-mix(in srgb, currentColor 60%, transparent); }

        .atm-actions {
          position: sticky; bottom: 0; z-index: 20; display: flex; gap: 10px; margin-right: -4px; padding: 12px 4px 4px 0;
          background: linear-gradient(to top, #04080a 75%, rgba(4,8,10,0));
        }
        .atm-action { flex: 1; padding: 11px 14px; border-radius: 3px; border: 1px solid; cursor: pointer;
          font-size: 11px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
        .atm-cancel { color: #5f9a85; border-color: rgba(0,255,156,.2); background: #050b09; }
        .atm-cancel:hover { color: #ff3b5c; border-color: rgba(255,59,92,.5); box-shadow: 0 0 14px rgba(255,59,92,.2); }
        .atm-save { color: #04080a; border-color: #00ff9c; background: #00ff9c; box-shadow: 0 0 18px rgba(0,255,156,.35); }
        .atm-save:hover:not(:disabled) { box-shadow: 0 0 28px rgba(0,255,156,.6); }
        .atm-save:disabled { opacity: .6; cursor: wait; }

        .no-spinner::-webkit-outer-spin-button,
        .no-spinner::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .no-spinner { -moz-appearance: textfield; }
        .custom-scroll::-webkit-scrollbar { width: 3px; }
        .custom-scroll::-webkit-scrollbar-track { background: transparent; }
        .custom-scroll::-webkit-scrollbar-thumb { background: #2b4a3f; border-radius: 99px; }
        .custom-scroll::-webkit-scrollbar-thumb:hover { background: #00ff9c; }

        @media (prefers-reduced-motion: reduce) { .atm-cur, .atm-live i { animation: none; } }
      `}</style>
    </Modal>
  );
};

export default AddTradeModal;