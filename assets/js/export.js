// Export Menu Controller & Multi-Format Filtered Exports
function closeExportMenu() {
  const wrap = document.getElementById('export-menu-wrap');
  const btn = document.getElementById('btn-export');
  const menu = document.getElementById('export-menu');
  if (wrap) wrap.classList.remove('open');
  if (menu) {
    menu.classList.remove('open-up');
    menu.style.left = '';
    menu.style.right = '';
  }
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleExportMenu(e) {
  if (e) e.stopPropagation();
  closeDossierExportMenu();
  const wrap = document.getElementById('export-menu-wrap');
  const btn = document.getElementById('btn-export');
  const menu = document.getElementById('export-menu');
  if (!wrap || (btn && btn.disabled)) return;
  const willOpen = !wrap.classList.contains('open');
  if (menu) {
    menu.classList.remove('open-up');
    menu.style.left = '';
    menu.style.right = '';
  }
  wrap.classList.toggle('open', willOpen);
  if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  if (willOpen && menu && btn && typeof btn.getBoundingClientRect === 'function' && typeof window !== 'undefined') {
    const btnR = btn.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    const vw = window.innerWidth || 0;
    const spaceBelow = vh - btnR.bottom - 12;
    const spaceAbove = btnR.top - 12;
    const menuH = menu.scrollHeight || (typeof menu.getBoundingClientRect === 'function' ? menu.getBoundingClientRect().height : 0);
    if (vh > 0 && menuH > spaceBelow && spaceAbove > spaceBelow) {
      menu.classList.add('open-up');
    }
    if (vw > 0 && typeof menu.getBoundingClientRect === 'function') {
      const mRect = menu.getBoundingClientRect();
      if (mRect.left < 12) {
        menu.style.right = 'auto';
        menu.style.left = '0';
        const shifted = menu.getBoundingClientRect();
        if (shifted.right > vw - 12) {
          menu.style.left = `${Math.max(-btnR.left + 12, vw - 12 - btnR.left - shifted.width)}px`;
        }
      }
    }
  }
}

function closeDossierExportMenu() {
  const wrap = document.getElementById('dossier-export-menu-wrap');
  const btn = document.getElementById('btn-dossier-export');
  const menu = document.getElementById('dossier-export-menu');
  if (wrap) wrap.classList.remove('open');
  if (menu) {
    menu.classList.remove('open-up');
    menu.style.left = '';
    menu.style.right = '';
  }
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleDossierExportMenu(e) {
  if (e) e.stopPropagation();
  closeExportMenu();
  const wrap = document.getElementById('dossier-export-menu-wrap');
  const btn = document.getElementById('btn-dossier-export');
  const menu = document.getElementById('dossier-export-menu');
  if (!wrap || !selectedCompanyId) return;
  const willOpen = !wrap.classList.contains('open');
  if (menu) {
    menu.classList.remove('open-up');
    menu.style.left = '';
    menu.style.right = '';
  }
  wrap.classList.toggle('open', willOpen);
  if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  if (willOpen && menu && btn && typeof btn.getBoundingClientRect === 'function' && typeof window !== 'undefined') {
    const btnR = btn.getBoundingClientRect();
    const vh = window.innerHeight || 0;
    const vw = window.innerWidth || 0;
    const spaceBelow = vh - btnR.bottom - 12;
    const spaceAbove = btnR.top - 12;
    const menuH = menu.scrollHeight || (typeof menu.getBoundingClientRect === 'function' ? menu.getBoundingClientRect().height : 0);
    if (vh > 0 && menuH > spaceBelow && spaceAbove > spaceBelow) {
      menu.classList.add('open-up');
    }
    if (vw > 0 && typeof menu.getBoundingClientRect === 'function') {
      const mRect = menu.getBoundingClientRect();
      if (mRect.left < 12) {
        menu.style.right = 'auto';
        menu.style.left = '0';
        const shifted = menu.getBoundingClientRect();
        if (shifted.right > vw - 12) {
          menu.style.left = `${Math.max(-btnR.left + 12, vw - 12 - btnR.left - shifted.width)}px`;
        }
      }
    }
  }
}

function getSelectedCompany() {
  if (!selectedCompanyId || typeof SCREENER_DATA === 'undefined' || !Array.isArray(SCREENER_DATA.companies)) return null;
  return SCREENER_DATA.companies.find(item => item.id === selectedCompanyId) || null;
}

function buildSingleStockFilename(c, suffix, ext) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const rawTicker = (c && (c.ticker || c.id)) ? String(c.ticker || c.id) : 'company';
  const safeTicker = rawTicker.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'company';
  return suffix
    ? `screener_${safeTicker}_${suffix}_${dateStr}.${ext}`
    : `screener_${safeTicker}_${dateStr}.${ext}`;
}

function csvCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  const s = String(val);
  return '"' + s.replace(/"/g, '""') + '"';
}

function downloadBlob(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildExportFilename(suffix, ext) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const tab = (typeof currentTab === 'string' && currentTab) ? currentTab : 'view';
  const marketKey = (typeof currentMarket === 'string' && currentMarket) ? currentMarket : 'all';
  return suffix
    ? `screener_${tab}_${marketKey}_${suffix}_${dateStr}.${ext}`
    : `screener_${tab}_${marketKey}_${dateStr}.${ext}`;
}

function getActiveFiltersSummary() {
  const getVal = (id, fallback) => {
    if (typeof document === 'undefined') return fallback;
    const el = document.getElementById(id);
    return el && el.value !== undefined ? el.value : fallback;
  };
  const tabKey = typeof currentTab === 'string' ? currentTab : 'qpass';
  const active = {
    tab: tabKey,
    market: typeof currentMarket === 'string' ? currentMarket : 'all',
    search: String(getVal('filter-search', '')).trim(),
    gate_filter: getVal('filter-gate', 'all'),
    valuation_filter: getVal('filter-val', 'all'),
    sort_by: getVal('filter-sort', 'default')
  };
  const pbVal = (typeof tabPlaybookState !== 'undefined' && tabPlaybookState && tabPlaybookState[tabKey]) ? tabPlaybookState[tabKey] : 'all';
  if (pbVal && pbVal !== 'all') active.playbook = pbVal;
  if (typeof currentRatingFilter === 'string' && currentRatingFilter !== 'all') active.rating_filter = currentRatingFilter;
  if (typeof guardFilter === 'string') {
    active.guard_filter = guardFilter;
    active.stable_only = (guardFilter === 'stable' || guardFilter === 'stable_no_downtrend');
    active.no_downtrends = (guardFilter === 'stable_no_downtrend');
  }
  return active;
}

function fmtRatingLabel(c) {
  const r = getEquityRating(c);
  return (!r || r === 'NR') ? 'Unrated' : r;
}

function fmtRatingNotchLabel(c) {
  const r = getEquityRatingNotch(c);
  return (!r || r === 'NR') ? 'Unrated' : r;
}

function fmtG6ChecksSummary(c) {
  const chk = c.g6_checks || {};
  const labels = [
    ['net_debt', 'Net debt'],
    ['int_cov', 'Interest coverage'],
    ['fcf_conv', 'FCF conversion'],
    ['p2p', 'Peak-to-peak earnings']
  ];
  return labels
    .filter(([k]) => chk[k] !== undefined && chk[k] !== null && chk[k] !== '')
    .map(([k, lbl]) => `${lbl}: ${chk[k]}`)
    .join('; ');
}

function fmtForwardRiskFlagsList(c) {
  const flags = Array.isArray(c.forward_risk_flags) ? c.forward_risk_flags : [];
  return flags.map(f => fmtAuditFlag(f)).filter(Boolean);
}

function buildSummaryCsvContent(data) {
  const headers = ['Ticker', 'Company', 'Equity Rating', 'Outlook', 'Return Reliability Tier', 'Balance-Sheet Safety Tier', 'Universe', 'Country', 'Sector', 'Sub-Industry', 'Status', 'Failing Gate', 'Moat Type', '1-3Y Score', 'Price Trend', 'Moat CAP', 'Growth Runway', '0g Grow-In (Y)', 'Moat Buffer (Y)', 'Market-Implied CAP', 'CAP Margin', '1Y Sales Growth', '10Y Sales Growth', '1Y Owner Earnings Growth', '3Y Owner Earnings Growth', '5Y Owner Earnings Growth', '10Y Cost Growth', 'Model Growth', '1Y Buyback', '5Y Buyback Yield', 'Total Shareholder Yield', '1Y ROIC Change', 'Quarterly EPS Beat Rate', '1Y Momentum', 'Per-Share Growth', 'Market-Implied Growth', 'Price', 'Fair Value', 'vs Fair Value', '0g Price', 'vs 0g Price', 'Current P/E', 'Fair P/E', '0g P/E', 'Perpetual IRR', 'Excess Return', 'RONIC', 'Tangible ROIC', 'GAAP ROIC', 'FCF Conversion'];
  const csvRows = [headers.join(',')];

  data.forEach(c => {
    const gExpVal = c.g_exp;
    const capPair = effCapPair(c);
    const row = [
      csvCell(c.ticker || ''),
      csvCell(c.company || ''),
      csvCell(getEquityRating(c)),
      csvCell(getRatingOutlook(c)),
      csvCell(c.rrp_score),
      csvCell(c.ppp_score),
      csvCell(c.universe || ''),
      csvCell(c.country || ''),
      csvCell(c.sector || ''),
      csvCell(c.sub_industry || ''),
      csvCell(c.result || ''),
      csvCell(c.rejected_at || ''),
      csvCell(c.g3a_moat_archetype || ''),
      csvCell(c.score_1_3y),
      csvCell(c.weinstein_stage !== null && c.weinstein_stage !== undefined && STAGE_META[c.weinstein_stage] ? STAGE_META[c.weinstein_stage].label : ''),
      csvCell(capPair && !capPair.isDefault ? capPair.mcap : ''),
      csvCell(capPair && !capPair.isDefault ? capPair.grru : ''),
      csvCell(c.payback_yrs),
      csvCell(c.payback_buffer),
      csvCell(c.cap_implied),
      csvCell(c.cap_gap),
      csvCell(c.sales_1y),
      csvCell(c.sales_cagr),
      csvCell(c.oe_1y),
      csvCell(c.oe_3y),
      csvCell(c.oe_5y),
      csvCell(c.opcost_cagr),
      csvCell(c.g_org_exp),
      csvCell(c.buyback_1y),
      csvCell(c.buyback_yield),
      csvCell(c.shareholder_yield),
      csvCell(c.roic_1y_chg),
      csvCell(c.q_eps_beat_rate),
      csvCell(c.mom_12_1),
      csvCell(gExpVal),
      csvCell(c.g_market),
      csvCell(c.price),
      csvCell(c.par_val),
      csvCell(c.vs_par),
      csvCell(c.term_val),
      csvCell(c.vs_term),
      csvCell(c.cur_mult),
      csvCell(c.par_mult),
      csvCell(c.term_mult),
      csvCell(c.implied_return),
      csvCell(c.excess_return),
      csvCell(c.roic_used),
      csvCell(c.roic_operating),
      csvCell(c.roic_median),
      csvCell(c.fcf_conv)
    ];
    csvRows.push(row.join(','));
  });

  return csvRows.join(String.fromCharCode(10));
}

function buildDetailedCsvContent(data) {
  const headers = [
    // Identity & screening status
    'Ticker', 'Company', 'Universe', 'Country', 'Sector', 'Sub-industry', 'Currency', 'Market cap (M)',
    'Status', 'Failing gate', 'Review gate', 'Failed gates', 'Valuation status',
    // Rating & quality profile
    'Equity rating', 'Equity rating notch', 'Outlook', 'Rating anchor', 'Rating modifiers',
    'Multiple defense tier', 'Multiple defense label', 'Coupon reliability tier', 'Coupon reliability label',
    'Quality grade', 'Prime grade', 'Compounding profile', 'Review cadence (months)',
    'Forward risk flags', 'Suggested size',
    // Valuation & return metrics
    'Price', 'Fair value', 'vs Fair value', '0g price', 'vs 0g price',
    'Current P/E', 'Fair P/E', '0g P/E', '5Y P/E low', '5Y P/E high',
    'Perpetual IRR', 'Excess return', 'Hurdle rate', 'Dividend yield', 'Book value per share',
    'Market-implied growth', 'Per-share growth', 'Model growth', 'Starting organic growth', 'Starting per-share growth',
    'Moat CAP (Y)', 'Growth runway (Y)', 'Market-implied CAP (Y)', 'CAP margin (Y)',
    '0g grow-in (Y)', 'Moat buffer (Y)', 'Reinvestment efficiency', 'M&A reinvestment share', 'M&A alpha',
    'Balance-sheet financial', 'Holding company', 'Book-value anchored',
    // TTM financials & balance sheet
    'TTM sales (M)', 'TTM EBIT (M)', 'TTM net income (M)', 'TTM CapEx (M)', 'TTM D&A (M)', 'TTM dividends (M)',
    'Long-term debt (M)', 'Cash (M)', 'Interest expense (M)', 'Shareholders equity (M)', 'Owner earnings add-back (M)',
    'Current owner EPS', 'Current owner EPS FY', 'Peak owner EPS', 'Peak owner EPS FY', 'Active owner EPS',
    'Net debt / owner earnings (Y)', 'Interest coverage (x)', 'Financial check flags', 'Financial check details',
    // Capital returns, growth & momentum
    'RONIC', 'RONIC basis', 'Tangible ROIC', 'GAAP ROIC', 'R&D-adjusted ROIC', 'R&D intensity', '5Y median ROE',
    'FCF conversion', '2Y OCF / Net income', 'Retention rate', 'Incremental ROIC',
    '1Y sales growth', '3Y sales growth', '5Y sales growth', '10Y sales growth',
    '1Y owner earnings growth', '3Y owner earnings growth', '5Y owner earnings growth', '10Y owner earnings growth',
    '10Y operating cost growth', '1Y buyback yield', '5Y buyback yield', 'Total shareholder yield',
    '1Y ROIC change', 'ROIC trend', 'Quarterly EPS beat rate', 'Quarterly EBIT YoY',
    '1Y momentum', 'Price trend', '1-3Y score',
    // Qualitative gates, moat & competitive forces
    'Gate 1 (Understandable)', 'Gate 2 (Essential)', 'Gate 2 reason',
    'Moat type', 'Gate 3b (Pricing power)',
    'Moat: Toll booth and switching costs', 'Moat: Infrastructure and intangibles',
    'Moat: Scale economies shared', 'Moat: R&D leadership',
    'CAP tier', 'CAP baseline (Y)', 'CAP deductions (Y)', 'Fatal competitive threat',
    'Force: New entrants', 'Force: Competitive rivalry', 'Force: Customer power',
    'Force: Supplier power', 'Force: Substitution',
    'Growth runway score', 'Gate 5 (Management)', 'Gate 6 (Cash and balance sheet)',
    // Full research narratives
    'Moat note', 'Competitive forces note', 'Growth runway note',
    'Research note', 'Evidence', 'Financial data note'
  ];

  const csvRows = [headers.map(h => csvCell(h)).join(',')];

  data.forEach(c => {
    const capPair = effCapPair(c);
    const ms = c.g3_moat_scores || {};
    const fs = c.g4_force_scores || {};
    const mods = Array.isArray(c.rating_modifiers) ? c.rating_modifiers.join('; ') : '';
    const failedGates = Array.isArray(c.failed_gates) ? c.failed_gates.join('; ') : '';
    const riskFlags = fmtForwardRiskFlagsList(c).join('; ');
    const convSize = typeof getConvictionSizing === 'function' ? getConvictionSizing(c) : null;
    const convSizeLabel = convSize ? `${convSize.label} (${convSize.range})` : '';
    const stageLabel = (c.weinstein_stage !== null && c.weinstein_stage !== undefined && STAGE_META[c.weinstein_stage])
      ? STAGE_META[c.weinstein_stage].label : '';
    const ronicBasis = RONIC_SOURCE_LABELS[c.roic_source] || c.roic_source || '';

    const row = [
      c.ticker || '', c.company || '', c.universe || '', c.country || '', c.sector || '', c.sub_industry || '',
      c.quote_currency || '', c.market_cap_m,
      c.result || '', c.rejected_at || '', c.review_at || '', failedGates, c.val_status || '',
      fmtRatingLabel(c), fmtRatingNotchLabel(c), getRatingOutlook(c), c.rating_anchor_notch || '', mods,
      c.rrp_score, c.rrp_label || '', c.ppp_score, c.ppp_label || '',
      Boolean(c.passes_quality_grade), Boolean(c.passes_prime_grade),
      c.compounding_archetype_label || '', c.review_ttl_months,
      riskFlags, convSizeLabel,
      c.price, c.par_val, c.vs_par, c.term_val, c.vs_term,
      c.cur_mult, c.par_mult, c.term_mult, c.mult_low_5y, c.mult_high_5y,
      c.implied_return, c.excess_return, c.disc_rate, c.dy, c.bvps,
      c.g_market, c.g_exp, c.g_org_exp, c.g_org_start, c.g_start,
      capPair && !capPair.isDefault ? capPair.mcap : '',
      capPair && !capPair.isDefault ? capPair.grru : '',
      c.cap_implied, c.cap_gap,
      c.payback_yrs, c.payback_buffer, c.reinv_eff, c.ma_reinvest, c.ma_alpha,
      Boolean(c.bs_fin), Boolean(c.mtm_holdco), Boolean(c.nav_anchor),
      c.sales_ttm_m, c.ebit_ttm_m, c.ni_ttm_m, c.capex_ttm_m, c.da_ttm_m, c.dividends_ttm_m,
      c.lt_debt_m, c.cash_m, c.interest_m, c.equity_m, c.owner_add_m,
      c.cur_oe_eps, c.cur_oe_year || '', c.peak_oe_eps, c.peak_oe_year || '', c.peak_eps,
      c.g6_netdebt_yrs, c.g6_intcov, c.g6_flags, fmtG6ChecksSummary(c),
      c.roic_used, ronicBasis, c.roic_operating, c.roic_median, c.roic_rd_adj, c.rd_intensity, c.roe_median,
      c.fcf_conv, c.ocf_ni_2y, c.retention_rate, c.roiic,
      c.sales_1y, c.sales_3y, c.sales_5y, c.sales_cagr,
      c.oe_1y, c.oe_3y, c.oe_5y, c.cagr_oe_eps,
      c.opcost_cagr, c.buyback_1y, c.buyback_yield, c.shareholder_yield,
      c.roic_1y_chg, c.roic_trend || '', c.q_eps_beat_rate, c.q_ebit_yoy,
      c.mom_12_1, stageLabel, c.score_1_3y,
      c.g1 || '', c.g2 || '', c.g2_reason || '',
      c.g3a_moat_archetype || '', c.g3b_pricing || '',
      ms['3_tb'], ms['3_ia'], ms['3_se'], ms['3_rd'],
      c.cap_tier_label || '', c.cap_init, c.cap_haircut, Boolean(c.cap_fatal),
      fs['4_ent'], fs['4_riv'], fs['4_buy'], fs['4_sup'], fs['4_sub'],
      c.rw, c.g5_mgmt, c.g6_cash || '',
      c.g3m_moat_note || '', c.g4n_note || '', c.rwn || '',
      c.note || '', c.evidence || '', c.fin_note || ''
    ];
    csvRows.push(row.map(v => csvCell(v)).join(','));
  });

  return String.fromCharCode(65279) + csvRows.join(String.fromCharCode(10));
}

function buildFullDossierJsonObject(data, opts) {
  const options = opts || {};
  const scope = options.scope || 'filtered_view';
  const meta = typeof SCREENER_DATA !== 'undefined' ? SCREENER_DATA : {};
  const exportMeta = {
    export_scope: scope,
    screener_version: meta.version || '',
    generated_at: meta.generated_at || '',
    price_updated_at: meta.price_updated_at || '',
    exported_at: new Date().toISOString(),
    company_count: data.length,
    field_guide: {
      hurdle_rates: '7.50% for operating and fee businesses; 9.25% for balance-sheet financials.',
      rating_scale: 'AAA, AA, A, BBB (investment grade) down to BB, B, CCC (below investment grade), or Unrated. Passing all 5 quality gates (Understandability, Essentiality, Pricing power, Stewardship, Financial strength) governs investment-grade watch-list eligibility 1-to-1; notches derive from Business risk profile (1-6) x Financial risk profile (1-6) plus bounded stewardship and gate ceilings.',
      valuation_basis: 'Three-phase DCF using Active Owner Earnings per share. Organic growth and RONIC hold steady across the first 20% of their respective horizons (1 to 6 years) before fading linearly to terminal steady state; 0g price is the zero real growth floor (3.0% perpetual inflation growth). Perpetual IRR is the perpetual DCF internal rate of return at today share price; excess return is perpetual IRR minus hurdle rate.',
      moat_and_forces_scale: 'Moat sub-factors scored 0 (none), 1 (moderate), or 2 (strong). Competitive forces scored 0 (benign), 1 (moderate pressure), or 2 (major threat, auto-reject at Gate 4).',
      units: 'All growth rates, yields, returns, and margins are decimals (e.g. 0.085 = 8.5%). Monetary totals ending in _m are in millions of quote currency. Durations ending in _years are in years.'
    }
  };
  if (scope !== 'single_company') {
    exportMeta.active_filters = getActiveFiltersSummary();
  }
  return {
    export_metadata: exportMeta,
    companies: data.map(c => {
      const capPair = effCapPair(c);
      const ms = c.g3_moat_scores || {};
      const fs = c.g4_force_scores || {};
      const stageLabel = (c.weinstein_stage !== null && c.weinstein_stage !== undefined && STAGE_META[c.weinstein_stage])
        ? STAGE_META[c.weinstein_stage].label : null;
      const moatScores = {};
      MOAT_SCORE_META.forEach(m => {
        if (ms[m.key] !== undefined && ms[m.key] !== null) moatScores[m.full] = ms[m.key];
      });
      const forceScores = {};
      FORCE_SCORE_META.forEach(f => {
        if (fs[f.key] !== undefined && fs[f.key] !== null) forceScores[f.full] = fs[f.key];
      });
      const vlSteps = (c.vl && Array.isArray(c.vl.steps)) ? c.vl.steps : [];
      const vlRoic = (c.vl && c.vl.roic) ? {
        median: c.vl.roic.med,
        trend: c.vl.roic.trend,
        basis: c.vl.roic.lbl || null
      } : null;

      return {
        identity: {
          id: c.id,
          ticker: c.ticker,
          company: c.company,
          universe: c.universe,
          country: c.country,
          sector: c.sector,
          sub_industry: c.sub_industry,
          quote_currency: c.quote_currency,
          market_cap_m: c.market_cap_m
        },
        screening_and_rating: {
          status: c.result,
          rejected_at: c.rejected_at || null,
          review_at: c.review_at || null,
          failed_gates: c.failed_gates || [],
          equity_rating: fmtRatingLabel(c),
          equity_rating_notch: fmtRatingNotchLabel(c),
          outlook: getRatingOutlook(c),
          rating_anchor_notch: c.rating_anchor_notch || null,
          rating_modifiers: c.rating_modifiers || [],
          multiple_defense_tier: c.rrp_score,
          multiple_defense_label: c.rrp_label || null,
          coupon_reliability_tier: c.ppp_score,
          coupon_reliability_label: c.ppp_label || null,
          quality_gates: c.quality_gates || (c.q_audit && c.q_audit.gates) || [],
          passes_quality_grade: Boolean(c.passes_quality_grade),
          passes_prime_grade: Boolean(c.passes_prime_grade),
          compounding_profile: c.compounding_archetype_label || null,
          review_cadence_months: c.review_ttl_months,
          forward_risk_flags: fmtForwardRiskFlagsList(c)
        },
        valuation: {
          status: c.val_status,
          price: c.price,
          fair_value: c.par_val,
          vs_fair_value: c.vs_par,
          zero_g_price: c.term_val,
          vs_zero_g_price: c.vs_term,
          current_pe: c.cur_mult,
          fair_pe: c.par_mult,
          zero_g_pe: c.term_mult,
          pe_5y_low: c.mult_low_5y,
          pe_5y_high: c.mult_high_5y,
          implied_return: c.implied_return,
          excess_return: c.excess_return,
          hurdle_rate: c.disc_rate,
          dividend_yield: c.dy,
          book_value_per_share: c.bvps,
          market_implied_growth: c.g_market,
          per_share_growth: c.g_exp,
          model_organic_growth: c.g_org_exp,
          starting_organic_growth: c.g_org_start,
          moat_cap_years: capPair && !capPair.isDefault ? capPair.mcap : null,
          growth_runway_years: capPair && !capPair.isDefault ? capPair.grru : null,
          market_implied_cap_years: c.cap_implied,
          cap_margin_years: c.cap_gap,
          zero_g_growin_years: c.payback_yrs,
          moat_buffer_years: c.payback_buffer,
          reinvestment_efficiency: c.reinv_eff,
          ma_reinvestment_share: c.ma_reinvest,
          ma_alpha: c.ma_alpha,
          is_balance_sheet_financial: Boolean(c.bs_fin),
          is_holding_company: Boolean(c.mtm_holdco),
          is_book_value_anchored: Boolean(c.nav_anchor)
        },
        financials_ttm: {
          sales_m: c.sales_ttm_m,
          ebit_m: c.ebit_ttm_m,
          net_income_m: c.ni_ttm_m,
          capex_m: c.capex_ttm_m,
          da_m: c.da_ttm_m,
          dividends_m: c.dividends_ttm_m,
          long_term_debt_m: c.lt_debt_m,
          cash_m: c.cash_m,
          interest_expense_m: c.interest_m,
          equity_m: c.equity_m,
          owner_earnings_add_back_m: c.owner_add_m,
          current_owner_eps: c.cur_oe_eps,
          current_owner_eps_fy: c.cur_oe_year || null,
          peak_owner_eps: c.peak_oe_eps,
          peak_owner_eps_fy: c.peak_oe_year || null,
          active_owner_eps: c.peak_eps,
          net_debt_to_owner_earnings_years: c.g6_netdebt_yrs,
          interest_coverage_x: c.g6_intcov,
          gate_6_check_flags: c.g6_flags,
          gate_6_checks: c.g6_checks || null,
          financial_data_note: c.fin_note || null
        },
        growth_and_returns: {
          ronic: c.roic_used,
          ronic_basis: RONIC_SOURCE_LABELS[c.roic_source] || c.roic_source || null,
          tangible_roic: c.roic_operating,
          gaap_roic: c.roic_median,
          rd_adjusted_roic: c.roic_rd_adj,
          rd_intensity: c.rd_intensity,
          roe_5y_median: c.roe_median,
          fcf_conversion: c.fcf_conv,
          ocf_to_ni_2y: c.ocf_ni_2y,
          retention_rate: c.retention_rate,
          incremental_roic: c.roiic,
          sales_growth_1y: c.sales_1y,
          sales_growth_3y: c.sales_3y,
          sales_growth_5y: c.sales_5y,
          sales_growth_10y: c.sales_cagr,
          owner_earnings_growth_1y: c.oe_1y,
          owner_earnings_growth_3y: c.oe_3y,
          owner_earnings_growth_5y: c.oe_5y,
          owner_earnings_growth_10y: c.cagr_oe_eps,
          operating_cost_growth_10y: c.opcost_cagr,
          buyback_yield_1y: c.buyback_1y,
          buyback_yield_5y: c.buyback_yield,
          total_shareholder_yield: c.shareholder_yield,
          roic_1y_change: c.roic_1y_chg,
          roic_trend: c.roic_trend || null,
          quarterly_eps_beat_rate: c.q_eps_beat_rate,
          quarterly_ebit_yoy: c.q_ebit_yoy,
          momentum_1y: c.mom_12_1,
          price_trend: stageLabel,
          score_1_3y: c.score_1_3y
        },
        qualitative_assessment: {
          binding_constraint: c.binding_constraint_label || null,
          pricing_regime: c.pricing_regime_label || null,
          stewardship: c.stewardship_label || null,
          execution: c.exec_label || null,
          moat_type: c.g3a_moat_archetype || null,
          moat_scores: moatScores,
          moat_note: c.g3m_moat_note || null,
          cap_tier: c.cap_tier_label || null,
          cap_baseline_years: c.cap_init,
          cap_deduction_years: c.cap_haircut,
          fatal_competitive_threat: Boolean(c.cap_fatal),
          competitive_forces_scores: forceScores,
          competitive_forces_note: c.g4n_note || null,
          growth_runway_note: c.rwn || null,
          monitoring_trigger: (c.qual && c.qual.kpi_trigger) || null,
          operating_segments: (c.qual && c.qual.segments) || [],
          five_pillars: (c.qual && c.qual.pillars) || [],
          research_note: c.note || null,
          evidence: c.evidence || null
        },
        audit_ledgers: {
          quality_and_rating: c.q_audit || null,
          moat_cap_and_runway: c.c_audit || null,
          ronic: c.r_audit || null,
          model_growth: c.g_audit || null
        },
        historical_series: {
          roic_summary: vlRoic,
          valuation_steps: vlSteps
        }
      };
    })
  };
}

function buildFullDossierMarkdownContent(data, opts) {
  const options = opts || {};
  const isSingle = Boolean(options.singleCompany) && data.length === 1;
  const NL = String.fromCharCode(10);
  const PIPE = String.fromCharCode(124);
  const meta = typeof SCREENER_DATA !== 'undefined' ? SCREENER_DATA : {};
  const filters = getActiveFiltersSummary();
  const fmtP = (v) => (v === null || v === undefined || !Number.isFinite(Number(v))) ? '-' : (Number(v) * 100).toFixed(1) + '%';
  const fmtN = (v, d) => (v === null || v === undefined || !Number.isFinite(Number(v))) ? '-' : Number(v).toFixed(d === undefined ? 1 : d);
  const fmtX = (v) => (v === null || v === undefined || !Number.isFinite(Number(v))) ? '-' : Number(v).toFixed(1) + 'x';
  const fmtM = (v, ccy) => (v === null || v === undefined || !Number.isFinite(Number(v))) ? '-' : `${ccy ? ccy + ' ' : ''}${Math.round(Number(v)).toLocaleString('en-US')}M`;
  const safeMd = (s) => String(s || '').replace(new RegExp(String.fromCharCode(13) + '?' + String.fromCharCode(10), 'g'), ' ').replace(new RegExp('\\' + PIPE, 'g'), '/').trim();

  const titleLine = isSingle
    ? `# ${data[0].ticker || data[0].id} - ${data[0].company || ''} full dossier`
    : `# Screener full dossier (${data.length} companies)`;

  const lines = [
    titleLine,
    '',
    `- Screener version: ${meta.version || '-'}`,
    `- Prices updated: ${meta.price_updated_at || '-'}`,
    `- Exported at: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`
  ];

  if (!isSingle) {
    lines.push(`- Active view: Tab = ${filters.tab}, Market = ${filters.market}${filters.search ? ', Search = ' + filters.search : ''}${filters.gate_filter !== 'all' ? ', Gate = ' + filters.gate_filter : ''}${filters.valuation_filter !== 'all' ? ', Valuation = ' + filters.valuation_filter : ''}`);
    lines.push('');
    lines.push('## Comparison summary');
    lines.push('');

    const tblCols = ['Ticker', 'Company', 'Rating', 'Price', 'Fair value', 'vs Fair', '0g price', 'Perpetual IRR', 'Excess return', 'Model growth', 'RONIC', 'CAP / Runway', '0g grow-in'];
    lines.push(PIPE + ' ' + tblCols.join(' ' + PIPE + ' ') + ' ' + PIPE);
    lines.push(PIPE + ' ' + tblCols.map(() => '---').join(' ' + PIPE + ' ') + ' ' + PIPE);

    data.forEach(c => {
      const capPair = effCapPair(c);
      const capStr = (capPair && !capPair.isDefault) ? `${capPair.mcap}y / ${capPair.grru}y` : '-';
      const ccy = c.quote_currency || '';
      const row = [
        safeMd(c.ticker),
        safeMd(c.company),
        `${fmtRatingNotchLabel(c)} (${getRatingOutlook(c)})`,
        c.price !== null && c.price !== undefined ? `${ccy} ${fmtN(c.price, 2)}` : '-',
        c.par_val !== null && c.par_val !== undefined ? `${ccy} ${fmtN(c.par_val, 2)}` : '-',
        fmtP(c.vs_par),
        c.term_val !== null && c.term_val !== undefined ? `${ccy} ${fmtN(c.term_val, 2)}` : '-',
        fmtP(c.implied_return),
        fmtP(c.excess_return),
        fmtP(c.g_org_exp),
        fmtP(c.roic_used),
        capStr,
        c.payback_yrs !== null && c.payback_yrs !== undefined ? `${fmtN(c.payback_yrs, 1)}y` : '-'
      ];
      lines.push(PIPE + ' ' + row.join(' ' + PIPE + ' ') + ' ' + PIPE);
    });
  }

  data.forEach(c => {
    const capPair = effCapPair(c);
    const ccy = c.quote_currency || '';
    const ms = c.g3_moat_scores || {};
    const fs = c.g4_force_scores || {};
    const riskFlags = fmtForwardRiskFlagsList(c);
    const stageLabel = (c.weinstein_stage !== null && c.weinstein_stage !== undefined && STAGE_META[c.weinstein_stage])
      ? STAGE_META[c.weinstein_stage].label : '-';

    lines.push('');
    lines.push(`## ${c.ticker || c.id} - ${c.company || ''}`);
    lines.push('');
    lines.push(`**Profile:** ${c.sector || '-'} / ${c.sub_industry || '-'} (${c.country || '-'}, ${c.universe || '-'}) - Market cap: ${fmtM(c.market_cap_m, ccy)} - Status: ${c.result || '-'}${c.rejected_at ? ' (Failed: ' + c.rejected_at + ')' : ''}`);
    lines.push(`**Rating:** ${fmtRatingNotchLabel(c)} (${getRatingOutlook(c)}) - Multiple defense tier: ${c.rrp_score ?? '-'} (${c.rrp_label || '-'}) - Coupon reliability tier: ${c.ppp_score ?? '-'} (${c.ppp_label || '-'}) - Profile: ${c.compounding_archetype_label || '-'}`);
    if (Array.isArray(c.rating_modifiers) && c.rating_modifiers.length) {
      lines.push(`**Rating modifiers:** ${c.rating_modifiers.join('; ')}`);
    }
    if (riskFlags.length) {
      lines.push(`**Forward risk flags:** ${riskFlags.join('; ')}`);
    }

    lines.push('');
    lines.push('### Valuation and returns');
    lines.push(`- Price: ${ccy} ${fmtN(c.price, 2)} - Fair value: ${ccy} ${fmtN(c.par_val, 2)} (${fmtP(c.vs_par)}) - 0g price: ${ccy} ${fmtN(c.term_val, 2)} (${fmtP(c.vs_term)})`);
    lines.push(`- P/E multiples: Current ${fmtX(c.cur_mult)} - Fair ${fmtX(c.par_mult)} - 0g ${fmtX(c.term_mult)} (5Y range: ${fmtX(c.mult_low_5y)} to ${fmtX(c.mult_high_5y)})`);
    lines.push(`- Perpetual IRR: ${fmtP(c.implied_return)} - Hurdle ${fmtP(c.disc_rate)} - Excess return ${fmtP(c.excess_return)} - Dividend yield ${fmtP(c.dy)}`);
    lines.push(`- Growth rates: Model organic ${fmtP(c.g_org_exp)} - Per-share ${fmtP(c.g_exp)} - Market-implied ${fmtP(c.g_market)} - 1Y/3Y/5Y/10Y sales: ${fmtP(c.sales_1y)} / ${fmtP(c.sales_3y)} / ${fmtP(c.sales_5y)} / ${fmtP(c.sales_cagr)}`);
    lines.push(`- Owner earnings growth (1Y/3Y/5Y/10Y): ${fmtP(c.oe_1y)} / ${fmtP(c.oe_3y)} / ${fmtP(c.oe_5y)} / ${fmtP(c.cagr_oe_eps)} - Total shareholder yield: ${fmtP(c.shareholder_yield)}`);
    lines.push(`- Capital returns: RONIC ${fmtP(c.roic_used)} (${RONIC_SOURCE_LABELS[c.roic_source] || c.roic_source || '-'}) - Tangible ROIC ${fmtP(c.roic_operating)} - GAAP ROIC ${fmtP(c.roic_median)} - 5Y ROE ${fmtP(c.roe_median)} - FCF conversion ${fmtP(c.fcf_conv)}`);
    lines.push(`- Moat duration and margin: Moat CAP ${capPair && !capPair.isDefault ? capPair.mcap + 'y' : '-'} - Growth runway ${capPair && !capPair.isDefault ? capPair.grru + 'y' : '-'} - Market-implied CAP ${c.cap_implied !== null && c.cap_implied !== undefined ? fmtN(c.cap_implied, 1) + 'y' : '-'} - 0g grow-in ${c.payback_yrs !== null && c.payback_yrs !== undefined ? fmtN(c.payback_yrs, 1) + 'y' : '-'} - Moat buffer ${c.payback_buffer !== null && c.payback_buffer !== undefined ? fmtN(c.payback_buffer, 1) + 'y' : '-'}`);
    lines.push(`- Market signals: Price trend ${stageLabel} - 1Y momentum ${fmtP(c.mom_12_1)} - Quarterly EPS beat rate ${fmtP(c.q_eps_beat_rate)} - 1Y ROIC change ${fmtP(c.roic_1y_chg)}`);

    lines.push('');
    lines.push('### Financials (TTM)');
    lines.push(`- Sales: ${fmtM(c.sales_ttm_m, ccy)} - EBIT: ${fmtM(c.ebit_ttm_m, ccy)} - Net income: ${fmtM(c.ni_ttm_m, ccy)} - Owner earnings add-back: ${fmtM(c.owner_add_m, ccy)}`);
    lines.push(`- CapEx: ${fmtM(c.capex_ttm_m, ccy)} - D&A: ${fmtM(c.da_ttm_m, ccy)} - Dividends: ${fmtM(c.dividends_ttm_m, ccy)}`);
    lines.push(`- Balance sheet: Cash ${fmtM(c.cash_m, ccy)} - Long-term debt ${fmtM(c.lt_debt_m, ccy)} - Equity ${fmtM(c.equity_m, ccy)} - Net debt / owner earnings: ${fmtN(c.g6_netdebt_yrs, 1)}y - Interest coverage: ${fmtX(c.g6_intcov)}`);
    lines.push(`- Owner EPS: Current ${ccy} ${fmtN(c.cur_oe_eps, 2)} (FY ${c.cur_oe_year || '-'}) - Peak ${ccy} ${fmtN(c.peak_oe_eps, 2)} (FY ${c.peak_oe_year || '-'}) - Active ${ccy} ${fmtN(c.peak_eps, 2)}`);

    lines.push('');
    lines.push('### Qualitative review and operating segments');
    lines.push(`- Primary limit: ${c.binding_constraint_label || c.result || '-'} - Pricing regime: ${c.pricing_regime_label || '-'} - Stewardship: ${c.stewardship_label || '-'} - Execution: ${c.exec_label || '-'}`);
    lines.push(`- Moat type: ${c.g3a_moat_archetype || '-'} - CAP tier: ${c.cap_tier_label || '-'}`);
    const mParts = MOAT_SCORE_META.filter(m => ms[m.key] !== undefined && ms[m.key] !== null).map(m => `${m.short}: ${ms[m.key]}/2`);
    if (mParts.length) lines.push(`- Moat scores: ${mParts.join(', ')}`);
    const fParts = FORCE_SCORE_META.filter(f => fs[f.key] !== undefined && fs[f.key] !== null).map(f => `${f.short}: ${fs[f.key]}/2`);
    if (fParts.length) lines.push(`- Competitive forces: ${fParts.join(', ')}`);
    const g6Str = fmtG6ChecksSummary(c);
    if (g6Str) lines.push(`- Financial checks: ${g6Str}`);
    if (c.qual && c.qual.kpi_trigger) lines.push(`- Monitoring trigger: ${safeMd(c.qual.kpi_trigger)}`);
    if (c.qual && Array.isArray(c.qual.segments) && c.qual.segments.length) {
      const sList = c.qual.segments.map(sg => `${sg.name} (${sg.rev != null ? Math.round(sg.rev) + '% rev' : '-'}, ${sg.ebit != null ? Math.round(sg.ebit) + '% EBIT' : '-'})`).join('; ');
      lines.push(`- Operating segments: ${safeMd(sList)}`);
    }
    if (c.g3m_moat_note) lines.push(`- Moat note: ${safeMd(c.g3m_moat_note)}`);
    if (c.g4n_note) lines.push(`- Industry and outlook note: ${safeMd(c.g4n_note)}`);
    if (c.note) lines.push(`- Business profile: ${safeMd(c.note)}`);
    if (c.evidence) lines.push(`- Execution and stewardship: ${safeMd(c.evidence)}`);
    if (c.fin_note) lines.push(`- Financial data note: ${safeMd(c.fin_note)}`);

    const vlSteps = (c.vl && Array.isArray(c.vl.steps)) ? c.vl.steps : [];
    if (vlSteps.length) {
      lines.push('');
      lines.push('### Historical valuation checkpoints');
      const hCols = ['Period', 'Date', 'Active EPS', 'Fair value', '0g price', 'Model growth', 'RONIC'];
      lines.push(PIPE + ' ' + hCols.join(' ' + PIPE + ' ') + ' ' + PIPE);
      lines.push(PIPE + ' ' + hCols.map(() => '---').join(' ' + PIPE + ' ') + ' ' + PIPE);
      vlSteps.forEach(st => {
        const hRow = [
          safeMd(st.p || ''),
          safeMd(st.d || ''),
          fmtN(st.eps, 2),
          fmtN(st.fv, 2),
          fmtN(st.g0, 2),
          fmtP(st.g),
          fmtP(st.roic)
        ];
        lines.push(PIPE + ' ' + hRow.join(' ' + PIPE + ' ') + ' ' + PIPE);
      });
    }
  });

  return lines.join(NL);
}

// Export Table as Summary CSV (50 columns — synchronous, index fields only)
function exportCurrentView() {
  closeExportMenu();
  const data = sortData(getFilteredData());
  if (!data.length) return;
  downloadBlob(buildSummaryCsvContent(data), 'text/csv;charset=utf-8;', buildExportFilename('', 'csv'));
}

async function _withExportHydration(btnId, companies, buildAndDownload) {
  const btn = document.getElementById(btnId);
  const origHtml = btn ? btn.innerHTML : null;
  const needsFetch = Array.isArray(companies) && companies.some(c => c && !c._hydrated && c._s);
  if (btn && needsFetch) {
    btn.disabled = true;
    btn.textContent = 'Preparing export...';
  }
  try {
    if (needsFetch && typeof ensureCompanyDetails === 'function') {
      await ensureCompanyDetails(companies);
    }
    buildAndDownload();
  } catch (err) {
    if (typeof console !== 'undefined' && console.error) console.error('Export hydration failed:', err);
  } finally {
    if (btn && needsFetch) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }
}

// Export Full Detail CSV (Excel-ready with UTF-8 BOM)
async function exportDetailedCsv() {
  closeExportMenu();
  const data = sortData(getFilteredData());
  if (!data.length) return;
  await _withExportHydration('btn-export', data, () => {
    downloadBlob(buildDetailedCsvContent(data), 'text/csv;charset=utf-8;', buildExportFilename('detail', 'csv'));
  });
}

// Export Full Dossier JSON (structured for Gemini and deep analysis)
async function exportFullDossierJson() {
  closeExportMenu();
  const data = sortData(getFilteredData());
  if (!data.length) return;
  await _withExportHydration('btn-export', data, () => {
    const payload = buildFullDossierJsonObject(data);
    downloadBlob(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;', buildExportFilename('full_dossier', 'json'));
  });
}

// Export Full Dossier Markdown (readable research brief)
async function exportFullDossierMarkdown() {
  closeExportMenu();
  const data = sortData(getFilteredData());
  if (!data.length) return;
  await _withExportHydration('btn-export', data, () => {
    downloadBlob(buildFullDossierMarkdownContent(data), 'text/markdown;charset=utf-8;', buildExportFilename('full_dossier', 'md'));
  });
}

// Export Single Company from Dossier Drawer
async function exportSelectedCompany(format) {
  closeDossierExportMenu();
  const c = getSelectedCompany();
  if (!c) return;
  await _withExportHydration('btn-dossier-export', [c], () => {
    if (format === 'csv') {
      downloadBlob(buildDetailedCsvContent([c]), 'text/csv;charset=utf-8;', buildSingleStockFilename(c, 'detail', 'csv'));
    } else if (format === 'json') {
      const payload = buildFullDossierJsonObject([c], { scope: 'single_company' });
      downloadBlob(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;', buildSingleStockFilename(c, 'full_dossier', 'json'));
    } else if (format === 'md') {
      downloadBlob(buildFullDossierMarkdownContent([c], { singleCompany: true }), 'text/markdown;charset=utf-8;', buildSingleStockFilename(c, 'full_dossier', 'md'));
    }
  });
}
