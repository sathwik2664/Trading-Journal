import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, BarChart2,
  TrendingUp, BookMarked, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { useAccount } from '../../context/AccountContext';
import { useBreakpoint } from '../../hooks/useBreakpoint';

// ── theme (matches CalendarView) ──────────────────────────────────────────────
const G        = '#00ff9c';
const DIM      = '#4b7a69';
const BORDER   = 'rgba(0,255,156,0.13)';
const PANEL_BG = 'linear-gradient(160deg,rgba(9,19,16,.96),rgba(5,9,9,.98))';
const MONO     = "'JetBrains Mono','Fira Code','SF Mono',Consolas,'Courier New',monospace";

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/notebook', icon: BookOpen, label: 'Notebook' },
  { to: '/trades', icon: TrendingUp, label: 'Trades' },
  { to: '/reports', icon: BarChart2, label: 'Reports' },
  { to: '/playbook', icon: BookMarked, label: 'Playbook' },
];

// ── profile avatar + card styles ─────────────────────────────────────────────
if (typeof document !== 'undefined' && !document.getElementById('__sb_hx__')) {
  const s = document.createElement('style');
  s.id = '__sb_hx__';
  s.textContent = `
    @keyframes sb-blink { 50% { opacity:0; } }
    @keyframes sb-scan  { from { transform:translateY(-100%); } to { transform:translateY(100%); } }
    @keyframes sb-pulse { 0%,100% { box-shadow:0 0 0 0 rgba(0,255,156,.55); } 50% { box-shadow:0 0 0 4px rgba(0,255,156,0); } }

    .sb-user {
      position:relative; width:100%; display:flex; align-items:center; gap:10px; padding:9px; cursor:pointer; text-align:left;
      background:linear-gradient(160deg,rgba(9,19,16,.9),rgba(5,9,9,.94));
      border:1px solid rgba(0,255,156,.16); border-radius:3px; transition:border-color .18s, box-shadow .18s;
    }
    .sb-user:hover { border-color:rgba(0,255,156,.55); box-shadow:0 0 18px rgba(0,255,156,.18), inset 0 0 14px rgba(0,255,156,.07); }
    .sb-user:focus-visible { outline:1px solid #22d3ee; outline-offset:2px; }
    .sb-user.is-collapsed { justify-content:center; padding:4px 0; background:transparent; border-color:transparent; box-shadow:none; }
    .sb-c { position:absolute; width:7px; height:7px; border:0 solid #00ff9c; pointer-events:none; transition:width .18s, height .18s; }
    .sb-c.tl { top:-1px; left:-1px; border-top-width:2px; border-left-width:2px; }
    .sb-c.br { bottom:-1px; right:-1px; border-bottom-width:2px; border-right-width:2px; }
    .sb-user:hover .sb-c { width:12px; height:12px; }

    .sb-ava {
      position:relative; display:flex; align-items:center; justify-content:center; flex-shrink:0;
      width:34px; height:34px; border-radius:3px; font-size:12px; font-weight:800; color:var(--ac);
      background:#050b09; background:color-mix(in srgb,var(--ac) 12%,#050b09);
      border:1px solid var(--ac); text-shadow:0 0 8px var(--ac);
      box-shadow:0 0 10px color-mix(in srgb,var(--ac) 40%,transparent);
    }
    .sb-ava.sm { width:26px; height:26px; font-size:10px; }
    .sb-ava-fx { position:absolute; inset:0; overflow:hidden; border-radius:2px; pointer-events:none; }
    .sb-ava-fx::after { content:''; position:absolute; inset:0;
      background:linear-gradient(to bottom,transparent,color-mix(in srgb,var(--ac) 35%,transparent),transparent);
      animation:sb-scan 2.4s linear infinite; }
    .sb-dot { position:absolute; right:-3px; bottom:-3px; width:8px; height:8px; border-radius:50%;
      background:#00ff9c; border:1px solid #050909; animation:sb-pulse 1.8s ease-in-out infinite; }
    .sb-cur { display:inline-block; width:5px; height:10px; margin-left:4px; flex-shrink:0; background:#00ff9c;
      box-shadow:0 0 6px #00ff9c; animation:sb-blink 1s steps(1) infinite; }
    .sb-go { flex-shrink:0; color:#2b4a3f; transition:color .18s, transform .18s; }
    .sb-user:hover .sb-go { color:#00ff9c; transform:translateX(2px); }
    @media (prefers-reduced-motion:reduce) { .sb-ava-fx::after, .sb-dot, .sb-cur { animation:none; } }
  `;
  document.head.appendChild(s);
}

const Avatar = ({ account, small }) => {
  // the old indigo default is swapped for theme green; any other chosen colour is kept
  const picked = account?.avatarColor;
  const accent = !picked || picked.toLowerCase() === '#6366f1' ? G : picked;
  const initials = account?.initials || account?.name?.trim()?.[0]?.toUpperCase() || 'T';

  return (
    <span className={`sb-ava${small ? ' sm' : ''}`} style={{ '--ac': accent }}>
      <span className="sb-ava-fx" aria-hidden="true" />
      {initials}
      <i className="sb-dot" aria-hidden="true" />
    </span>
  );
};

// ── Phone layout: fixed bottom tab bar ────────────────────────────────────────
// NOTE: it floats over the page, so the main content area in Layout needs
// bottom padding on phones (e.g. pb-16) or the last rows will sit under it.
const tabCls = ({ isActive }) =>
  `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-2 text-[8px] uppercase tracking-wide ${
    isActive ? 'text-[#00ff9c]' : 'text-[#4b7a69]'
  }`;

const MobileNav = ({ account, navigate }) => {
  const tab = ({ to, icon: Icon, label }) => (
    <NavLink key={to} to={to} end={to === '/'} className={tabCls}>
      <Icon size={18} />
      <span className="truncate max-w-full">{label}</span>
    </NavLink>
  );

  return (
    <nav
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
        display: 'flex', alignItems: 'stretch',
        background: 'rgba(5,9,9,0.97)', backdropFilter: 'blur(8px)',
        borderTop: `1px solid ${BORDER}`,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        fontFamily: MONO,
      }}
    >
      {navItems.slice(0, 2).map(tab)}

      {/* Add Trade */}
      <NavLink to="/trades" className="flex-1 flex items-center justify-center" aria-label="Add Trade">
        <span
          className="flex items-center justify-center text-xl font-bold rounded-sm"
          style={{
            width: 34, height: 34, color: G,
            background: 'rgba(0,255,156,0.1)',
            border: '1px solid rgba(0,255,156,0.4)',
            boxShadow: '0 0 12px rgba(0,255,156,0.2)',
          }}
        >
          +
        </span>
      </NavLink>

      {navItems.slice(2).map(tab)}

      {/* Profile — straight to Account Center */}
      <button
        onClick={() => navigate('/account')}
        className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-2"
        aria-label="Account"
      >
        <Avatar account={account} small />
      </button>
    </nav>
  );
};

const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const { account } = useAccount();
  const { isMobile } = useBreakpoint();

  if (isMobile) return <MobileNav account={account} navigate={navigate} />;

  return (
    <div
      className={`h-screen border-r flex flex-col transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
      style={{ background: PANEL_BG, borderColor: BORDER, fontFamily: MONO }}
    >
      {/* Logo */}
      <div
        className="flex items-center justify-between px-4 py-5 border-b"
        style={{ borderColor: BORDER }}
      >
        {!collapsed && (
          <div className="flex items-center gap-2">
            {/* <img
  src="/logo.png"
  alt="Trade Maniac"
  className="w-8 h-8 rounded-md object-cover"
/> */}
            <span
              className="text-[#00ff9c] font-bold text-base tracking-widest uppercase"
              style={{ textShadow: '0 0 14px rgba(0,255,156,0.45)' }}
            >
              Trade Maniac
            </span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="text-[#4b7a69] hover:text-[#00ff9c] transition-colors ml-auto"
        >
          <ChevronLeft
            size={18}
            className={`transition-transform ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Add Trade Button */}
      <div className="px-3 py-4">
        <NavLink to="/trades">
          <button
            className={`w-full bg-[rgba(0,255,156,0.1)] hover:bg-[rgba(0,255,156,0.18)] border border-[rgba(0,255,156,0.4)] text-[#00ff9c] rounded-sm py-2 text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2 ${
              collapsed ? 'justify-center px-2' : 'px-4'
            }`}
          >
            <span className="text-lg">+</span>
            {!collapsed && <span>Add Trade</span>}
          </button>
        </NavLink>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs uppercase tracking-wider transition-colors border ${
                isActive
                  ? 'bg-[rgba(0,255,156,0.08)] text-[#00ff9c] border-[rgba(0,255,156,0.3)] [text-shadow:0_0_10px_rgba(0,255,156,0.4)]'
                  : 'text-[#4b7a69] border-transparent hover:text-[#c9ffe9] hover:bg-[rgba(0,255,156,0.05)]'
              } ${collapsed ? 'justify-center' : ''}`
            }
          >
            <Icon size={18} />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Profile — clicks straight to Account Center */}
      <div className="px-3 py-3 border-t" style={{ borderColor: BORDER }}>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className={`sb-user${collapsed ? ' is-collapsed' : ''}`}
          title="Open Account Center"
          aria-label="Open Account Center"
        >
          {!collapsed && (
            <>
              <i className="sb-c tl" aria-hidden="true" />
              <i className="sb-c br" aria-hidden="true" />
            </>
          )}
          <Avatar account={account} />
          {!collapsed && (
            <>
              <span className="flex-1 min-w-0">
                <span className="flex items-center">
                  <span
                    className="truncate text-xs font-bold uppercase tracking-wider text-[#c9ffe9]"
                    style={{ textShadow: '0 0 10px rgba(0,255,156,0.35)' }}
                  >
                    {account?.name || 'Trader'}
                  </span>
                  <span className="sb-cur" aria-hidden="true" />
                </span>
                <span className="block truncate text-[10px] mt-0.5 tracking-wide text-[#4b7a69]">
                  <span className="text-[#00ff9c]">&gt; </span>
                  {account?.accountType || 'online'}
                </span>
              </span>
              <ChevronRight size={14} className="sb-go" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;