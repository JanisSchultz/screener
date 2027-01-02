function getActivePlaybook(tab = currentTab) {
  return tabPlaybookState[tab] || TAB_DEFAULT_PLAYBOOK[tab] || 'all';
}

const PLAYBOOK_SPECS = {
  qpass: [
    {
      id: 'all',
      label: 'All investment grade',
      subtitle: 'Full AAA to BBB investment-grade watchlist (default, no price filter)',
      accent: 'var(--text-muted)',
      rules: [
        ['Rating', 'Investment grade (AAA, AA, A, or BBB)'],
        ['Price filter', 'None - includes longer grow-in (> 5y) and lower-spread watchlist stocks']
      ],
      profile: 'Lists every Investment grade company regardless of price, including top businesses awaiting pullbacks.',
      action: 'Track your full AAA to BBB watchlist (e.g. COST, V, MA, MCO) sorted by Highest rating ↑ and monitor 0g grow-in.',
      ariaTip: 'Show all Investment grade companies (AAA to BBB) regardless of valuation.'
    },
    {
      id: 'buy_zone',
      label: '🎯 Buy zone',
      subtitle: 'Rating-scaled Investment grade entries with suggested position sizes',
      accent: 'var(--green)',
      rules: [
        ['Includes', '🛡️ 0g floor (≤ 0.5y) + ⏳ Short grow-in (0.5–5.0y)'],
        ['Rating-scaled spread', 'AAA and AA: ≥ 0.0pp vs hurdle - A: ≥ +1.0pp - BBB: ≥ +2.0pp and Stable outlook only'],
        ['0g grow-in', '≤ 5.0 years until 0g value plus cash flows covers today’s price'],
        ['Perpetual IRR cap', '< 14% (excludes ≥ 14% potential value traps)']
      ],
      profile: 'Scales the required margin of safety as rating certainty steps down and pairs each entry with a deterministic position-size tier (High conviction 7 to 10%, Core 4 to 6%, Starter 2 to 3%).',
      action: 'Primary buy list. Use the guard toggle (All, Stable only, or Stable + no downtrend) and size higher on Stable AAA and AA entries with 10Y+ moat buffer.',
      ariaTip: 'Rating-scaled Investment grade entries: 0g grow-in <= 5.0 years, scaled spread vs hurdle (0pp AAA/AA, +1pp A, +2pp Stable BBB), and perpetual IRR below 14%.'
    },
    {
      id: 'floor_0g',
      label: '🛡️ 0g floor',
      subtitle: 'Price backed within 6 months of the 0g floor (rating-scaled spread)',
      accent: 'var(--green)',
      rules: [
        ['Rating-scaled spread', 'AAA and AA: ≥ 0.0pp - A: ≥ +1.0pp - BBB: ≥ +2.0pp and Stable outlook only'],
        ['0g grow-in', '≤ 0.5 years (0.0y = already at or below the 0g floor)'],
        ['Perpetual IRR cap', '< 14% (excludes ≥ 14% potential value traps)']
      ],
      profile: '<b>Margin of safety:</b> Today’s price needs almost zero real growth to protect capital; cash flows and inflation growth cover the floor right away.<br><b>Historical resilience:</b> Strong downside protection across compounders and deeply discounted steady businesses.',
      action: 'Size by Suggested size pill: High conviction (7 to 10%) on Stable AAA and AA, Core (4 to 6%) on A, Starter (2 to 3%) on Stable BBB.',
      ariaTip: 'Investment grade businesses at or within 0.5 years of the 0g floor meeting rating-scaled excess return thresholds.'
    },
    {
      id: 'short_growin',
      label: '⏳ Short grow-in',
      subtitle: 'Quality compounders growing into the 0g floor within 0.5–5 years',
      accent: 'var(--accent)',
      rules: [
        ['Rating-scaled spread', 'AAA and AA: ≥ 0.0pp - A: ≥ +1.0pp - BBB: ≥ +2.0pp and Stable outlook only'],
        ['0g grow-in', '0.5 to 5.0 years (leaves a wide moat buffer)'],
        ['Perpetual IRR cap', '< 14% (excludes ≥ 14% potential value traps)']
      ],
      profile: '<b>Why it works:</b> High-RONIC compounders priced modestly above the 0g floor reach full capital protection well before their moat fades.',
      action: 'Size by Suggested size pill: High conviction (7 to 10%) when Stable AAA or AA has at least 10% discount and 10Y+ moat buffer; Core (4 to 6%) otherwise.',
      ariaTip: 'Investment grade compounders with 0.5 to 5.0 years 0g grow-in meeting rating-scaled excess return thresholds.'
    }
  ],
  moat_universe: []
};

let _pbTooltipTimer = null;

function getPlaybookSpec(tabKey, modeId) {
  const list = PLAYBOOK_SPECS[tabKey] || [];
  return list.find(d => d.id === modeId) || null;
}

function showPlaybookTooltip(btnEl, tabKey, modeId) {
  if (_pbTooltipTimer && typeof clearTimeout === 'function') {
    clearTimeout(_pbTooltipTimer);
    _pbTooltipTimer = null;
  }
  const pop = document.getElementById('playbook-popover');
  const spec = getPlaybookSpec(tabKey, modeId);
  if (!pop || !spec) return;
  const rulesHtml = (spec.rules || []).map(([k, v]) =>
    `<span class="pb-pop-k">${escHtml(k)}</span><span class="pb-pop-v">${escHtml(v)}</span>`
  ).join('');
  pop.style.borderColor = spec.accent || 'var(--border)';
  pop.innerHTML = `
    <div class="pb-pop-head">
      <div class="pb-pop-title">${escHtml(spec.label)}</div>
      <div class="pb-pop-sub">${escHtml(spec.subtitle)}</div>
    </div>
    <div class="pb-pop-rules">${rulesHtml}</div>
    <div class="pb-pop-meta">${spec.profile}</div>
    <div class="pb-pop-action"><b>Action:</b> ${escHtml(spec.action)}</div>
  `;
  if (btnEl && typeof btnEl.getBoundingClientRect === 'function') {
    const rect = btnEl.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const popW = Math.min(356, vw - 24);
    const left = Math.max(12, Math.min(rect.left, vw - popW - 12));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(rect.bottom + 8)}px`;
  }
  pop.setAttribute('aria-hidden', 'false');
  pop.classList.add('visible');
}

function schedulePlaybookTooltip(btnEl, tabKey, modeId) {
  if (_pbTooltipTimer && typeof clearTimeout === 'function') clearTimeout(_pbTooltipTimer);
  if (typeof setTimeout === 'function') {
    _pbTooltipTimer = setTimeout(() => {
      _pbTooltipTimer = null;
      showPlaybookTooltip(btnEl, tabKey, modeId);
    }, 110);
  } else {
    showPlaybookTooltip(btnEl, tabKey, modeId);
  }
}

function hidePlaybookTooltip() {
  if (_pbTooltipTimer && typeof clearTimeout === 'function') {
    clearTimeout(_pbTooltipTimer);
    _pbTooltipTimer = null;
  }
  const pop = document.getElementById('playbook-popover');
  if (!pop) return;
  pop.classList.remove('visible');
  pop.setAttribute('aria-hidden', 'true');
}

function setPlaybook(mode) {
  hidePlaybookTooltip();
  tabPlaybookState[currentTab] = mode;
  renderCurrentView();
}

function setGuardFilter(mode) {
  const next = (mode === 'stable' || mode === 'stable_no_downtrend') ? mode : 'all';
  guardFilter = next;
  document.querySelectorAll('#guard-filter-pills .market-btn[data-guard]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.guard === guardFilter);
  });
  if (guardFilter !== 'all' && currentRatingFilter === 'watch') {
    currentRatingFilter = 'all';
    document.querySelectorAll('.market-btn[data-rating-filter]').forEach(el => {
      el.classList.toggle('active', el.dataset.ratingFilter === 'all');
    });
  }
  renderCurrentView();
}

const RATING_PILLS_BY_TAB = {
  qpass: [
    { id: 'all', label: 'All grade', tip: 'Show all Investment grade companies (AAA to BBB).' },
    { id: 'AAA', label: 'AAA', tip: 'Top durability (CAP ≥ 25Y, elite management, clean balance sheet).' },
    { id: 'AA', label: 'AA', tip: 'High durability and strong balance-sheet safety.' },
    { id: 'A', label: 'A', tip: 'Strong moat (15Y+ CAP, fast industry, or one minor adjustment).' },
    { id: 'BBB', label: 'BBB', tip: 'Lower investment grade with one moderate financial or moat constraint.' },
    { id: 'watch', label: '⚠ Watch', tip: 'Negative Watch: active moat, operating-profit, ROIC, or unproductive capital-spending deterioration.' }
  ],
  moat_universe: [
    { id: 'all', label: 'All rated', tip: 'Show all rated companies (AAA to CCC, excluding unrated).' },
    { id: 'IG', label: 'AAA–BBB', tip: 'Investment grade (AAA, AA, A, BBB).' },
    { id: 'AAA_A', label: 'AAA–A', tip: 'Upper investment grade (AAA, AA, A).' },
    { id: 'BBB', label: 'BBB', tip: 'Lower investment grade (BBB).' },
    { id: 'BB', label: 'BB', tip: 'Upper speculative grade (BB).' },
    { id: 'B', label: 'B', tip: 'Speculative or cyclical grade (B).' },
    { id: 'CCC', label: 'CCC', tip: 'High-risk or distressed grade (CCC).' },
    { id: 'watch', label: '⚠ Watch', tip: 'Negative Watch: active moat, operating-profit, ROIC, or unproductive capital-spending deterioration.' }
  ],
  all: [
    { id: 'all', label: 'All', tip: 'Show all companies including unrated.' },
    { id: 'IG', label: 'AAA–BBB', tip: 'Investment grade (AAA to BBB).' },
    { id: 'BB_B', label: 'BB–B', tip: 'Below investment grade (BB and B).' },
    { id: 'CCC', label: 'CCC', tip: 'High-risk grade (CCC).' },
    { id: 'NR', label: 'Unrated', tip: 'Unrated (failed Gate 1 understandability or unverified financials).' },
    { id: 'watch', label: '⚠ Watch', tip: 'Negative Watch: active moat, operating-profit, ROIC, or unproductive capital-spending deterioration.' }
  ]
};

function renderRatingFilterPills() {
  const wrap = document.getElementById('rating-filter-pills');
  if (!wrap) return;
  const defs = RATING_PILLS_BY_TAB[currentTab] || [];
  if (!defs.length) {
    wrap.style.display = 'none';
    return;
  }
  if (!defs.some(d => d.id === currentRatingFilter)) {
    currentRatingFilter = 'all';
  }
  wrap.style.display = 'flex';
  wrap.innerHTML = defs.map(d =>
    `<button type="button" class="market-btn ${currentRatingFilter === d.id ? 'active' : ''}" data-rating-filter="${d.id}" onclick="setRatingFilter('${d.id}')" title="${escHtml(d.tip)}">${d.label}</button>`
  ).join('');
  if (typeof updateHorizontalScrollCues === 'function') updateHorizontalScrollCues();
}

function setRatingFilter(rf) {
  currentRatingFilter = rf || 'all';
  if (currentRatingFilter === 'watch' && guardFilter !== 'all') {
    guardFilter = 'all';
    document.querySelectorAll('#guard-filter-pills .market-btn[data-guard]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.guard === 'all');
    });
  }
  document.querySelectorAll('.market-btn[data-rating-filter]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ratingFilter === currentRatingFilter);
  });
  renderCurrentView();
}

function renderPlaybookBar() {
  hidePlaybookTooltip();
  const bar = document.getElementById('playbook-bar');
  if (!bar) return;
  const show = (currentTab === 'qpass');
  bar.style.display = show ? 'flex' : 'none';
  if (!show) return;

  const base = SCREENER_DATA.companies.filter(c => {
    if (!isInvestmentGrade(c)) return false;
    if (!matchesRatingFilter(c, currentRatingFilter)) return false;
    if (currentMarket !== 'all' && c.universe !== currentMarket) return false;
    if (guardFilter !== 'all' && getRatingOutlook(c) === 'Negative Watch') return false;
    if (guardFilter === 'stable_no_downtrend' && c.weinstein_stage === 4) return false;
    return true;
  });

  const tabKey = 'qpass';
  const defs = PLAYBOOK_SPECS[tabKey] || [];
  const active = getActivePlaybook(currentTab);
  bar.innerHTML = defs.map(d => {
    const cnt = base.filter(c => matchesPlaybook(c, d.id, currentTab)).length;
    const isAct = (active === d.id);
    return `<button type="button" class="playbook-pill ${isAct ? 'active' : ''}" data-playbook="${d.id}" aria-label="${escHtml(d.label + ': ' + d.ariaTip)}" aria-describedby="playbook-popover" onmouseenter="schedulePlaybookTooltip(this, '${tabKey}', '${d.id}')" onmouseleave="hidePlaybookTooltip()" onfocus="showPlaybookTooltip(this, '${tabKey}', '${d.id}')" onblur="hidePlaybookTooltip()" onclick="setPlaybook('${d.id}')">${d.label} <span class="playbook-count">${cnt}</span></button>`;
  }).join('');
  if (typeof updateHorizontalScrollCues === 'function') updateHorizontalScrollCues();
}

const STAGE_META = {
  1: { label: 'Basing', cls: 'stage-s1', tip: 'Price trend: Basing - trading around a flat 30-week moving average.' },
  2: { label: 'Uptrend', cls: 'stage-s2', tip: 'Price trend: Uptrend - trading above a rising 30-week moving average.' },
  3: { label: 'Topping', cls: 'stage-s3', tip: 'Price trend: Topping - flattening near 52-week highs.' },
  4: { label: 'Downtrend', cls: 'stage-s4', tip: 'Price trend: Downtrend - trading below a falling 30-week moving average.' }
};

// Presentation-layer translators for backend audit codes and raw enum flags
const AUDIT_FLAG_LABELS = {
  SHORT_LINDY_HISTORY: 'Short track record (<10Y)',
  CONVERGING_ROIC_FADE: 'Organic ROIC fade (<15%)',
  EARLY_ROIC_EROSION: 'Active ROIC erosion (<25%)',
  ORGANIC_CAPEX_SURGE: 'Defensive CapEx surge',
  CAPEX_CASH_ABSORPTION: 'CapEx absorbing cash (falling ROIC)',
  MARGIN_PROFIT_SQUEEZE: 'Margin and profit squeeze',
  CONSECUTIVE_EBIT_CONTRACTION: '2-year operating profit contraction',
  ESSENTIAL_TROUGH: 'Essential trough (cyclical dip)',
  T3_FAST: 'Fast clock speed',
  CAP_15Y: '15Y CAP durability',
  TIER_OVERRIDE_APPLIED: 'Custom tier',
  HIGH_PAYOUT_RUNWAY_TENSION: 'High payout vs long runway',
  RUNWAY_PRIOR_DIVERGENCE: 'Differs from sector baseline',
  MA_DILUTED_RONIC: 'Diluted by M&A',
  SUB_HURDLE_RONIC: 'Low reinvestment return',
  THIN_RONIC_SPREAD: 'Thin return spread',
  HEAVY_EQUITY_DILUTION: 'Heavy share dilution',
  SERIAL_MA_SPREAD_DRAG: 'Serial M&A drag',
  G6_QUAL_QUANT_TENSION: 'Financial checks flagged',
  G6_FLAG_EXCLUSION: '3+ balance-sheet flags',
  GROWTH_RESET_DISTORTED: 'Recent corporate reset',
  RUNWAY_QUANT_TENSION: 'Runway vs growth tension',
  NAV_ANCHORED: 'Book-value anchored',
  LEGACY_CAP: 'Unscored sub-factors',
  MONOPOLY_CEILING_25Y: 'Chokepoint ceiling (+5y)',
  FAST_STABILITY_CEIL_20Y: '10Y stability ceiling (20y)',
  CLOCK_SPEED_DEDUPED: 'Industry speed counted once',
  FATAL_FLAW_CAP: 'Major competitive threat',
  BARGAINING_FORCE_2_10Y: 'Buyer or supplier concentration',
  FADE_FALSIFIED_5Y: 'Active ROIC fade (-4y)',
  CYCLICAL_LOSS_HISTORY: '2+ loss years in 10Y (-3y)',
  MARGIN_SQUEEZE_CAP: 'Operating margin squeeze (-3y)',
  EXPANSION_BUDGET_CAP: 'Category growth budget cap',
  CHRONIC_SUB_HURDLE_5Y: 'Chronically low 10Y return (-5Y CAP)',
  NO_MOAT_OVERRIDE: 'No moat',
  MA_HARMONIC_BLEND: 'Blended for M&A',
  RONIC_CAPPED_50PCT: 'Capped at 50%',
  DEFAULT_18PCT_FALLBACK: '18% default fallback',
  CUSTOMER_CASH_ROE_FALLBACK: 'Uses ROE (negative invested capital)',
  BS_FIN_UPC_GAAP_FALLBACK: 'GAAP ROIC fallback',
  HIGH_REINV_INTENSITY: 'High reinvestment need',
  MOAT_NARROWING_HAIRCUT_5Y: 'Narrowing moat (-5Y CAP)',
  QUAL_MOAT_NARROWING: 'Narrowing competitive moat',
  QUAL_SHARE_LOSS: 'Losing structural market share',
  QUAL_WEAK_EXECUTION: 'Weak operating execution',
  QUAL_REAR_VIEW_WINDFALL: 'Trailing earnings above normal cycle',
  QUAL_MOAT_DISRUPTION_RISK: 'Moat at risk of disruption',
  QUAL_IMMINENT_DISRUPTION_1_5Y: 'Near-term disruption risk (1 to 5Y)',
  QUAL_APPROACHING_CLIFF: 'Approaching patent or contract cliff',
  QUAL_UNPROVEN_PIVOT: 'Recent unproven business pivot',
  QUAL_MASS_TORT_EXPOSURE: 'Material litigation exposure',
  SEC_EXISTENTIAL: 'Severe competitive threat',
  SEC_PRESSURED: 'Buyer or supplier pressure',
  AT1_CHOKEPOINT: 'Sovereign or global chokepoint',
  ASSET_TIER_FAIL: 'No durable competitive moat',
  UTILITY_CAPITAL_SINK: 'Regulated capital-intensive utility',
  REAR_VIEW_WINDFALL_PEAK: 'Trailing earnings above normal cycle',
  FOOTNOTE_REFI_COVENANT_RISK: 'Short-term refinancing or covenant risk',
  FOOTNOTE_CONTINGENT_LIABILITY: 'Material contingent liability',
  EFFECTIVE_SUBINDUSTRY_ROUTED: 'Reclassified to economic peer group',
  DEFERRABLE_CYCLICAL_DEMAND: 'Deferrable cyclical demand',
  UNVERIFIABLE_MODEL: 'Unverifiable business model',
  SOCIETAL_HARM_EXPOSURE: 'Societal license concern',
  GEO_JURISDICTION_RISK: 'Outside Western rule-of-law markets',
  MASS_TORT_EXPOSURE: 'Material litigation exposure',
  SEGMENT_DRAG: 'Low-moat segment drag'
};

const QUALITY_STEP_LABELS = {
  P1: '1. Verifiability and rule of law',
  P2: '2. Structural asset tier',
  P3: '3. Secular stability',
  P4: '4. Pricing surplus and capital intensity',
  P5: '5. Custody and capital allocation',
  SC: '6. Rating and compounding synthesis',
  L0: 'Business type and hurdle rate',
  L1: 'Verifiability and mandate',
  L2: 'Moat and pricing power',
  L3: 'Moat CAP and growth runway',
  L4: 'Stewardship and allocation',
  L5: 'Cash flow and balance sheet',
  L6: 'Overall rating and profile'
};

const GROWTH_STEP_LABELS = {
  L1: 'Share dilution adjustment',
  L2: '10Y historical sales growth',
  L3: 'Earnings quality check',
  L4: 'Mean reversion adjustment',
  L5a: 'Model growth rate',
  L5b: 'Including share buybacks'
};

const GROWTH_TAM_LABELS = {
  G1_SECULAR: 'Secular market',
  G2_STEADY: 'Steady market',
  G3_MATURE: 'Mature market',
  G4_SATURATED: 'Saturated or cyclical'
};

const RONIC_STEP_LABELS = {
  L0: 'Capital basis and hurdle rate',
  L1: 'Base return on capital',
  L2: 'Acquisition goodwill blend',
  L3: '50% cap and terminal RONIC',
  L4: 'Spread above hurdle rate'
};

const RONIC_SOURCE_LABELS = {
  roic_operating: 'Tangible ROIC',
  roic_median: 'GAAP ROIC',
  roe_median: '5Y median ROE',
  'default_18%': '18% default'
};

const QUALITY_STATUS_LABELS = {
  STRONG: 'Strong',
  PASS: 'Pass',
  MODERATE: 'Moderate',
  LIMIT: 'Limit',
  FAIL: 'Fail',
  UNRATABLE: 'Unrated',
  FLAG: 'Flag',
  REVIEW: 'Review',
  INFO: 'Info',
  BYPASSED: 'Skipped'
};

function fmtAuditFlag(code) {
  if (!code) return '';
  return AUDIT_FLAG_LABELS[code] || String(code).replace(/_/g, ' ').toLowerCase().replace(/^./, ch => ch.toUpperCase());
}

function stageBadgeHtml(c) {
  const st = c.weinstein_stage;
  if (!st || !STAGE_META[st]) return '<span style="color: var(--text-dim);">-</span>';
  const m = STAGE_META[st];
  return `<span class="stage-pill ${m.cls}" title="${escHtml(m.tip)}">${m.label}</span>`;
}

function scoreBadgeHtml(val) {
  if (val === null || val === undefined) return '-';
  const n = Number(val);
  const cls = n >= 75 ? 'badge-green' : (n >= 60 ? 'badge-blue' : (n >= 45 ? 'badge-slate' : 'badge-amber'));
  return `<span class="score-pill ${cls}" title="1–3Y score: ${n.toFixed(1)} / 100">${n.toFixed(1)}</span>`;
}

const DYNAMIC_DRIVER_TIPS = {
  CAP_15Y: 'Moat Competitive Advantage Period (CAP) scored 15 years instead of 20+ years. Still clears investment-grade durability.',
  T3_FAST: 'Operates in a fast-moving industry (tech, semis, software, or digital platforms) where moats shift faster and drawdowns run deeper.',
  EARLY_ROIC_EROSION: 'Tangible ROIC fell sharply below 25% without rebounding - verify whether this is a cyclical dip or structural moat erosion.',
  CONVERGING_ROIC_FADE: 'Organic operating ROIC dropped 5+ percentage points and converged below 15% without recovering - check competitive intensity and pricing power.',
  ORGANIC_CAPEX_SURGE: 'Capital spending is surging (2x+ depreciation and 35%+ of operating cash flow) while 10-year ROIC is falling - verify payback on new spend.',
  CAPEX_CASH_ABSORPTION: 'Rising capital intensity absorbs reported free cash flow while 10-year ROIC is falling - check free cash flow conversion and payback on new spend.',
  MARGIN_PROFIT_SQUEEZE: 'Trailing 3-year operating margins compressed 3+ percentage points vs prior years while operating profit grew slower than 3.0% inflation - check pricing power.',
  CONSECUTIVE_EBIT_CONTRACTION: 'Operating profit fell for 2 consecutive fiscal years (down 10% or more) with revenue below 2 years ago - verify whether demand or pricing power is weakening.',
  ESSENTIAL_TROUGH: 'Systemically important business in a temporary profit trough with conservative balance sheet - verify cyclical recovery vs structural decline.'
};

function jumpToRatingAudit() {
  setDossierTab('overview');
  const acc = document.getElementById('dossier-acc-rating');
  if (acc) {
    acc.open = true;
    acc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function openValuationSandbox() {
  setDossierTab('valuation');
  const sb = document.getElementById('dossier-sandbox-panel');
  const body = document.getElementById('dossier-content');
  if (sb && body) {
    const targetTop = Math.max(0, sb.offsetTop - body.offsetTop - 8);
    if (typeof body.scrollTo === 'function') {
      body.scrollTo({ top: targetTop, behavior: 'smooth' });
    } else {
      body.scrollTop = targetTop;
    }
  }
}

function cleanSubIndustry(raw) {
  if (!raw) return '';
  return String(raw).replace(/\s*\(mapped\)$/i, '').trim();
}

function cleanRatingText(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/\u00b7/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\s*\|\s*/g, ' - ')
    .replace(/\bMTM HoldCo\b/g, 'Holding company')
    .replace(/\bG1=Y\b/g, 'Gate 1 passed')
    .replace(/\bG1=N\b/g, 'Gate 1 failed')
    .replace(/\bG2=N\b/g, 'Gate 2 failed')
    .replace(/\bG3b=N\b/g, 'Gate 3 failed')
    .replace(/\bG5=2\b/g, 'Exemplary stewardship')
    .replace(/\bG5=1\b/g, 'Sound stewardship')
    .replace(/\bG5=0\b/g, 'Stewardship breach')
    .replace(/\bG6\b/g, 'Gate 5 (balance sheet)')
    .replace(/\bRRP\b/g, 'Multiple defense')
    .replace(/\bPPP\b/g, 'Coupon reliability')
    .replace(/\bFRP\b/g, 'Coupon tier')
    .replace(/RONIC[\u20800]/g, 'RONIC')
    .replace(/\bModel g0\b/g, 'Model growth')
    .replace(/\bPrime Fortress\b/gi, 'Durable core')
    .replace(/\bPrime Dynamic\b/gi, 'Dynamic core')
    .replace(/\bAT1_CHOKEPOINT\b/g, 'chokepoint')
    .replace(/\bAT2_BACKBONE\b/g, 'industry backbone')
    .replace(/\bAT3_FRANCHISE\b/g, 'durable franchise')
    .replace(/\bsec benign\b/gi, 'benign competitive forces')
    .replace(/\bsec contested\b/gi, 'contested competitive forces')
    .replace(/\bsec existential\b/gi, 'severe competitive threat')
    .replace(/\bDEFERRABLE_CYCLICAL_DEMAND\b/g, 'Deferrable cyclical demand')
    .replace(/\bMASS_TORT_EXPOSURE\b/g, 'Material litigation exposure')
    .replace(/\bGEO_JURISDICTION_RISK\b/g, 'Outside Western rule-of-law markets')
    .replace(/\bSOCIETAL_HARM_EXPOSURE\b/g, 'Societal license concern')
    .replace(/\(-1n\)/g, '(-1 notch)')
    .replace(/\(-2n\)/g, '(-2 notches)')
    .replace(/\bT1_SLOW\b/g, 'slow-moving industry')
    .replace(/\bT2_MEDIUM\b/g, 'medium-speed industry')
    .replace(/\bT3_FAST\b/g, 'fast-moving industry')
    .replace(/\bSub-IG\b/g, 'below investment grade')
    .replace(/\bIG\b/g, 'investment grade')
    .replace(/\bNR\b/g, 'Unrated')
    .replace(/\bhygiene\b/gi, 'note');
}

function cleanAuditTooltip(raw) {
  if (raw === null || raw === undefined) return '';
  return cleanRatingText(String(raw))
    .replace(/\u2014/g, '-')
    .replace(/\[G1_SECULAR\]/g, 'Secular market:')
    .replace(/\[G2_STEADY\]/g, 'Steady market:')
    .replace(/\[G3_MATURE\]/g, 'Mature market:')
    .replace(/\[G4_SATURATED\]/g, 'Saturated market:')
    .replace(/\bG1_SECULAR\b/g, 'Secular market')
    .replace(/\bG2_STEADY\b/g, 'Steady market')
    .replace(/\bG3_MATURE\b/g, 'Mature market')
    .replace(/\bG4_SATURATED\b/g, 'Saturated market')
    .replace(/\bNOPAT\b/g, 'operating profit after tax')
    .replace(/\bOE\b/g, 'Owner Earnings')
    .replace(/\bMAD SE\b/g, 'dispersion')
    .replace(/\bWLS\b/g, 'weighted trend')
    .replace(/\bg\u2080/g, 'model growth')
    .replace(/\u03b1=/g, 'share=')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanDossierProse(raw) {
  if (raw === null || raw === undefined) return '';
  const pre = String(raw)
    .replace(/\s*\|\s*/g, ' - ')
    .replace(/\bG2=Y\b/g, 'Gate 2 passed')
    .replace(/\bG3b=Y\b/g, 'Gate 3 passed')
    .replace(/\bG4=Y\b/g, 'Gate 4 passed')
    .replace(/\bG4=N\b/g, 'Gate 4 failed')
    .replace(/\bG5=Y\b/g, 'Gate 5 passed')
    .replace(/\bG5=N\b/g, 'Gate 5 failed')
    .replace(/\bG6=Y\b/g, 'Gate 6 passed')
    .replace(/\bG6=N\b/g, 'Gate 6 failed');
  return cleanRatingText(pre).replace(/\s{2,}/g, ' ').trim();
}

function fmtRatingStepLabel(sc) {
  const lbl = cleanRatingText((sc && sc.lbl) || '');
  if (lbl) return lbl;
  return cleanRatingText((sc && sc.code) || 'Check');
}

function renderGateReconciliationNote(c) {
  const rat = getEquityRating(c);
  const notch = getEquityRatingNotch(c);
  const out = getRatingOutlook(c);
  const st = c.gate_status || {};
  const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
  const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
  const anc = c.rating_anchor_notch || (c.q_audit && c.q_audit.rating_anchor_notch) || notch;
  const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
  const ra = (c.q_audit && c.q_audit.rating_audit) || null;
  const watchFlags = (ra && Array.isArray(ra.watch) && ra.watch.length)
    ? ra.watch
    : ((c.forward_risk_flags && c.forward_risk_flags.length) ? c.forward_risk_flags : []);

  const watchPills = watchFlags.length
    ? `<div class="durability-pills">${watchFlags.map(code => {
        const lbl = fmtAuditFlag(code);
        const tip = DYNAMIC_DRIVER_TIPS[code] || lbl;
        return `<span class="durability-pill is-warn" title="${escHtml(tip)}">⚠ ${escHtml(lbl)}</span>`;
      }).join('')}</div>`
    : '';

  if (rat === 'NR') {
    const why = mods.length ? cleanRatingText(mods[0]) : 'Model unverifiable or financials incomplete';
    return `<div class="gate-reconcile is-warn"><div><b style="color:var(--amber);">Unrated:</b> ${escHtml(why)}.</div></div>`;
  }

  if (isInvestmentGrade(c)) {
    const flagCnt = Number(c.g6_flags || 0);
    const pricingLine = c.pricing_regime_label ? ` Pricing: ${escHtml(c.pricing_regime_label)}.` : '';
    const capNote = (c.g4_cap && Number(c.g4_cap) < 20)
      ? ` Moat CAP is ${c.g4_cap}Y (below 20Y), placing multiple defense in tier ${rrp || 3} of 6.`
      : '';
    const flagNote = flagCnt > 0
      ? ` <span style="color:var(--amber);">Note: ${flagCnt} of 4 automated balance-sheet checks flagged.</span>`
      : '';
    const cls = watchFlags.length ? 'is-warn' : 'is-ok';
    const headCol = watchFlags.length ? 'var(--amber)' : 'var(--green)';
    const headTxt = watchFlags.length ? `✓ Investment grade (${escHtml(notch)}) - ⚠ Negative Watch` : `✓ Investment grade (${escHtml(notch)})`;
    return `<div class="gate-reconcile ${cls}"><div><b style="color:${headCol};">${headTxt}.</b>${pricingLine}${capNote}${flagNote}</div>${watchPills}</div>`;
  }

  const bindLbl = c.binding_constraint_label || c.rejected_at || 'Below investment grade';
  const modSummary = mods.length ? ` - ${escHtml(mods.map(cleanRatingText).join(' - '))}` : '';
  return `<div class="gate-reconcile is-fail"><div><b style="color:var(--red);">✕ ${escHtml(bindLbl)}:</b> Rated <b>${escHtml(notch)}</b> (from ${escHtml(anc)} base)${modSummary}.</div>${watchPills}</div>`;
}

function renderRatingAuditHtml(c) {
  const rat = getEquityRating(c);
  const notch = getEquityRatingNotch(c);
  const out = getRatingOutlook(c);
  const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
  const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
  const anc = c.rating_anchor_notch || (c.q_audit && c.q_audit.rating_anchor_notch) || notch;
  const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
  const ra = (c.q_audit && c.q_audit.rating_audit) || null;
  const qGates = (Array.isArray(c.quality_gates) && c.quality_gates.length)
    ? c.quality_gates
    : ((ra && Array.isArray(ra.gates) && ra.gates.length) ? ra.gates : ((c.q_audit && Array.isArray(c.q_audit.gates)) ? c.q_audit.gates : []));

  const gatesHtml = qGates.length
    ? `<div class="ppp-ledger">${qGates.map(g => {
        const gCol = g.st === 'PASS' ? 'var(--green)' : (g.st === 'FAIL' ? 'var(--red)' : 'var(--amber)');
        const gTag = g.st === 'PASS' ? 'Pass' : (g.st === 'FAIL' ? 'Fail' : 'Unrated');
        return `<div class="ppp-ledger-row"><span><b>${escHtml(g.lbl)}:</b> ${escHtml(cleanRatingText(g.det || g.sum || ''))}</span><span class="ppp-pts-pill" style="color:${gCol};">${gTag}</span></div>`;
      }).join('')}</div>`
    : '';

  if (rat === 'NR') {
    const s0 = cleanRatingText((ra && ra.s0) || (mods.length ? `Unrated - ${mods[0]}` : 'Unrated - Gate 1 not passed'));
    return `
      <div class="rating-audit-stage">
        <div class="rating-audit-head">
          <span class="rating-audit-lbl">1. Five quality gates</span>
          <span class="rating-audit-val" style="color:var(--amber);">Unrated</span>
        </div>
        <div class="rating-audit-detail">${escHtml(s0)}</div>
        ${gatesHtml}
      </div>
    `;
  }

  const s0Txt = cleanRatingText((ra && ra.s0) || 'Gate 1 passed');
  const allGatesPassed = qGates.length ? qGates.every(g => g.ok) : isInvestmentGrade(c);
  const g1Summary = allGatesPassed
    ? `All 5 gates passed - Investment-grade watch list (${s0Txt})`
    : `Failed quality gate(s) - capped below investment grade (${s0Txt})`;
  const rrpWhy = cleanRatingText((ra && ra.rrp_why) || `${c.rrp_label || ''}`);
  const pppPts = (ra && ra.ppp_pts !== null && ra.ppp_pts !== undefined) ? ra.ppp_pts : null;
  const pppItems = (ra && Array.isArray(ra.ppp_items)) ? ra.ppp_items : [];
  const regimeMap = {
    OPERATING_AND_FEE: 'Operating and fee business',
    BALANCE_SHEET_FINANCIAL: 'Balance-sheet financial',
    EQUITY_REAL_ESTATE: 'Equity REIT',
    MTM_HOLDCO: 'Holding company'
  };
  const regLbl = regimeMap[(ra && ra.regime) || (c.q_audit && c.q_audit.regime) || 'OPERATING_AND_FEE'] || 'Operating and fee business';
  const s2Checks = (ra && Array.isArray(ra.s2_checks)) ? ra.s2_checks : [];
  const telNotes = (ra && Array.isArray(ra.tel_notes)) ? ra.tel_notes : [];
  const capNotes = (ra && Array.isArray(ra.caps) && ra.caps.length) ? ra.caps : mods;
  const watchFlags = (ra && Array.isArray(ra.watch)) ? ra.watch : ((c.forward_risk_flags || []));

  const pppRowsHtml = pppItems.length
    ? `<div class="ppp-ledger">${pppItems.map(item => {
        const lbl = cleanRatingText(item[0]);
        const pts = Number(item[1] || 0);
        const pCol = pts > 0 ? 'var(--amber)' : (pts < 0 ? 'var(--green)' : 'var(--text-dim)');
        const pTxt = pts > 0 ? `+${pts} pt` : `${pts} pt`;
        return `<div class="ppp-ledger-row"><span>${escHtml(lbl)}</span><span class="ppp-pts-pill" style="color:${pCol};">${pTxt}</span></div>`;
      }).join('')}${telNotes.map(tn => `<div class="ppp-ledger-row"><span style="color:var(--accent);">ℹ ${escHtml(cleanRatingText(tn))}</span><span class="ppp-pts-pill" style="color:var(--accent);">Note</span></div>`).join('')}</div>`
    : '';

  const g6ExtraNotes = capNotes.filter(n => n.includes('Gate 6 qualitative fail'));
  const s2Html = s2Checks.length
    ? `<div class="ppp-ledger">${s2Checks.map(sc => {
        const d = Number(sc.delta || 0);
        const dCol = d > 0 ? 'var(--green)' : (d < 0 ? (sc.st === 'CAP' ? 'var(--red)' : 'var(--amber)') : 'var(--text-dim)');
        const absD = Math.abs(d);
        const stepWord = absD === 1 ? 'notch' : 'notches';
        const dTxt = d === 0 ? `No change → ${sc.after}` : `${d > 0 ? '+' : ''}${d} ${stepWord} → ${sc.after}`;
        return `<div class="ppp-ledger-row"><span><b>${escHtml(fmtRatingStepLabel(sc))}:</b> ${escHtml(cleanRatingText(sc.detail))}</span><span class="ppp-pts-pill" style="color:${dCol};">${escHtml(dTxt)}</span></div>`;
      }).join('')}${g6ExtraNotes.map(gn => `<div class="ppp-ledger-row"><span style="color:var(--text-muted);">ℹ ${escHtml(cleanRatingText(gn))}</span><span class="ppp-pts-pill" style="color:var(--text-dim);">Info</span></div>`).join('')}</div>`
    : (capNotes.length
        ? capNotes.map(n => `<div>- ${escHtml(cleanRatingText(n))}</div>`).join('')
        : '<div style="color:var(--text-dim);">No rating adjustments or caps applied.</div>');

  const watchHtml = watchFlags.length
    ? watchFlags.map(f => `<span class="durability-pill is-warn" style="margin-right:4px;">⚠ ${escHtml(fmtAuditFlag(f))}</span>`).join('')
    : '<span style="color:var(--green);">No active deterioration alerts</span>';

  return `
    <div class="rating-audit-stage">
      <div class="rating-audit-head">
        <span class="rating-audit-lbl">1. Five quality gates</span>
        <span class="rating-audit-val" style="color:${allGatesPassed ? 'var(--green)' : 'var(--red)'};">${allGatesPassed ? 'Watch list' : 'Capped'}</span>
      </div>
      <div class="rating-audit-detail">${escHtml(g1Summary)}</div>
      ${gatesHtml}
    </div>
    <div class="rating-audit-stage">
      <div class="rating-audit-head">
        <span class="rating-audit-lbl">2. Multiple defense (ability and willingness)</span>
        <span class="rating-audit-val">Tier ${rrp} of 6 - ${escHtml(c.rrp_label || '')}</span>
      </div>
      <div class="rating-audit-detail">${escHtml(rrpWhy)}</div>
    </div>
    <div class="rating-audit-stage">
      <div class="rating-audit-head">
        <span class="rating-audit-lbl">3. Coupon reliability (balance sheet and cash-flow safety)</span>
        <span class="rating-audit-val">Tier ${ppp} of 6 - ${escHtml(c.ppp_label || '')}${pppPts !== null ? ` (${pppPts} pt${pppPts === 1 ? '' : 's'})` : ''}</span>
      </div>
      <div class="rating-audit-detail">Type: <b>${escHtml(regLbl)}</b> - Risk points: 0 (minimal debt) = Tier 1, 0 = Tier 2, 1 to 2 = Tier 3, 3 to 4 = Tier 4, 5 to 6 = Tier 5, 7+ = Tier 6</div>
      ${pppRowsHtml}
    </div>
    <div class="rating-audit-stage">
      <div class="rating-audit-head">
        <span class="rating-audit-lbl">4. Matrix rating and gate ceilings</span>
        <span class="rating-audit-val">Tier ${rrp} × Tier ${ppp} → ${escHtml(anc)}${anc !== notch ? ` → ${escHtml(notch)}` : ''}</span>
      </div>
      <div class="rating-audit-detail">Checks for exemplary stewardship, borderline coupon cushion, and quality gate ceilings:</div>
      ${s2Html}
    </div>
    <div class="rating-audit-stage">
      <div class="rating-audit-head">
        <span class="rating-audit-lbl">5. Forward outlook</span>
        <span class="rating-audit-val" style="color:${out === 'Negative Watch' ? 'var(--amber)' : 'var(--green)'};">${escHtml(out)}</span>
      </div>
      <div class="rating-audit-detail">${watchHtml}</div>
    </div>
  `;
}

function isPeakEarningsCaution(c) {
  return Boolean(c && (c.rear_view_windfall || (c.q_audit && c.q_audit.rear_view_windfall)));
}

function evaluateBuySignalChecklist(c) {
  const rat = getEquityRating(c);
  const notch = getEquityRatingNotch(c);
  const isIg = isInvestmentGrade(c);
  const rated = isRated(c);
  const out = getRatingOutlook(c);
  const isWatch = out === 'Negative Watch';
  const isPeakEarnings = isPeakEarningsCaution(c);
  const pb = (c.payback_yrs !== null && c.payback_yrs !== undefined) ? c.payback_yrs : null;
  const ex = getExcessReturn(c);
  const ret = (c.implied_return !== null && c.implied_return !== undefined) ? c.implied_return : null;
  const retWarn = impliedReturnWarning(ret);
  const isValTrap = retWarn === 'Potential value trap';
  const isGrowthTrap = retWarn === 'Potential growth trap';
  const exStr = ex !== null ? `${ex >= 0 ? '+' : ''}${(ex * 100).toFixed(1)}pp` : '—';
  const pbStr = pb !== null ? `${fmtNum(pb, 1)}y` : '—';
  const retStr = ret !== null ? fmtPct(ret) : '—';

  // Step 1: Quality (Investment Grade AAA-BBB)
  let step1;
  if (isIg) {
    const coreNote = ['AAA', 'AA', 'A'].includes(rat)
      ? 'Upper investment grade (AAA to A core).'
      : 'Lower investment grade (BBB - review adjustments selectively).';
    step1 = { num: 1, name: 'Rating', status: 'pass', text: `✓ ${notch}`, tip: `Investment grade (${notch}). ${coreNote}` };
  } else if (rated) {
    step1 = { num: 1, name: 'Rating', status: 'fail', text: `✕ ${notch}`, tip: `Speculative grade (${notch} - outside investment grade AAA to BBB).` };
  } else {
    step1 = { num: 1, name: 'Rating', status: 'na', text: '– Unrated', tip: 'Unrated company (Gate 1 not passed or financials unverified).' };
  }

  // Step 2: Valuation (Rating-scaled Buy zone: AAA/AA >=0pp, A >=+1pp, BBB >=+2pp Stable, <=5y grow-in, <14% IRR)
  let step2;
  const minEx = getBuyZoneMinExcess(c);
  const bbbWatchBlock = (rat === 'BBB' && isWatch);
  const inValZone = c.val_status === 'Valued' && pb !== null && pb <= 5.0 && (
    isIg ? passesScaledBuyZoneMargin(c) : (ex !== null && ex >= 0.0)
  );
  const peakSuffix = isPeakEarnings ? ' Trailing earnings sit on a cyclical or windfall peak - test normalized mid-cycle earnings in the sandbox.' : '';
  if (c.val_status !== 'Valued' || ret === null) {
    step2 = { num: 2, name: 'Buy zone', status: 'na', text: '– Unvalued', tip: `Valuation status: ${c.val_status || 'Unvalued'}.` };
  } else if (isValTrap) {
    step2 = { num: 2, name: 'Buy zone', status: 'warn', text: `⚠ ${retStr}`, tip: `Potential value trap: perpetual IRR ${retStr} (≥ 14%, 0g grow-in ${pbStr}, ${exStr} vs hurdle). Check for structural deterioration.${peakSuffix}` };
  } else if (isGrowthTrap) {
    step2 = { num: 2, name: 'Buy zone', status: 'warn', text: `⚠ ${retStr}`, tip: `Potential growth trap: perpetual IRR ${retStr} (≤ 5%, 0g grow-in ${pbStr}, ${exStr} vs hurdle).${peakSuffix}` };
  } else if (inValZone && isPeakEarnings) {
    step2 = { num: 2, name: 'Buy zone', status: 'warn', text: '⚠ Peak earnings', tip: `Buy zone on trailing numbers (${pbStr} grow-in, ${retStr} perpetual IRR, ${exStr} vs hurdle), but trailing earnings sit on a cyclical or windfall peak. Test normalized mid-cycle earnings in the sandbox.` };
  } else if (inValZone && pb <= 0.5) {
    step2 = { num: 2, name: 'Buy zone', status: 'pass', text: '✓ 0g floor', tip: `Buy zone (0g floor): ${pbStr} grow-in, ${retStr} perpetual IRR (${exStr} vs hurdle).` };
  } else if (inValZone) {
    step2 = { num: 2, name: 'Buy zone', status: 'pass', text: `✓ Grow-in ${pbStr}`, tip: `Buy zone (short grow-in): ${pbStr} to 0g floor, ${retStr} perpetual IRR (${exStr} vs hurdle).` };
  } else if (bbbWatchBlock && pb !== null && pb <= 5.0 && ex !== null && ex >= (minEx || 0)) {
    step2 = { num: 2, name: 'Buy zone', status: 'na', text: '✕ BBB watch', tip: `Outside Buy zone: BBB entries require a Stable outlook (${retStr} perpetual IRR, ${exStr} vs hurdle, 0g grow-in ${pbStr}).${peakSuffix}` };
  } else if (isIg && minEx !== null && minEx > 0 && ex !== null && ex >= 0.0 && ex < minEx) {
    const reqStr = `+${(minEx * 100).toFixed(1)}pp`;
    step2 = { num: 2, name: 'Buy zone', status: 'na', text: `✕ Needs ${reqStr}`, tip: `Below fair value (${exStr} vs hurdle), but ${rat} entries require at least ${reqStr} excess return (${retStr} perpetual IRR, 0g grow-in ${pbStr}).${peakSuffix}` };
  } else {
    const why = (ex !== null && ex < 0) ? 'Above fair value' : `Grow-in ${pbStr} (> 5y)`;
    step2 = { num: 2, name: 'Buy zone', status: 'na', text: `✕ ${ex !== null && ex < 0 ? 'Above fair value' : pbStr}`, tip: `Outside Buy zone: ${why} (${retStr} perpetual IRR, ${exStr} vs hurdle, 0g grow-in ${pbStr}).${peakSuffix}` };
  }

  // Step 3: Outlook (Stable vs Negative Watch)
  const ra = (c.q_audit && c.q_audit.rating_audit) || null;
  const watchFlags = (ra && Array.isArray(ra.watch) && ra.watch.length)
    ? ra.watch
    : ((c.forward_risk_flags && c.forward_risk_flags.length) ? c.forward_risk_flags : []);
  let step3;
  if (!rated) {
    step3 = { num: 3, name: 'Outlook', status: 'na', text: '– Unrated', tip: 'No rating outlook assigned.' };
  } else if (isWatch) {
    const watchList = watchFlags.length ? `: ${watchFlags.map(fmtAuditFlag).join(', ')}` : '';
    step3 = { num: 3, name: 'Outlook', status: 'warn', text: '⚠ Watch', tip: `Negative Watch${watchList}.` };
  } else {
    step3 = { num: 3, name: 'Outlook', status: 'pass', text: '✓ Stable', tip: 'Stable outlook: no active forward-risk alerts.' };
  }

  // Step 4: Price Trend (No Stage 4 Downtrend)
  const stg = c.weinstein_stage;
  const stgMeta = (stg && STAGE_META[stg]) ? STAGE_META[stg] : null;
  let step4;
  if (stg === 4) {
    step4 = { num: 4, name: 'Trend', status: 'warn', text: '⚠ Downtrend', tip: stgMeta ? stgMeta.tip : 'Price trend: Downtrend - trading below a falling 30-week moving average.' };
  } else if (stgMeta) {
    step4 = { num: 4, name: 'Trend', status: 'pass', text: `✓ ${stgMeta.label}`, tip: stgMeta.tip };
  } else {
    step4 = { num: 4, name: 'Trend', status: 'na', text: '– No trend', tip: 'Insufficient weekly price history for 30-week trend.' };
  }

  // Step 5: 12M ROIC Trajectory (TTM with audited annual fallback & 5Y trend context)
  const rc = (c.roic_1y_chg !== null && c.roic_1y_chg !== undefined) ? c.roic_1y_chg : null;
  const rcBasis = c.roic_1y_chg_basis || '12-month ROIC/ROE change';
  const rcMed = (c.vl && c.vl.roic && c.vl.roic.med !== null && c.vl.roic.med !== undefined) ? c.vl.roic.med : null;
  const rcMedTxt = rcMed !== null ? ` - 5Y median ${fmtPct(rcMed)}` : '';
  const rcTrend = c.roic_trend || (rc !== null ? (rc > 0.005 ? 'expanding' : (rc < -0.005 ? 'cooling' : 'steady')) : null);
  let step5;
  if (rc === null && !rcTrend) {
    step5 = { num: 5, name: 'Δ 12M ROIC', status: 'na', text: '– n/a', tip: '12-month ROIC/ROE change unavailable.' };
  } else {
    const rcTxt = rc !== null ? `${rc > 0 ? '+' : ''}${(rc * 100).toFixed(1)}pp` : '';
    const rcSuffix = rcTxt ? ` (${rcTxt})` : '';
    if (rcTrend === 'expanding') {
      step5 = { num: 5, name: 'Δ 12M ROIC', status: 'pass', text: `↗ Expanding${rcSuffix}`, tip: `Expanding capital efficiency${rcSuffix} - ${rcBasis}${rcMedTxt}.` };
    } else if (rcTrend === 'cooling') {
      step5 = { num: 5, name: 'Δ 12M ROIC', status: 'warn', text: `↘ Cooling${rcSuffix}`, tip: `Cooling capital efficiency${rcSuffix} - ${rcBasis}${rcMedTxt}.` };
    } else {
      step5 = { num: 5, name: 'Δ 12M ROIC', status: 'neutral', text: `→ Steady${rcSuffix}`, tip: `Steady capital efficiency${rcSuffix} - ${rcBasis}${rcMedTxt}.` };
    }
  }

  // Weakest-link overall verdict
  const inIgBuyZone = isIgFloor0g(c) || isIgShortGrowIn(c);
  const coreBlockers = [];
  if (isValTrap) coreBlockers.push('Potential value trap ≥14%');
  if (isPeakEarnings) coreBlockers.push('Peak earnings caution');
  if (isWatch) coreBlockers.push('Negative Watch');
  if (stg === 4) coreBlockers.push('Downtrend');

  let verdictLabel = '⛔ Unrated';
  let verdictCls = 'badge-gray';
  let verdictSub = 'Gate 1 not passed or financials unverified';
  let verdictTip = 'Unrated company (Gate 1 not passed or financials unverified).';

  if (inIgBuyZone && coreBlockers.length === 0) {
    verdictLabel = '✓ Buy signal';
    verdictCls = 'badge-green';
    const zoneKind = isIgFloor0g(c) ? '0g floor' : `Short grow-in (${pbStr})`;
    const sz = getConvictionSizing(c);
    const szTxt = sz ? ` - Size: ${sz.label} (${sz.range})` : '';
    verdictSub = step5.status === 'warn'
      ? `${zoneKind}${szTxt} - ROIC cooling`
      : (step5.status === 'pass' ? `${zoneKind}${szTxt} - 5/5 checks` : `${zoneKind}${szTxt}`);
    verdictTip = `Passes all 4 core gates (Investment Grade, rating-scaled Buy zone < 14%, Stable outlook, No downtrend). ${sz ? sz.tip + ' ' : ''}${step5.tip}`;
  } else if (inIgBuyZone && coreBlockers.length > 0) {
    verdictLabel = '⚠ Buy zone - caution';
    verdictCls = 'badge-amber';
    const sz = getConvictionSizing(c);
    const szTxt = sz ? `Size: ${sz.label} (${sz.range}) - ` : '';
    verdictSub = `${szTxt}${coreBlockers.join(' - ')}`;
    verdictTip = `Investment grade business in rating-scaled Buy zone, with active guardrail warning(s): ${coreBlockers.join(', ')}.${sz ? ' ' + sz.tip : ''}`;
  } else if (isIg) {
    if (isValTrap) {
      verdictLabel = '⚠ Watchlist - Value trap';
      verdictCls = 'badge-amber';
      verdictSub = `Perpetual IRR ${retStr} (≥ 14%) - ${pbStr} 0g`;
      verdictTip = `Investment grade business priced at ${retStr} perpetual IRR (≥ 14% potential value trap; excluded from Buy zone).`;
    } else if (isGrowthTrap) {
      verdictLabel = '⚠ Watchlist - Growth trap';
      verdictCls = 'badge-amber';
      verdictSub = `Perpetual IRR ${retStr} (≤ 5%) - ${pbStr} 0g`;
      verdictTip = `Investment grade business priced at ${retStr} perpetual IRR (≤ 5% potential growth trap).`;
    } else {
      verdictLabel = '👀 Watchlist';
      verdictCls = 'badge-slate';
      verdictSub = `Outside buy zone - ${exStr} vs hurdle - ${pbStr} 0g`;
      verdictTip = `Investment grade business outside Buy zone (${retStr} perpetual IRR, ${exStr} vs hurdle, 0g grow-in ${pbStr}).`;
    }
  } else if (isSpeculativeFloor0g(c)) {
    verdictLabel = '⚖️ Speculative - 0g floor';
    verdictCls = 'badge-amber';
    verdictSub = `Below investment grade (${notch}) - ${exStr} vs hurdle`;
    verdictTip = `Speculative-grade company at the 0g floor (${pbStr} grow-in, ${exStr} vs hurdle). Check rating adjustments and size smaller.`;
  } else if (rated) {
    verdictLabel = '📋 Speculative';
    verdictCls = 'badge-slate';
    verdictSub = `Below investment grade (${notch}) - ${retStr} perpetual IRR`;
    verdictTip = `Speculative-grade rated company (${notch}; 0g grow-in ${pbStr}, ${exStr} vs hurdle).`;
  }

  return {
    verdictLabel,
    verdictCls,
    verdictSub,
    verdictTip,
    steps: [step1, step2, step3, step4, step5],
  };
}

function renderDossierActionStrip(c) {
  const chk = evaluateBuySignalChecklist(c);
  const pillsHtml = chk.steps.map(s => `
    <div class="chk-pill chk-${s.status}" title="${escHtml(s.tip)}">
      <span class="chk-pill-k">${escHtml(s.name)}</span>
      <span class="chk-pill-v">${escHtml(s.text)}</span>
    </div>
  `).join('');
  return `
    <div class="action-strip-top">
      <div class="action-strip-left">
        <span class="badge ${chk.verdictCls}" title="${escHtml(chk.verdictTip)}">${escHtml(chk.verdictLabel)}</span>
        <span class="action-strip-sub">${escHtml(chk.verdictSub)}</span>
      </div>
      <button type="button" class="btn-sandbox-jump" onclick="openValuationSandbox()" title="Open Valuation inputs and What-if sandbox">Open sandbox →</button>
    </div>
    <div class="buy-checklist-row" role="list" aria-label="Top-down buy signal checklist">
      ${pillsHtml}
    </div>
  `;
}

function gradeBadgeInfo(c) {
  const rating = getEquityRating(c);
  const notch = getEquityRatingNotch(c);
  const outlook = getRatingOutlook(c);
  const isWatch = outlook === 'Negative Watch';
  const clsMap = {
    AAA: 'grade-aaa',
    AA: 'grade-aa',
    A: 'grade-a',
    BBB: 'grade-bbb',
    BB: 'grade-bb',
    B: 'grade-b',
    CCC: 'grade-ccc',
    NR: 'grade-nr'
  };
  const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
  const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
  const anc = c.rating_anchor_notch || (c.q_audit && c.q_audit.rating_anchor_notch) || c.rating_anchor || notch;
  const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
  const nrReason = mods.length ? cleanRatingText(mods[0]) : 'Unrated (Gate 1 not passed)';
  const matTxt = (rrp && ppp) ? `Multiple defense ${rrp} × Coupon reliability ${ppp} → Base ${anc}` : nrReason;
  const modTxt = (rrp && ppp && mods.length) ? ` - Adjustments: ${mods.map(cleanRatingText).join(', ')}` : '';
  const outTxt = rating !== 'NR' ? ` (${outlook})` : '';
  return {
    label: isWatch ? `${notch}⚠` : notch,
    cls: clsMap[rating] || 'grade-nr',
    tip: `Equity rating: ${rating === 'NR' ? 'Unrated' : notch}${outTxt} - ${matTxt}${modTxt}`
  };
}

function gradeBadgeHtml(c) {
  const g = gradeBadgeInfo(c);
  return `<span class="grade-pill ${g.cls}" title="${escHtml(g.tip)}">${g.label}</span>`;
}

function hasMoatArchetype(c) {
  // Python par_valuation assumes a default 20y CAP whenever a moat archetype is set and Gate 4 is blank
  return Boolean(c.g3a_moat_archetype && String(c.g3a_moat_archetype).trim() !== '' && String(c.g3a_moat_archetype).trim() !== 'None');
}

function effCapPair(c) {
  const hasCap = c.g4_cap !== null && c.g4_cap !== undefined && c.g4_cap !== '';
  if (!hasCap) {
    return hasMoatArchetype(c) ? { mcap: 20, grru: 20, isDefault: true } : null;
  }
  const mcap = Number(c.g4_cap);
  const rawG = (c.cap_g_fade !== null && c.cap_g_fade !== undefined && c.cap_g_fade !== '')
    ? Number(c.cap_g_fade)
    : ((c.cap_dcf !== null && c.cap_dcf !== undefined && c.cap_dcf !== '') ? Number(c.cap_dcf) : mcap);
  const grru = Math.min(mcap, rawG);
  return { mcap, grru, isDefault: false };
}

function parParams(c) {
  return Object.assign({ k: 0.075, k_fin: 0.0925, g_anchor_max: 0.12, g_persistence: 0.55, roic_cap: 0.50, roic_term_max: 0.20, g_base: 0.030 },
    ((SCREENER_DATA.universes || {})[c.universe] || {}).par_params || {});
}

function updateTabCounts() {
  const base = SCREENER_DATA.companies.filter(c => currentMarket === 'all' || c.universe === currentMarket);
  const ig = base.filter(c => isInvestmentGrade(c));
  const rated = base.filter(c => isRated(c));
  const valued = ig.filter(c => c.val_status === 'Valued');
  // Framework snapshot KPIs follow the market filter (computed client-side)
  const rets = valued.map(c => getExcessReturn(c)).filter(v => v !== null && v !== undefined).sort((a, b) => a - b);
  const medRet = rets.length ? (rets.length % 2 ? rets[(rets.length - 1) / 2] : 0.5 * (rets[rets.length / 2 - 1] + rets[rets.length / 2])) : null;
  const fmtCount = (n) => Number(n || 0).toLocaleString('en-US');
  const setKpi = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setKpi('kpi-universe', fmtCount(base.length));
  setKpi('kpi-quality-grade', fmtCount(rated.length));
  setKpi('kpi-qpass', fmtCount(ig.length));
  const mktSubMap = {
    all: 'US (S&P 500 and Nasdaq-100) - EU (STOXX 600) - CA (TSX 60)',
    us: 'US market filter active (S&P 500 and Nasdaq-100)',
    eu: 'European market filter active (STOXX 600)',
    ca: 'Canadian market filter active (TSX 60)'
  };
  setKpi('kpi-universe-sub', mktSubMap[currentMarket] || mktSubMap.all);
  setKpi('kpi-rated-sub', `${fmtCount(ig.length)} investment grade - ${fmtCount(Math.max(0, rated.length - ig.length))} speculative - ${fmtCount(Math.max(0, base.length - rated.length))} unrated`);
  const kpiQSub = document.getElementById('kpi-qpass-sub');
  if (kpiQSub) {
    const nAAA = ig.filter(c => getEquityRating(c) === 'AAA').length;
    const nAA = ig.filter(c => getEquityRating(c) === 'AA').length;
    const nA = ig.filter(c => getEquityRating(c) === 'A').length;
    const nBBB = ig.filter(c => getEquityRating(c) === 'BBB').length;
    kpiQSub.innerHTML = `<b>${nAAA}</b> AAA - <b>${nAA}</b> AA - <b>${nA}</b> A - <b>${nBBB}</b> BBB`;
  }
  const nFloor = ig.filter(c => isIgFloor0g(c)).length;
  const nShort = ig.filter(c => isIgShortGrowIn(c)).length;
  setKpi('kpi-buy-zone', fmtCount(nFloor + nShort));
  const kpiBzSub = document.getElementById('kpi-buy-zone-sub');
  if (kpiBzSub) {
    kpiBzSub.innerHTML = `<b>${nFloor}</b> at 0g floor - <b>${nShort}</b> short grow-in`;
  }
  setKpi('kpi-median-return', medRet !== null ? `${medRet >= 0 ? '+' : ''}${(medRet * 100).toFixed(1)}pp` : '—');
  document.getElementById('count-qpass').textContent = ig.length;
  const moatCountEl = document.getElementById('count-moat-universe');
  if (moatCountEl) moatCountEl.textContent = rated.length;
  document.getElementById('count-all').textContent = base.length;
}

function setTab(tab) {
  if (currentTab && currentTab !== 'methodology' && currentTab !== 'sp500') {
    tabSortState[currentTab] = { col: sortColumn, asc: sortAsc };
  }
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const isMethodology = tab === 'methodology';
  const isSp500 = tab === 'sp500';
  const isSpecial = isMethodology || isSp500;
  const pbBar = document.getElementById('playbook-bar');
  if (pbBar) pbBar.style.display = (!isSpecial && tab === 'qpass') ? 'flex' : 'none';
  document.getElementById('controls-section').style.display = isSpecial ? 'none' : 'flex';
  document.getElementById('methodology-view').style.display = isMethodology ? 'block' : 'none';
  const sp500View = document.getElementById('sp500-view');
  if (sp500View) sp500View.style.display = isSp500 ? 'block' : 'none';
  if (!isMethodology) {
    const backTopBtn = document.getElementById('fw-back-top');
    if (backTopBtn) backTopBtn.classList.remove('visible');
  }

  if (isSpecial) {
    document.getElementById('table-view').style.display = 'none';
    document.getElementById('cards-view').style.display = 'none';
    document.getElementById('empty-state').style.display = 'none';
    const hint = document.getElementById('mobile-swipe-hint');
    if (hint) hint.classList.remove('visible');
    const legendBar = document.getElementById('table-legend-bar');
    if (legendBar) legendBar.classList.remove('visible');
    if (isSp500) {
      renderSp500View();
      if (typeof _sp500RefreshCharts === 'function') _sp500RefreshCharts();
    }
    if (isMethodology) {
      if (typeof ensureDocsLoaded === 'function' && !_DOCS_LOADED) {
        ensureDocsLoaded().then(() => {
          if (currentTab === 'methodology') renderFrameworkChangelog();
        }).catch(() => {});
      } else {
        renderFrameworkChangelog();
      }
    }
    if (typeof updateHorizontalScrollCues === 'function') updateHorizontalScrollCues();
    return;
  }

  // Render tab-adaptive Equity Credit Rating filter pills & show/hide audit filters (Full Universe only)
  renderRatingFilterPills();
  const showFuFilters = (tab === 'all');
  const fuPairEl = document.getElementById('filter-fu-pair');
  if (fuPairEl) fuPairEl.style.display = showFuFilters ? 'flex' : 'none';
  const gateFilterEl = document.getElementById('filter-gate');
  if (gateFilterEl) gateFilterEl.style.display = showFuFilters ? 'inline-block' : 'none';
  const valFilterEl = document.getElementById('filter-val');
  if (valFilterEl) valFilterEl.style.display = showFuFilters ? 'inline-block' : 'none';

  // Restore per-tab sort state or fall back to tab default (Highest rating first)
  const saved = tabSortState[tab];
  const def = TAB_DEFAULT_SORTS[tab] || { col: 'equity_rating', asc: true };
  sortColumn = saved ? saved.col : def.col;
  sortAsc = saved ? saved.asc : def.asc;

  syncSortSelect();
  renderCurrentView();
}

// ------------------------------------------------------------------ Framework Tab Helpers
let fwChangelogRendered = false;
const FW_RELEASE_HIGHLIGHTS = {
  '11.5': {
    title: 'Top-tier precision, buyback solvency, and offset stock compensation calibration',
    bullets: [
      'Reserved Tier 1 chokepoint status for cycle-resilient operating and fee companies, moving cyclical capital-equipment and balance-sheet brokerage leaders into AA and A+, and removed the duplicate competitive-friction deduction on chokepoint franchises with two moderate forces (lifting Visa and Mastercard to AA).',
      'Allowed disciplined multi-division compounders with zero low-moat segment drag to qualify for exemplary stewardship, lifting Constellation Software, Halma, Lifco, and LVMH to AA.',
      'Aligned the below-investment-grade stock-based compensation ceiling with the 35% severe threshold (or 25% when net share count rises by at least 1.0% per year), keeping buyback-offset compounders in investment grade with explicit notch penalties.',
      'Removed redundant negative-equity buyback solvency cliffs on zero-loss franchises with at least 6x interest coverage (lifting MSCI to AA+ and restoring McDonald\u2019s and Lowe\u2019s to BBB) and classified capital-light top-2 franchisors and platforms as commercial franchises while keeping aggressive customer extraction capped below investment grade.'
    ]
  },
  '11.4': {
    title: 'Bell-centered equity rating matrix calibration',
    bullets: [
      'Re-centered the 6×5 equity rating matrix so Tier 2 and Tier 3 franchises populate A and BBB smoothly, eliminating the structural BBB valley (7.0% to 18.6%), trimming AA concentration (14.7% to 9.4%), and reducing bottom-notch CCC- clustering (17.0% to 14.5%).',
      'Kept all stewardship, secular pressure, cash conversion, dilution, and acquisition modifiers uncapped to preserve full predictive ranking power, while flooring uncapped investment-grade anchors that pass all five quality gates at BBB-.',
      'Updated the Tier 2 exemplary-stewardship check to align with the AA anchor on Tier 2 with Fortress solvency, preserving all 19 populated notches and improving point-in-time 5-year rank correlation with zero band inversions.'
    ]
  },
  '11.3': {
    title: 'Growth-rate vs runway ceiling and reverse-DCF implied CAP solver',
    bullets: [
      'Capped long growth runways in proportion to starting organic growth using a 15-year survivorship-free S&P 500 expansion ceiling (2.15x in Secular, 1.65x in Steady, and 1.30x in Mature categories, scaled down for mega-caps at or above $100B in annual sales).',
      'Replaced the linear market-implied CAP shortcut with an exact reverse-DCF solver across 0 to 40 years (displaying >40.0y when saturated) aligned identically in Python and the browser sandbox.',
      'Smoothed dividend payout inputs to a price-free 5-year panel median and gated the +3 year reinvestment bonus on verified organic growth of at least 4.0%.',
      'Exempted clean high-floor compounders (10-year minimum ROIC at or above 20% with zero losses) from the volatility haircut and scaled 10-year stability credits for 5 to 7 year listing histories.',
      'Added 0 to 30 year 1-year sliders for Moat CAP and Growth runway in the valuation sandbox alongside unified pipeline callers and accurate audit labels.'
    ]
  },
  '11.2': {
    title: 'Empirical S&P 500 calibration for moat CAP and growth runway',
    bullets: [
      'Fixed sub-industry baseline lookups in the standalone horizon engine so every company reads directly from the shared sub-industry baseline table without coarse sector fallbacks.',
      'Calibrated 10-year return stability against 2009 to 2025 survivorship-free S&P 500 actuals: raised the low-volatility stability lift to +4 years, extended the fast-industry ceiling to 20 years for proven 10-year low-volatility leaders, and added a -3 year cyclical loss guard.',
      'Removed duplicate deductions and zero-year CAP cliffs on high-barrier discretionary and constrained-pricing franchises while keeping 0-year CAP on moatless and spot commodity producers.',
      'Aligned growth-runway size adjustments with historical S&P 500 compounding (+4 years below $10B and -2 years at or above $10B in Steady markets; 0 years in Secular and Saturated markets) and retired the redundant peer-growth shift, leaving all equity ratings unchanged.'
    ]
  },
  '11.1': {
    title: 'Decoupled equity protection rating and standalone horizon engine',
    bullets: [
      'Decoupled quality screening and the 19-notch equity protection rating from DCF moat duration and growth runway so ratings evaluate asset essentiality, replication barriers, pricing surplus, secular stability, stewardship, and solvency independently.',
      'Replaced the 7×5 table with a 6×5 rating matrix crossing Return reliability (Tiers 1 to 6) against Principal protection (Fortress to Fragile), reserving AAA strictly for chokepoint assets with exemplary stewardship.',
      'Added Essential trough contrarian routing for systemically important businesses with conservative solvency and 10-year return proof experiencing temporary profit dips, while excluding leveraged bailout traps and regulated utility capital sinks from investment grade.',
      'Built a standalone 1-year-resolution horizon compiler anchored to 1995 to 2025 industry base rates with bounded qualitative and quantitative shifts and 18 split consistency rules across quality and valuation.'
    ]
  },
  '10.2': {
    title: 'Five quality gates watch list and channel-neutral equity rating',
    bullets: [
      'Aligned Investment-grade watch-list eligibility (AAA to BBB-) 1-to-1 with 5 explicit quality gates: Understandability, Essentiality, Pricing power, Stewardship, and Financial strength.',
      'Rebuilt the 7×5 rating matrix around Multiple defense (ability and willingness to defend terminal franchise value) crossed with Equity coupon reliability (strictly additive risk points for creditor pre-emption and per-share coupon leaks with zero debt offset from buybacks).',
      'Made top ratings channel-neutral across profitable reinvestment, accretive net buybacks, and cash-covered dividends so mature wide-moat cash-return fortresses compete equally with organic reinvestors.',
      'Updated the company dossier to display all 5 quality gates alongside Moat CAP and Growth fade, and added the 5-gate breakdown inside How this rating was calculated.'
    ]
  },
  '9.8': {
    title: 'Forward-looking CAP recalibration and 10-year BBB rating tier',
    bullets: [
      'Centered Gate 4 competitive-pressure deductions so 0 to 1 routine industry pressures deduct 0 years, 2 to 3 deduct 5 years, and 4 to 5 deduct 10 years, with fast-industry speed counted once across all fast-moving companies.',
      'Separated model-breaking competitive threats (new entrants, destructive price wars, and core substitution, which cap CAP at 10 years or less and block investment-grade status) from buyer or supplier concentration (-10 years, floored at 10 years outside commodities).',
      'Added an asymmetric -5 year CAP step-down when trailing 3-year ROIC drops by at least 5 percentage points and falls below 15% without rebounding, while keeping strong past returns at +0 years.',
      'Introduced a lower-investment-grade BBB tier (-3 notches from Return Tier 3) for financially strong 10-year CAP companies with zero model-breaking threats, zero 10-year operating losses, and RONIC at least 12% (+3.0 percentage points above hurdle).'
    ]
  },
  '9.7': {
    title: 'Pricing power inflation checks and European gross-margin clean-up',
    bullets: [
      'Cleaned European nature-of-expense gross-margin line-item shifts (>15 percentage-point single-year jumps with stable operating margins) so statement reclassifications never register as margin drops.',
      'Added a fifth automatic Negative Watch alert (Margin and profit squeeze) for operating companies whose 3-year operating margin compressed at least 3 percentage points without rebounding while per-share operating profit lagged the universal 3.0% inflation hurdle.',
      'Added a post-2019 inflation pass-through summary and 3-part pricing-power rubric (earned pricing, customer-pushback pricing, and volume-only unit-price deflation) to company review packets.'
    ]
  },
  '9.5': {
    title: 'Market-maturity growth baselines and point-in-time model growth calibration',
    bullets: [
      'Replaced the single global growth prior with 4 industry market-maturity baselines (3.5% secular with 55% weight, 3.0% steady with 55% weight, 2.5% mature with 45% weight, and 1.5% saturated or cyclical with 0% weight) and restored the 12.0% maximum model growth cap.',
      'Added a small-sample uncertainty floor on short histories (1 to 5 growth pairs) so recent spin-offs and COVID-distorted series revert partway toward their industry baseline instead of receiving 100% weight.',
      'Extended the share-dilution adjustment to capture single-year share jumps above 65% (up to 6.0x) whenever annual revenue rises at least 30%, deducting large stock-funded mergers while ignoring stock splits and share-class conversions.'
    ]
  },
  '9.4': {
    title: 'Perpetual DCF implied return and return spread above hurdle',
    bullets: [
      'Replaced 5-year expected IRR and growth margin with perpetual DCF implied return and excess return above each company hurdle rate (7.50% operating, 9.25% balance-sheet financials), matching price to fair value with zero exit-multiple assumptions.',
      'Aligned the Investment grade Buy zone to require 0g grow-in of 5.0 years or less, implied return at or above hurdle, and implied return below 14% to filter out potential value traps.',
      'Set excess return above hurdle as the default ranking across tabs and connected the 30% valuation weight of the 1-3Y score directly to excess return.'
    ]
  },
  '9.3': {
    title: 'Penalty-only owner-alignment rating checks',
    bullets: [
      'Retired the +1 notch buyback uplift so adjustments check only covenant breaches and hard caps, keeping ratings neutral between organic reinvestment, dividends, and buybacks.',
      'Removed the US-buyback vs. European-dividend regional bias and kept organic compounders ranked cleanly ahead of mature capital-return peers at the same base rating.',
      'Preserved all 19 active rating notches and improved historical separation across both 5-year impairment rates and investment-grade EPS compounding.'
    ]
  },
  '9.2': {
    title: 'Five-pillar equity rating calibration and accounting checks',
    bullets: [
      'Upgraded AAA to require durable 25Y+ moat CAP, high RONIC (16%+), real organic growth (3%+), 10Y+ runway, and low maintenance capital intensity.',
      'Smoothed the 6×5 rating matrix so all 19 notches (AAA through CCC-) are populated with clear historical separation across risk and growth.',
      'Refined balance-sheet solvency rules for exchanges, custody banks, online brokers with segregated client cash, and REITs, and added accrual and inflation checks.',
      'Added step-by-step rating breakdowns inside each company dossier so every base rating, adjustment, and hard cap reconciles transparently.'
    ]
  },
  '9.1': {
    title: '19-notch equity protection rating and entry zones',
    bullets: [
      'Expanded the rating scale to 19 notches (AAA to CCC-) grouped into 7 toolbar bands, with strict investment-grade eligibility (passed Gates 1–3, 15Y+ moat CAP, RONIC above hurdle, solid balance sheet).',
      'Added a statement-integrity screen routing stale filings, unresolved currency switches, and short histories to Unrated automatically.',
      'Introduced business-type solvency scoring across operating companies, utilities, financials, REITs, and holding companies, plus universal Negative Watch flags.',
      'Unified the Investment grade entry bar around 0g floor grow-in years and return spread above hurdle (Buy zone, 0g floor, Short grow-in, and All investment grade).'
    ]
  },
  '9.0': {
    title: 'Equity credit classification and 0g floor grow-in framework',
    bullets: [
      'Introduced derived AAA–CCC equity protection ratings with Stable / Negative Watch outlooks across the full universe.',
      'Reorganized the cockpit into three streamlined funnels: Investment grade (AAA–BBB), With rating (AAA–CCC), and Full universe.',
      'Added 0g floor grow-in years and moat buffer across tables, cards, dossiers, and the interactive valuation sandbox.'
    ]
  }
};

function sanitizeChangelogText(raw) {
  let txt = String(raw || '').trim();
  // Remove parentheticals containing internal file paths, CLI commands, or code symbols
  txt = txt.replace(/\([^)]*(?:screener\/|\.py\b|python3\s+-m|SQLite|_NOTCH_IDX|rating_audit_json|quality_audit|cap_audit)[^)]*\)/gi, '');
  txt = txt.replace(/\bpython3\s+-m\s+[\w.]+(?:\s+[-\w/()<>]+)*/gi, '');
  txt = txt.replace(/\bscreener\/[\w/.-]+/gi, '');
  txt = txt.replace(/\b[\w-]+\.py\b/gi, '');
  txt = txt.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  return txt;
}

function formatChangelogVersionHtml(ver, notes) {
  const curated = FW_RELEASE_HIGHLIGHTS[String(ver)];
  if (curated) {
    const lis = curated.bullets.map(b => `<li>${escHtml(b)}</li>`).join('');
    return `<div class="fw-changelog-ver">v${escHtml(String(ver))}</div>` +
      `<div class="fw-changelog-title">${escHtml(curated.title)}</div>` +
      `<ul class="fw-changelog-list">${lis}</ul>`;
  }
  const arr = Array.isArray(notes) ? notes : [notes];
  const parts = [];
  for (const rawLine of arr) {
    const cleaned = sanitizeChangelogText(rawLine);
    if (!cleaned) continue;
    // Split inline numbered clauses "(1) ... (2) ..." into readable bullets (single-digit 1–9 only)
    const mLead = cleaned.match(/^(.+?):\s*\(1\)\s+([\s\S]+)$/);
    if (mLead) {
      parts.push(`<div class="fw-changelog-title">${escHtml(mLead[1].trim())}</div>`);
      const items = mLead[2].split(/\s*\([1-9]\)\s+/).map(s => s.trim()).filter(Boolean);
      parts.push(`<ul class="fw-changelog-list">${items.map(it => `<li>${escHtml(it)}</li>`).join('')}</ul>`);
    } else {
      parts.push(`<div class="fw-changelog-item">${escHtml(cleaned)}</div>`);
    }
  }
  return `<div class="fw-changelog-ver">v${escHtml(String(ver))}</div>${parts.join('')}`;
}

function renderFrameworkChangelog() {
  if (fwChangelogRendered) return;
  const root = document.getElementById('fw-changelog-root');
  if (!root) return;
  const cl = (SCREENER_DATA && SCREENER_DATA.changelog && !Array.isArray(SCREENER_DATA.changelog))
    ? SCREENER_DATA.changelog : {};
  const parseVer = (v) => String(v).split('.').map(x => parseInt(x, 10) || 0);
  const cmpDesc = (a, b) => {
    const pa = parseVer(a), pb = parseVer(b);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      const d = (pb[i] || 0) - (pa[i] || 0);
      if (d !== 0) return d;
    }
    return 0;
  };
  const vers = Object.keys(cl).sort(cmpDesc);
  if (!vers.length) {
    root.innerHTML = '<div class="fw-prose" style="color:var(--text-dim);">No release history entries available.</div>';
    fwChangelogRendered = true;
    return;
  }
  const buckets = new Map();
  for (const v of vers) {
    const major = 'v' + String(v).split('.')[0] + '.x';
    if (!buckets.has(major)) buckets.set(major, []);
    buckets.get(major).push([v, cl[v] || []]);
  }
  let idx = 0;
  const htmlParts = [];
  for (const [major, entries] of buckets.entries()) {
    const hi = entries[0][0], lo = entries[entries.length - 1][0];
    const span = lo !== hi ? `v${lo} &ndash; v${hi}` : `v${hi}`;
    const openAttr = idx === 0 ? ' open' : '';
    const body = entries.map(([ver, notes]) => formatChangelogVersionHtml(ver, notes)).join('');
    htmlParts.push(
      `<details class="fw-details"${openAttr}>` +
      `<summary><span><span class="fw-chev">&#9656;</span>Release history: ${escHtml(major)} (${span})</span>` +
      `<span class="fw-tag">${entries.length} releases</span></summary>` +
      `<div class="fw-details-body">${body}</div></details>`
    );
    idx++;
  }
  root.innerHTML = htmlParts.join('');
  const methView = document.getElementById('methodology-view');
  const backTopBtn = document.getElementById('fw-back-top');
  if (methView && backTopBtn && !methView.dataset.fwTopBound) {
    methView.dataset.fwTopBound = '1';
    const syncBackTop = () => {
      const isMeth = (currentTab === 'methodology');
      const scrollYPos = Math.max(methView.scrollTop || 0, window.scrollY || window.pageYOffset || 0);
      backTopBtn.classList.toggle('visible', isMeth && scrollYPos > 320);
    };
    methView.addEventListener('scroll', syncBackTop, { passive: true });
    window.addEventListener('scroll', syncBackTop, { passive: true });
  }
  fwChangelogRendered = true;
}

function fwScrollTo(sectionId) {
  const el = document.getElementById(sectionId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelectorAll('#methodology-view .fw-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.fwTarget === sectionId);
  });
}

function fwToggleAll(expand) {
  renderFrameworkChangelog();
  document.querySelectorAll('#methodology-view details.fw-details').forEach(det => {
    det.open = !!expand;
  });
}

// ------------------------------------------------------------------ S&P 500 Overview Tab
let sp500Rendered = false;
let sp500SectorMode = 'valued';
let sp500HoverIdx = null;
let sp500PinIdx = null;
let sp500VlRange = 'all';

function setMarket(m) {
  currentMarket = m;
  document.querySelectorAll('.market-btn[data-market]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.market === m);
  });
  renderCurrentView();
}

function setViewMode(mode) {
  userSetViewMode = true;
  viewMode = mode;
  document.getElementById('view-table-btn').classList.toggle('active', mode === 'table');
  document.getElementById('view-cards-btn').classList.toggle('active', mode === 'cards');
  updateDensityButton();
  renderCurrentView();
}

function toggleColumnDensity() {
  compactColumns = !compactColumns;
  updateDensityButton();
  renderCurrentView();
}

function toggleMobileFilters() {
  const bar = document.getElementById('controls-section');
  const btn = document.getElementById('btn-mobile-filters');
  if (!bar) return;
  const isOpen = bar.classList.toggle('mobile-filters-open');
  if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  if (isOpen && typeof updateHorizontalScrollCues === 'function') {
    updateHorizontalScrollCues();
  }
}

function updateMobileFilterBadge() {
  const btn = document.getElementById('btn-mobile-filters');
  const badge = document.getElementById('mobile-filters-badge');
  const resetBtn = document.getElementById('btn-mobile-filters-reset');
  const gateVal = (document.getElementById('filter-gate') && document.getElementById('filter-gate').value) || 'all';
  const valFilter = (document.getElementById('filter-val') && document.getElementById('filter-val').value) || 'all';
  let n = 0;
  if (currentMarket !== 'all') n += 1;
  if (currentRatingFilter !== 'all') n += 1;
  if (guardFilter !== 'all') n += 1;
  if (currentTab === 'all' && gateVal !== 'all') n += 1;
  if (currentTab === 'all' && valFilter !== 'all') n += 1;
  if (btn) btn.classList.toggle('has-active', n > 0);
  if (badge) {
    badge.textContent = String(n);
    badge.style.display = n > 0 ? 'inline-block' : 'none';
  }
  if (resetBtn) resetBtn.classList.toggle('has-active', n > 0);
}

function updateDensityButton() {
  const btn = document.getElementById('btn-col-density');
  const lbl = document.getElementById('col-density-label');
  if (!btn || !lbl) return;
  btn.style.display = (viewMode === 'table') ? 'flex' : 'none';
  lbl.textContent = compactColumns ? 'Compact' : 'All columns';
  btn.title = compactColumns ? 'Showing compact columns - click to show all columns' : 'Showing all columns - click for compact view';
}

function resetAllFilters(clearGuardrails = false) {
  const searchEl = document.getElementById('filter-search');
  if (searchEl) searchEl.value = '';
  const clearBtn = document.getElementById('search-clear');
  if (clearBtn) clearBtn.style.display = 'none';
  ['filter-gate', 'filter-val'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 'all';
  });
  guardFilter = 'all';
  document.querySelectorAll('#guard-filter-pills .market-btn[data-guard]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.guard === 'all');
  });
  currentRatingFilter = 'all';
  document.querySelectorAll('.market-btn[data-rating-filter]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ratingFilter === 'all');
  });
  tabPlaybookState[currentTab] = TAB_DEFAULT_PLAYBOOK[currentTab] || 'all';
  currentMarket = 'all';
  document.querySelectorAll('.market-btn[data-market]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.market === 'all');
  });
  renderCurrentView();
}

function handleSearchInput() {
  const input = document.getElementById('filter-search');
  const clearBtn = document.getElementById('search-clear');
  clearBtn.style.display = input.value ? 'block' : 'none';
  applyFilters();
}

function clearSearch() {
  const input = document.getElementById('filter-search');
  input.value = '';
  document.getElementById('search-clear').style.display = 'none';
  input.focus();
  applyFilters();
}

function applyFilters() {
  renderCurrentView();
}

function getFilteredData() {
  const query = (document.getElementById('filter-search').value || '').trim().toLowerCase();
  const gate = (document.getElementById('filter-gate') && document.getElementById('filter-gate').value) || 'all';
  const valFilter = (document.getElementById('filter-val') && document.getElementById('filter-val').value) || 'all';
  const activePlaybook = getActivePlaybook(currentTab);

  return SCREENER_DATA.companies.filter(c => {
    // Layer 1: Equity Credit Funnel Tab restriction
    if (currentTab === 'qpass' && !isInvestmentGrade(c)) return false;
    if (currentTab === 'moat_universe' && !isRated(c)) return false;

    // Layer 1b: Equity Credit Rating Pill Switch
    if (!matchesRatingFilter(c, currentRatingFilter)) return false;

    // Layer 2: 0g Grow-In × Excess IRR Entry Bar (Investment Grade only)
    if (currentTab === 'qpass' && !matchesPlaybook(c, activePlaybook, currentTab)) return false;

    // Layer 3: Market
    if (currentMarket !== 'all' && c.universe !== currentMarket) return false;

    // Layer 3: 3-Step Guard Toggle (Exclude Negative Watch & Downtrends)
    if (guardFilter !== 'all' && getRatingOutlook(c) === 'Negative Watch') return false;
    if (guardFilter === 'stable_no_downtrend' && c.weinstein_stage === 4) return false;

    // Audit Filters: Valuation Status (Full Universe only)
    if (currentTab === 'all' && valFilter !== 'all') {
      if (valFilter === 'g6flag') {
        if (!(c.g6_flags > 0)) return false;
      } else if (c.val_status !== valFilter) return false;
    }

    // Audit Filters: Primary Limit / Binding Constraint (Full Universe only)
    if (currentTab === 'all' && gate !== 'all') {
      const bc = c.binding_constraint || (c.q_audit && c.q_audit.binding_constraint) || '';
      if (bc && gate === bc) {
        // exact binding constraint match
      } else if (gate === 'INVESTMENT_GRADE' || gate === 'Quality pass' || gate === 'quality_grade' || gate === 'g123a') {
        if (!isInvestmentGrade(c)) return false;
      } else if (gate === 'UNRATABLE') {
        if (isRated(c)) return false;
      } else if (['NO_MOAT_OR_PRICING', 'SHORT_HORIZON_OR_DISRUPTION', 'MANDATE_OR_LICENSE', 'STEWARDSHIP_OR_ALLOCATION', 'SOLVENCY_OR_CASH'].includes(gate)) {
        if (bc !== gate) return false;
      } else if (gate.startsWith('Gate') || gate.startsWith('G')) {
        const num = gate.replace(/[^0-9]/g, '');
        if (num) {
          const gPrefix = 'G' + num;
          const gatePrefix = 'Gate ' + num;
          const rejAt = c.rejected_at || '';
          const res = c.result || '';
          const matches = rejAt.startsWith(gPrefix) || rejAt.startsWith(gatePrefix) || res.includes(gPrefix);
          if (!matches) return false;
        }
      }
    }

    // Search Query
    if (query) {
      const hit = (c.ticker || '').toLowerCase().includes(query) ||
                  (c.company || '').toLowerCase().includes(query) ||
                  (c.sector || '').toLowerCase().includes(query) ||
                  (c.sub_industry || '').toLowerCase().includes(query);
      if (!hit) return false;
    }

    return true;
  });
}

function sortData(list) {
  return list.sort((a, b) => {
    let vA = a[sortColumn];
    let vB = b[sortColumn];
    if (sortColumn === 'equity_rating' || sortColumn === 'rating_rank') {
      const rA = (a.notch_rank !== null && a.notch_rank !== undefined) ? a.notch_rank : ((a.q_audit && a.q_audit.notch_rank !== undefined) ? a.q_audit.notch_rank : (a.rating_rank ?? 99));
      const rB = (b.notch_rank !== null && b.notch_rank !== undefined) ? b.notch_rank : ((b.q_audit && b.q_audit.notch_rank !== undefined) ? b.q_audit.notch_rank : (b.rating_rank ?? 99));
      vA = rA + (getRatingOutlook(a) === 'Negative Watch' ? 0.4 : 0.0);
      vB = rB + (getRatingOutlook(b) === 'Negative Watch' ? 0.4 : 0.0);
    }
    if (sortColumn === 'oe_1_3_5y') {
      const pick = x => x.oe_5y ?? x.oe_3y ?? x.oe_1y ?? null;
      vA = pick(a);
      vB = pick(b);
    }
    if (sortColumn === 'g_market') {
      // rows shown as n/a (no_value_creation, multi_root, nav_anchored) sort as empty, not by hidden numbers
      const shown = (x) => ['ok', 'saturated_low', 'saturated_high'].includes(x.g_market_flag);
      if (!shown(a)) vA = null;
      if (!shown(b)) vB = null;
    }
    if (sortColumn === 'size_tier') {
      const sA = getConvictionSizing(a);
      const sB = getConvictionSizing(b);
      vA = sA ? sA.rank : null;
      vB = sB ? sB.rank : null;
    }

    if (Array.isArray(vA)) vA = vA.join(', ');
    if (Array.isArray(vB)) vB = vB.join(', ');

    if ((vA === null || vA === undefined || vA === '') && (vB === null || vB === undefined || vB === '')) return 0;
    if (vA === null || vA === undefined || vA === '') return 1;
    if (vB === null || vB === undefined || vB === '') return -1;

    if (typeof vA === 'string' || typeof vB === 'string') {
      return sortAsc ? String(vA).localeCompare(String(vB)) : String(vB).localeCompare(String(vA));
    }
    const cmp = sortAsc ? (vA - vB) : (vB - vA);
    if (cmp !== 0) return cmp;
    if (sortColumn === 'equity_rating' || sortColumn === 'rating_rank') {
      const rcA = (a.roic_1y_chg !== null && a.roic_1y_chg !== undefined) ? a.roic_1y_chg : -Infinity;
      const rcB = (b.roic_1y_chg !== null && b.roic_1y_chg !== undefined) ? b.roic_1y_chg : -Infinity;
      if (rcA !== rcB) return rcB - rcA;
    }
    if (sortColumn === 'g4_cap') {
      const pA = effCapPair(a);
      const pB = effCapPair(b);
      const gA = (pA && !pA.isDefault) ? pA.grru : null;
      const gB = (pB && !pB.isDefault) ? pB.grru : null;
      if (gA === null && gB === null) return 0;
      if (gA === null) return 1;
      if (gB === null) return -1;
      return sortAsc ? (gA - gB) : (gB - gA);
    }
    return 0;
  });
}

function handleSort(col) {
  if (sortColumn === col) {
    sortAsc = !sortAsc;
  } else {
    sortColumn = col;
    sortAsc = (col === 'ticker' || col === 'company' || col === 'equity_rating' || col === 'rating_rank' || col === 'payback_yrs' || col === 'vs_par' || col === 'vs_term' || col === 'cur_mult');
  }
  syncSortSelect();
  renderCurrentView();
}

function applySortFromSelect(val) {
  const lastHyphen = val.lastIndexOf('-');
  if (lastHyphen !== -1) {
    sortColumn = val.slice(0, lastHyphen);
    sortAsc = (val.slice(lastHyphen + 1) === 'asc');
    renderCurrentView();
  }
}

function syncSortSelect() {
  const sortSelect = document.getElementById('filter-sort');
  if (!sortSelect) return;
  const targetVal = `${sortColumn}-${sortAsc ? 'asc' : 'desc'}`;
  let matched = false;
  for (let opt of sortSelect.options) {
    if (opt.id === 'sort-custom-opt') continue;
    if (opt.value === targetVal) {
      sortSelect.value = targetVal;
      matched = true;
      break;
    }
  }
  let customOpt = document.getElementById('sort-custom-opt');
  if (matched) {
    if (customOpt) {
      customOpt.style.display = 'none';
      customOpt.disabled = true;
    }
  } else {
    if (!customOpt) {
      customOpt = document.createElement('option');
      customOpt.id = 'sort-custom-opt';
      sortSelect.appendChild(customOpt);
    }
    const colLabel = (ALL_COLS[sortColumn] && ALL_COLS[sortColumn].label) ? ALL_COLS[sortColumn].label : sortColumn;
    customOpt.style.display = '';
    customOpt.disabled = false;
    customOpt.value = targetVal;
    customOpt.textContent = `Sort: ${colLabel} (${sortAsc ? '▲ Asc' : '▼ Desc'})`;
    sortSelect.value = targetVal;
  }
}

function fmtPct(val, plus=false) {
  if (val === null || val === undefined) return '-';
  const p = (val * 100).toFixed(1) + '%';
  return (plus && val > 0) ? '+' + p : p;
}
function fmtNum(val, dec=1) {
  if (val === null || val === undefined) return '-';
  return Number(val).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function fmtPrice(val, ccy='') {
  if (val === null || val === undefined) return '-';
  const num = Number(val);
  if (!isFinite(num)) return '-';
  const numStr = num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (ccy ? ccy + ' ' : '') + numStr;
}
function fmtPriceChg1dHtml(c) {
  const v = c ? c.price_chg_1d : null;
  if (v === null || v === undefined || !isFinite(v)) return '';
  const pct = v * 100;
  const isFlat = Math.abs(pct) < 0.05;
  const txt = isFlat ? '0.0%' : ((pct > 0 ? '+' : '') + pct.toFixed(1) + '%');
  const cls = isFlat ? 'price-chg-flat' : (pct > 0 ? 'price-chg-up' : 'price-chg-down');
  return `<span class="price-chg-1d ${cls}" title="Daily share price change from previous close">(${txt})</span>`;
}

function _vlTtmRef(c) {
  if (c && c.vl_ttm && typeof c.vl_ttm === 'object') {
    return c.vl_ttm;
  }
  const steps = (c && c.vl && Array.isArray(c.vl.steps)) ? c.vl.steps : [];
  if (!steps.length) return null;
  const last = steps[steps.length - 1];
  const period = last.p || ('FY' + last.fy);
  const isPostFy = last.ann === 0 && period !== ('FY' + last.fy);
  if (!isPostFy) return null;
  const fv = (last.fv > 0 && c.par_val > 0 && Math.abs(last.fv - c.par_val) >= 0.01) ? last.fv : null;
  const g0 = (last.g0 > 0 && c.term_val > 0 && Math.abs(last.g0 - c.term_val) >= 0.01) ? last.g0 : null;
  if (fv === null && g0 === null) return null;
  return { period, fv, g0 };
}

function escHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasActiveFilters() {
  const q = (document.getElementById('filter-search').value || '').trim();
  const gate = (document.getElementById('filter-gate') && document.getElementById('filter-gate').value) || 'all';
  const valFilter = (document.getElementById('filter-val') && document.getElementById('filter-val').value) || 'all';
  const showGate = (currentTab === 'all');
  const showVal = (currentTab === 'all');
  const ratingActive = (currentRatingFilter !== 'all');
  const playbookActive = (currentTab === 'qpass' && getActivePlaybook(currentTab) !== (TAB_DEFAULT_PLAYBOOK[currentTab] || 'all'));
  return Boolean(q) || currentMarket !== 'all' || guardFilter !== 'all' || ratingActive || playbookActive || (showGate && gate !== 'all') || (showVal && valFilter !== 'all');
}

function renderCurrentView() {
  updateTabCounts();
  if (currentTab === 'methodology' || currentTab === 'sp500') return;
  renderPlaybookBar();
  const data = sortData(getFilteredData());
  const empty = document.getElementById('empty-state');
  const isEmpty = (data.length === 0);
  empty.style.display = isEmpty ? 'block' : 'none';

  const showTable = (viewMode === 'table' && !isEmpty);
  document.getElementById('table-view').style.display = showTable ? 'block' : 'none';
  document.getElementById('cards-view').style.display = (viewMode === 'cards' && !isEmpty) ? 'block' : 'none';

  const hint = document.getElementById('mobile-swipe-hint');
  if (hint) hint.classList.toggle('visible', showTable && window.innerWidth <= 768);
  if (!showTable) {
    const legendBar = document.getElementById('table-legend-bar');
    if (legendBar) legendBar.classList.remove('visible');
  }

  const countPill = document.getElementById('filter-count-pill');
  if (countPill) countPill.textContent = `${data.length} shown`;

  const exportBtn = document.getElementById('btn-export');
  if (exportBtn) exportBtn.disabled = isEmpty;
  if (isEmpty) closeExportMenu();

  updateDensityButton();
  updateMobileFilterBadge();
  renderTable(data);
  renderCards(data);
  if (typeof updateHorizontalScrollCues === 'function') updateHorizontalScrollCues();
}

function renderTable(data) {
  const thead = document.getElementById('table-head');
  const tbody = document.getElementById('table-body');

  // Canonical column keys per tab — all labels come from ALL_COLS for 100% consistency
  const compactKeys = [
    'equity_rating', 'ticker', 'company', 'price', 'par_val', 'vs_par', 'term_val', 'vs_term', 'implied_return',
    'excess_return', 'payback_yrs', 'roic_1y_chg', 'g_market', 'g_org_exp', 'cur_mult', 'par_mult', 'term_mult', 'oe_1_3_5y'
  ];
  const coreValuationCols = [
    'equity_rating', 'ticker', 'company', 'country', 'price', 'sales_1y', 'sales_cagr',
    'g_market', 'oe_1_3_5y', 'g_org_exp', 'buyback_yield', 'par_val', 'vs_par',
    'term_val', 'vs_term', 'cur_mult', 'par_mult', 'term_mult', 'implied_return', 'excess_return', 'payback_yrs', 'roic_1y_chg', 'payback_buffer', 'score_1_3y', 'weinstein_stage',
    'cap_implied', 'cap_gap', 'g3a_moat_archetype'
  ].map(k => ALL_COLS[k]);

  const activePb = getActivePlaybook(currentTab);
  const showSizeCol = currentTab === 'qpass' && ['buy_zone', 'floor_0g', 'short_growin'].includes(activePb);
  let cols = [];
  if (compactColumns) {
    let colKeys = [];
    if (currentTab === 'qpass') {
      colKeys = showSizeCol ? [...compactKeys, 'size_tier'] : [...compactKeys];
    } else if (currentTab === 'moat_universe') {
      colKeys = [...compactKeys, 'result', 'rejected_at', 'val_status'];
    } else {
      colKeys = ['equity_rating', 'ticker', 'company', 'result', 'rejected_at', ...compactKeys.slice(3), 'val_status'];
    }
    cols = colKeys.map(k => ALL_COLS[k]).filter(Boolean);
  } else {
    if (currentTab === 'qpass') {
      cols = [...coreValuationCols, ALL_COLS.sector];
      if (showSizeCol) cols.splice(cols.length - 1, 0, ALL_COLS.size_tier);
    } else if (currentTab === 'moat_universe') {
      cols = [...coreValuationCols, ALL_COLS.g5_mgmt, ALL_COLS.g6_cash, ALL_COLS.result, ALL_COLS.rejected_at, ALL_COLS.val_status, ALL_COLS.sector];
    } else {
      cols = [
        ALL_COLS.equity_rating, ALL_COLS.ticker, ALL_COLS.company, ALL_COLS.country, ALL_COLS.result, ALL_COLS.rejected_at,
        ...coreValuationCols.slice(4),
        ALL_COLS.g5_mgmt, ALL_COLS.g6_cash,
        ALL_COLS.val_status, ALL_COLS.sector
      ];
    }
  }

  // Build THEAD
  let thHtml = '<tr>';
  cols.forEach(c => {
    const isSorted = sortColumn === c.key || (c.key === 'equity_rating' && sortColumn === 'rating_rank');
    const arrow = isSorted ? (sortAsc ? ' ▲' : ' ▼') : '';
    const cls = (isSorted ? 'sorted ' : '') + (c.num ? 'num' : '');
    const tipText = COL_TIPS[c.key] || '';
    const tipAttr = tipText ? ` title="${escHtml(tipText)}"` : '';
    thHtml += `<th class="${cls}"${tipAttr} onclick="handleSort('${c.key}')">${c.label}${arrow}</th>`;
  });
  thHtml += '</tr>';
  thead.innerHTML = thHtml;

  // Build TBODY
  let trHtml = '';
  data.forEach(c => {
    const isSelected = (c.id === selectedCompanyId);
    trHtml += `<tr class="${isSelected ? 'selected' : ''}" data-id="${c.id}" onclick="openDrawer('${c.id}')">`;

    cols.forEach(col => {
      let val = c[col.key];
      let cellContent = '';

      if (col.key === 'ticker') {
        cellContent = `<span class="cell-ticker">${escHtml(val)}</span>`;
      } else if (col.key === 'company') {
        cellContent = `<div class="cell-company" title="${escHtml(val)}">${escHtml(val)}</div>`;
      } else if (col.key === 'score_1_3y') {
        cellContent = scoreBadgeHtml(val);
      } else if (col.key === 'weinstein_stage') {
        cellContent = stageBadgeHtml(c);
      } else if (col.key === 'excess_return') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const exColor = val >= 0.015 ? 'var(--green)' : (val >= 0 ? 'var(--accent)' : 'var(--text-muted)');
          const sign = val > 0 ? '+' : '';
          const rHurdle = (c.disc_rate !== null && c.disc_rate !== undefined) ? ` vs ${(c.disc_rate * 100).toFixed(2)}% hurdle` : '';
          cellContent = `<strong style="color: ${exColor};" title="Perpetual IRR spread${rHurdle}">${sign}${(val * 100).toFixed(1)}pp</strong>`;
        }
      } else if (col.key === 'buyback_1y') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const bbColor = val >= 0.01 ? 'var(--green)' : (val < 0 ? 'var(--red)' : 'var(--text-muted)');
          cellContent = `<span style="color: ${bbColor};">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'shareholder_yield') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const shColor = val >= 0.025 ? 'var(--green)' : (val < 0 ? 'var(--red)' : 'var(--text-main)');
          cellContent = `<span style="color: ${shColor};">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'roic_1y_chg') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const tr = c.roic_trend || (val > 0.005 ? 'expanding' : (val < -0.005 ? 'cooling' : 'steady'));
          const rcArrow = tr === 'expanding' ? '↗' : (tr === 'cooling' ? '↘' : '→');
          const rcColor = tr === 'expanding' ? 'var(--green)' : (tr === 'cooling' ? 'var(--red)' : 'var(--text-muted)');
          const trLbl = tr === 'expanding' ? 'Expanding' : (tr === 'cooling' ? 'Cooling' : 'Steady');
          const sign = val > 0 ? '+' : '';
          const tipParts = [trLbl];
          if (c.roic_1y_chg_basis) tipParts.push(c.roic_1y_chg_basis);
          const rcTip = ` title="${escHtml(tipParts.join(' - '))}"`;
          cellContent = `<span style="color: ${rcColor};"${rcTip}>${rcArrow} ${sign}${(val * 100).toFixed(1)}pp</span>`;
        }
      } else if (col.key === 'q_eps_beat_rate') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const btColor = val >= 0.75 ? 'var(--green)' : (val >= 0.50 ? 'var(--text-main)' : 'var(--red)');
          cellContent = `<span style="color: ${btColor};">${Math.round(val * 100)}%</span>`;
        }
      } else if (col.key === 'mom_12_1') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const mColor = val >= 0.10 ? 'var(--green)' : (val < -0.10 ? 'var(--amber)' : 'var(--text-main)');
          cellContent = `<span style="color: ${mColor};">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'vs_par') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const badgeClass = val <= 0 ? 'badge-green' : 'badge-amber';
          cellContent = `<span class="badge ${badgeClass}">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'vs_term') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const badgeClass = val <= 0 ? 'badge-green' : 'badge-amber';
          cellContent = `<span class="badge ${badgeClass}" title="${val <= 0 ? 'At or below 0g price floor' : 'Premium above 0g price floor'}">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'implied_return') {
        cellContent = fmtImpliedReturnHtml(c, val);
      } else if (col.key === 'val_status') {
        const bCls = val === 'Valued' ? 'badge-slate' : 'badge-gray';
        const ronicFlag = c.ronic_le_r ? ` <span title="RONIC is at or below the hurdle rate: growth adds no value; review capital base" style="color: var(--amber);">⚠</span>` : '';
        cellContent = `<span class="badge ${bCls}">${escHtml(val)}</span>${ronicFlag}`;
      } else if (col.key === 'result') {
        const isIgRow = isInvestmentGrade(c);
        const isUrRow = !isRated(c);
        const bCls = isIgRow ? 'badge-green' : (isUrRow ? 'badge-gray' : 'badge-red');
        const dispTxt = isIgRow ? 'Investment grade' : (isUrRow ? 'Unrated' : (c.binding_constraint_label || fmtGateStatusShort(val)));
        cellContent = `<span class="badge ${bCls}" title="${escHtml(dispTxt)}">${escHtml(dispTxt)}</span>`;
      } else if (col.key === 'rejected_at') {
        const isIgRow = isInvestmentGrade(c);
        const limTxt = isIgRow ? '' : (c.binding_constraint_label || val || '');
        cellContent = limTxt ? escHtml(limTxt) : (isIgRow ? '<span style="color: var(--text-dim);" title="Investment grade">None</span>' : '-');
      } else if (col.key === 'price' || col.key === 'par_val' || col.key === 'term_val') {
        cellContent = fmtPrice(val, c.quote_currency);
        if (col.key === 'price') {
          const chgHtml = fmtPriceChg1dHtml(c);
          if (chgHtml) {
            cellContent = `<span style="white-space: nowrap;">${cellContent} ${chgHtml}</span>`;
          }
        }
        if (col.key === 'par_val' || col.key === 'term_val') {
          const ttm = _vlTtmRef(c);
          const ttmVal = ttm ? (col.key === 'par_val' ? ttm.fv : ttm.g0) : null;
          if (ttmVal !== null) {
            const ttmShort = fmtPrice(ttmVal);
            const ttmFull = fmtPrice(ttmVal, c.quote_currency);
            const lbl = col.key === 'par_val' ? 'fair value' : '0g value';
            cellContent = `<span style="white-space: nowrap;">${cellContent} <span class="ttm-ref" title="${escHtml(ttm.period)} trailing 12M ${lbl}: ${escHtml(ttmFull)}">(${ttmShort})</span></span>`;
          }
        }
        if (col.key === 'par_val' && c.ronic_le_r) {
          cellContent += ` <span title="RONIC is at or below the hurdle rate: growth adds no value; review capital base" style="color: var(--amber);">⚠</span>`;
        }
      } else if (col.key === 'oe_1_3_5y') {
        const fInt = v => (v === null || v === undefined) ? '-' : Math.round(v * 100) + '%';
        const fyTag = c.oe_cagr_end_fy ? ` (FY${c.oe_cagr_end_fy})` : '';
        const hasSales = (c.sales_1y !== null && c.sales_1y !== undefined)
          || (c.sales_3y !== null && c.sales_3y !== undefined)
          || (c.sales_5y !== null && c.sales_5y !== undefined);
        const salesTip = hasSales
          ? ` - Sales: ${fmtPct(c.sales_1y, true)} / ${fmtPct(c.sales_3y, true)} / ${fmtPct(c.sales_5y, true)}`
          : '';
        const tip = `Dilution-adjusted Owner Earnings${fyTag}: 1Y ${fmtPct(c.oe_1y, true)}, 3Y ${fmtPct(c.oe_3y, true)}, 5Y ${fmtPct(c.oe_5y, true)}${salesTip}`;
        cellContent = `<span style="white-space: nowrap;" title="${escHtml(tip)}">${fInt(c.oe_1y)} / ${fInt(c.oe_3y)} / ${fInt(c.oe_5y)}</span>`;
      } else if (col.key === 'sales_1y') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const sColor = val < 0 ? 'var(--amber)' : (val < 0.04 ? 'var(--text-muted)' : 'var(--text-main)');
          cellContent = `<span style="color: ${sColor};">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'buyback_yield') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const bbColor = val >= 0.01 ? 'var(--green)' : (val < 0 ? 'var(--red)' : 'var(--text-muted)');
          cellContent = `<span style="color: ${bbColor};">${fmtPct(val, true)}</span>`;
        }
      } else if (col.key === 'g6_flags') {
        cellContent = g6Markers(c);
      } else if (col.key === 'roic_exp') {
        const srcLbl = c.roic_source === 'roe_median' ? 'ROE' : (c.roic_source === 'roic_median' ? 'GAAP ROIC' : 'Tangible ROIC');
        cellContent = (val === null || val === undefined) ? '-'
          : `<span title="RONIC used in the DCF (after M&A blend and 50% cap); base ${srcLbl} ${fmtPct(c.roic_used)}">${fmtPct(val)}</span>`;
      } else if (col.key === 'fcf_conv') {
        cellContent = fmtFcfConvCell(c);
      } else if (col.key === 'roic_used' || col.key === 'sales_cagr' || col.key === 'opcost_cagr' || col.key === 'g_org_exp' || col.key === 'g_start' || col.key === 'g_exp') {
        cellContent = fmtPct(val);
      } else if (col.key === 'g_market') {
        cellContent = fmtGMarketCell(c);
      } else if (col.key === 'equity_rating') {
        cellContent = gradeBadgeHtml(c);
      } else if (col.key === 'size_tier') {
        const sz = getConvictionSizing(c);
        cellContent = sz
          ? `<span class="size-pill ${sz.cls}" title="${escHtml(sz.tip)}">${escHtml(sz.shortText)}</span>`
          : '-';
      } else if (col.key === 'payback_yrs') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const buf = c.payback_buffer;
          const pCol = (buf !== null && buf !== undefined) ? (buf >= 0 ? 'var(--green)' : 'var(--red)') : (val === 0 ? 'var(--green)' : 'var(--text-main)');
          const bufTxt = (buf !== null && buf !== undefined) ? ` (${fmtSignedYears(buf)} vs ${c.g4_cap || 20}y CAP)` : '';
          const tipPrefix = val === 0 ? 'Already at/below 0g floor (0.0y)' : `0g floor grow-in: ${fmtNum(val, 1)}y`;
          const peakPill = isPeakEarningsCaution(c)
            ? ` <span class="card-flag-warn" style="font-size:11px; margin-left:3px;" title="Peak earnings caution: trailing earnings sit above mid-cycle normal. Test normalized earnings in the sandbox.">Peak</span>`
            : '';
          cellContent = `<span style="color: ${pCol}; font-weight: 600;" title="${tipPrefix}${bufTxt}">${fmtNum(val, 1)}y</span>${peakPill}`;
        }
      } else if (col.key === 'payback_buffer') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const bCls = val >= 0 ? 'badge-green' : 'badge-red';
          const sign = val > 0 ? '+' : '';
          cellContent = `<span class="badge ${bCls}">${sign}${fmtNum(val, 1)}y</span>`;
        }
      } else if (col.key === 'cap_implied') {
        cellContent = fmtCapImplied(val, c.cap_implied_flag);
      } else if (col.key === 'cap_gap') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const bCls = val >= 0 ? 'badge-green' : 'badge-red';
          const sign = val > 0 ? '+' : '';
          cellContent = `<span class="badge ${bCls}">${sign}${fmtNum(val, 1)}y</span>`;
        }
      } else if (col.key === 'g4_cap') {
        const pair = effCapPair(c);
        if (pair && !pair.isDefault) {
          const tip = fmtCapTooltip(c, pair);
          const text = `${pair.mcap}y/${pair.grru}y`;
          cellContent = tip ? `<span style="white-space: nowrap;" title="${escHtml(tip)}">${text}</span>` : `<span style="white-space: nowrap;">${text}</span>`;
        } else if (pair && pair.isDefault) {
          const defTip = `Moat CAP: 20y - Growth runway: 20y (default assumed - Gate 4 not yet scored).\nMoat CAP = years RONIC fades to terminal return; Growth runway = years organic growth fades to ${_UI_P.g_base} (capped at moat CAP).`;
          cellContent = `<span style="white-space: nowrap; color: var(--text-dim);" title="${escHtml(defTip)}">20y/20y*</span>`;
        } else {
          cellContent = '-';
        }
      } else if (col.key === 'g5_mgmt') {
        if (val === null || val === undefined || val === '') {
          cellContent = '-';
        } else {
          const n = Number(val);
          const bCls = n === 2 ? 'badge-green' : (n === 0 ? 'badge-red' : 'badge-slate');
          cellContent = `<span class="badge ${bCls}">${n}/2</span>`;
        }
      } else if (col.key === 'g6_cash') {
        if (val === null || val === undefined || val === '') {
          cellContent = '-';
        } else {
          const bCls = val === 'Y' ? 'badge-green' : (val === 'N' ? 'badge-red' : 'badge-gray');
          cellContent = `<span class="badge ${bCls}">${escHtml(val)}</span>`;
        }
      } else if (col.key === 'cur_mult') {
        if (val === null || val === undefined) cellContent = '-';
        else {
          const gVal = c.g_org_exp;
          const fwd = (gVal !== null && gVal !== undefined && (1 + gVal) > 0) ? val / (1 + gVal) : null;
          const tip = `Trailing P/E: ${fmtNum(val, 2)}x - 1Y forward P/E (at model growth ${fmtPct(gVal)}): ${fwd !== null ? fmtNum(fwd, 2) + 'x' : '-'}`;
          cellContent = fwd !== null
            ? `<span style="white-space: nowrap;" title="${escHtml(tip)}">${fmtNum(val, 1)} / ${fmtNum(fwd, 1)}x</span>`
            : `<span title="${escHtml(tip)}">${fmtNum(val, 1)}x</span>`;
        }
      } else if (col.num) {
        cellContent = fmtNum(val);
      } else {
        cellContent = escHtml(val) || '-';
      }

      trHtml += `<td class="${col.num ? 'num' : ''}">${cellContent}</td>`;
    });

    trHtml += '</tr>';
  });
  tbody.innerHTML = trHtml;
  const hasChecksCol = cols.some(c => c.key === 'g6_flags');
  updateTableScrollCue(hasChecksCol);
}

function fmtGateStatusShort(val) {
  const s = String(val || '');
  const m = s.match(/^Rejected\s*[–-]\s*(G\d)\b/i);
  if (m) return `Rejected - ${m[1].toUpperCase()}`;
  return s;
}

function fmtFcfConvCell(c) {
  if (c && c.g6_checks && c.g6_checks.fcfconv === 'info') {
    const rawTxt = (c.fcf_conv !== null && c.fcf_conv !== undefined) ? ` (raw 5Y FCF/NI: ${fmtPct(c.fcf_conv)})` : '';
    return `<span style="color: var(--text-dim); cursor: help;" title="Not meaningful for banks, brokers, or insurers: operating cash flow includes client deposits, float, or claims reserves${rawTxt}">n/a</span>`;
  }
  return fmtPct(c ? c.fcf_conv : null);
}

let _tableScrollListenersBound = false;
let _lastTableHasChecksCol = false;
function updateTableScrollCue(hasChecksCol) {
  if (typeof hasChecksCol === 'boolean') _lastTableHasChecksCol = hasChecksCol;
  const tv = document.getElementById('table-view');
  const bar = document.getElementById('table-legend-bar');
  const chkEl = document.getElementById('table-checks-legend');
  const cueEl = document.getElementById('table-scroll-cue');
  if (!tv) return;
  if (!_tableScrollListenersBound) {
    _tableScrollListenersBound = true;
    tv.addEventListener('scroll', () => updateTableScrollCue(), { passive: true });
    window.addEventListener('resize', () => updateTableScrollCue(), { passive: true });
  }
  const isVisible = tv.style.display !== 'none';
  const maxScroll = Math.max(0, tv.scrollWidth - tv.clientWidth);
  tv.classList.toggle('scrolled-x', tv.scrollLeft > 4);
  const hasMoreRight = isVisible && maxScroll > 8 && (tv.scrollLeft < maxScroll - 8);
  if (chkEl) chkEl.style.display = _lastTableHasChecksCol ? 'inline-flex' : 'none';
  if (cueEl) cueEl.style.display = hasMoreRight ? 'inline' : 'none';
  if (bar) bar.classList.toggle('visible', isVisible && (_lastTableHasChecksCol || hasMoreRight));
}

function fmtSignedYears(val) {
  if (val === null || val === undefined) return '-';
  return (val > 0 ? '+' : '') + fmtNum(val, 1) + 'y';
}

const MOAT_SCORE_META = [
  { key: '3_tb', short: 'Toll booth', full: 'Toll booth and switching costs' },
  { key: '3_ia', short: 'Infra and intangibles', full: 'Irreplaceable infrastructure and intangibles' },
  { key: '3_se', short: 'Scale shared', full: 'Scale economies shared' },
  { key: '3_rd', short: 'R&D leadership', full: 'R&D and innovation leadership' }
];
const FORCE_SCORE_META = [
  { key: '4_ent', short: 'Entrants', full: 'Threat of new entrants' },
  { key: '4_riv', short: 'Rivalry', full: 'Competitive rivalry' },
  { key: '4_buy', short: 'Buyers', full: 'Customer bargaining power' },
  { key: '4_sup', short: 'Suppliers', full: 'Supplier bargaining power' },
  { key: '4_sub', short: 'Substitution', full: 'Threat of substitution and disruption' }
];

function fmtCapTooltip(c, pairArg) {
  const pair = pairArg || effCapPair(c);
  if (!pair || pair.isDefault) return '';
  const lines = [
    `Moat CAP: ${pair.mcap}y - years RONIC fades toward terminal return`,
    `Growth runway: ${pair.grru}y - years organic growth fades toward ${_UI_P.g_base} (capped at moat CAP)`
  ];
  const ca = c.c_audit || c.cap_tip || {};
  if (c.cap_audited && c.g3_moat_scores && c.g4_force_scores) {
    const tierTxt = ca.tier_lbl ? `Baseline ${ca.tier_lbl} (${ca.base}y–${ca.ceil}y) - ` : '';
    const mStr = MOAT_SCORE_META.map(m => `${m.short}:${c.g3_moat_scores[m.key]}`).join(' ');
    const fStr = FORCE_SCORE_META.map(f => `${f.short}:${c.g4_force_scores[f.key]}`).join(' ');
    const adj = c.cap_fatal
      ? (ca.exist_2 === false ? 'Buyer or supplier cap (-10y)' : 'Major threat cap ≤10y')
      : `−${c.cap_haircut || 0}y${ca.dedup ? ' (industry speed counted once)' : ''}`;
    const fadeTxt = (ca.fade_h && ca.fade_h > 0) ? ` - ROIC fade below 15% −${ca.fade_h}y` : '';
    lines.push(`Moat CAP detail: ${tierTxt}Initial ${c.cap_init}y (${mStr}) - Threats ${adj} (${fStr})${fadeTxt} → ${pair.mcap}y`);
  } else {
    lines.push(`Moat CAP detail: ${pair.mcap}y (sub-factors not yet scored)`);
  }
  if (ca.rw_b0 !== null && ca.rw_b0 !== undefined) {
    const bindMap = {
      MOAT_DURABILITY: 'limited by moat CAP',
      REINVESTMENT_RUNWAY: 'limited by growth runway',
      BALANCED: 'matched to moat CAP',
      UNSCORED_RW: 'sector baseline'
    };
    const rwTier = ca.rw_tier_lbl || ca.rw_tier || 'Sector baseline';
    const rwSrc = (ca.rw !== null && ca.rw !== undefined)
      ? `analyst ${ca.rw}/2 (${ca.rw_h}y)`
      : `sector baseline (${ca.rw_b0}y)`;
    const bindTxt = bindMap[ca.bind] || ca.bind || '';
    lines.push(`Growth runway detail: ${rwTier}, ${rwSrc}${bindTxt ? ', ' + bindTxt : ''} → ${pair.grru}y`);
  }
  return lines.join('\n');
}

function renderCapBreakdownHtml(c) {
  const ms = c.g3_moat_scores || {};
  const fs = c.g4_force_scores || {};
  const ca = c.c_audit || null;
  if (!c.moat_complete && !c.cap_audited) {
    if (c.g4_cap !== null && c.g4_cap !== undefined && c.g4_cap !== '') {
      return `<div style="font-size: 12px; color: var(--text-dim);">Assigned CAP: <strong style="color: var(--text-main);">${c.g4_cap}y</strong> (<em>sub-factor scores not yet assigned</em>)</div>`;
    }
    return '';
  }
  const pillStyle = (bg, col, bdr) => `display:inline-flex; align-items:center; gap:4px; font-size:11.5px; padding:2px 7px; border-radius:4px; background:${bg}; color:${col}; border:1px solid ${bdr};`;
  const moatPills = MOAT_SCORE_META.map(m => {
    const v = ms[m.key];
    if (v === 2) return `<span style="${pillStyle('rgba(16,185,129,0.16)', 'var(--green)', 'rgba(16,185,129,0.35)')}" title="${escHtml(m.full)}: 2 (strong)">${m.short} <b>2</b></span>`;
    if (v === 1) return `<span style="${pillStyle('rgba(56,189,248,0.14)', 'var(--accent)', 'rgba(56,189,248,0.32)')}" title="${escHtml(m.full)}: 1 (supporting)">${m.short} <b>1</b></span>`;
    return `<span style="${pillStyle('rgba(148,163,184,0.08)', 'var(--text-dim)', 'rgba(148,163,184,0.18)')}" title="${escHtml(m.full)}: 0 (none)">${m.short} 0</span>`;
  }).join(' ');

  const fmtY = (val) => {
    const n = Math.round(Number(val) * 10) / 10;
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  };
  const fmtSignedY = (val) => {
    const n = Math.round(Number(val) * 10) / 10;
    if (n > 0) return `+${fmtY(n)}y`;
    if (n < 0) return `&minus;${fmtY(Math.abs(n))}y`;
    return '0y';
  };
  const isV11 = Boolean(ca && ca.dq_a !== undefined && ca.dq_a !== null && ca.dn_a !== undefined && ca.dn_a !== null);
  const forcePills = FORCE_SCORE_META.map(f => {
    const v = fs[f.key];
    const isDedup = Boolean(ca && ca.dedup && f.key === '4_sub' && v === 1);
    if (v === 2) return `<span style="${pillStyle('rgba(244,63,94,0.18)', 'var(--red)', 'rgba(244,63,94,0.4)')}" title="${escHtml(f.full)}: 2 (major threat)">${f.short} <b>2</b></span>`;
    if (isDedup) return `<span style="${pillStyle('rgba(148,163,184,0.12)', 'var(--text-muted)', 'rgba(148,163,184,0.3)')}" title="${escHtml(f.full)}: 1 (already reflected in the fast-industry baseline; not deducted twice)">${f.short} <b>1</b> <em style="font-size:11px;">(in base)</em></span>`;
    if (v === 1) return `<span style="${pillStyle('rgba(245,158,11,0.15)', 'var(--amber)', 'rgba(245,158,11,0.35)')}" title="${escHtml(f.full)}: 1 (moderate pressure)">${f.short} <b>1</b></span>`;
    return `<span style="${pillStyle('rgba(16,185,129,0.10)', 'var(--green)', 'rgba(16,185,129,0.22)')}" title="${escHtml(f.full)}: 0 (low threat)">${f.short} 0</span>`;
  }).join(' ');

  let html = '';
  if (isV11) {
    const zeroExit = Number(ca.ceil) === 0;
    const monoTag = (ca.mono && !zeroExit) ? ` <span style="${pillStyle('rgba(56,189,248,0.14)', 'var(--accent)', 'rgba(56,189,248,0.32)')}" title="Chokepoint assets receive a +5y ceiling extension (up to 30y)">Chokepoint ceiling</span>` : '';
    html += `
      <div style="font-size:12px; font-weight:700; letter-spacing:0.01em; color:var(--accent); margin-bottom:4px;">Moat CAP (ROIC fade period)</div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:6px; gap:6px; flex-wrap:wrap;">
        <span style="color:var(--text-muted); font-weight:600;">Industry baseline (${escHtml(ca.tier_lbl)}):${monoTag}</span>
        <span style="color:var(--text-main); font-weight:600;">${zeroExit ? `Base ${ca.base}y, no durable moat (0y)` : `Base ${ca.base}y, max ${ca.ceil}y`}</span>
      </div>
    `;
    if (zeroExit) {
      html += `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--text-muted); font-weight:600;">Moat and competitive threats:</span>
          <span style="color:var(--red); font-weight:700;">No durable barrier or spot price-taker &rarr; Final CAP = 0y</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:6px;">${moatPills}</div>
        <div style="display:flex; flex-wrap:wrap; gap:4px;">${forcePills}</div>
      `;
    } else {
      const dq = Number(ca.dq_a);
      const dn = Number(ca.dn_a);
      const subTotal = Math.round((Number(ca.base) + dq) * 10) / 10;
      const rawSum = Math.round((Number(ca.base) + dq + dn) * 10) / 10;
      const dqCol = dq > 0 ? 'var(--green)' : (dq < 0 ? 'var(--amber)' : 'var(--text-muted)');
      const threatNote = c.cap_fatal
        ? (ca.exist_2 === false ? ' (buyer or supplier pressure)' : ' (major threat cap <= 8y)')
        : '';
      const dqTxt = dq === 0 ? `No change &rarr; ${fmtY(subTotal)}y` : `${fmtSignedY(dq)} &rarr; ${fmtY(subTotal)}y`;
      const dnCol = dn > 0 ? 'var(--green)' : (dn < 0 ? 'var(--red)' : 'var(--text-muted)');
      const clampNote = (rawSum > Number(ca.ceil) && Number(c.g4_cap) === Number(ca.ceil))
        ? ` (capped at ${ca.ceil}y)`
        : ((rawSum < 0 && Number(c.g4_cap) === 0) ? ' (floored at 0y)' : '');
      const dnTxt = dn === 0 ? `No change &rarr; Final CAP = ${c.g4_cap}y${clampNote}` : `${fmtSignedY(dn)} &rarr; Final CAP = ${c.g4_cap}y${clampNote}`;
      html += `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--text-muted); font-weight:600;">Moat and competitive threats:</span>
          <span style="color:${dqCol}; font-weight:700;">${dqTxt}${threatNote}</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:6px;">${moatPills}</div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">${forcePills}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-top:4px; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--text-muted); font-weight:600;">10-year return track record:</span>
          <span style="color:${dnCol}; font-weight:700;">${dnTxt}</span>
        </div>
      `;
    }
  } else {
    if (ca && ca.tier_lbl) {
      const monoTag = ca.mono ? ` <span style="${pillStyle('rgba(56,189,248,0.14)', 'var(--accent)', 'rgba(56,189,248,0.32)')}" title="Chokepoint assets receive a +5y ceiling extension (up to 30y)">Chokepoint ceiling</span>` : '';
      html += `
        <div style="font-size:12px; font-weight:700; letter-spacing:0.01em; color:var(--accent); margin-bottom:4px;">Moat CAP (ROIC fade period)</div>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:8px; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--text-muted); font-weight:600;">Industry baseline (${escHtml(ca.tier_lbl)}):${monoTag}</span>
          <span style="color:var(--text-main); font-weight:600;">Base ${ca.base}y, max ${ca.ceil}y</span>
        </div>
      `;
    }

    const liftStr = (ca && ca.lift !== null && ca.lift !== undefined) ? ` (${ca.lift >= 0 ? '+' : ''}${ca.lift}y)` : '';
    html += `
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
        <span style="color:var(--text-muted); font-weight:600;">Moat bonus (Gate 3):</span>
        <span style="color:var(--accent); font-weight:700;">Initial CAP: ${c.cap_init !== null && c.cap_init !== undefined ? c.cap_init + 'y' : '-'}${liftStr}</span>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:${c.cap_audited ? '8px' : '0'};">${moatPills}</div>
    `;

    if (c.cap_audited) {
      const fadeH = (ca && ca.fade_h) ? ca.fade_h : 0;
      const structCap = (ca && ca.cap_struct !== null && ca.cap_struct !== undefined) ? ca.cap_struct : c.g4_cap;
      const capAfterForcesLabel = fadeH > 0 ? `Structural CAP = ${structCap}y` : `Final CAP = ${c.g4_cap}y`;
      const adjText = c.cap_fatal
        ? (ca && ca.exist_2 === false
            ? `<span style="color:var(--amber); font-weight:700;">Buyer or supplier cap &rarr; ${structCap}y (Prime reject)</span>`
            : `<span style="color:var(--red); font-weight:700;">Major threat cap &rarr; ${structCap}y (reject)</span>`)
        : `<span style="color:${(c.cap_haircut || 0) > 0 ? 'var(--amber)' : 'var(--green)'}; font-weight:700;">&minus;${c.cap_haircut || 0}y &rarr; ${capAfterForcesLabel}</span>`;
      const fadeRowHtml = fadeH > 0
        ? `<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-top:6px; gap:6px; flex-wrap:wrap;">
             <span style="color:var(--text-muted); font-weight:600;">Active ROIC fade below 15%:</span>
             <span style="color:var(--red); font-weight:700;">&minus;${fadeH}y &rarr; Final CAP = ${c.g4_cap}y</span>
           </div>`
        : '';
      html += `
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
          <span style="color:var(--text-muted); font-weight:600;">Competitive threats (Gate 4):</span>
          ${adjText}
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:4px;">${forcePills}</div>
        ${fadeRowHtml}
      `;
    }
  }

  if (ca && (ca.hist !== null && ca.hist !== undefined || ca.rw_b0 !== null && ca.rw_b0 !== undefined || ca.status_lbl)) {
    const l3Flags = (ca.flags || []).filter(f =>
      f === 'SHORT_LINDY_HISTORY' || f === 'CONVERGING_ROIC_FADE' || f === 'CYCLICAL_LOSS_HISTORY' || f === 'MARGIN_SQUEEZE_CAP' || f === 'TIER_OVERRIDE_APPLIED'
    );
    if (ca.hist !== null && ca.hist !== undefined) {
      const l3FlStr = l3Flags.length ? ` <span style="color:var(--amber);">(${escHtml(l3Flags.map(fmtAuditFlag).join(', '))})</span>` : '';
      html += `<div style="margin-top:6px; font-size:11.5px; color:var(--text-dim);">10Y track record: <b style="color:var(--text-main);">${ca.exc} of ${ca.hist} yrs</b> ROIC above hurdle${l3FlStr}</div>`;
    }
    if (ca.rw_b0 !== null && ca.rw_b0 !== undefined && c.g4_cap !== null && c.g4_cap !== undefined) {
      const bindMap = {
        MOAT_DURABILITY: 'Limited by moat CAP',
        REINVESTMENT_RUNWAY: 'Limited by growth runway',
        BALANCED: 'Matched to moat CAP',
        UNSCORED_RW: 'Sector baseline'
      };
      const bindCol = ca.bind === 'REINVESTMENT_RUNWAY' ? 'var(--amber)' : (ca.bind === 'MOAT_DURABILITY' ? 'var(--accent)' : 'var(--green)');
      const b2Flags = (ca.flags || []).filter(f =>
        f === 'HIGH_PAYOUT_RUNWAY_TENSION' || f === 'RUNWAY_PRIOR_DIVERGENCE' || f === 'EXPANSION_BUDGET_CAP'
      );
      const b2FlStr = b2Flags.length ? ` <span style="color:var(--amber);">(${escHtml(b2Flags.map(fmtAuditFlag).join(', '))})</span>` : '';
      let rwDetailHtml = '';
      if (isV11 && (Number(ca.ceil) === 0 || Number(c.g4_cap) === 0)) {
        rwDetailHtml = `0y (limited by 0y moat CAP)`;
      } else if (isV11 && ca.dn_b !== undefined && ca.dq_b !== undefined) {
        const revTxt = ca.rev_b ? ` ($${ca.rev_b.toFixed(1)}B sales)` : '';
        const parts = [`Sector baseline (${escHtml(ca.rw_tier_lbl || ca.rw_tier || 'Market')}): ${ca.rw_base}y${revTxt}`];
        if (ca.rw_sz && Number(ca.rw_sz) !== 0) parts.push(`${fmtSignedY(ca.rw_sz)} size`);
        if (Number(ca.dn_b) !== 0) parts.push(`${fmtSignedY(ca.dn_b)} reinvestment`);
        if (Number(ca.dq_b) !== 0) {
          const qLbl = (ca.rw_nudge && Number(ca.rw_nudge) !== 0) ? 'outlook and analyst nudge' : 'outlook';
          parts.push(`${fmtSignedY(ca.dq_b)} ${qLbl}`);
        }
        const budgetClamp = (ca.rw_bcap && ca.rw_bceil !== null && ca.rw_bceil !== undefined) ? ` (capped at ${ca.rw_bceil}y growth budget)` : '';
        const capClamp = Number(ca.cap_dcf) < Number(ca.rw_h) ? ` (capped by ${c.g4_cap}y CAP)` : '';
        rwDetailHtml = `${parts.join(', ')}${budgetClamp} &rarr; <b style="color:var(--text-main);">${ca.rw_h}y</b>${capClamp}${b2FlStr}`;
      } else {
        const szTxt = (ca.rw_sz && ca.rw_sz !== 0)
          ? ` ${ca.rw_sz > 0 ? '+' : ''}${ca.rw_sz}y size adjustment${ca.rev_b ? ' ($' + ca.rev_b.toFixed(1) + 'B sales)' : ''}`
          : (ca.rev_b ? ` ($${ca.rev_b.toFixed(1)}B sales)` : '');
        const b0Str = `Sector baseline (${escHtml(ca.rw_tier_lbl || ca.rw_tier || 'Market')}): ${ca.rw_base}y${szTxt} &rarr; <b style="color:var(--text-main);">${ca.rw_b0}y</b>`;
        const b1Str = (ca.rw !== null && ca.rw !== undefined)
          ? `Analyst runway: <b style="color:var(--text-main);">${ca.rw}/2 (${ca.rw_h}y)</b>`
          : `Analyst runway: <em>uses sector baseline</em>`;
        rwDetailHtml = `${b0Str} - ${b1Str}${b2FlStr}`;
      }
      html += `
        <div style="margin-top:12px; font-size:11.5px; color:var(--text-dim);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px; gap:6px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:700; letter-spacing:0.01em; color:${bindCol};">Growth runway (growth fade period)</span>
            <span style="font-weight:700; color:${bindCol};">${ca.cap_dcf}y <em style="font-weight:500;">(${escHtml(bindMap[ca.bind] || ca.bind || '')})</em></span>
          </div>
          <div>${rwDetailHtml}</div>
        </div>
      `;
    } else if (ca.status_lbl && ca.status !== 'NOT_QUALIFIED') {
      html += `<div style="margin-top:10px; font-size:11.5px; color:var(--text-dim);">Growth runway status: <b>${escHtml(ca.status_lbl)}</b></div>`;
    }
  }
  return html;
}

// Market-Implied Growth with its solver flag (screener/gates.py solve_market_growth); growth gap only when 'ok'
// (a saturated g_market is a grid bound, shown as ≤ / ≥, so no gap is computed)
const G_MARKET_FLAG_LABELS = {
  saturated_low: '≤', saturated_high: '≥',
  no_value_creation: 'n/a (RONIC ≤ hurdle: growth adds no value)',
  multi_root: '(ambiguous)',
  nav_anchored: 'n/a (book-value anchored)'
};
function fmtGMarket(c) {
  const flag = c.g_market_flag;
  if (flag === 'nav_anchored' || flag === 'no_value_creation') return G_MARKET_FLAG_LABELS[flag];
  if (c.g_market === null || c.g_market === undefined) return '-';
  if (flag === 'saturated_low' || flag === 'saturated_high') return `${G_MARKET_FLAG_LABELS[flag]} ${fmtPct(c.g_market, true)}`;
  if (flag === 'multi_root') return `${fmtPct(c.g_market, true)} ${G_MARKET_FLAG_LABELS[flag]}`;
  return fmtPct(c.g_market, true);
}

function fmtGMarketCell(c) {
  const flag = c.g_market_flag;
  if (flag === 'nav_anchored' || flag === 'no_value_creation') {
    return `<span title="${escHtml(G_MARKET_FLAG_LABELS[flag])}" style="cursor: help; color: var(--amber); white-space: nowrap;">⚠ n/a</span>`;
  }
  if (c.g_market === null || c.g_market === undefined) return '-';
  if (flag === 'saturated_low' || flag === 'saturated_high') return `${G_MARKET_FLAG_LABELS[flag]} ${fmtPct(c.g_market, true)}`;
  if (flag === 'multi_root') {
    return `${fmtPct(c.g_market, true)} <span title="${escHtml(fmtPct(c.g_market, true) + ' ' + G_MARKET_FLAG_LABELS[flag])}" style="cursor: help; color: var(--amber);">⚠</span>`;
  }
  return fmtPct(c.g_market, true);
}

function fmtCardPrice(val, ccy='') {
  if (val === null || val === undefined) return '-';
  const num = Number(val);
  if (!isFinite(num)) return '-';
  const dec = Math.abs(num) >= 100 ? 0 : 2;
  const numStr = num.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (ccy ? ccy + ' ' : '') + numStr;
}

function cardActiveSortGroup() {
  if (sortColumn === 'implied_return' || sortColumn === 'excess_return') return 'irr';
  if (sortColumn === 'payback_yrs' || sortColumn === 'payback_buffer' || sortColumn === 'g4_cap') return 'growin';
  if (sortColumn === 'g_org_exp' || sortColumn === 'g_market') return 'growth';
  if (sortColumn === 'roic_1y_chg' || sortColumn === 'roic_used' || sortColumn === 'roic_exp') return 'roic';
  return '';
}

function cardSecondarySortTag(c) {
  if (sortColumn === 'sales_1y') return `1Y sales ${fmtPct(c.sales_1y, true)}`;
  if (sortColumn === 'sales_cagr') return `10Y sales ${fmtPct(c.sales_cagr)}`;
  if (sortColumn === 'cur_mult') return `P/E ${c.cur_mult !== null && c.cur_mult !== undefined ? fmtNum(c.cur_mult, 1) + 'x' : '-'}`;
  if (sortColumn === 'par_mult') return `Fair P/E ${c.par_mult !== null && c.par_mult !== undefined ? fmtNum(c.par_mult, 1) + 'x' : '-'}`;
  if (sortColumn === 'term_mult') return `0g P/E ${c.term_mult !== null && c.term_mult !== undefined ? fmtNum(c.term_mult, 1) + 'x' : '-'}`;
  if (sortColumn === 'buyback_yield') return `5Y buyback ${fmtPct(c.buyback_yield, true)}`;
  if (sortColumn === 'buyback_1y') return `1Y buyback ${fmtPct(c.buyback_1y, true)}`;
  if (sortColumn === 'shareholder_yield') return `Total yield ${fmtPct(c.shareholder_yield, true)}`;
  if (sortColumn === 'score_1_3y') return `1–3Y score ${c.score_1_3y !== null && c.score_1_3y !== undefined ? Number(c.score_1_3y).toFixed(1) : '-'}`;
  if (sortColumn === 'cap_implied') return `Market CAP ${fmtCapImplied(c.cap_implied, c.cap_implied_flag)}`;
  if (sortColumn === 'cap_gap') return `CAP margin ${fmtSignedYears(c.cap_gap)}`;
  if (sortColumn === 'fcf_conv') return `FCF conversion ${(c.g6_checks && c.g6_checks.fcfconv === 'info') ? 'n/a' : fmtPct(c.fcf_conv)}`;
  if (sortColumn === 'oe_1_3_5y') {
    const fInt = v => (v === null || v === undefined) ? '-' : Math.round(v * 100) + '%';
    return `Earnings 1/3/5Y ${fInt(c.oe_1y)}/${fInt(c.oe_3y)}/${fInt(c.oe_5y)}`;
  }
  return '';
}

function fmtCapImplied(val, flag) {
  if (flag === 'above_40y') return '>40.0y';
  if (flag === 'nav_anchored' || flag === 'no_value_creation') return '-';
  if (val === null || val === undefined) return '-';
  return `${fmtNum(val, 1)}y`;
}

function fmtCardMarketGrowthCompact(c) {
  const flag = c.g_market_flag;
  if (flag === 'nav_anchored' || flag === 'no_value_creation') return '';
  if (c.g_market === null || c.g_market === undefined) return '';
  if (flag === 'saturated_low' || flag === 'saturated_high') {
    return `${G_MARKET_FLAG_LABELS[flag]}${Math.round(c.g_market * 100)}%`;
  }
  if (flag === 'multi_root') {
    return `${Math.round(c.g_market * 100)}%⚠`;
  }
  return fmtPct(c.g_market);
}

function renderCards(data) {
  const cardsGrid = document.getElementById('cards-grid');
  if (!cardsGrid) return;
  const sortGrp = cardActiveSortGroup();
  let cardsHtml = '';

  data.forEach(c => {
    const isSelected = (c.id === selectedCompanyId);
    const ccy = c.quote_currency ? String(c.quote_currency) : '';

    // Zone 1 Right: Price, semantic vs-fair badge, and Fair / 0g floor anchor
    const priceChg = fmtPriceChg1dHtml(c);
    const fullPriceTxt = fmtPrice(c.price, ccy);
    const compactPriceTxt = fmtCardPrice(c.price, ccy);
    const priceHtml = `<span class="card-price-val" title="Latest share price: ${escHtml(fullPriceTxt)}">${escHtml(compactPriceTxt)}</span>${priceChg ? ' ' + priceChg : ''}`;

    const ronicWarn = c.ronic_le_r
      ? ` <span title="RONIC is at or below the hurdle rate: growth adds no value; review capital base" style="color: var(--amber);">⚠</span>`
      : '';
    let vsParBadgeHtml = '';
    if (c.vs_par !== null && c.vs_par !== undefined) {
      const vsCls = c.vs_par <= 0 ? 'badge-green' : 'badge-slate';
      const vsTxt = fmtPct(c.vs_par, true);
      vsParBadgeHtml = `<span class="badge ${vsCls}" title="${escHtml(vsTxt + ' vs fair value')}">${vsTxt}</span>${ronicWarn}`;
    } else {
      const stLbl = c.val_status || 'No data';
      vsParBadgeHtml = `<span class="badge badge-gray" title="Valuation status: ${escHtml(stLbl)}">${escHtml(stLbl)}</span>${ronicWarn}`;
    }

    let fairFloorHtml = '';
    const hasFair = c.par_val !== null && c.par_val !== undefined;
    const hasFloor = c.term_val !== null && c.term_val !== undefined;
    if (hasFair || hasFloor) {
      const fairTipParts = [];
      if (hasFair) fairTipParts.push(`Fair value: ${fmtPrice(c.par_val, ccy)}`);
      if (hasFloor) {
        const vsTermSuffix = (c.vs_term !== null && c.vs_term !== undefined) ? ` (${fmtPct(c.vs_term, true)} vs 0g)` : '';
        fairTipParts.push(`0g price floor: ${fmtPrice(c.term_val, ccy)}${vsTermSuffix}`);
      }
      const atFloor = hasFloor && c.vs_term !== null && c.vs_term !== undefined && c.vs_term <= 0;
      const floorSeg = atFloor
        ? `<span style="color: var(--green); font-weight: 600;" title="Trading at or below 0g floor (${escHtml(fmtPct(c.vs_term, true))} vs 0g)">At 0g (${escHtml(fmtCardPrice(c.term_val))})</span>`
        : `0g ${escHtml(fmtCardPrice(c.term_val))}`;
      fairFloorHtml = `<span title="${escHtml(fairTipParts.join(' - '))}">Fair ${escHtml(fmtCardPrice(c.par_val))} - ${floorSeg}</span>`;
    } else {
      fairFloorHtml = '<span style="color: var(--text-dim);">Fair – - 0g –</span>';
    }

    // Zone 1 Left: Subtitle with optional secondary sort tag, gate exception, market, industry, and trend
    const metaPartsHtml = [];
    const metaTipParts = [];
    const secSortTxt = cardSecondarySortTag(c);
    if (secSortTxt) {
      metaPartsHtml.push(`<span class="card-sort-tag">${escHtml(secSortTxt)}</span>`);
      metaTipParts.push(secSortTxt);
    }
    const resStr = String(c.result || '');
    if (resStr && resStr !== 'Quality pass') {
      if (resStr.startsWith('Rejected')) {
        const shortRej = fmtGateStatusShort(resStr);
        const rejTip = c.rejected_at ? `${resStr} (${c.rejected_at})` : resStr;
        metaPartsHtml.push(`<span class="card-flag-bad" title="${escHtml(rejTip)}">${escHtml(shortRej)}</span>`);
        metaTipParts.push(rejTip);
      } else {
        const revLbl = resStr.startsWith('To review') ? 'To review' : resStr;
        metaPartsHtml.push(`<span class="card-flag-warn" title="${escHtml(resStr)}">${escHtml(revLbl)}</span>`);
        metaTipParts.push(resStr);
      }
    }
    const mktLbl = String(c.universe || c.country || '').toUpperCase();
    if (mktLbl) {
      metaPartsHtml.push(escHtml(mktLbl));
      metaTipParts.push(c.country || mktLbl);
    }
    const cleanSub = cleanSubIndustry(c.sub_industry);
    const indRaw = cleanSub || c.sector || '';
    if (indRaw) {
      metaPartsHtml.push(escHtml(indRaw));
      metaTipParts.push([c.sector, cleanSub].filter(Boolean).join(' - '));
    }
    const stgMeta = (c.weinstein_stage && STAGE_META[c.weinstein_stage]) ? STAGE_META[c.weinstein_stage] : null;
    if (stgMeta) {
      if (c.weinstein_stage === 4) {
        metaPartsHtml.push(`<span class="card-flag-bad" title="${escHtml(stgMeta.tip)}">${escHtml(stgMeta.label)}</span>`);
      } else {
        metaPartsHtml.push(`<span title="${escHtml(stgMeta.tip)}">${escHtml(stgMeta.label)}</span>`);
      }
      metaTipParts.push(`Price trend: ${stgMeta.label}`);
    }
    if (isPeakEarningsCaution(c)) {
      const peakTip = 'Peak earnings caution: trailing earnings sit on a cyclical or windfall peak. Verify valuation on normalized mid-cycle earnings.';
      metaPartsHtml.push(`<span class="card-flag-warn" title="${escHtml(peakTip)}">Peak earnings</span>`);
      metaTipParts.push('Peak earnings caution');
    }
    const cardSz = getConvictionSizing(c);
    if (cardSz) {
      metaPartsHtml.push(`<span class="size-pill ${cardSz.cls}" title="${escHtml(cardSz.tip)}">${escHtml(cardSz.shortText)}</span>`);
      metaTipParts.push(`Suggested size: ${cardSz.label} (${cardSz.range})`);
    }
    const metaHtml = metaPartsHtml.join(' - ');
    const metaTip = metaTipParts.filter(Boolean).join(' - ');

    // Zone 2 Pillar 1: Perpetual IRR + spread vs hurdle
    const exRet = getExcessReturn(c);
    const exVal = exRet !== null ? `${exRet > 0 ? '+' : ''}${(exRet * 100).toFixed(1)}pp` : '';
    const exClr = exRet !== null ? (exRet >= 0.015 ? 'var(--green)' : (exRet >= 0 ? 'var(--accent)' : 'var(--text-muted)')) : 'var(--text-muted)';
    const irrCellHtml = (c.implied_return !== null && c.implied_return !== undefined)
      ? `${fmtImpliedReturnHtml(c, c.implied_return)}${exVal ? ` <span class="card-kpi-sub" style="color: ${exClr};">${exVal}</span>` : ''}`
      : '-';

    // Zone 2 Pillar 2: 0g grow-in / Moat CAP
    const capPair = effCapPair(c);
    const capShort = capPair ? (capPair.isDefault ? '20y*' : `${capPair.mcap}y`) : '';
    const hasPb = c.payback_yrs !== null && c.payback_yrs !== undefined;
    let growInCellHtml = '-';
    if (hasPb) {
      const buf = c.payback_buffer;
      const pbClr = (buf !== null && buf !== undefined)
        ? (buf >= 0 ? 'var(--green)' : 'var(--red)')
        : (c.payback_yrs === 0 ? 'var(--green)' : 'var(--text-main)');
      growInCellHtml = `<span style="color: ${pbClr};">${fmtNum(c.payback_yrs, 1)}y</span>${capShort ? ` <span class="card-kpi-dim">/ ${capShort}</span>` : ''}`;
    } else if (capShort) {
      growInCellHtml = `<span class="card-kpi-dim">- / ${capShort}</span>`;
    }
    const growInTipParts = [];
    if (hasPb) {
      growInTipParts.push(c.payback_yrs === 0 ? '0g floor grow-in: 0.0y (already at or below 0g floor)' : `0g floor grow-in: ${fmtNum(c.payback_yrs, 1)}y`);
    }
    if (capPair) {
      growInTipParts.push(`Moat CAP: ${capPair.mcap}y - Growth runway: ${capPair.grru}y${capPair.isDefault ? ' (default assumed)' : ''}`);
    }
    if (c.payback_buffer !== null && c.payback_buffer !== undefined) {
      growInTipParts.push(`Moat buffer: ${fmtSignedYears(c.payback_buffer)}`);
    }
    const growInTip = growInTipParts.length ? growInTipParts.join(' - ') : 'Years of compounding needed for 0g value plus cash flows to cover today’s share price.';

    // Zone 2 Pillar 3: Model growth (market-implied growth)
    const gModelTxt = fmtPct(c.g_org_exp);
    const gMktCompact = fmtCardMarketGrowthCompact(c);
    const growthCellHtml = (c.g_org_exp !== null && c.g_org_exp !== undefined)
      ? (gMktCompact ? `${gModelTxt} <span class="card-kpi-dim">(${escHtml(gMktCompact)})</span>` : gModelTxt)
      : '-';
    const growthTip = `Model organic growth: ${gModelTxt} - Market-implied growth: ${fmtGMarket(c)} - 1Y sales: ${fmtPct(c.sales_1y, true)}`;

    // Zone 2 Pillar 4: Regime-aware ROIC or ROE + 12M direction arrow
    const isRoe = (c.roic_source === 'roe_median' || Boolean(c.bs_fin));
    const roicLbl = isRoe ? 'ROE' : 'ROIC';
    let roicCellHtml = '-';
    if (c.roic_used !== null && c.roic_used !== undefined) {
      const roicValTxt = Math.abs(c.roic_used) >= 0.10
        ? `${Math.round(c.roic_used * 100)}%`
        : `${(c.roic_used * 100).toFixed(1)}%`;
      let arrowHtml = '';
      if (c.roic_1y_chg !== null && c.roic_1y_chg !== undefined) {
        const tr = c.roic_trend || (c.roic_1y_chg > 0.005 ? 'expanding' : (c.roic_1y_chg < -0.005 ? 'cooling' : 'steady'));
        const rcArrow = tr === 'expanding' ? '↗' : (tr === 'cooling' ? '↘' : '→');
        const rcClr = tr === 'expanding' ? 'var(--green)' : (tr === 'cooling' ? 'var(--red)' : 'var(--text-dim)');
        arrowHtml = ` <span style="color: ${rcClr};">${rcArrow}</span>`;
      }
      roicCellHtml = `${roicValTxt}${arrowHtml}`;
    }
    const roicTipParts = [`${roicLbl}: ${fmtPct(c.roic_used)}`];
    if (c.roic_exp !== null && c.roic_exp !== undefined) roicTipParts.push(`RONIC used in DCF: ${fmtPct(c.roic_exp)}`);
    if (c.roic_1y_chg !== null && c.roic_1y_chg !== undefined) {
      const sign = c.roic_1y_chg > 0 ? '+' : '';
      roicTipParts.push(`12M change: ${sign}${(c.roic_1y_chg * 100).toFixed(1)}pp`);
    }
    if (!(c.g6_checks && c.g6_checks.fcfconv === 'info') && c.fcf_conv !== null && c.fcf_conv !== undefined) {
      roicTipParts.push(`FCF conversion: ${fmtPct(c.fcf_conv)}`);
    }
    const roicTip = roicTipParts.join(' - ');

    cardsHtml += `
      <div class="company-card ${isSelected ? 'selected' : ''}" data-id="${c.id}" onclick="openDrawer('${c.id}')">
        <div class="card-top">
          <div class="card-id-col">
            <div class="card-title-row">
              ${gradeBadgeHtml(c)}
              <span class="card-ticker">${escHtml(c.ticker)}</span>
              <span class="card-company-name" title="${escHtml(c.company)}">${escHtml(c.company)}</span>
            </div>
            <div class="card-meta-line" title="${escHtml(metaTip)}">${metaHtml}</div>
          </div>
          <div class="card-price-col">
            <div class="card-price-row">${priceHtml}${vsParBadgeHtml}</div>
            <div class="card-fair-line">${fairFloorHtml}</div>
          </div>
        </div>
        <div class="card-strip">
          <div class="card-kpi">
            <div class="card-kpi-lbl ${sortGrp === 'irr' ? 'is-sorted' : ''}" title="Perpetual DCF Internal Rate of Return (IRR) and spread vs hurdle rate (${_UI_P.r_op} operating, ${_UI_P.r_fin} financials).">Perpetual IRR</div>
            <div class="card-kpi-val">${irrCellHtml}</div>
          </div>
          <div class="card-kpi">
            <div class="card-kpi-lbl ${sortGrp === 'growin' ? 'is-sorted' : ''}" title="${escHtml(growInTip)}">0g grow-in</div>
            <div class="card-kpi-val">${growInCellHtml}</div>
          </div>
          <div class="card-kpi">
            <div class="card-kpi-lbl ${sortGrp === 'growth' ? 'is-sorted' : ''}" title="${escHtml(growthTip)}">Model growth</div>
            <div class="card-kpi-val">${growthCellHtml}</div>
          </div>
          <div class="card-kpi card-kpi-right">
            <div class="card-kpi-lbl ${sortGrp === 'roic' ? 'is-sorted' : ''}" title="${escHtml(roicTip)}">${roicLbl}</div>
            <div class="card-kpi-val">${roicCellHtml}</div>
          </div>
        </div>
      </div>
    `;
  });

  cardsGrid.innerHTML = cardsHtml;
}
