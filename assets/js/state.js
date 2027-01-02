const _UI_P = (typeof window !== 'undefined' && window.__SCREENER_PARAMS__) || {
  r_op: '7.50%',
  r_fin: '9.25%',
  g_base: '3.0%',
  max_0g_op: '21.1x',
  max_0g_fin: '15.4x',
};

let SCREENER_DATA = null;
const COMPANY_BY_ID = new Map();
const SHARD_CACHE = new Map();
const SHARD_INFLIGHT = new Map();
let SCREENER_MANIFEST = null;
let _INDEX_PROMISE = null;
let _DOCS_PROMISE = null;
let _DOCS_LOADED = false;

function hydrateCompaniesTable(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  if (Array.isArray(payload.companies)) return payload;
  const tbl = payload.companies_table || { cols: [], rows: [] };
  const cols = Array.isArray(tbl.cols) ? tbl.cols : [];
  const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
  payload.companies = rows.map((row) => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) {
      obj[cols[i]] = row[i];
    }
    return obj;
  });
  delete payload.companies_table;
  return payload;
}

function _indexCompanies(data, markHydrated) {
  COMPANY_BY_ID.clear();
  const list = (data && Array.isArray(data.companies)) ? data.companies : [];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (markHydrated) c._hydrated = true;
    COMPANY_BY_ID.set(c.id, c);
  }
}

function getCompanyById(id) {
  const hit = COMPANY_BY_ID.get(id);
  if (hit) return hit;
  if (SCREENER_DATA && Array.isArray(SCREENER_DATA.companies)) {
    const found = SCREENER_DATA.companies.find(item => item.id === id) || null;
    if (found) COMPANY_BY_ID.set(id, found);
    return found;
  }
  return null;
}

// Synchronous bootstrap when inline #screener-raw-data exists (standalone HTML & unit tests)
(function _bootstrapInlineData() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const rawEl = document.getElementById('screener-raw-data');
  const txt = rawEl && typeof rawEl.textContent === 'string' ? rawEl.textContent.trim() : '';
  if (!txt) return;
  SCREENER_DATA = hydrateCompaniesTable(JSON.parse(txt));
  _indexCompanies(SCREENER_DATA, true);
  _DOCS_LOADED = true;
})();

async function ensureIndexLoaded() {
  if (SCREENER_DATA) return SCREENER_DATA;
  if (_INDEX_PROMISE) return _INDEX_PROMISE;
  const cfg = (typeof window !== 'undefined' && window.__SCREENER_CONFIG__) || {};
  _INDEX_PROMISE = (async () => {
    try {
      const mUrl = cfg.manifestUrl || 'data/manifest.json';
      const mRes = await fetch(mUrl);
      if (mRes.ok) {
        SCREENER_MANIFEST = await mRes.json();
      }
      let idxUrl = cfg.indexUrl || 'data/index.json';
      if (SCREENER_MANIFEST && SCREENER_MANIFEST.hashes && SCREENER_MANIFEST.hashes.index) {
        idxUrl = `data/index.json?v=${encodeURIComponent(SCREENER_MANIFEST.hashes.index)}`;
      }
      const res = await fetch(idxUrl);
      if (!res.ok) throw new Error(`Index load failed (${res.status})`);
      const parsed = hydrateCompaniesTable(await res.json());
      SCREENER_DATA = parsed;
      _indexCompanies(SCREENER_DATA, false);
      return SCREENER_DATA;
    } catch (err) {
      _INDEX_PROMISE = null;
      throw err;
    }
  })();
  return _INDEX_PROMISE;
}

async function ensureCompanyDetail(c) {
  if (!c || c._hydrated || !c._s) return c;
  const shardKey = String(c._s);
  if (!SHARD_CACHE.has(shardKey)) {
    if (!SHARD_INFLIGHT.has(shardKey)) {
      const shHash = (SCREENER_MANIFEST && SCREENER_MANIFEST.hashes && SCREENER_MANIFEST.hashes.shards && SCREENER_MANIFEST.hashes.shards[shardKey]) || '';
      const url = `data/shards/${shardKey}.json${shHash ? '?v=' + encodeURIComponent(shHash) : ''}`;
      const p = fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`Shard ${shardKey} load failed (${res.status})`);
          return res.json();
        })
        .then((shardObj) => {
          SHARD_CACHE.set(shardKey, shardObj);
          const entries = Object.entries(shardObj || {});
          for (let i = 0; i < entries.length; i++) {
            const cid = entries[i][0];
            const detail = entries[i][1];
            const target = getCompanyById(cid);
            if (target && !target._hydrated && detail && typeof detail === 'object') {
              Object.assign(target, detail);
              target._hydrated = true;
            }
          }
          return shardObj;
        })
        .finally(() => {
          SHARD_INFLIGHT.delete(shardKey);
        });
      SHARD_INFLIGHT.set(shardKey, p);
    }
    await SHARD_INFLIGHT.get(shardKey);
  } else if (!c._hydrated) {
    const cached = SHARD_CACHE.get(shardKey);
    if (cached && cached[c.id]) {
      Object.assign(c, cached[c.id]);
    }
    c._hydrated = true;
  }
  return c;
}

async function ensureCompanyDetails(companies) {
  const list = Array.isArray(companies) ? companies : [];
  const seenShards = new Set();
  const tasks = [];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c && !c._hydrated && c._s && !seenShards.has(c._s)) {
      seenShards.add(c._s);
      tasks.push(ensureCompanyDetail(c));
    }
  }
  if (tasks.length) {
    await Promise.all(tasks);
  }
  return list;
}

function prefetchCompanyDetail(id) {
  const c = getCompanyById(id);
  if (!c || c._hydrated || !c._s) return;
  if (SHARD_CACHE.has(c._s) || SHARD_INFLIGHT.has(c._s)) return;
  ensureCompanyDetail(c).catch(() => {});
}

async function ensureDocsLoaded() {
  if (_DOCS_LOADED) return;
  if (_DOCS_PROMISE) return _DOCS_PROMISE;
  const cfg = (typeof window !== 'undefined' && window.__SCREENER_CONFIG__) || {};
  _DOCS_PROMISE = (async () => {
    try {
      let docsUrl = cfg.docsUrl || 'data/docs.json';
      if (SCREENER_MANIFEST && SCREENER_MANIFEST.hashes && SCREENER_MANIFEST.hashes.docs) {
        docsUrl = `data/docs.json?v=${encodeURIComponent(SCREENER_MANIFEST.hashes.docs)}`;
      }
      const res = await fetch(docsUrl);
      if (!res.ok) throw new Error(`Docs load failed (${res.status})`);
      const payload = await res.json();
      if (SCREENER_DATA && payload.changelog !== undefined) {
        SCREENER_DATA.changelog = payload.changelog;
      }
      const container = document.querySelector('#methodology-view .methodology-inner');
      if (container && typeof payload.framework_html === 'string') {
        container.innerHTML = payload.framework_html;
      }
      _DOCS_LOADED = true;
    } catch (err) {
      _DOCS_PROMISE = null;
      const container = document.querySelector('#methodology-view .methodology-inner');
      if (container) {
        container.innerHTML = '<div class="boot-status-banner is-error">Unable to load framework documentation. Reload the page to try again.</div>';
      }
      throw err;
    }
  })();
  return _DOCS_PROMISE;
}
let currentTab = 'qpass';
let currentMarket = 'all';
let sortColumn = 'equity_rating';
let sortAsc = true;
let selectedCompanyId = null;
let viewMode = (window.innerWidth <= 768) ? 'cards' : 'table';
let userSetViewMode = false;
let compactColumns = true;

const TAB_DEFAULT_SORTS = {
  qpass: { col: 'equity_rating', asc: true },
  moat_universe: { col: 'equity_rating', asc: true },
  all: { col: 'equity_rating', asc: true }
};
let tabSortState = {};

// Layer 2 — 0g Grow-In × Excess Return Entry Bar State (default: All Investment Grade on IG tab; hidden on With Rating & Full Universe)
const TAB_DEFAULT_PLAYBOOK = {
  qpass: 'all',
  moat_universe: 'all',
  all: 'all'
};
let tabPlaybookState = {
  qpass: 'all',
  moat_universe: 'all',
  all: 'all'
};
let guardFilter = 'all'; // 'all' | 'stable' | 'stable_no_downtrend'
let currentRatingFilter = 'all';

const ALL_COLS = {
  ticker: { key: 'ticker', label: 'Ticker' },
  company: { key: 'company', label: 'Company' },
  equity_rating: { key: 'equity_rating', label: 'Rating' },
  country: { key: 'country', label: 'Country' },
  score_1_3y: { key: 'score_1_3y', label: '1–3Y score', num: true },
  weinstein_stage: { key: 'weinstein_stage', label: 'Trend', num: true },
  result: { key: 'result', label: 'Qualification' },
  rejected_at: { key: 'rejected_at', label: 'Primary limit' },
  price: { key: 'price', label: 'Price', num: true },
  sales_1y: { key: 'sales_1y', label: '1Y sales', num: true },
  sales_cagr: { key: 'sales_cagr', label: '10Y sales', num: true },
  oe_1_3_5y: { key: 'oe_1_3_5y', label: 'Earnings 1/3/5Y', num: true },
  g_org_exp: { key: 'g_org_exp', label: 'Model growth', num: true },
  buyback_1y: { key: 'buyback_1y', label: '1Y buyback', num: true },
  buyback_yield: { key: 'buyback_yield', label: '5Y buyback', num: true },
  shareholder_yield: { key: 'shareholder_yield', label: 'Total yield', num: true },
  roic_1y_chg: { key: 'roic_1y_chg', label: 'Δ 12M ROIC', num: true },
  q_eps_beat_rate: { key: 'q_eps_beat_rate', label: 'EPS beats', num: true },
  mom_12_1: { key: 'mom_12_1', label: '1Y momentum', num: true },
  g_market: { key: 'g_market', label: 'Market growth', num: true },
  par_val: { key: 'par_val', label: 'Fair value', num: true },
  vs_par: { key: 'vs_par', label: 'vs fair value', num: true },
  term_val: { key: 'term_val', label: '0g price', num: true },
  vs_term: { key: 'vs_term', label: 'vs 0g', num: true },
  cur_mult: { key: 'cur_mult', label: 'Current P/E', num: true },
  par_mult: { key: 'par_mult', label: 'Fair P/E', num: true },
  term_mult: { key: 'term_mult', label: '0g P/E', num: true },
  implied_return: { key: 'implied_return', label: 'Perpetual IRR', num: true },
  excess_return: { key: 'excess_return', label: 'vs hurdle', num: true },
  roic_used: { key: 'roic_exp', label: 'RONIC', num: true },
  g4_cap: { key: 'g4_cap', label: 'CAP / Runway', num: true },
  g5_mgmt: { key: 'g5_mgmt', label: 'Stewardship', num: true },
  g6_cash: { key: 'g6_cash', label: 'Balance-sheet safety' },
  cap_implied: { key: 'cap_implied', label: 'Market CAP', num: true },
  cap_gap: { key: 'cap_gap', label: 'CAP margin', num: true },
  payback_yrs: { key: 'payback_yrs', label: '0g grow-in', num: true },
  payback_buffer: { key: 'payback_buffer', label: 'Moat buffer', num: true },
  g3a_moat_archetype: { key: 'g3a_moat_archetype', label: 'Moat type' },
  fcf_conv: { key: 'fcf_conv', label: 'FCF conversion', num: true },
  g6_flags: { key: 'g6_flags', label: 'Financial checks', num: true },
  size_tier: { key: 'size_tier', label: 'Suggested size' },
  val_status: { key: 'val_status', label: 'Valuation' },
  sector: { key: 'sector', label: 'Sector' }
};

const COL_TIPS = {
  ticker: "Primary exchange ticker symbol. Click any row to open the company dossier.",
  company: "Company name.",
  equity_rating: "19-step equity rating from AAA down to CCC-, or Unrated when financials cannot be verified. Includes a Stable or Negative Watch outlook.",
  country: "Primary listing or domicile country.",
  score_1_3y: "1–3Y score (0 to 100 rank across valued companies): 30% excess return (perpetual IRR minus hurdle), 25% 1Y ROIC or ROE change, 25% share buybacks, and 20% 1Y momentum.",
  weinstein_stage: "30-week moving average price trend: Uptrend (above rising average), Basing (flat), Topping (flat near highs), Downtrend (below falling average).",
  result: "Overall qualification: Investment grade, Unrated, or primary limiting factor.",
  rejected_at: "Primary factor limiting a company below investment grade.",
  price: "Latest share price in trading currency, with daily percentage change from the previous close in parentheses.",
  sales_1y: "Trailing 1-year revenue growth for recent context; never lowers long-term model growth.",
  sales_cagr: "10-year dilution-adjusted sales growth rate used to build model growth.",
  oe_1_3_5y: "Trailing 1-year, 3-year, and 5-year dilution-adjusted organic Owner Earnings growth (excludes buybacks).",
  g_org_exp: `Model organic growth rate (0% to 12% cap), fading linearly toward ${_UI_P.g_base} inflation over the growth runway.`,
  buyback_1y: "Latest 1-year diluted share count reduction (+% = net buybacks; −% = net share dilution).",
  buyback_yield: "5-year annualized net share buyback yield (positive = buybacks; negative = dilution).",
  shareholder_yield: "Total shareholder yield = dividend yield + 5-year net buyback yield.",
  roic_1y_chg: "1-year change in TTM ROIC (or TTM ROE for balance-sheet financials) in percentage points, falling back to audited annual fiscal years when quarterly balance sheets are unavailable.",
  q_eps_beat_rate: "Share of the last 4 reported quarters that beat or met consensus EPS estimates.",
  mom_12_1: "1-year share price return (12 months ago to 1 month ago, skipping the latest month).",
  g_market: "Starting growth rate implied by today's share price at the company's hurdle rate.",
  par_val: `DCF fair value per share = fair P/E × Active Owner EPS at the hurdle rate (${_UI_P.r_op} operating, ${_UI_P.r_fin} balance-sheet financials).`,
  vs_par: "Current share price premium (+) or discount (−) compared with DCF fair value.",
  term_val: `0g price floor = 0g P/E × Active Owner EPS, assuming only ${_UI_P.g_base} perpetual inflation growth.`,
  vs_term: "Current share price premium (+) or discount (−) compared with the 0g price floor.",
  cur_mult: "Current trailing P/E (price ÷ Active Owner EPS) and 1-year forward P/E.",
  par_mult: "DCF fair P/E at the company's hurdle rate.",
  term_mult: `0g P/E floor assuming ${_UI_P.g_base} perpetual inflation growth, capped at ${_UI_P.max_0g_op} for operating companies and ${_UI_P.max_0g_fin} for financials.`,
  implied_return: "Perpetual DCF Internal Rate of Return (IRR) at today's share price (% per year, zero exit-multiple assumption; equals the company's hurdle rate at fair value).",
  excess_return: `Perpetual IRR minus the company's hurdle rate (${_UI_P.r_op} operating, ${_UI_P.r_fin} balance-sheet financials). Positive at or below fair value.`,
  roic_exp: "Return on New Invested Capital (RONIC) used in the DCF: tangible ROIC blended with GAAP ROIC for cash acquisitions (capped at 50%), or 5-year median ROE for financials.",
  g4_cap: `Moat duration (CAP) and growth runway in years, shown as e.g. 15y/10y. CAP is the period over which RONIC fades to terminal return; runway is the period over which organic growth fades to ${_UI_P.g_base} inflation.`,
  g5_mgmt: "Management execution and owner stewardship tier (Exemplary, Sound, or Breach).",
  g6_cash: "Balance-sheet and cash-conversion check status (Pass with fewer than 3 flags; Fail at 3 or more).",
  cap_implied: "Years of competitive advantage needed for DCF fair value to match today's share price.",
  cap_gap: "CAP margin = moat CAP minus market-implied CAP. Positive means moat duration exceeds what the market prices in.",
  payback_yrs: "Years of fading organic model growth until the 0g floor plus cash flows reaches today's share price (0.0y = already at or below 0g).",
  payback_buffer: "Moat buffer = moat CAP minus 0g grow-in years. Positive means the price grows into the 0g safe zone before the moat fades.",
  g3a_moat_archetype: "Primary competitive advantage source from the qualitative data layer.",
  fcf_conv: "Multi-year Free Cash Flow (FCF) conversion ratio (FCF ÷ net income).",
  g6_flags: "Automated balance-sheet and cash-conversion checks (3-year medians): net debt vs Owner Earnings, interest coverage, FCF conversion, and peak-to-peak EPS.",
  val_status: "Valuation status: Valued, No value (DCF ≤ 0), or No data.",
  size_tier: "Suggested position size tier inside the Buy zone based on rating band, outlook stability, moat buffer, and discount to fair value.",
  sector: "Industry sector classification."
};

function syncScrollCue(el) {
  if (!el || !el.classList) return;
  const maxScroll = Math.max(0, (el.scrollWidth || 0) - (el.clientWidth || 0));
  const canRight = maxScroll > 6 && ((el.scrollLeft || 0) < maxScroll - 6);
  const canLeft = (el.scrollLeft || 0) > 6;
  el.classList.toggle('can-scroll-right', canRight);
  el.classList.toggle('can-scroll-left', canLeft);
}

function updateHorizontalScrollCues() {
  syncScrollCue(document.querySelector('.tab-bar'));
  syncScrollCue(document.getElementById('playbook-bar'));
  syncScrollCue(document.getElementById('rating-filter-pills'));
  syncScrollCue(document.getElementById('guard-filter-pills'));
}

let _sp500RefreshCharts = null;
let _sp500ResizeTimer = null;

// Initialize Counts & Default Tab
function init() {
  updateTabCounts();
  document.getElementById('view-table-btn').classList.toggle('active', viewMode === 'table');
  document.getElementById('view-cards-btn').classList.toggle('active', viewMode === 'cards');
  updateDensityButton();
  setTab('qpass');

  // Bind horizontal scroll cues on tab-bar, playbook-bar, rating pills, and guard pills
  [document.querySelector('.tab-bar'), document.getElementById('playbook-bar'), document.getElementById('rating-filter-pills'), document.getElementById('guard-filter-pills')].forEach((el) => {
    if (el && typeof el.addEventListener === 'function') {
      el.addEventListener('scroll', () => syncScrollCue(el), { passive: true });
    }
  });
  updateHorizontalScrollCues();

  // Keyboard Esc to close drawer/menus & [ / ] or Alt+Left/Right to step between companies in drawer
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hidePlaybookTooltip();
      const expWrap = document.getElementById('export-menu-wrap');
      const wasExpOpen = Boolean(expWrap && expWrap.classList.contains('open'));
      closeExportMenu();
      const dosExpWrap = document.getElementById('dossier-export-menu-wrap');
      const wasDosExpOpen = Boolean(dosExpWrap && dosExpWrap.classList.contains('open'));
      closeDossierExportMenu();
      if (wasExpOpen) {
        const expBtn = document.getElementById('btn-export');
        if (expBtn && typeof expBtn.focus === 'function') expBtn.focus();
        return;
      }
      if (wasDosExpOpen) {
        const dosExpBtn = document.getElementById('btn-dossier-export');
        if (dosExpBtn && typeof dosExpBtn.focus === 'function') dosExpBtn.focus();
        return;
      }
      closeDrawer();
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    if (document.body && document.body.classList && document.body.classList.contains('passcode-locked')) return;
    const drawerEl = document.getElementById('dossier-drawer');
    if (!drawerEl || !drawerEl.classList.contains('open')) return;
    const tgt = e.target;
    const tag = tgt && tgt.tagName ? String(tgt.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tgt && tgt.isContentEditable)) return;
    if (e.key === '[' || (e.altKey && e.key === 'ArrowLeft')) {
      e.preventDefault();
      stepDrawerCompany(-1);
    } else if (e.key === ']' || (e.altKey && e.key === 'ArrowRight')) {
      e.preventDefault();
      stepDrawerCompany(1);
    }
  });

  // Export menu keyboard navigation (ArrowDown / ArrowUp / Home / End) for toolbar and dossier header
  const bindMenuKeyNav = (btnId, menuId, wrapId, toggleFn) => {
    const btnEl = document.getElementById(btnId);
    const menuEl = document.getElementById(menuId);
    if (!btnEl || !menuEl || typeof btnEl.addEventListener !== 'function') return;
    btnEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const wrap = document.getElementById(wrapId);
        if (wrap && !wrap.classList.contains('open')) toggleFn();
        const items = Array.from(menuEl.querySelectorAll('.export-menu-item'));
        if (items.length) {
          const idx = e.key === 'ArrowUp' ? items.length - 1 : 0;
          items[idx].focus();
        }
      }
    });
    menuEl.addEventListener('keydown', (e) => {
      const items = Array.from(menuEl.querySelectorAll('.export-menu-item'));
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1 + items.length) % items.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1].focus();
      }
    });
  };
  bindMenuKeyNav('btn-export', 'export-menu', 'export-menu-wrap', toggleExportMenu);
  bindMenuKeyNav('btn-dossier-export', 'dossier-export-menu', 'dossier-export-menu-wrap', toggleDossierExportMenu);

  // Dossier tablist keyboard navigation (ArrowLeft / ArrowRight / Home / End)
  const drawerNavEl = document.querySelector('.drawer-nav[role="tablist"]');
  if (drawerNavEl && typeof drawerNavEl.addEventListener === 'function') {
    drawerNavEl.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const tabs = Array.from(drawerNavEl.querySelectorAll('.dossier-tab-btn[role="tab"]'));
      if (!tabs.length) return;
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      e.preventDefault();
      let nextIdx = idx;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      const nextBtn = tabs[nextIdx];
      if (nextBtn) {
        nextBtn.focus();
        nextBtn.click();
      }
    });
  }

  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('export-menu-wrap');
    if (wrap && wrap.classList.contains('open') && !wrap.contains(e.target)) {
      closeExportMenu();
    }
    const dWrap = document.getElementById('dossier-export-menu-wrap');
    if (dWrap && dWrap.classList.contains('open') && !dWrap.contains(e.target)) {
      closeDossierExportMenu();
    }
  });
  window.addEventListener('scroll', hidePlaybookTooltip, true);

  // Adapt viewMode on resize unless user manually chose one; refresh scroll cues & S&P 500 SVG charts
  window.addEventListener('resize', () => {
    hidePlaybookTooltip();
    updateHorizontalScrollCues();
    if (currentTab === 'sp500' && typeof _sp500RefreshCharts === 'function') {
      if (typeof clearTimeout === 'function' && _sp500ResizeTimer) clearTimeout(_sp500ResizeTimer);
      if (typeof setTimeout === 'function') {
        _sp500ResizeTimer = setTimeout(() => {
          _sp500ResizeTimer = null;
          if (currentTab === 'sp500' && typeof _sp500RefreshCharts === 'function') _sp500RefreshCharts();
        }, 100);
      } else {
        _sp500RefreshCharts();
      }
    }
    const hint = document.getElementById('mobile-swipe-hint');
    if (hint && currentTab !== 'methodology' && currentTab !== 'sp500') {
      const tv = document.getElementById('table-view');
      const tableShown = Boolean(tv && tv.style.display !== 'none');
      hint.classList.toggle('visible', tableShown && window.innerWidth <= 768);
    }
    if (userSetViewMode) return;
    const nextMode = (window.innerWidth <= 768) ? 'cards' : 'table';
    if (nextMode !== viewMode) {
      viewMode = nextMode;
      document.getElementById('view-table-btn').classList.toggle('active', viewMode === 'table');
      document.getElementById('view-cards-btn').classList.toggle('active', viewMode === 'cards');
      renderCurrentView();
    }
  });
}

function getEquityRating(c) {
  return c.equity_rating || (c.q_audit && c.q_audit.rating) || 'NR';
}

function getEquityRatingNotch(c) {
  return c.equity_rating_notch || (c.q_audit && c.q_audit.rating_notch) || getEquityRating(c);
}

function getRatingOutlook(c) {
  return c.rating_outlook || (c.q_audit && c.q_audit.outlook) || '—';
}

function isRated(c) {
  if (c.is_rated !== undefined) return Boolean(c.is_rated);
  return getEquityRating(c) !== 'NR';
}

function isInvestmentGrade(c) {
  if (c.is_investment_grade !== undefined) return Boolean(c.is_investment_grade);
  return ['AAA', 'AA', 'A', 'BBB'].includes(getEquityRating(c));
}

function matchesRatingFilter(c, rf) {
  if (!rf || rf === 'all') return true;
  const r = getEquityRating(c);
  if (rf === 'watch') return getRatingOutlook(c) === 'Negative Watch';
  if (rf === 'IG') return ['AAA', 'AA', 'A', 'BBB'].includes(r);
  if (rf === 'AAA_A') return ['AAA', 'AA', 'A'].includes(r);
  if (rf === 'BB_B') return ['BB', 'B'].includes(r);
  return r === rf;
}

function passesG123a(c) {
  if (c.passes_g123a !== undefined) return Boolean(c.passes_g123a);
  const st = c.gate_status || {};
  return st['1'] === 'pass' && st['2'] === 'pass' && Boolean(c.g3a_moat_archetype && c.g3a_moat_archetype !== 'None');
}

function passesPrimeGrade(c) {
  if (c.passes_prime_grade !== undefined) return Boolean(c.passes_prime_grade);
  return c.result === 'Quality pass' && (c.g6_flags || 0) < 3;
}

function passesQualityGrade(c) {
  if (c.passes_quality_grade !== undefined) return Boolean(c.passes_quality_grade);
  const st = c.gate_status || {};
  return passesG123a(c) && st['3b'] === 'pass' && (c.g6_flags || 0) < 3;
}

// Layer 2 — Rating-Scaled Buy Zone & Conviction Sizing Predicates (hurdle-normalized across 7.50% / 9.25%)
const BUY_ZONE_EXCESS_MIN_BY_BAND = {
  AAA: 0.000,
  AA: 0.000,
  A: 0.010,
  BBB: 0.020
};

function getExcessReturn(c) {
  if (c.excess_return !== null && c.excess_return !== undefined) return c.excess_return;
  if (c.implied_return !== null && c.implied_return !== undefined && c.disc_rate !== null && c.disc_rate !== undefined) {
    return c.implied_return - c.disc_rate;
  }
  return null;
}

function getBuyZoneMinExcess(c) {
  const band = getEquityRating(c);
  return Object.prototype.hasOwnProperty.call(BUY_ZONE_EXCESS_MIN_BY_BAND, band)
    ? BUY_ZONE_EXCESS_MIN_BY_BAND[band]
    : null;
}

function passesScaledBuyZoneMargin(c) {
  const band = getEquityRating(c);
  const minEx = getBuyZoneMinExcess(c);
  if (minEx === null) return false;
  if (band === 'BBB' && getRatingOutlook(c) === 'Negative Watch') return false;
  const ex = getExcessReturn(c);
  return ex !== null
    && ex >= minEx
    && c.implied_return !== null && c.implied_return !== undefined
    && c.implied_return < IMPLIED_RETURN_TRAP_FLOOR;
}

function isIgFloor0g(c) {
  return isInvestmentGrade(c)
    && c.val_status === 'Valued'
    && c.payback_yrs !== null && c.payback_yrs !== undefined && c.payback_yrs <= 0.5
    && passesScaledBuyZoneMargin(c);
}

function isIgShortGrowIn(c) {
  return isInvestmentGrade(c)
    && c.val_status === 'Valued'
    && c.payback_yrs !== null && c.payback_yrs !== undefined && c.payback_yrs > 0.5 && c.payback_yrs <= 5.0
    && passesScaledBuyZoneMargin(c);
}

function isIgBuyZone(c) {
  return isIgFloor0g(c) || isIgShortGrowIn(c);
}

function getConvictionSizing(c) {
  if (!isIgBuyZone(c)) return null;
  const band = getEquityRating(c);
  const stable = getRatingOutlook(c) === 'Stable';
  const buf = (c.payback_buffer !== null && c.payback_buffer !== undefined) ? Number(c.payback_buffer) : 0;
  const ex = getExcessReturn(c) || 0;
  const mos = (c.vs_par !== null && c.vs_par !== undefined) ? -Number(c.vs_par) : 0;
  if ((band === 'AAA' || band === 'AA') && stable && buf >= 10 && (mos >= 0.10 || ex >= 0.008)) {
    return {
      rank: 1,
      tier: 'high',
      label: 'High conviction',
      range: '7 to 10%',
      shortText: 'High (7–10%)',
      cls: 'size-high',
      tip: 'High conviction (7 to 10%): AAA or AA rating, Stable outlook, at least 10 years of moat buffer, and at least 10% discount to fair value (or +0.8pp spread).'
    };
  }
  if (stable && ((band === 'AAA' || band === 'AA') || (band === 'A' && buf >= 10))) {
    return {
      rank: 2,
      tier: 'core',
      label: 'Core',
      range: '4 to 6%',
      shortText: 'Core (4–6%)',
      cls: 'size-core',
      tip: 'Core position (4 to 6%): Stable AAA or AA near fair value, or Stable A with at least +1.0pp excess return and 10 years of moat buffer.'
    };
  }
  return {
    rank: 3,
    tier: 'starter',
    label: 'Starter',
    range: '2 to 3%',
    shortText: 'Starter (2–3%)',
    cls: 'size-starter',
    tip: 'Starter position (2 to 3%): Stable BBB clearing +2.0pp excess return, or upper investment grade under Negative Watch or shorter moat buffer.'
  };
}

function isSpeculativeFloor0g(c) {
  const ex = getExcessReturn(c);
  return isRated(c) && !isInvestmentGrade(c)
    && c.val_status === 'Valued'
    && c.payback_yrs !== null && c.payback_yrs !== undefined && c.payback_yrs === 0
    && ex !== null && ex >= 0.015;
}

function matchesPlaybook(c, mode, tab) {
  if (!mode || mode === 'all' || tab !== 'qpass') return true;
  if (mode === 'floor_0g') return isIgFloor0g(c);
  if (mode === 'short_growin') return isIgShortGrowIn(c);
  if (mode === 'buy_zone') return isIgBuyZone(c);
  return true;
}
