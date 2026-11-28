import { useState, useMemo, useRef, useEffect } from 'react';
import {
  ChevronLeft, ChevronRight, ChevronDown, X, MousePointerClick,
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { useBreakpoint } from '../../hooks/useBreakpoint';
import dayjs from 'dayjs';

// ── theme ─────────────────────────────────────────────────────────────────────
const GREEN = '#00ff9c';
const RED   = '#ff3b5c';
const CYAN  = '#22d3ee';
const TXT   = '#c9ffe9';
const DIM   = '#4b7a69';
const DIM2  = '#2b4a3f';
const MONO  = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";

const rgb      = v => (v >= 0 ? '0,255,156' : '255,59,92');
const pColor   = v => (v >= 0 ? GREEN : RED);
const pBg      = v => `rgba(${rgb(v)},0.07)`;
const pBorder  = v => `rgba(${rgb(v)},0.28)`;
const wkBg     = v => `rgba(${rgb(v)},0.05)`;
const wkBorder = v => `rgba(${rgb(v)},0.18)`;

const PANEL_BG = 'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))';

// short currency for tiny phone cells: $1.2k, -$340
const compactCurrency = v => {
  const abs = Math.abs(v);
  const body = abs >= 1000 ? `${(abs / 1000).toFixed(1)}k` : abs.toFixed(0);
  return `${v < 0 ? '-' : ''}$${body}`;
};

const signed = v => `${v >= 0 ? '+' : ''}${formatCurrency(v)}`;

const microLabel = {
  fontSize: 8.5, color: DIM, fontWeight: 700, letterSpacing: '0.12em',
  textTransform: 'uppercase', margin: '0 0 3px',
};

// ── trade-detail helpers ──────────────────────────────────────────────────────
// fields that are never shown in the "details" grid (internal, or shown elsewhere)
const HIDDEN_FIELDS = new Set([
  '_id', '__v', 'id', 'user', 'userId', 'account', 'accountId',
  'createdAt', 'updatedAt', 'pnl', 'r', 'winRate', 'date',
  'symbol', 'notes', 'note', 'screenshot', 'screenshots', 'image', 'images',
]);

// camelCase / snake_case -> "Camel Case"
const prettyLabel = key =>
  key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, c => c.toUpperCase());

const prettyValue = v => {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
};

// ── DayCell ────────────────────────────────────────────────────────────────────
const DayCell = ({ slot, isToday, isSelected, onDayClick, isMobile }) => {
  const [hovered, setHovered] = useState(false);
  const { day, isCurrentMonth, dateKey, data } = slot;

  const minH = isMobile ? 66 : 80;
  const pad  = isMobile ? '4px 3px' : '6px 8px';
  const rad  = isMobile ? 3 : 4;

  // ghost cell (prev / next month)
  if (!isCurrentMonth) {
    return (
      <div style={{
        minHeight: minH, borderRadius: rad, padding: pad,
        background: 'rgba(255,255,255,0.006)',
        border:     '1px solid rgba(0,255,156,0.03)',
        boxSizing:  'border-box',
      }}>
        <span style={{ fontSize: 10, color: '#17302a', fontWeight: 500 }}>{day}</span>
      </div>
    );
  }

  const canClick = !!data;
  // hover lift is a mouse-only effect; touch devices fire sticky "hover" on tap
  const hov = hovered && !isMobile;

  const borderColor = isSelected
    ? CYAN
    : isToday
    ? CYAN
    : data
    ? pBorder(data.pnl)
    : hov
    ? 'rgba(0,255,156,0.2)'
    : 'rgba(0,255,156,0.06)';

  const shadows = [];
  if (data) shadows.push(`inset 0 2px 0 rgba(${rgb(data.pnl)},0.55)`);
  if (hov && canClick) shadows.push('0 12px 32px rgba(0,0,0,0.55)', `0 0 0 1px ${pBorder(data.pnl)}`);
  if (isSelected) shadows.push(`0 0 0 1px ${CYAN}`, '0 0 18px rgba(34,211,238,0.35)');
  else if (isToday) shadows.push('0 0 10px rgba(34,211,238,0.18)');

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => canClick && onDayClick?.(dateKey)}
      style={{
        minHeight:  minH,
        minWidth:   0,
        borderRadius: rad,
        padding:    pad,
        boxSizing:  'border-box',
        position:   'relative',
        zIndex:     hov ? 20 : 1,
        cursor:     canClick ? 'pointer' : 'default',

        background: isSelected && data
          ? `rgba(${rgb(data.pnl)},0.13)`
          : data
          ? pBg(data.pnl)
          : hov ? 'rgba(0,255,156,0.03)' : 'rgba(255,255,255,0.016)',

        border: `1px ${isToday && !isSelected ? 'dashed' : 'solid'} ${borderColor}`,
        boxShadow: shadows.length ? shadows.join(',') : 'none',

        transform: hov && canClick
          ? 'scale(1.06) translateY(-4px)'
          : 'scale(1) translateY(0)',

        transition: 'transform 0.18s cubic-bezier(.34,1.56,.64,1), box-shadow 0.18s ease, background 0.12s, border-color 0.12s',
        display: 'flex', flexDirection: 'column',
        overflow: isMobile ? 'hidden' : 'visible',
      }}
    >
      {/* day number */}
      <span style={{
        fontSize:   10,
        fontWeight: isToday ? 800 : 500,
        color:      isToday ? CYAN : DIM,
        lineHeight: 1,
      }}>
        {day}
      </span>

      {data && (
        <>
          {/* P&L */}
          <span style={{
            fontSize:           isMobile ? 9 : 10.5,
            fontWeight:         800,
            color:              pColor(data.pnl),
            lineHeight:         1.2,
            marginTop:          isMobile ? 3 : 4,
            letterSpacing:      '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace:         'nowrap',
            textShadow:         `0 0 10px rgba(${rgb(data.pnl)},0.4)`,
          }}>
            {data.pnl >= 0 ? '+' : ''}
            {isMobile ? compactCurrency(data.pnl) : formatCurrency(data.pnl)}
          </span>

          {/* trade count */}
          <span style={{ fontSize: isMobile ? 8 : 9, color: DIM, marginTop: 2, whiteSpace: 'nowrap' }}>
            {data.count} trade{data.count > 1 ? 's' : ''}
          </span>

          {/* R-multiple + win rate (stacked on two lines on phones) */}
          <span style={{
            fontSize:           isMobile ? 8 : 8.5,
            color:              DIM2,
            marginTop:          'auto',
            whiteSpace:         'nowrap',
            fontVariantNumeric: 'tabular-nums',
            lineHeight:         isMobile ? 1.25 : undefined,
          }}>
            {data.r != null
              ? `${data.r >= 0 ? '+' : ''}${data.r.toFixed(2)}R`
              : '0.00R'}
            {isMobile ? <br /> : '  '}
            {data.winRate != null
              ? `${data.winRate.toFixed(0)}%`
              : '—'}
          </span>
        </>
      )}
    </div>
  );
};

// ── WeekSummary ───────────────────────────────────────────────────────────────
// Desktop: fixed 108px column beside the week.
// Phone:   full-width strip under the week (no room for an 8th column).
const WeekSummary = ({ weekIndex, pnl, activeDays, isMobile }) => (
  <div style={{
    width:        isMobile ? '100%' : 108,
    minHeight:    isMobile ? 0 : 80,
    flexShrink:   0,
    borderRadius: 4,
    padding:      isMobile ? '7px 12px' : '10px 11px',
    boxSizing:    'border-box',
    background:   activeDays > 0 ? wkBg(pnl) : 'rgba(255,255,255,0.01)',
    border:       `1px solid ${activeDays > 0 ? wkBorder(pnl) : 'rgba(0,255,156,0.05)'}`,
    display:      'flex',
    flexDirection: isMobile ? 'row' : 'column',
    alignItems:    isMobile ? 'center' : 'stretch',
    justifyContent: isMobile ? 'space-between' : 'center',
  }}>
    <span style={{
      fontSize:      8.5,
      color:         DIM,
      fontWeight:    700,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      marginBottom:  isMobile ? 0 : 4,
    }}>
      WK_{String(weekIndex + 1).padStart(2, '0')}
    </span>
    <span style={{
      fontSize:           11.5,
      fontWeight:         800,
      color:              activeDays > 0 ? pColor(pnl) : DIM2,
      letterSpacing:      '-0.04em',
      fontVariantNumeric: 'tabular-nums',
      textShadow:         activeDays > 0 ? `0 0 10px rgba(${rgb(pnl)},0.35)` : 'none',
    }}>
      {activeDays > 0 ? (pnl >= 0 ? '+' : '') + formatCurrency(pnl) : '$0.00'}
    </span>
    <span style={{
      fontSize:   9,
      color:      activeDays > 0
        ? (pnl >= 0 ? 'rgba(0,255,156,0.65)' : 'rgba(255,59,92,0.7)')
        : DIM2,
      fontWeight: 600,
      marginTop:  isMobile ? 0 : 4,
      minWidth:   isMobile ? 48 : undefined,
      textAlign:  isMobile ? 'right' : undefined,
    }}>
      {activeDays > 0
        ? `${pnl >= 0 ? '▲' : '▼'} ${activeDays} ${activeDays === 1 ? 'day' : 'days'}`
        : '—'}
    </span>
  </div>
);

// ── BottomStat ────────────────────────────────────────────────────────────────
const BottomStat = ({ label, value, color }) => (
  <div>
    <p style={{ ...microLabel, fontSize: 8.5 }}>{label}</p>
    <p style={{
      fontSize:           13,
      fontWeight:         800,
      color,
      margin:             0,
      letterSpacing:      '-0.04em',
      fontVariantNumeric: 'tabular-nums',
      textShadow:         `0 0 12px ${color}55`,
    }}>
      {value}
    </p>
  </div>
);

// ── TradeRow (click to expand full trade details) ─────────────────────────────
const TradeRow = ({ trade: t, index, expanded, onToggle, isMobile }) => {
  const pnl  = t.pnl ?? 0;
  const win  = pnl >= 0;
  const sideKey = ['side', 'direction', 'type'].find(k => t[k]);
  const side = sideKey ? String(t[sideKey]).toUpperCase() : '';
  const isLong = /BUY|LONG/.test(side);
  const d    = dayjs(t.date);

  const meta = [
    (t.qty ?? t.quantity) != null && `Qty ${t.qty ?? t.quantity}`,
    t.entry != null && t.exit != null && `${t.entry} → ${t.exit}`,
    t.strategy || t.setup,
  ].filter(Boolean).join('  ·  ');

  const note = t.notes || t.note;

  // every other field on the trade, shown as label / value
  const extraFields = Object.entries(t).filter(([k, v]) =>
    !HIDDEN_FIELDS.has(k) &&
    k !== sideKey &&
    v !== null && v !== undefined && v !== '' &&
    (typeof v !== 'object' || Array.isArray(v))
  );

  const detailItems = [
    { label: 'Date', value: d.format('ddd, MMM D, YYYY') },
    ...extraFields.map(([k, v]) => ({ label: prettyLabel(k), value: prettyValue(v) })),
    { label: 'Result', value: win ? 'WIN' : 'LOSS', color: pColor(pnl) },
    { label: 'P&L', value: signed(pnl), color: pColor(pnl) },
    ...(t.r != null
      ? [{ label: 'R Multiple', value: `${t.r >= 0 ? '+' : ''}${t.r.toFixed(2)}R`, color: pColor(pnl) }]
      : []),
  ];

  const shots = [t.screenshot, t.image, ...(t.screenshots || []), ...(t.images || [])]
    .filter(s => typeof s === 'string' && s);

  return (
    <div style={{
      borderRadius: 4,
      background: `rgba(${rgb(pnl)},0.045)`,
      border: `1px solid ${expanded ? `rgba(${rgb(pnl)},0.38)` : `rgba(${rgb(pnl)},0.14)`}`,
      borderLeft: `3px solid ${pColor(pnl)}`,
      overflow: 'hidden',
      transition: 'border-color 0.15s, box-shadow 0.15s',
      boxShadow: expanded ? `0 0 18px rgba(${rgb(pnl)},0.08)` : 'none',
    }}>
      {/* clickable summary row */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggle}
        onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 12, padding: '10px 12px', cursor: 'pointer', userSelect: 'none',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 9, color: DIM, fontWeight: 700 }}>
              [{String(index + 1).padStart(2, '0')}]
            </span>
            <span style={{ fontSize: 13, fontWeight: 800, color: TXT }}>
              {t.symbol || '—'}
            </span>
            {side && (
              <span style={{
                fontSize: 8.5, fontWeight: 800, letterSpacing: '0.06em',
                padding: '1px 6px', borderRadius: 2,
                color: isLong ? GREEN : RED,
                border: `1px solid ${isLong ? 'rgba(0,255,156,0.35)' : 'rgba(255,59,92,0.35)'}`,
                background: isLong ? 'rgba(0,255,156,0.08)' : 'rgba(255,59,92,0.08)',
              }}>{side}</span>
            )}
          </div>
          {meta && (
            <p style={{
              fontSize: 10, color: DIM, margin: '4px 0 0',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{meta}</p>
          )}
          {!expanded && note && (
            <p style={{
              fontSize: 10, color: DIM2, margin: '3px 0 0', fontStyle: 'italic',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}># {note}</p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{
              display: 'block', fontSize: 14, fontWeight: 800, color: pColor(pnl),
              letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums',
              textShadow: `0 0 12px rgba(${rgb(pnl)},0.4)`,
            }}>
              {signed(pnl)}
            </span>
            {t.r != null && (
              <span style={{
                fontSize: 10, color: pColor(pnl), opacity: 0.6,
                fontVariantNumeric: 'tabular-nums',
              }}>
                {t.r >= 0 ? '+' : ''}{t.r.toFixed(2)}R
              </span>
            )}
          </div>
          <ChevronDown size={15} color={DIM} style={{
            transition: 'transform 0.2s',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }} />
        </div>
      </div>

      {/* expanded details */}
      {expanded && (
        <div style={{
          padding: '12px 14px 14px',
          borderTop: '1px solid rgba(0,255,156,0.08)',
          background: 'rgba(0,0,0,0.25)',
          animation: 'dayFade 0.18s ease',
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(130px, 1fr))',
            gap: '12px 16px',
          }}>
            {detailItems.map(({ label, value, color }) => (
              <div key={label} style={{ minWidth: 0 }}>
                <p style={microLabel}>{label}</p>
                <p style={{
                  fontSize: 12, fontWeight: 700, color: color || TXT, margin: 0,
                  wordBreak: 'break-word', fontVariantNumeric: 'tabular-nums',
                }}>{value}</p>
              </div>
            ))}
          </div>

          {note && (
            <div style={{ marginTop: 14 }}>
              <p style={{ ...microLabel, margin: '0 0 5px' }}>&gt; Notes</p>
              <p style={{
                fontSize: 12, color: '#9fe8cc', margin: 0, lineHeight: 1.55,
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                padding: '9px 11px', borderRadius: 3,
                background: 'rgba(0,255,156,0.03)',
                border: '1px solid rgba(0,255,156,0.1)',
              }}>{note}</p>
            </div>
          )}

          {shots.length > 0 && (
            <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {shots.map((src, i) => (
                <a key={i} href={src} target="_blank" rel="noreferrer">
                  <img src={src} alt={`Trade screenshot ${i + 1}`} style={{
                    maxWidth: '100%', maxHeight: 220, borderRadius: 3,
                    border: '1px solid rgba(0,255,156,0.18)',
                  }} />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ── DayDetails ────────────────────────────────────────────────────────────────
const DayDetails = ({ dateKey, dayTrades, isMobile, onClose }) => {
  const rootRef = useRef(null);
  const [openId, setOpenId] = useState(null);

  // bring the panel into view when a day is clicked
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  const stats = useMemo(() => {
    const net    = dayTrades.reduce((s, t) => s + (t.pnl ?? 0), 0);
    const wins   = dayTrades.filter(t => t.pnl > 0).length;
    const totalR = dayTrades.reduce((s, t) => s + (t.r ?? 0), 0);
    const pnls   = dayTrades.map(t => t.pnl ?? 0);
    let cum = 0;
    const curve = [0, ...pnls.map(p => (cum += p))];
    return {
      net, wins, totalR, curve,
      losses:  dayTrades.filter(t => t.pnl < 0).length,
      winRate: dayTrades.length ? (wins / dayTrades.length) * 100 : 0,
      best:    pnls.length ? Math.max(...pnls) : 0,
      worst:   pnls.length ? Math.min(...pnls) : 0,
      hasR:    dayTrades.some(t => t.r != null),
    };
  }, [dayTrades]);

  // sparkline path
  const spark = (() => {
    const c = stats.curve;
    if (c.length < 2) return null;
    const min = Math.min(...c), max = Math.max(...c);
    const range = max - min || 1;
    return c
      .map((v, i) => `${(i / (c.length - 1)) * 100},${28 - ((v - min) / range) * 24 - 2}`)
      .join(' ');
  })();

  const chip = (label, value, color) => (
    <div style={{ minWidth: 0 }}>
      <p style={microLabel}>{label}</p>
      <p style={{
        fontSize: 13, fontWeight: 800, color, margin: 0,
        letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums',
      }}>{value}</p>
    </div>
  );

  return (
    <div ref={rootRef} style={{
      marginTop: 14, paddingTop: 14,
      borderTop: '1px solid rgba(0,255,156,0.1)',
      animation: 'dayFade 0.22s ease',
    }}>
      {/* header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 12, gap: 10,
      }}>
        <div>
          <p style={{
            fontSize: 10, color: GREEN, fontWeight: 700, letterSpacing: '0.12em',
            textTransform: 'uppercase', margin: '0 0 4px',
          }}>
            <b style={{ color: DIM2, marginRight: 6 }}>//</b>DAY_REVIEW
          </p>
          <p style={{
            fontSize: isMobile ? 13 : 15, fontWeight: 800, color: '#e8fff6',
            margin: 0, letterSpacing: '0.04em', textTransform: 'uppercase',
          }}>
            {dayjs(dateKey).format('dddd, MMM D, YYYY')}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close day details" style={{
          background: 'rgba(0,255,156,0.04)', border: '1px solid rgba(0,255,156,0.2)',
          borderRadius: 3, width: 28, height: 28, display: 'flex',
          alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: GREEN,
          flexShrink: 0,
        }}>
          <X size={14} />
        </button>
      </div>

      {/* summary + sparkline */}
      <div style={{
        display: 'flex', flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'stretch' : 'center', gap: isMobile ? 12 : 20,
        padding: '12px 14px', borderRadius: 4, marginBottom: 12,
        background: wkBg(stats.net), border: `1px solid ${wkBorder(stats.net)}`,
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(3, 1fr)' : 'repeat(6, auto)',
          gap: isMobile ? 12 : 26, flex: 1,
        }}>
          {chip('Net P&L', signed(stats.net), pColor(stats.net))}
          {chip('Trades', dayTrades.length, TXT)}
          {chip('Win Rate', `${stats.winRate.toFixed(0)}%`, stats.winRate >= 50 ? GREEN : RED)}
          {chip('W / L', `${stats.wins} / ${stats.losses}`, TXT)}
          {chip('Best', signed(stats.best), pColor(stats.best))}
          {chip('Worst', signed(stats.worst), pColor(stats.worst))}
        </div>

        {spark && (
          <svg viewBox="0 0 100 28" preserveAspectRatio="none"
            style={{
              width: isMobile ? '100%' : 120, height: 34, flexShrink: 0,
              filter: `drop-shadow(0 0 4px ${pColor(stats.net)}99)`,
            }}>
            <polyline points={spark} fill="none" stroke={pColor(stats.net)}
              strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
              vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>

      {/* hint */}
      <p style={{ fontSize: 9.5, color: DIM2, margin: '0 2px 8px', letterSpacing: '0.06em' }}>
        // click a trade to see its full details
      </p>

      {/* trade rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {dayTrades.map((t, i) => {
          const id = t._id || i;
          return (
            <TradeRow
              key={id}
              trade={t}
              index={i}
              isMobile={isMobile}
              expanded={openId === id}
              onToggle={() => setOpenId(o => (o === id ? null : id))}
            />
          );
        })}
      </div>

      {stats.hasR && (
        <p style={{ fontSize: 10, color: DIM, margin: '10px 2px 0', textAlign: 'right', letterSpacing: '0.06em' }}>
          TOTAL_R:{' '}
          <b style={{ color: pColor(stats.totalR) }}>
            {stats.totalR >= 0 ? '+' : ''}{stats.totalR.toFixed(2)}R
          </b>
        </p>
      )}
    </div>
  );
};

// ── DayPlaceholder (shown before any day is selected) ─────────────────────────
const DayPlaceholder = () => (
  <div style={{
    marginTop: 14, padding: '30px 0', textAlign: 'center',
    borderTop: '1px solid rgba(0,255,156,0.1)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
    color: DIM,
  }}>
    <MousePointerClick size={20} />
    <p style={{ fontSize: 10.5, margin: 0, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
      Select a day with trades to inspect it
      <span style={{
        display: 'inline-block', width: '0.5em', height: '0.95em', background: GREEN,
        marginLeft: 6, verticalAlign: '-0.1em', boxShadow: `0 0 8px ${GREEN}`,
        animation: 'hxBlink 1s steps(1) infinite',
      }} />
    </p>
  </div>
);

// ── CalendarView ──────────────────────────────────────────────────────────────
const CalendarView = ({ trades = [], onDayClick }) => {
  const { isMobile, isStacked } = useBreakpoint();
  const [currentDate, setCurrentDate] = useState(dayjs());
  const [selectedKey, setSelectedKey] = useState(null);

  const prevMonth = () => { setSelectedKey(null); setCurrentDate(d => d.subtract(1, 'month')); };
  const nextMonth = () => { setSelectedKey(null); setCurrentDate(d => d.add(1, 'month')); };
  const goToday   = () => { setSelectedKey(null); setCurrentDate(dayjs()); };

  const handleDayClick = key => {
    setSelectedKey(k => (k === key ? null : key));
    onDayClick?.(key);
  };

  const year        = currentDate.year();
  const month       = currentDate.month();       // 0-indexed
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay    = new Date(year, month, 1).getDay();
  const todayKey    = dayjs().format('YYYY-MM-DD');

  // ── aggregate trades by date ──────────────────────────────────────────
  const tradesByDate = {};
  trades.forEach(trade => {
    const key = dayjs(trade.date).format('YYYY-MM-DD');
    if (!tradesByDate[key]) {
      tradesByDate[key] = { pnl: 0, count: 0, r: null, winRate: null, wins: 0 };
    }
    tradesByDate[key].pnl   += trade.pnl ?? 0;
    tradesByDate[key].count += 1;
    if (trade.pnl > 0)       tradesByDate[key].wins    += 1;
    if (trade.r       != null) tradesByDate[key].r       = trade.r;
    if (trade.winRate != null) tradesByDate[key].winRate = trade.winRate;
  });
  Object.values(tradesByDate).forEach(d => {
    if (d.winRate == null)
      d.winRate = d.count > 0 ? (d.wins / d.count) * 100 : 0;
  });

  // ── build slot array ──────────────────────────────────────────────────
  const prevMonthDim = new Date(year, month, 0).getDate();
  const totalSlots   = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const slots        = [];

  for (let i = 0; i < totalSlots; i++) {
    const offset = i - firstDay;
    if (offset < 0) {
      slots.push({ day: prevMonthDim + offset + 1, isCurrentMonth: false, dateKey: null, data: null });
    } else if (offset < daysInMonth) {
      const day     = offset + 1;
      const dateKey = dayjs(
        `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
      ).format('YYYY-MM-DD');
      slots.push({ day, isCurrentMonth: true, dateKey, data: tradesByDate[dateKey] || null });
    } else {
      slots.push({ day: offset - daysInMonth + 1, isCurrentMonth: false, dateKey: null, data: null });
    }
  }

  // ── split into weeks ──────────────────────────────────────────────────
  const numWeeks = totalSlots / 7;
  const weeks    = [];
  for (let w = 0; w < numWeeks; w++) {
    const wSlots      = slots.slice(w * 7, (w + 1) * 7);
    const activeSlots = wSlots.filter(s => s.isCurrentMonth && s.data);
    weeks.push({
      slots:      wSlots,
      pnl:        activeSlots.reduce((s, sl) => s + sl.data.pnl, 0),
      activeDays: activeSlots.length,
    });
  }

  // ── monthly summary ───────────────────────────────────────────────────
  const monthPrefix  = dayjs(`${year}-${String(month + 1).padStart(2,'0')}-01`).format('YYYY-MM');
  const monthEntries = Object.entries(tradesByDate).filter(([k]) => k.startsWith(monthPrefix));

  const monthlyPnl  = monthEntries.reduce((s, [, d]) => s + d.pnl, 0);
  const tradingDays = monthEntries.length;
  const totalTrades = monthEntries.reduce((s, [, d]) => s + d.count, 0);

  // ── bottom bar extras ─────────────────────────────────────────────────
  const winDays    = monthEntries.filter(([, d]) => d.pnl >= 0).length;
  const lossDays   = monthEntries.filter(([, d]) => d.pnl < 0).length;
  const dayWinRate = tradingDays ? (winDays / tradingDays) * 100 : 0;
  const bestDay    = monthEntries.length
    ? Math.max(...monthEntries.map(([, d]) => d.pnl))
    : 0;
  const worstDay   = monthEntries.length
    ? Math.min(...monthEntries.map(([, d]) => d.pnl))
    : 0;

  const bottomStats = [
    { label: 'Trading Days', value: tradingDays,                    color: CYAN },
    { label: 'Win Days',     value: winDays,                        color: GREEN },
    { label: 'Loss Days',    value: lossDays,                       color: RED },
    { label: 'Best Day',     value: `+${formatCurrency(bestDay)}`,  color: GREEN },
    { label: 'Worst Day',    value: formatCurrency(worstDay),       color: RED },
    { label: 'Day Win %',    value: `${dayWinRate.toFixed(0)}%`,    color: dayWinRate >= 50 ? GREEN : RED },
  ];

  // ── selected day's trades ─────────────────────────────────────────────
  const selectedTrades = selectedKey
    ? trades
        .filter(t => dayjs(t.date).format('YYYY-MM-DD') === selectedKey)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
    : [];

  const navBtn = {
    background: 'rgba(0,255,156,0.04)',
    border:     '1px solid rgba(0,255,156,0.2)',
    borderRadius: 3, width: 28, height: 28,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', color: GREEN,
  };

  return (
    <div
      style={{
        flex:       isStacked ? 'none' : '1 1 0%',
        background: PANEL_BG,
        border:     '1px solid rgba(0,255,156,0.13)',
        borderRadius: 4,
        padding:    isMobile ? 12 : 20,
        minWidth:   0,
        boxSizing:  'border-box',
        fontFamily: MONO,
        color:      TXT,
      }}
    >
      <style>{`
        @keyframes dayFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        @keyframes hxBlink{50%{opacity:0}}
      `}</style>

      {/* ── title strip ──────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 10, marginBottom: 14,
      }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', color: GREEN, textTransform: 'uppercase' }}>
          <b style={{ color: DIM2, marginRight: 6 }}>//</b>PNL_CALENDAR
        </span>
        <span style={{
          fontSize: 8.5, letterSpacing: '0.1em', color: DIM, textTransform: 'uppercase',
          border: '1px solid rgba(0,255,156,0.18)', padding: '1px 6px', borderRadius: 2, whiteSpace: 'nowrap',
        }}>
          click a day ▸ inspect
        </span>
      </div>

      {/* ── header ───────────────────────────────────────────────────── */}
      <div style={{
        display:        'flex',
        flexDirection:  isMobile ? 'column' : 'row',
        alignItems:     isMobile ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap:            isMobile ? 12 : 0,
        marginBottom:   16,
      }}>
        <div
          className="flex items-center gap-2"
          style={isMobile ? { justifyContent: 'center' } : undefined}
        >
          {/* prev */}
          <button onClick={prevMonth} style={navBtn} aria-label="Previous month">
            <ChevronLeft size={14} />
          </button>

          <span style={{
            fontSize:      13,
            fontWeight:    800,
            color:         '#e8fff6',
            minWidth:      isMobile ? 150 : 168,
            textAlign:     'center',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            textShadow:    '0 0 14px rgba(0,255,156,0.4)',
          }}>
            [ {currentDate.format('MMMM YYYY')} ]
          </span>

          {/* next */}
          <button onClick={nextMonth} style={navBtn} aria-label="Next month">
            <ChevronRight size={14} />
          </button>

          <button
            onClick={goToday}
            style={{
              background:    'rgba(34,211,238,0.08)',
              border:        '1px solid rgba(34,211,238,0.3)',
              borderRadius:  3,
              padding:       '4px 10px',
              cursor:        'pointer',
              color:         CYAN,
              fontFamily:    MONO,
              fontSize:      10,
              fontWeight:    700,
              letterSpacing: '0.06em',
            }}
          >
            ./today
          </button>
        </div>

        {/* monthly stats strip */}
        <div
          className="flex items-center gap-3"
          style={isMobile ? { justifyContent: 'space-around' } : undefined}
        >
          {[
            {
              label: 'Monthly P&L',
              value: (monthlyPnl >= 0 ? '+' : '') + formatCurrency(monthlyPnl),
              valueColor: pColor(monthlyPnl),
            },
            { label: 'Days',   value: tradingDays, valueColor: TXT },
            { label: 'Trades', value: totalTrades, valueColor: TXT },
          ].map(({ label, value, valueColor }, i, arr) => (
            <div key={label} className="flex items-center gap-3">
              <div className="text-center">
                <p style={{ ...microLabel, margin: '0 0 2px' }}>{label}</p>
                <p style={{
                  fontSize:           15,
                  fontWeight:         800,
                  color:              valueColor,
                  margin:             0,
                  letterSpacing:      '-0.04em',
                  fontVariantNumeric: 'tabular-nums',
                  textShadow:         `0 0 14px ${valueColor}55`,
                }}>
                  {value}
                </p>
              </div>
              {i < arr.length - 1 && (
                <div style={{ width: 1, height: 28, background: 'rgba(0,255,156,0.1)' }} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── day labels ───────────────────────────────────────────────── */}
      <div className="flex gap-1 mb-1">
        <div className="grid grid-cols-7 gap-1 flex-1" style={{ minWidth: 0 }}>
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
            <div key={d} style={{
              textAlign:     'center',
              fontSize:      isMobile ? 8.5 : 9.5,
              color:         DIM,
              fontWeight:    700,
              letterSpacing: isMobile ? '0.02em' : '0.12em',
              textTransform: 'uppercase',
              paddingBottom: 4,
            }}>
              {d}
            </div>
          ))}
        </div>
        {!isMobile && (
          <div style={{
            width:         108,
            textAlign:     'center',
            fontSize:      9.5,
            color:         DIM,
            fontWeight:    700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            paddingBottom: 4,
            flexShrink:    0,
          }}>
            Weekly
          </div>
        )}
      </div>

      {/* ── week rows ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        {weeks.map((wk, wi) => (
          <div
            key={wi}
            className="flex gap-1"
            style={isMobile ? { flexDirection: 'column', marginBottom: 4 } : undefined}
          >
            <div className="grid grid-cols-7 gap-1 flex-1" style={{ overflow: 'visible', minWidth: 0 }}>
              {wk.slots.map((slot, di) => (
                <DayCell
                  key={di}
                  slot={slot}
                  isToday={slot.dateKey === todayKey}
                  isSelected={slot.dateKey === selectedKey}
                  onDayClick={handleDayClick}
                  isMobile={isMobile}
                />
              ))}
            </div>
            <WeekSummary
              weekIndex={wi}
              pnl={wk.pnl}
              activeDays={wk.activeDays}
              isMobile={isMobile}
            />
          </div>
        ))}
      </div>

      {/* ── bottom summary bar ────────────────────────────────────────── */}
      {tradingDays > 0 && (
        <div style={{
          marginTop:  14,
          paddingTop: 13,
          borderTop:  '1px solid rgba(0,255,156,0.1)',
          display:    isMobile ? 'grid' : 'flex',
          gridTemplateColumns: isMobile ? 'repeat(3, 1fr)' : undefined,
          rowGap:     isMobile ? 14 : undefined,
          columnGap:  isMobile ? 8 : undefined,
          alignItems: 'center',
        }}>
          {bottomStats.map(({ label, value, color }, i, arr) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', flex: isMobile ? undefined : 1, minWidth: 0 }}>
              <BottomStat label={label} value={value} color={color} />
              {!isMobile && i < arr.length - 1 && (
                <div style={{
                  width:      1,
                  height:     28,
                  background: 'rgba(0,255,156,0.08)',
                  margin:     '0 16px',
                  flexShrink: 0,
                }} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── selected day details / placeholder ────────────────────────── */}
      {selectedKey && selectedTrades.length > 0 ? (
        <DayDetails
          key={selectedKey}
          dateKey={selectedKey}
          dayTrades={selectedTrades}
          isMobile={isMobile}
          onClose={() => setSelectedKey(null)}
        />
      ) : (
        <DayPlaceholder />
      )}
    </div>
  );
};

export default CalendarView;