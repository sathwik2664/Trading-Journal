import {
  RadarChart, Radar, PolarGrid,
  PolarAngleAxis, ResponsiveContainer,
} from 'recharts';

// ── theme (matches CalendarView) ──────────────────────────────────────────────
const G    = '#00ff9c';
const R    = '#ff3b5c';
const Y    = '#fbbf24';
const CYAN = '#22d3ee';
const TXT  = '#c9ffe9';
const DIM  = '#4b7a69';
const DIM2 = '#2b4a3f';
const MONO = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";

const PANEL_BG = 'linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94))';

// ── SVG Arc Gauge (270° sweep, gap at bottom) ─────────────────────────────────
// Circle natural start = 3 o'clock. rotate(135°) moves start to 7:30 position.
// 270° arc then sweeps clockwise through 9, 12, 3, ending at 4:30.
// Gap = 4:30 → 7:30 (through 6 o'clock = bottom). ✓
const ArcGauge = ({ score, color }) => {
  const SIZE    = 118;
  const STROKE  = 9;
  const R_      = (SIZE - STROKE * 2) / 2;
  const cx      = SIZE / 2;
  const cy      = SIZE / 2;
  const CIRC    = 2 * Math.PI * R_;
  const ARC_LEN = CIRC * 0.75;             // 270° = 75% of full circle
  const filled  = ARC_LEN * (Math.min(Math.max(score, 0), 100) / 100);

  return (
    <svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ overflow: 'visible' }}
    >
      {/* glow behind score arc */}
      <circle
        cx={cx} cy={cy} r={R_}
        fill="none"
        stroke={color}
        strokeWidth={STROKE + 6}
        strokeDasharray={`${filled} ${CIRC - filled}`}
        strokeLinecap="butt"
        transform={`rotate(135, ${cx}, ${cy})`}
        opacity={0.1}
      />
      {/* background track */}
      <circle
        cx={cx} cy={cy} r={R_}
        fill="none"
        stroke="rgba(0,255,156,0.08)"
        strokeWidth={STROKE}
        strokeDasharray={`${ARC_LEN} ${CIRC - ARC_LEN}`}
        strokeLinecap="butt"
        transform={`rotate(135, ${cx}, ${cy})`}
      />
      {/* score fill */}
      <circle
        cx={cx} cy={cy} r={R_}
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeDasharray={`${filled} ${CIRC - filled}`}
        strokeLinecap="butt"
        transform={`rotate(135, ${cx}, ${cy})`}
        style={{
          transition: 'stroke-dasharray 1.3s cubic-bezier(.4,0,.2,1)',
          filter: `drop-shadow(0 0 5px ${color}99)`,
        }}
      />
    </svg>
  );
};

// ── Metric breakdown row ──────────────────────────────────────────────────────
const MetricRow = ({ label, display, pct }) => (
  <div>
    <div style={{
      display: 'flex', justifyContent: 'space-between',
      marginBottom: 2,
    }}>
      <span style={{
        fontSize: 8.5, color: DIM, fontWeight: 700,
        letterSpacing: '0.06em', textTransform: 'uppercase',
      }}>
        {label}
      </span>
      <span style={{
        fontSize: 8.5, color: TXT, fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
      }}>
        {display}
      </span>
    </div>
    <div style={{
      height: 3, background: 'rgba(0,255,156,0.07)',
      borderRadius: 1, overflow: 'hidden',
    }}>
      <div style={{
        height: '100%',
        width:  `${Math.min(Math.max(pct, 0), 100)}%`,
        background: CYAN, borderRadius: 1,
        boxShadow: `0 0 8px ${CYAN}99`,
        transition: 'width 1s ease',
      }} />
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
const ZellaScore = ({ trades }) => {
  const winners = trades.filter(t => t.pnl > 0);
  const losers  = trades.filter(t => t.pnl < 0);

  const winRate = trades.length
    ? (winners.length / trades.length) * 100
    : 0;

  const avgWin = winners.length
    ? winners.reduce((s, t) => s + t.pnl, 0) / winners.length
    : 0;

  const avgLoss = losers.length
    ? Math.abs(losers.reduce((s, t) => s + t.pnl, 0) / losers.length)
    : 1;

  const rr = avgLoss ? avgWin / avgLoss : 0;

  const grossWin  = winners.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losers.reduce((s, t) => s + t.pnl, 0));
  const pf        = grossLoss ? grossWin / grossLoss : 0;

  // consistency: more trades = more data = higher confidence
  const consistency =
    trades.length >= 30 ? 90
    : trades.length >= 20 ? 75
    : trades.length >= 10 ? 55
    : trades.length >= 5  ? 35
    : 15;

  const expectancy = trades.length
    ? (winRate / 100) * avgWin - (1 - winRate / 100) * avgLoss
    : 0;

  // ── weighted Zella Score ──────────────────────────────────────────────
  const rrScore          = Math.min(rr / 3, 1) * 100;
  const pfScore          = Math.min(pf / 3, 1) * 100;
  const expectancyScore  = expectancy > 0
    ? Math.min(expectancy / 500, 1) * 100
    : 0;

  const zellaScore = Math.min(100, Math.round(
    winRate         * 0.30 +
    rrScore         * 0.25 +
    pfScore         * 0.20 +
    consistency     * 0.15 +
    expectancyScore * 0.10,
  ));

  // letter grade
  const grade =
    zellaScore >= 90 ? 'S'
    : zellaScore >= 75 ? 'A'
    : zellaScore >= 60 ? 'B'
    : zellaScore >= 45 ? 'C'
    : 'D';

  const gradeColor =
    zellaScore >= 75 ? G
    : zellaScore >= 55 ? Y
    : R;

  // radar data (all values 0–100)
  const radarData = [
    { metric: 'Win %',       value: winRate },
    { metric: 'Risk:Reward', value: rrScore },
    { metric: 'P. Factor',   value: pfScore },
    { metric: 'Consistency', value: consistency },
    { metric: 'Expectancy',  value: expectancyScore },
  ];

  // breakdown rows
  const metrics = [
    { label: 'Win Rate',      display: `${winRate.toFixed(1)}%`,        pct: winRate },
    { label: 'Risk : Reward', display: `${rr.toFixed(2)}`,              pct: rrScore },
    { label: 'Profit Factor', display: `${pf.toFixed(2)}`,              pct: pfScore },
    { label: 'Consistency',   display: `${consistency}%`,               pct: consistency },
    { label: 'Expectancy',    display: `$${expectancy.toFixed(2)}`,     pct: expectancyScore },
  ];

  return (
    <div style={{
      background:   PANEL_BG,
      border:       '1px solid rgba(0,255,156,0.13)',
      borderRadius: 4,
      boxShadow:    'inset 0 2px 0 rgba(0,255,156,0.22)',
      padding:      '14px 16px',
      boxSizing:    'border-box',
      fontFamily:   MONO,
      color:        TXT,
    }}>

      {/* ── header ───────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', marginBottom: 6,
      }}>
        <p style={{
          fontSize: 9, color: G, fontWeight: 700,
          letterSpacing: '0.12em', textTransform: 'uppercase', margin: 0,
        }}>
          <b style={{ color: DIM2, marginRight: 5 }}>//</b>Zella Score
        </p>
        <span style={{
          fontSize: 8.5,
          background: 'rgba(34,211,238,0.08)',
          color: CYAN,
          border: '1px solid rgba(34,211,238,0.3)',
          borderRadius: 2,
          padding: '2px 6px',
          fontWeight: 800,
          letterSpacing: '0.1em',
        }}>
          BETA
        </span>
      </div>

      {/* ── arc gauge + grade ─────────────────────────────────────────── */}
      <div style={{
        position: 'relative', display: 'flex', justifyContent: 'center',
        margin: '0 auto 2px', maxWidth: 188,
      }}>
        <div style={{ position: 'relative', width: 118, height: 118 }}>
          <ArcGauge score={zellaScore} color={gradeColor} />

          {/* center overlay */}
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            paddingTop: 8,
          }}>
            <span style={{
              fontSize: 28, fontWeight: 900,
              color: gradeColor, letterSpacing: '-0.06em', lineHeight: 1,
              textShadow: `0 0 14px ${gradeColor}66`,
            }}>
              {zellaScore}
            </span>
            <span style={{ fontSize: 8, color: DIM, fontWeight: 700, letterSpacing: '0.1em' }}>
              / 100
            </span>
          </div>
        </div>

        {/* grade badge — absolute right */}
        <div style={{
          position: 'absolute', right: 0, top: '50%',
          transform: 'translateY(-50%)',
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: 3,
            background: `rgba(${
              gradeColor === G ? '0,255,156'
              : gradeColor === Y ? '251,191,36'
              : '255,59,92'
            },0.1)`,
            border: `1px solid ${gradeColor}59`,
            boxShadow: `0 0 12px ${gradeColor}33`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{
              fontSize: 20, fontWeight: 900,
              color: gradeColor, letterSpacing: '-0.04em',
              textShadow: `0 0 10px ${gradeColor}88`,
            }}>
              {grade}
            </span>
          </div>
        </div>
      </div>

      {/* ── radar chart ───────────────────────────────────────────────── */}
      <div style={{ height: 116, marginBottom: 6 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} margin={{ top: 8, right: 20, bottom: 8, left: 20 }}>
            <PolarGrid stroke="rgba(0,255,156,0.12)" />
            <PolarAngleAxis
              dataKey="metric"
              tick={{ fill: DIM, fontSize: 7.5, fontWeight: 700, fontFamily: MONO }}
            />
            <Radar
              dataKey="value"
              stroke={CYAN}
              fill={CYAN}
              fillOpacity={0.16}
              strokeWidth={1.5}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* ── score breakdown ───────────────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid rgba(0,255,156,0.1)',
        paddingTop: 10,
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        {metrics.map(m => (
          <MetricRow key={m.label} {...m} />
        ))}
      </div>
    </div>
  );
};

export default ZellaScore;