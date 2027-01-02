// Slide-Out Dossier Drawer Logic
let lastDrawerTriggerEl = null;
let drawerSavedScrollY = 0;
let drawerStepped = false;

function getDrawerNavList() {
  if (currentTab === 'methodology' || currentTab === 'sp500') return [];
  return sortData(getFilteredData());
}

function updateDrawerStepper(id) {
  const wrap = document.getElementById('drawer-stepper');
  const posEl = document.getElementById('drawer-step-pos');
  const prevBtn = document.getElementById('drawer-prev-btn');
  const nextBtn = document.getElementById('drawer-next-btn');
  if (!wrap || !posEl) return;
  const list = getDrawerNavList();
  const idx = list.findIndex(item => item.id === id);
  if (!list.length || idx === -1) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'inline-flex';
  posEl.textContent = `${idx + 1} / ${list.length}`;
  const single = list.length <= 1;
  if (prevBtn) prevBtn.disabled = single;
  if (nextBtn) nextBtn.disabled = single;
}

function stepDrawerCompany(delta) {
  const list = getDrawerNavList();
  if (list.length <= 1 || !selectedCompanyId) return;
  const idx = list.findIndex(item => item.id === selectedCompanyId);
  if (idx === -1) return;
  const nextIdx = (idx + delta + list.length) % list.length;
  const nextItem = list[nextIdx];
  if (!nextItem) return;
  drawerStepped = true;
  openDrawer(nextItem.id);
}

function openDrawer(id) {
  closeDossierExportMenu();
  if (typeof _vlActiveDismiss === 'function') {
    _vlActiveDismiss();
    _vlActiveDismiss = null;
  }
  const drawerEl = document.getElementById('dossier-drawer');
  const wasOpen = Boolean(drawerEl && drawerEl.classList.contains('open'));
  const activeEl = document.activeElement;
  if (!wasOpen) {
    drawerSavedScrollY = (typeof window !== 'undefined') ? (window.scrollY || window.pageYOffset || 0) : 0;
    drawerStepped = false;
  }

  selectedCompanyId = id;
  const c = (typeof getCompanyById === 'function') ? getCompanyById(id) : SCREENER_DATA.companies.find(item => item.id === id);
  if (!c) return;
  updateDrawerStepper(id);

  // Update selected row style in table
  document.querySelectorAll('tbody tr').forEach(tr => {
    tr.classList.remove('selected');
  });
  const selectedRow = document.querySelector(`tbody tr[data-id="${id}"]`);
  if (selectedRow) selectedRow.classList.add('selected');

  // Update selected card style in cards view
  document.querySelectorAll('.company-card').forEach(card => {
    card.classList.remove('selected');
  });
  const selectedCard = document.querySelector(`.company-card[data-id="${id}"]`);
  if (selectedCard) selectedCard.classList.add('selected');

  if (!wasOpen) {
    if (activeEl && activeEl !== document.body && activeEl !== document.documentElement) {
      lastDrawerTriggerEl = activeEl;
    } else if (selectedCard && selectedCard.offsetParent !== null) {
      lastDrawerTriggerEl = selectedCard;
    } else {
      lastDrawerTriggerEl = selectedRow || selectedCard || null;
    }
  }

  // Populate Header immediately from index data
  document.getElementById('dossier-ticker').textContent = c.ticker;
  const companyEl = document.getElementById('dossier-company');
  companyEl.textContent = c.company;
  companyEl.title = c.company || '';
  const metaEl = document.getElementById('dossier-meta');
  const metaLine = [c.country, c.sector, cleanSubIndustry(c.sub_industry)].filter(Boolean).join(' - ');
  metaEl.textContent = metaLine;
  metaEl.title = metaLine;

  const mktBadge = document.getElementById('dossier-market-badge');
  mktBadge.textContent = c.universe.toUpperCase();
  mktBadge.className = 'badge badge-gray';

  const tierBadge = document.getElementById('dossier-tier-badge');
  if (tierBadge) {
    const rat = getEquityRating(c);
    const notch = getEquityRatingNotch(c);
    const out = getRatingOutlook(c);
    const isWatch = out === 'Negative Watch';
    const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
    const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
    const anc = c.rating_anchor_notch || (c.q_audit && c.q_audit.rating_anchor_notch) || c.rating_anchor || notch;
    const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
    const badgeClsMap = {
      AAA: 'badge-green', AA: 'badge-green', A: 'badge-blue',
      BBB: 'badge-amber', BB: 'badge-amber', B: 'badge-red', CCC: 'badge-red', NR: 'badge-gray'
    };
    tierBadge.textContent = rat === 'NR' ? 'Unrated' : `${notch} - ${isWatch ? '⚠ Watch' : 'Stable'}`;
    tierBadge.className = `badge ${badgeClsMap[rat] || 'badge-gray'}`;
    const nrTxt = mods.length ? cleanRatingText(mods[0]) : 'Unrated (Gate 1 not passed)';
    const matInfo = (rrp && ppp) ? `Multiple defense ${rrp} (${c.rrp_label || ''}) × Coupon reliability ${ppp} (${c.ppp_label || ''}) → Base ${anc}` : nrTxt;
    tierBadge.title = `${matInfo}${(rrp && ppp && mods.length) ? ' - ' + mods.map(cleanRatingText).join(', ') : ''}`;
    tierBadge.style.display = 'inline-flex';
  }

  const archBadge = document.getElementById('dossier-archetype-badge');
  if (archBadge) {
    const ac = c.compounding_archetype || (c.q_audit && c.q_audit.arch) || 'NOT_QUALIFIED';
    const al = c.compounding_archetype_label || (c.q_audit && c.q_audit.arch_lbl) || '';
    if (ac && ac !== 'NOT_QUALIFIED') {
      const archMeta = {
        COMPOUNDER: { icon: '🚀', cls: 'badge-green', lbl: 'Compounder', tip: 'Compounder: return on new capital above hurdle rate with a solid growth runway.' },
        MATURE_CASH_COW: { icon: '🏦', cls: 'badge-blue', lbl: 'Cash cow', tip: 'Cash cow: strong moat and high return on capital, with slower mature growth.' },
        MA_DILUTED_SPREAD: { icon: '⚠️', cls: 'badge-amber', lbl: 'Diluted by M&A', tip: 'Diluted by M&A: strong core operating returns, but acquisition goodwill pulls return on new capital at or below the hurdle rate.' },
        SUB_HURDLE_SPREAD: { icon: '⚠️', cls: 'badge-amber', lbl: 'Low reinvestment return', tip: 'Low reinvestment return: return on new capital is at or below the hurdle rate.' }
      }[ac] || { icon: '', cls: 'badge-gray', lbl: al, tip: al };
      archBadge.textContent = `${archMeta.icon} ${archMeta.lbl || al}`.trim();
      archBadge.className = `badge ${archMeta.cls}`;
      archBadge.title = archMeta.tip;
      archBadge.style.display = 'inline-flex';
    } else {
      archBadge.style.display = 'none';
    }
  }

  const cadenceBadge = document.getElementById('dossier-cadence-badge');
  if (cadenceBadge) {
    const ttl = c.review_ttl_months || (c.q_audit && c.q_audit.review_ttl) || null;
    if (ttl) {
      cadenceBadge.textContent = `Review every ${ttl}m`;
      cadenceBadge.className = 'badge badge-slate';
      cadenceBadge.title = 'Recommended fundamental review cadence based on industry clock speed and active forward-risk flags.';
      cadenceBadge.style.display = 'inline-flex';
    } else {
      cadenceBadge.style.display = 'none';
    }
  }

  // Open drawer immediately so header & navigation feel instant
  document.getElementById('drawer-overlay').classList.add('open');
  if (drawerEl) {
    drawerEl.classList.add('open');
    drawerEl.setAttribute('aria-hidden', 'false');
  }
  document.documentElement.classList.add('drawer-open');
  document.body.classList.add('drawer-open');
  const drawerBody = document.getElementById('dossier-content');
  if (drawerBody) drawerBody.scrollTop = 0;
  if (!wasOpen) {
    const closeBtn = drawerEl ? drawerEl.querySelector('.btn-close') : null;
    if (closeBtn && typeof closeBtn.focus === 'function') {
      closeBtn.focus({ preventScroll: true });
    }
  }

  // Opportunistically prefetch next company's shard for instant arrow stepping
  if (typeof prefetchCompanyDetail === 'function') {
    const navList = getDrawerNavList();
    const navIdx = navList.findIndex(item => item.id === id);
    if (navIdx !== -1 && navList.length > 1) {
      prefetchCompanyDetail(navList[(navIdx + 1) % navList.length].id);
    }
  }

  const loadBanner = document.getElementById('dossier-loading-banner');
  if (c._hydrated || !c._s || typeof ensureCompanyDetail !== 'function') {
    if (loadBanner) loadBanner.style.display = 'none';
    if (drawerBody) drawerBody.classList.remove('is-hydrating');
    _renderDrawerBody(c);
    return;
  }

  if (loadBanner) {
    loadBanner.textContent = `Loading full dossier for ${c.ticker}...`;
    loadBanner.classList.remove('is-error');
    loadBanner.style.display = 'block';
  }
  if (drawerBody) drawerBody.classList.add('is-hydrating');

  ensureCompanyDetail(c).then(() => {
    if (selectedCompanyId !== id) return;
    if (loadBanner) loadBanner.style.display = 'none';
    if (drawerBody) drawerBody.classList.remove('is-hydrating');
    _renderDrawerBody(c);
  }).catch(() => {
    if (selectedCompanyId !== id) return;
    if (loadBanner) {
      loadBanner.textContent = 'Unable to load company dossier details. Check your connection and try again.';
      loadBanner.classList.add('is-error');
      loadBanner.style.display = 'block';
    }
    if (drawerBody) drawerBody.classList.remove('is-hydrating');
  });
}

function _renderDrawerBody(c) {
  // Build Five Quality Gates & Duration Stepper
  const stepper = document.getElementById('dossier-stepper');
  const gFadeVal = (c.cap_g_fade !== null && c.cap_g_fade !== undefined) ? c.cap_g_fade : c.cap_dcf;
  const qGates = (Array.isArray(c.quality_gates) && c.quality_gates.length)
    ? c.quality_gates
    : ((c.q_audit && Array.isArray(c.q_audit.gates) && c.q_audit.gates.length) ? c.q_audit.gates : null);
  const qPillars = (c.qual && Array.isArray(c.qual.pillars) && c.qual.pillars.length) ? c.qual.pillars : null;
  let stepperHtml = '';
  if (qGates) {
    const gShortTitles = {
      1: '1. Understand',
      2: '2. Essential',
      3: '3. Pricing',
      4: '4. Steward',
      5: '5. Financials'
    };
    const gStyleMap = {
      PASS: { bg: 'rgba(16, 185, 129, 0.25)', col: 'var(--green)', icon: '✓', lbl: 'Pass' },
      FAIL: { bg: 'rgba(244, 63, 94, 0.25)', col: 'var(--red)', icon: '✕', lbl: 'Fail' },
      UNRATED: { bg: 'rgba(148, 163, 184, 0.22)', col: '#94a3b8', icon: '?', lbl: 'Unrated' }
    };
    qGates.forEach(g => {
      const gm = gStyleMap[g.st] || gStyleMap.UNRATED;
      const tipTxt = cleanRatingText((g.sum || '') + (g.det ? ' - ' + g.det : ''));
      stepperHtml += `
        <div class="waterfall-step" title="${escHtml(tipTxt)}">
          <div class="step-phase-tag">Gate</div>
          <div class="step-badge" style="background:${gm.bg}; color:${gm.col};">${gm.icon}</div>
          <div class="step-title">${escHtml(gShortTitles[g.n] || g.lbl || '')}</div>
          <div class="step-result" style="color:${gm.col};">${escHtml(gm.lbl)}</div>
        </div>
      `;
    });
    const capNum = (c.g4_cap !== null && c.g4_cap !== undefined) ? Number(c.g4_cap) : null;
    const capCol = (capNum !== null && capNum >= 15) ? 'var(--green)' : ((capNum !== null && capNum >= 10) ? 'var(--amber)' : 'var(--red)');
    const capBg = (capNum !== null && capNum >= 15) ? 'rgba(16, 185, 129, 0.25)' : ((capNum !== null && capNum >= 10) ? 'rgba(245, 158, 11, 0.22)' : 'rgba(244, 63, 94, 0.25)');
    stepperHtml += `
      <div class="waterfall-step step-phase-split" title="Moat Competitive Advantage Period governing ROIC fade.">
        <div class="step-phase-tag duration">Duration</div>
        <div class="step-badge" style="background:${capBg}; color:${capCol};">⏱</div>
        <div class="step-title">Moat CAP</div>
        <div class="step-result" style="color:${capCol};">${capNum !== null ? capNum + 'y' : '-'}</div>
      </div>
      <div class="waterfall-step" title="Growth runway governing organic growth fade toward 3.0% inflation (capped at moat CAP).">
        <div class="step-phase-tag duration">Duration</div>
        <div class="step-badge" style="background:rgba(56, 189, 248, 0.22); color:var(--accent);">⏱</div>
        <div class="step-title">Growth fade</div>
        <div class="step-result" style="color:var(--accent);">${gFadeVal !== null && gFadeVal !== undefined ? gFadeVal + 'y' : '-'}</div>
      </div>
    `;
  } else if (qPillars) {
    const pTitles = {
      P1: '1. Mandate',
      P2: '2. Industry',
      P3: '3. Moat',
      P4: '4. Runway',
      P5: '5. Steward'
    };
    const pStyleMap = {
      STRONG: { bg: 'rgba(16, 185, 129, 0.25)', col: 'var(--green)', icon: '★', lbl: 'Strong' },
      PASS: { bg: 'rgba(16, 185, 129, 0.25)', col: 'var(--green)', icon: '✓', lbl: 'Pass' },
      MODERATE: { bg: 'rgba(56, 189, 248, 0.22)', col: 'var(--accent)', icon: '◐', lbl: 'Moderate' },
      LIMIT: { bg: 'rgba(245, 158, 11, 0.22)', col: 'var(--amber)', icon: '!', lbl: 'Limited' },
      FAIL: { bg: 'rgba(244, 63, 94, 0.25)', col: 'var(--red)', icon: '✕', lbl: 'Breach' },
      UNRATABLE: { bg: 'rgba(148, 163, 184, 0.22)', col: '#94a3b8', icon: '?', lbl: 'Unrated' }
    };
    qPillars.forEach(ps => {
      const pm = pStyleMap[ps.st] || pStyleMap.MODERATE;
      let lbl = pm.lbl;
      if (ps.p === 'P3' && c.g4_cap !== null && c.g4_cap !== undefined) {
        lbl = `${c.g4_cap}y CAP`;
      } else if (ps.p === 'P4' && gFadeVal !== null && gFadeVal !== undefined) {
        lbl = `${gFadeVal}y runway`;
      } else if (ps.p === 'P5' && c.stewardship_label) {
        lbl = c.stewardship_label;
      }
      stepperHtml += `
        <div class="waterfall-step" title="${escHtml(cleanRatingText((ps.sum || '') + (ps.det ? ' - ' + ps.det : '')))}">
          <div class="step-phase-tag">Pillar</div>
          <div class="step-badge" style="background:${pm.bg}; color:${pm.col};">${pm.icon}</div>
          <div class="step-title">${pTitles[ps.p] || ps.p}</div>
          <div class="step-result" style="color:${pm.col};">${escHtml(lbl)}</div>
        </div>
      `;
    });
    const capNum = (c.g4_cap !== null && c.g4_cap !== undefined) ? Number(c.g4_cap) : null;
    const capCol = (capNum !== null && capNum >= 15) ? 'var(--green)' : ((capNum !== null && capNum >= 10) ? 'var(--amber)' : 'var(--red)');
    const capBg = (capNum !== null && capNum >= 15) ? 'rgba(16, 185, 129, 0.25)' : ((capNum !== null && capNum >= 10) ? 'rgba(245, 158, 11, 0.22)' : 'rgba(244, 63, 94, 0.25)');
    stepperHtml += `
      <div class="waterfall-step step-phase-split" title="Moat Competitive Advantage Period governing ROIC fade.">
        <div class="step-phase-tag duration">Duration</div>
        <div class="step-badge" style="background:${capBg}; color:${capCol};">⏱</div>
        <div class="step-title">Moat CAP</div>
        <div class="step-result" style="color:${capCol};">${capNum !== null ? capNum + 'y' : '-'}</div>
      </div>
      <div class="waterfall-step" title="Growth runway governing organic growth fade toward 3.0% inflation (capped at moat CAP).">
        <div class="step-phase-tag duration">Duration</div>
        <div class="step-badge" style="background:rgba(56, 189, 248, 0.22); color:var(--accent);">⏱</div>
        <div class="step-title">Growth fade</div>
        <div class="step-result" style="color:var(--accent);">${gFadeVal !== null && gFadeVal !== undefined ? gFadeVal + 'y' : '-'}</div>
      </div>
    `;
  } else {
    const gates = [
      { key: '1', name: '1. Understand', phase: 'Quality', divider: false },
      { key: '2', name: '2. Essential', phase: 'Quality', divider: false },
      { key: '3b', name: '3. Moat', phase: 'Quality', divider: false },
      { key: '5', name: '5. Stewardship', phase: 'Quality', divider: false },
      { key: '6', name: '6. Balance sheet', phase: 'Quality', divider: false },
      { key: '4', name: '4. Moat CAP', phase: 'Duration', divider: true },
      { key: 'clock_b', name: 'Growth runway', phase: 'Duration', divider: true }
    ];
    gates.forEach(g => {
      let bg = 'rgba(148, 163, 184, 0.2)';
      let color = '#94a3b8';
      let icon = '○';
      let label = 'Blank';
      if (g.key === 'clock_b') {
        if (gFadeVal !== null && gFadeVal !== undefined) {
          bg = 'rgba(56, 189, 248, 0.22)';
          color = 'var(--accent)';
          icon = '⏱';
          label = `${gFadeVal}y`;
        }
      } else {
        const st = (c.gate_status && c.gate_status[g.key]) || 'blank';
        const stMap = { pass: 'Pass', fail: 'Fail', blank: 'Blank' };
        label = stMap[st] || st;
        if (st === 'pass') { bg = 'rgba(16, 185, 129, 0.25)'; color = 'var(--green)'; icon = '✓'; }
        else if (st === 'fail') { bg = 'rgba(244, 63, 94, 0.25)'; color = 'var(--red)'; icon = '✕'; }
      }
      const splitCls = g.key === '4' ? ' step-phase-split' : '';
      const phaseCls = g.phase === 'Duration' ? ' duration' : '';
      stepperHtml += `
        <div class="waterfall-step${splitCls}">
          <div class="step-phase-tag${phaseCls}">${g.phase}</div>
          <div class="step-badge" style="background:${bg}; color:${color};">${icon}</div>
          <div class="step-title">${g.name}</div>
          <div class="step-result" style="color:${color};">${label}</div>
        </div>
      `;
    });
  }
  stepper.innerHTML = stepperHtml;

  const verdictEl = document.getElementById('dossier-verdict');
  if (verdictEl) {
    verdictEl.innerHTML = renderGateReconciliationNote(c);
  }

  const actionStripEl = document.getElementById('dossier-action-strip');
  if (actionStripEl) {
    actionStripEl.innerHTML = renderDossierActionStrip(c);
  }

  // Qualitative Dossier
  document.getElementById('dossier-moat-type').textContent = c.g3a_moat_archetype || 'None';
  const capElMain = document.getElementById('dossier-cap');
  if (c.g4_cap !== null && c.g4_cap !== undefined && c.g4_cap !== '') {
    const rwSrcLbl = (c.rw !== null && c.rw !== undefined) ? 'analyst' : 'sector baseline';
    if (gFadeVal !== null && gFadeVal !== undefined) {
      capElMain.textContent = `CAP ${c.g4_cap}y, growth ${gFadeVal}y (${rwSrcLbl})`;
    } else {
      capElMain.textContent = `${c.g4_cap}y moat CAP`;
    }
  } else {
    capElMain.textContent = passesG123a(c) ? '20y default (unscored)' : 'Unassigned';
  }

  const hasG5 = c.g5_mgmt !== null && c.g5_mgmt !== undefined && c.g5_mgmt !== '';
  const hasG6 = c.g6_cash !== null && c.g6_cash !== undefined && c.g6_cash !== '';
  const g56Row = document.getElementById('dossier-g56-row');
  if (g56Row) {
    if (hasG5 || hasG6) {
      const g5El = document.getElementById('dossier-g5-mgmt');
      const g5Num = hasG5 ? Number(c.g5_mgmt) : null;
      if (g5Num === 2) {
        g5El.textContent = 'Exemplary';
        g5El.style.color = 'var(--green)';
      } else if (g5Num === 1) {
        g5El.textContent = 'Sound';
        g5El.style.color = 'var(--text-main)';
      } else if (g5Num === 0) {
        g5El.textContent = 'Breach';
        g5El.style.color = 'var(--red)';
      } else {
        g5El.textContent = '-';
        g5El.style.color = 'var(--text-main)';
      }

      const g6El = document.getElementById('dossier-g6-cash');
      if (c.g6_cash === 'Y') {
        g6El.textContent = 'Pass';
        g6El.style.color = 'var(--green)';
      } else if (c.g6_cash === 'N') {
        g6El.textContent = 'Fail';
        g6El.style.color = 'var(--red)';
      } else {
        g6El.textContent = '-';
        g6El.style.color = 'var(--text-main)';
      }
      g56Row.style.display = 'grid';
    } else {
      g56Row.style.display = 'none';
    }
  }

  const capCardBox = document.getElementById('dossier-cap-scorecard');
  const capCardHtml = renderCapBreakdownHtml(c);
  if (capCardHtml) {
    document.getElementById('dossier-cap-scorecard-body').innerHTML = capCardHtml;
    capCardBox.style.display = 'block';
  } else {
    capCardBox.style.display = 'none';
  }

  // Quality Audit Summary Card
  const qAuditBox = document.getElementById('dossier-quality-audit');
  const qAuditBody = document.getElementById('dossier-quality-audit-body');
  if (qAuditBox && qAuditBody) {
    const qa = c.q_audit;
    if (qa && qa.steps && qa.steps.length) {
      const stColors = {
        STRONG: 'var(--green)',
        PASS: 'var(--green)',
        MODERATE: 'var(--accent)',
        LIMIT: 'var(--amber)',
        FAIL: 'var(--red)',
        UNRATABLE: 'var(--text-dim)',
        FLAG: 'var(--amber)',
        REVIEW: 'var(--amber)',
        INFO: 'var(--accent)',
        BYPASSED: 'var(--text-dim)'
      };
      const metaBits = [
        `<span>Profile: <b style="color:var(--text-main);">${escHtml(qa.arch_lbl || '-')}</b></span>`,
        `<span>RONIC vs hurdle: <b style="color:${(qa.spread !== null && qa.spread !== undefined && qa.spread <= 0) ? 'var(--amber)' : 'var(--green)'};">${qa.spread !== null && qa.spread !== undefined ? fmtPct(qa.spread, true) : '-'}</b></span>`,
        `<span>Reinvestment: <b style="color:var(--text-main);">${qa.reinv !== null && qa.reinv !== undefined ? fmtPct(qa.reinv) : '-'}</b></span>`
      ];
      if (qa.dil !== null && qa.dil !== undefined) {
        metaBits.push(`<span>10Y dilution: <b style="color:${qa.dil > 1.15 ? 'var(--amber)' : 'var(--text-main)'};">${qa.dil.toFixed(2)}x</b></span>`);
      }
      const metaRow = `<div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:6px; color:var(--text-dim);">${metaBits.join('')}</div>`;
      const displayOrder = ['P1', 'P2', 'P3', 'P4', 'P5', 'SC', 'L0', 'L1', 'L2', 'L4', 'L5', 'L3', 'L6'];
      const orderedSteps = [...qa.steps].sort((a, b) => {
        const ia = displayOrder.indexOf(a.l);
        const ib = displayOrder.indexOf(b.l);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      const rowsHtml = orderedSteps.map(st => {
        const col = stColors[st.st] || 'var(--text-muted)';
        const flHtml = (st.f && st.f.length)
          ? ` <span style="color:var(--amber); font-size:11px;">(${escHtml(st.f.map(fmtAuditFlag).join(', '))})</span>`
          : '';
        const isFinal = st.l === 'L6' || st.l === 'SC';
        const sepStyle = isFinal ? 'margin-top:8px; font-weight:600;' : '';
        const cleanLbl = QUALITY_STEP_LABELS[st.l] || st.lbl;
        const cleanSt = QUALITY_STATUS_LABELS[st.st] || st.st;
        return `<div title="${escHtml(cleanRatingText(st.d || ''))}" style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; padding:2px 0; ${sepStyle}">`
          + `<span style="min-width:0;"><span style="color:${col}; font-weight:700; font-size:11px; margin-right:5px;">${escHtml(cleanSt)}</span><span style="color:var(--text-muted);">${escHtml(cleanLbl)}</span></span>`
          + `<span style="text-align:right; color:var(--text-main);">${escHtml(cleanRatingText(st.s || ''))}${flHtml}</span>`
          + `</div>`;
      }).join('');
      qAuditBody.innerHTML = metaRow + rowsHtml;
      qAuditBox.style.display = 'block';
    } else {
      qAuditBox.style.display = 'none';
    }
  }

  // Operating Segments Breakdown (Layer 3 Qualitative Panel)
  const segBox = document.getElementById('dossier-segments-box');
  const segBody = document.getElementById('dossier-segments-body');
  if (segBox && segBody) {
    const segs = (c.qual && Array.isArray(c.qual.segments)) ? c.qual.segments : [];
    if (segs.length) {
      const segBarrierLabels = {
        SWITCHING: 'Switching costs',
        SCALE: 'Scale economies',
        NETWORK: 'Network economies',
        CORNERED: 'Cornered resource',
        EFFICIENT_SCALE: 'Efficient scale',
        BRAND: 'Branding',
        PROCESS: 'Process power',
        COUNTER_POS: 'Counter-positioning',
        NONE: 'No barrier',
        NONE_COMMODITY: 'No barrier'
      };
      const segOutlookLabels = {
        SECULAR_EXPANSION: 'Secular expansion',
        STEADY_COMPOUNDING: 'Steady compounding',
        MATURE_GDP_LINKED: 'Mature GDP-linked',
        STRUCTURAL_DECLINE: 'Structural decline'
      };
      const fmtSegTok = (v, map) => {
        const k = String(v || '').trim().toUpperCase();
        if (map && map[k]) return map[k];
        return String(v || '-').replace(/_/g, ' ').toLowerCase().replace(/^./, ch => ch.toUpperCase());
      };
      const rowsSeg = segs.map(sg => {
        const revS = (sg.rev !== null && sg.rev !== undefined) ? `${Math.round(Number(sg.rev))}% rev` : '';
        const ebitS = (sg.ebit !== null && sg.ebit !== undefined) ? `${Math.round(Number(sg.ebit))}% EBIT` : '';
        const shareTxt = [revS, ebitS].filter(Boolean).join(', ');
        const bTxt = fmtSegTok(sg.barrier, segBarrierLabels);
        const gTxt = fmtSegTok(sg.outlook, segOutlookLabels);
        return `<div style="display:flex; justify-content:space-between; align-items:baseline; gap:10px; padding:3px 0;">`
          + `<span style="color:var(--text-main); font-weight:600;">${escHtml(sg.name || 'Segment')}${shareTxt ? ' (' + escHtml(shareTxt) + ')' : ''}</span>`
          + `<span style="color:var(--text-muted); text-align:right;">${escHtml(bTxt)} - ${escHtml(gTxt)}</span>`
          + `</div>`;
      }).join('');
      segBody.innerHTML = rowsSeg;
      segBox.style.display = 'block';
    } else {
      segBox.style.display = 'none';
    }
  }

  // Key Monitoring Trigger
  const kpiBox = document.getElementById('dossier-kpi-trigger-box');
  const kpiEl = document.getElementById('dossier-kpi-trigger');
  if (kpiBox && kpiEl) {
    const trig = (c.qual && c.qual.kpi_trigger) ? String(c.qual.kpi_trigger).trim() : '';
    if (trig) {
      kpiEl.textContent = cleanDossierProse(trig);
      kpiBox.style.display = 'block';
    } else {
      kpiBox.style.display = 'none';
    }
  }

  // Moat Note
  const mnBox = document.getElementById('dossier-moat-note-box');
  if (c.g3m_moat_note) {
    document.getElementById('dossier-moat-note').textContent = cleanDossierProse(c.g3m_moat_note);
    mnBox.style.display = 'block';
  } else {
    mnBox.style.display = 'none';
  }

  // Gate 4 Forces & Runway Note (Step 2)
  const g4nBox = document.getElementById('dossier-g4n-box');
  if (c.g4n_note) {
    document.getElementById('dossier-g4n-note').textContent = cleanDossierProse(c.g4n_note);
    g4nBox.style.display = 'block';
  } else {
    g4nBox.style.display = 'none';
  }

  // Clock B Reinvestment Runway Note (Step 3)
  const rwnBox = document.getElementById('dossier-rwn-box');
  if (rwnBox) {
    const rwnTxt = (c.c_audit && c.c_audit.rwn) || c.rwn || '';
    if (rwnTxt) {
      document.getElementById('dossier-rwn-note').textContent = cleanDossierProse(rwnTxt);
      rwnBox.style.display = 'block';
    } else {
      rwnBox.style.display = 'none';
    }
  }

  // General Note / Thesis
  const noteBox = document.getElementById('dossier-note-box');
  if (c.note) {
    document.getElementById('dossier-note').textContent = cleanDossierProse(c.note);
    noteBox.style.display = 'block';
  } else {
    noteBox.style.display = 'none';
  }

  // Evidence
  const evBox = document.getElementById('dossier-evidence-box');
  if (c.evidence) {
    document.getElementById('dossier-evidence').textContent = cleanDossierProse(c.evidence);
    evBox.style.display = 'block';
  } else {
    evBox.style.display = 'none';
  }

  // Gate 2 reason
  const g2rBox = document.getElementById('dossier-g2r-box');
  if (c.g2_reason) {
    document.getElementById('dossier-g2r').textContent = cleanDossierProse(c.g2_reason);
    g2rBox.style.display = 'block';
  } else {
    g2rBox.style.display = 'none';
  }

  // Layer 1 Decision Snapshot: Rating & 0g Grow-In
  const bRatEl = document.getElementById('dossier-bond-rating');
  const bRatSub = document.getElementById('dossier-bond-rating-sub');
  const bRatSummary = document.getElementById('dossier-rating-summary-line');
  if (bRatEl && bRatSub) {
    const rat = getEquityRating(c);
    const notch = getEquityRatingNotch(c);
    const out = getRatingOutlook(c);
    const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
    const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
    const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
    const ra = (c.q_audit && c.q_audit.rating_audit) || null;
    const ratColor = ['AAA', 'AA'].includes(rat) ? 'var(--green)' : (rat === 'A' ? 'var(--accent)' : (rat === 'BBB' ? 'var(--amber)' : (rat === 'NR' ? 'var(--text-dim)' : 'var(--red)')));
    bRatEl.innerHTML = `<span style="color:${ratColor};">${escHtml(rat === 'NR' ? 'Unrated' : notch)}</span>${rat !== 'NR' ? ` <span style="font-size:12px; font-weight:500; color:${out === 'Negative Watch' ? 'var(--amber)' : 'var(--text-muted)'};">- ${escHtml(out)}</span>` : ''}`;
    const nrSub = mods.length ? cleanRatingText(mods[0]) : 'Unrated (Gate 1 not passed)';
    bRatSub.textContent = (rrp && ppp)
      ? `Multiple defense ${rrp} (${c.rrp_label || ''}) - Coupon reliability ${ppp} (${c.ppp_label || ''})`
      : nrSub;
    if (bRatSummary) {
      if (rat === 'NR') {
        bRatSummary.textContent = 'Unrated - open the rating breakdown below for details.';
      } else if (mods.length) {
        bRatSummary.innerHTML = `<span style="color:var(--amber);">${escHtml(mods.map(cleanRatingText).join(' - '))}</span>`;
      } else if (ra && ra.ppp_pts !== null && ra.ppp_pts !== undefined) {
        const oeYield = (c.cur_mult !== null && c.cur_mult !== undefined && c.cur_mult > 0) ? (1.0 / c.cur_mult) : null;
        const oePart = oeYield !== null ? `Earnings yield ${fmtPct(oeYield)} - ` : '';
        const ronicPart = (c.roic_exp !== null && c.roic_exp !== undefined) ? `RONIC ${fmtPct(c.roic_exp)}` : '';
        bRatSummary.textContent = `${oePart}${ronicPart} - Coupon risk ${ra.ppp_pts} pt${ra.ppp_pts === 1 ? '' : 's'}`;
      } else {
        bRatSummary.textContent = 'No rating adjustments or hard caps.';
      }
    }
  }
  const bMatEl = document.getElementById('dossier-bond-maturity');
  const bBufEl = document.getElementById('dossier-bond-buffer');
  if (bMatEl && bBufEl) {
    const pb = c.payback_yrs;
    const buf = c.payback_buffer;
    const capVal = c.g4_cap || (hasMoatArchetype(c) ? 20 : null);
    if (pb !== null && pb !== undefined) {
      const mCol = (buf !== null && buf !== undefined) ? (buf >= 0 ? 'var(--green)' : 'var(--red)') : (pb === 0 ? 'var(--green)' : 'var(--text-main)');
      const pbLbl = pb === 0 ? 'at/below 0g' : 'to 0g';
      bMatEl.innerHTML = `<span style="color:${mCol};">${fmtNum(pb, 1)}y</span> <span style="font-weight:500; color:var(--text-muted);">${pbLbl}</span>`;
      bBufEl.textContent = (capVal && buf !== null && buf !== undefined)
        ? `${capVal}y CAP (${fmtSignedYears(buf)} buffer)`
        : (capVal ? `${capVal}y CAP` : 'No CAP assigned');
    } else {
      bMatEl.textContent = '-';
      bBufEl.textContent = capVal ? `${capVal}y CAP` : '-';
    }
  }

  // Quantitative Metrics & Decision Snapshot Hero Cards
  const dPriceEl = document.getElementById('dossier-price');
  const dPriceChg = fmtPriceChg1dHtml(c);
  dPriceEl.innerHTML = escHtml(fmtPrice(c.price, c.quote_currency)) + (dPriceChg ? ' ' + dPriceChg : '');
  document.getElementById('dossier-par-val').textContent = fmtPrice(c.par_val, c.quote_currency);
  const dVsParEl = document.getElementById('dossier-vs-par');
  if (dVsParEl) {
    dVsParEl.textContent = (c.vs_par !== null && c.vs_par !== undefined) ? `${fmtPct(c.vs_par, true)} vs fair value` : '';
    dVsParEl.style.color = (c.vs_par !== null && c.vs_par !== undefined)
      ? (c.vs_par <= 0 ? 'var(--green)' : (c.vs_par <= 0.25 ? 'var(--amber)' : 'var(--red)'))
      : 'var(--text-muted)';
  }
  const dTermValEl = document.getElementById('dossier-term-val');
  if (dTermValEl) dTermValEl.textContent = fmtPrice(c.term_val, c.quote_currency);
  const dVsTermEl = document.getElementById('dossier-vs-term');
  if (dVsTermEl) {
    dVsTermEl.textContent = fmtPct(c.vs_term, true);
    dVsTermEl.style.color = (c.vs_term !== null && c.vs_term !== undefined)
      ? (c.vs_term <= 0 ? 'var(--green)' : 'var(--text-muted)')
      : 'var(--text-muted)';
  }
  const dTermMultEl = document.getElementById('dossier-term-mult');
  if (dTermMultEl) dTermMultEl.textContent = (c.term_mult !== null && c.term_mult !== undefined) ? fmtNum(c.term_mult) + 'x' : '-';
  const curG = c.g_org_exp;
  const curFwd = (c.cur_mult !== null && c.cur_mult !== undefined && curG !== null && curG !== undefined && (1 + curG) > 0) ? c.cur_mult / (1 + curG) : null;
  document.getElementById('dossier-cur-mult').textContent = (c.cur_mult !== null && c.cur_mult !== undefined)
    ? (curFwd !== null ? `${fmtNum(c.cur_mult, 1)} / ${fmtNum(curFwd, 1)}x` : `${fmtNum(c.cur_mult, 1)}x`)
    : '-';
  document.getElementById('dossier-par-mult').textContent = fmtNum(c.par_mult) + 'x';
  const dRetEl = document.getElementById('dossier-implied-return');
  if (dRetEl) {
    dRetEl.style.color = impliedReturnColor(c, c.implied_return);
    const retWarn = impliedReturnWarning(c.implied_return);
    if (retWarn) {
      dRetEl.innerHTML = `${fmtPct(c.implied_return)} <span title="${retWarn}" style="font-size: 0.78em; vertical-align: middle;">⚠</span>`;
      dRetEl.title = retWarn;
    } else {
      dRetEl.textContent = fmtPct(c.implied_return);
      dRetEl.title = "Perpetual DCF Internal Rate of Return (IRR) at today's share price (% per year, equals hurdle rate at fair value; zero exit-multiple assumption).";
    }
  }
  const dRetSpreadEl = document.getElementById('dossier-return-spread');
  if (dRetSpreadEl) {
    const ex = getExcessReturn(c);
    if (ex !== null && c.disc_rate !== null && c.disc_rate !== undefined) {
      const exSign = ex >= 0 ? '+' : '';
      const exCol = ex >= 0.015 ? 'var(--green)' : (ex >= 0 ? 'var(--accent)' : 'var(--text-muted)');
      dRetSpreadEl.innerHTML = `<b style="color:${exCol};">${exSign}${(ex * 100).toFixed(1)}pp</b> vs ${(c.disc_rate * 100).toFixed(2)}% hurdle`;
    } else {
      dRetSpreadEl.textContent = (c.disc_rate !== null && c.disc_rate !== undefined) ? `Hurdle ${(c.disc_rate * 100).toFixed(2)}%` : '-';
    }
  }
  const rTxt = (c.disc_rate !== null && c.disc_rate !== undefined) ? `Hurdle ${(c.disc_rate * 100).toFixed(2)}%` : 'Hurdle';
  ['dossier-rate-title', 'dossier-rate-pe', 'dossier-rate-g'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = rTxt; });

  const roicLblEl = document.getElementById('dossier-roic-label');
  const roicSubLblEl = document.getElementById('dossier-roic-sub-label');
  const usesCustomerCashRoe = (c.roic_source === 'roe_median' && !c.bs_fin);
  if (usesCustomerCashRoe) {
    if (roicLblEl) roicLblEl.textContent = 'ROE';
    if (roicSubLblEl) roicSubLblEl.textContent = 'invested capital ≤ 0; raw ROIC';
    document.getElementById('dossier-roic-op').textContent = fmtPct(c.roic_used);
    document.getElementById('dossier-roic-gaap').textContent = fmtPct(c.roic_operating !== null && c.roic_operating !== undefined ? c.roic_operating : c.roic_median);
  } else {
    if (roicLblEl) roicLblEl.textContent = c.bs_fin ? 'ROE' : 'ROIC';
    if (roicSubLblEl) roicSubLblEl.textContent = 'GAAP';
    const opRoicVal = (c.roic_operating !== null && c.roic_operating !== undefined) ? fmtPct(c.roic_operating) : fmtPct(c.roic_used);
    document.getElementById('dossier-roic-op').textContent = opRoicVal;
    document.getElementById('dossier-roic-gaap').textContent = fmtPct(c.roic_median);
  }
  const dRoicRdEl = document.getElementById('dossier-roic-rd');
  if (dRoicRdEl) {
    if (c.roic_rd_adj !== null && c.roic_rd_adj !== undefined) {
      dRoicRdEl.style.display = 'block';
      const liftTxt = (c.rd_nopat_lift !== null && c.rd_nopat_lift !== undefined) ? `, lift ${fmtPct(c.rd_nopat_lift, true)}` : '';
      dRoicRdEl.textContent = `R&D-adjusted: ${fmtPct(c.roic_rd_adj)}${liftTxt}`;
    } else {
      dRoicRdEl.style.display = 'none';
      dRoicRdEl.textContent = '';
    }
  }
  const fcfConvEl = document.getElementById('dossier-fcf-conv');
  if (fcfConvEl) fcfConvEl.innerHTML = fmtFcfConvCell(c);
  const fcfFlagEl = document.getElementById('dossier-fcf-flag');
  if (fcfFlagEl) {
    const isFcfInfo = c.g6_checks && c.g6_checks.fcfconv === 'info';
    if (!isFcfInfo && c.fcf_conv !== null && c.fcf_conv !== undefined && c.fcf_conv > 1.50) {
      fcfFlagEl.innerHTML = ' <span title="Cash conversion above 150% often reflects working-capital inflows or settlement-float timing rather than sustainable FCF" style="color: var(--amber); font-weight: 600; cursor: help;">⚠ high</span>';
    } else {
      fcfFlagEl.innerHTML = '';
    }
  }
  const g6Ans = document.getElementById('dossier-g6-answer');
  if (g6Ans) {
    const rawG6 = c.g6_answer || c.g6_cash || '';
    g6Ans.textContent = rawG6 === 'Y' ? 'Pass' : (rawG6 === 'N' ? 'Fail' : 'Not scored');
  }
  const g6Box = document.getElementById('dossier-g6-checks');
  if (g6Box) {
    const chk = c.g6_checks || {};
    g6Box.innerHTML = ['netdebt', 'intcov', 'fcfconv', 'p2p'].map(k => {
      const st = chk[k] || 'n/a';
      const col = st === 'ok' ? 'var(--green)' : (st === 'flag' ? 'var(--amber)' : 'var(--text-dim)');
      const sym = st === 'ok' ? '✓' : (st === 'flag' ? '⚠' : '–');
      return `<div><span style="color: ${col};">${sym}</span> ${G6_LABELS[k]}: <b>${escHtml(g6Detail(c, k))}</b>${st === 'info' ? ' <span style="color: var(--text-dim);">(info)</span>' : ''}</div>`;
    }).join('');
  }

  const gOrgDisp = fmtPct(c.g_org_exp !== null && c.g_org_exp !== undefined ? c.g_org_exp : c.g_start);
  const gExpDisp = fmtPct(c.g_exp);
  document.getElementById('dossier-g-imp').textContent = gOrgDisp;
  const scaleEl = document.getElementById('dossier-scale-tier');
  if (scaleEl) {
    const parts = [];
    if (c.g_exp !== null && c.g_exp !== undefined && c.g_org_exp !== null && Math.abs(c.g_exp - c.g_org_exp) >= 0.0005) {
      parts.push(`Per-share (+buybacks) ${gExpDisp}`);
    }
    if (c.sales_1y !== null && c.sales_1y !== undefined) parts.push(`1Y sales ${fmtPct(c.sales_1y, true)}`);
    if (c.sales_cagr !== null && c.sales_cagr !== undefined) parts.push(`${c.sales_cagr_yrs ? c.sales_cagr_yrs + 'Y' : '10Y'} sales ${fmtPct(c.sales_cagr)}`);
    if (c.buyback_yield !== null && c.buyback_yield !== undefined && Math.abs(c.buyback_yield) >= 0.002) parts.push(`Buybacks ${fmtPct(c.buyback_yield, true)}`);
    scaleEl.textContent = parts.join(' - ');
  }
  document.getElementById('dossier-g-market').textContent = fmtGMarket(c);

  const dossierCapPair = effCapPair(c);
  document.getElementById('dossier-cap-our').textContent = dossierCapPair
    ? (dossierCapPair.isDefault ? '20y/20y* (default)' : `${dossierCapPair.mcap}y/${dossierCapPair.grru}y`)
    : '-';
  document.getElementById('dossier-cap-implied').textContent = fmtCapImplied(c.cap_implied, c.cap_implied_flag);
  const capMarginEl = document.getElementById('dossier-cap-margin');
  capMarginEl.textContent = fmtSignedYears(c.cap_gap);
  capMarginEl.style.color = (c.cap_gap !== null && c.cap_gap !== undefined) ? (c.cap_gap >= 0 ? 'var(--green)' : 'var(--red)') : 'var(--text-main)';
  const capMarginInline = document.getElementById('dossier-cap-margin-inline');
  if (capMarginInline) {
    if (c.cap_implied !== null && c.cap_implied !== undefined) {
      const gapCol = (c.cap_gap !== null && c.cap_gap !== undefined) ? (c.cap_gap >= 0 ? 'var(--green)' : 'var(--red)') : 'var(--text-dim)';
      capMarginInline.innerHTML = ` - Market CAP ${fmtCapImplied(c.cap_implied, c.cap_implied_flag)} (<span style="color:${gapCol}; font-weight:600;">${fmtSignedYears(c.cap_gap)}</span>)`;
    } else {
      capMarginInline.textContent = '';
    }
  }

  // Fin note (formatted into plain English for display; raw c.fin_note kept untouched for engine checks)
  const fnBox = document.getElementById('dossier-fin-note-box');
  if (c.fin_note) {
    const fnEl = document.getElementById('dossier-fin-note');
    if (fnEl) fnEl.innerHTML = formatFinNoteForDisplay(c.fin_note);
    fnBox.style.display = 'block';
  } else {
    fnBox.style.display = 'none';
  }

  // Thesis section visibility (Layer 3)
  const thesisSec = document.getElementById('dossier-thesis-section');
  if (thesisSec) {
    const hasSegs = Boolean(c.qual && Array.isArray(c.qual.segments) && c.qual.segments.length);
    const hasKpi = Boolean(c.qual && c.qual.kpi_trigger && String(c.qual.kpi_trigger).trim());
    thesisSec.style.display = (c.note || c.g3m_moat_note || c.g4n_note || hasSegs || hasKpi) ? 'block' : 'none';
  }

  // Deep-Dive Accordions (Layer 4): status pills + deterministic open/close state
  const accRating = document.getElementById('dossier-acc-rating');
  const accRatingBadge = document.getElementById('dossier-acc-rating-badge');
  const accRatingBody = document.getElementById('dossier-rating-audit-body');
  if (accRating) {
    const rat = getEquityRating(c);
    const notch = getEquityRatingNotch(c);
    const rrp = c.rrp_score ?? (c.q_audit && c.q_audit.rrp);
    const ppp = c.ppp_score ?? (c.q_audit && c.q_audit.ppp);
    const mods = c.rating_modifiers || (c.q_audit && c.q_audit.rating_mods) || [];
    accRating.open = false;
    if (accRatingBody) {
      accRatingBody.innerHTML = renderRatingAuditHtml(c);
    }
    if (accRatingBadge) {
      if (rat === 'NR') {
        accRatingBadge.textContent = 'Unrated';
        accRatingBadge.className = 'dossier-acc-badge is-warn';
      } else {
        const modTag = mods.length ? ' - adjusted' : '';
        accRatingBadge.textContent = `Tier ${rrp} × Tier ${ppp} → ${notch}${modTag}`;
        accRatingBadge.className = 'dossier-acc-badge ' + (['AAA', 'AA'].includes(rat) ? 'is-ok' : (rat === 'A' ? 'is-info' : (rat === 'BBB' ? 'is-warn' : 'is-fail')));
      }
    }
  }

  const accCap = document.getElementById('dossier-acc-cap');
  const accCapBadge = document.getElementById('dossier-acc-cap-badge');
  if (accCap) {
    accCap.open = false;
    if (accCapBadge) {
      const capPart = c.g4_cap ? `CAP ${c.g4_cap}y` : (hasMoatArchetype(c) ? '20y default' : 'Unscored');
      const gapPart = (c.cap_gap !== null && c.cap_gap !== undefined) ? ` (${fmtSignedYears(c.cap_gap)} vs market)` : '';
      accCapBadge.textContent = `${capPart}${gapPart}`;
      accCapBadge.className = 'dossier-acc-badge ' + ((c.cap_gap !== null && c.cap_gap !== undefined && c.cap_gap >= 0) ? 'is-ok' : 'is-info');
    }
  }

  const accAudit = document.getElementById('dossier-acc-audit');
  const accAuditBadge = document.getElementById('dossier-acc-audit-badge');
  if (accAudit) {
    const flagCnt = Number(c.g6_flags || 0);
    const g6Failed = (c.g6_cash === 'N' || c.g6_answer === 'N' || (c.gate_status && c.gate_status['6'] === 'fail'));
    accAudit.open = Boolean(flagCnt > 0 || g6Failed);
    if (accAuditBadge) {
      if (g6Failed) {
        accAuditBadge.textContent = flagCnt > 0 ? `✕ Gate 5 fail (${flagCnt} flag${flagCnt === 1 ? '' : 's'})` : '✕ Gate 5 fail';
        accAuditBadge.className = 'dossier-acc-badge is-fail';
      } else if (flagCnt > 0) {
        accAuditBadge.textContent = `⚠ ${flagCnt} of 4 flags`;
        accAuditBadge.className = 'dossier-acc-badge is-warn';
      } else {
        accAuditBadge.textContent = '✓ 0 of 4 flags';
        accAuditBadge.className = 'dossier-acc-badge is-ok';
      }
    }
  }

  const accEv = document.getElementById('dossier-acc-evidence');
  const accEvBadge = document.getElementById('dossier-acc-evidence-badge');
  if (accEv) {
    const hasEv = Boolean(c.evidence);
    const hasFn = Boolean(c.fin_note);
    accEv.open = false;
    accEv.style.display = (hasEv || hasFn) ? 'block' : 'none';
    if (accEvBadge) {
      accEvBadge.textContent = (hasEv && hasFn) ? 'Evidence and notes' : (hasEv ? 'Evidence' : 'Financial notes');
      accEvBadge.className = 'dossier-acc-badge';
    }
  }

  // Populate Valuation, Ratios, and Value Line panes
  populateValuationAudit(c);
  initValuationSandbox(c);
  frPayoutYear = null;
  renderFinancialRatios(c);
  renderValueLine(c);
  setDossierTab(currentDossierTab);
}

function closeDrawer() {
  closeDossierExportMenu();
  if (typeof _vlActiveDismiss === 'function') {
    _vlActiveDismiss();
    _vlActiveDismiss = null;
  }
  document.getElementById('drawer-overlay').classList.remove('open');
  const drawerEl = document.getElementById('dossier-drawer');
  if (drawerEl) {
    drawerEl.classList.remove('open');
    drawerEl.setAttribute('aria-hidden', 'true');
  }
  document.documentElement.classList.remove('drawer-open');
  document.body.classList.remove('drawer-open');
  const steppedId = drawerStepped ? selectedCompanyId : null;
  let steppedTarget = null;
  if (steppedId) {
    const steppedCard = document.querySelector(`.company-card[data-id="${steppedId}"]`);
    const steppedRow = document.querySelector(`tbody tr[data-id="${steppedId}"]`);
    steppedTarget = (viewMode === 'cards') ? (steppedCard || steppedRow) : (steppedRow || steppedCard);
  }
  if (steppedTarget && typeof steppedTarget.scrollIntoView === 'function') {
    steppedTarget.scrollIntoView({ block: 'nearest' });
    lastDrawerTriggerEl = steppedTarget;
  } else if (drawerSavedScrollY > 0 && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(0, drawerSavedScrollY);
  }
  drawerSavedScrollY = 0;
  drawerStepped = false;
  selectedCompanyId = null;
  document.querySelectorAll('tbody tr').forEach(tr => tr.classList.remove('selected'));
  document.querySelectorAll('.company-card').forEach(card => card.classList.remove('selected'));
  if (lastDrawerTriggerEl && typeof lastDrawerTriggerEl.focus === 'function') {
    if (!lastDrawerTriggerEl.hasAttribute('tabindex') && lastDrawerTriggerEl.tabIndex < 0) {
      lastDrawerTriggerEl.setAttribute('tabindex', '-1');
    }
    lastDrawerTriggerEl.focus({ preventScroll: true });
  }
  lastDrawerTriggerEl = null;
}

// --- 2nd Tab: Valuation Engine Audit & Sandbox Logic ---
let currentDossierTab = 'overview';
let sbBaseline = {};
let sbCurrent = {};

function formatFinNoteForDisplay(rawNote) {
  const stripped = String(rawNote || '').replace(/^\[auto\]\s*/i, '').trim();
  if (!stripped) return '';
  const parts = stripped.split(/;\s*/).map(s => s.trim()).filter(Boolean);
  const translate = (tok) => {
    let m;
    if ((m = tok.match(/^continuing-ops NI used:\s*(.+)$/i)))
      return `Continuing-operations net income used for ${m[1]} (discontinued items excluded).`;
    if ((m = tok.match(/^non-cash earnings spike left out of peak:\s*(.+)$/i)))
      return `Non-cash earnings spike excluded from peak Owner EPS (${m[1]}).`;
    if ((m = tok.match(/^tax benefit normalized:\s*(.+)$/i)))
      return `One-time tax benefit normalized in ${m[1]}.`;
    if (/^dividends\s*=\s*DPS/i.test(tok))
      return 'Dividends calculated from per-share DPS × shares (cash-flow statement includes special or minority dividends).';
    if (/^short history$/i.test(tok))
      return 'Short public financial history (fewer than 5 full fiscal years available).';
    if ((m = tok.match(/^earnings dominated by non-cash marks\s*\((.+)\)$/i)))
      return `Reported net income is heavily affected by non-cash mark-to-market swings (${m[1]}).`;
    if (/^too few months for cycle multiples$/i.test(tok))
      return 'Too few trading months available to compute a 5-year historical P/E range.';
    if ((m = tok.match(/^turnaround from prior-cycle loss\s*\((.+)\)$/i)))
      return `Recent turnaround following a prior-cycle loss (${m[1]}).`;
    if ((m = tok.match(/^multiples over (\d+) months$/i)))
      return `Historical P/E range covers ${m[1]} months of available trading history.`;
    if ((m = tok.match(/^cycle multiples omitted\s*\((.+)\)$/i)))
      return `Historical P/E range omitted due to loss periods (${m[1]}).`;
    if ((m = tok.match(/^share count changed since\s*(.+)$/i)))
      return `Diluted share count changed materially since ${m[1]}.`;
    if ((m = tok.match(/^(\d+) loss months skipped in multiples$/i)))
      return `${m[1]} loss-making months excluded from historical P/E range.`;
    if ((m = tok.match(/^all recent years spiked\s*\((.+)\)$/i)))
      return `All recent years showed unusually large earnings spikes (${m[1]}).`;
    if ((m = tok.match(/^dividend yield\s+([\d.]+%)\s+unverified/i)))
      return `Reported dividend yield (${m[1]}) unverified (cash-flow dividends may include minority payouts).`;
    if (/^pre-listing carve-out financials$/i.test(tok))
      return 'Includes pre-listing carve-out financial statements.';
    if ((m = tok.match(/^currency switch unresolved\s*\((.+)\)$/i)))
      return `Unresolved reporting currency switch (${m[1]}); routed to No data.`;
    if ((m = tok.match(/^PAR inputs mirrored from\s+(.+)$/i)))
      return `Valuation inputs mirrored from dual-listed primary listing (${m[1]}).`;
    if ((m = tok.match(/^stale fundamentals\s*\((.+)\)$/i)))
      return `Financial statements are stale (${m[1]}); routed to No data.`;
    if (/^market cap n\/a/i.test(tok))
      return 'Market capitalization unavailable (missing FX rate or share count).';
    if (/^PAR inputs n\/a/i.test(tok))
      return 'Valuation inputs unavailable (missing Owner EPS or FX rate).';
    const clean = tok.replace(/^\[auto\]\s*/i, '');
    return clean.charAt(0).toUpperCase() + clean.slice(1) + (clean.endsWith('.') ? '' : '.');
  };
  if (parts.length === 1) return escHtml(translate(parts[0]));
  return `<ul style="margin: 4px 0 0 16px; padding: 0; display: flex; flex-direction: column; gap: 3px;">${parts.map(p => `<li>${escHtml(translate(p))}</li>`).join('')}</ul>`;
}

function setDossierTab(tab) {
  currentDossierTab = tab;
  if (typeof _vlActiveDismiss === 'function') {
    _vlActiveDismiss();
    _vlActiveDismiss = null;
  }
  let activeTabBtn = null;
  document.querySelectorAll('.dossier-tab-btn').forEach(btn => {
    const isActive = btn.id === `tab-btn-dossier-${tab}`;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) activeTabBtn = btn;
  });
  document.querySelectorAll('.dossier-tab-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === `pane-dossier-${tab}`);
  });
  const navEl = activeTabBtn && typeof activeTabBtn.closest === 'function' ? activeTabBtn.closest('.drawer-nav') : null;
  if (activeTabBtn && navEl && navEl.scrollWidth > navEl.clientWidth) {
    const targetLeft = activeTabBtn.offsetLeft - Math.max(12, (navEl.clientWidth - activeTabBtn.offsetWidth) / 2);
    navEl.scrollLeft = Math.max(0, targetLeft);
  }
  const statusBadgesEl = document.getElementById('dossier-status-badges');
  if (statusBadgesEl) statusBadgesEl.scrollLeft = 0;
  const drawerBody = document.getElementById('dossier-content');
  if (drawerBody) drawerBody.scrollTop = 0;
  if (tab === 'ratios' && frCurrentCompany) renderFinancialRatios(frCurrentCompany);
  if (tab === 'valueline' && vlCurrentCompany) renderValueLine(vlCurrentCompany);
}

function populateValuationAudit(c) {
  const P = parParams(c);
  const k = (c.disc_rate !== null && c.disc_rate !== undefined) ? c.disc_rate : (c.bs_fin ? P.k_fin : P.k);
  // 1. Moat CAP, Growth Runway & Hurdle Rate
  const ca = c.c_audit || null;
  const hasAssignedCap = c.g4_cap !== null && c.g4_cap !== undefined && c.g4_cap !== '';
  const hasDefCap = !hasAssignedCap && hasMoatArchetype(c);
  const effNRoic = hasAssignedCap ? Number(c.g4_cap) : (hasDefCap ? 20 : null);
  const rawCapG = (c.cap_g_fade !== null && c.cap_g_fade !== undefined) ? Number(c.cap_g_fade) : ((c.cap_dcf !== null && c.cap_dcf !== undefined) ? Number(c.cap_dcf) : effNRoic);
  const effNG = (effNRoic !== null && rawCapG !== null) ? Math.min(effNRoic, rawCapG) : effNRoic;
  const hasTwoClockDiff = effNRoic !== null && effNG !== null && effNG !== effNRoic;
  const rwTag = (c.rw !== null && c.rw !== undefined) ? 'analyst' : 'sector baseline';
  document.getElementById('audit-cap-summary').textContent = hasAssignedCap
    ? `CAP ${effNRoic}y, growth ${effNG}y (${rwTag})`
    : (hasDefCap ? '20y default (CAP and growth)' : 'Unassigned');
  document.getElementById('audit-cap-years').textContent = hasAssignedCap
    ? `${effNRoic} years`
    : (hasDefCap ? '20 years (default)' : 'None');
  const capTierText = (ca && ca.tier_lbl)
    ? `${ca.tier_lbl}${ca.mono ? ', chokepoint ceiling' : ''}${c.cap_fatal ? ', major threat' : ''}`
    : ((c.g4_cap >= 10 && !c.cap_fatal) ? `Gate 4 pass (${c.g4_cap}y)` : (hasAssignedCap ? (c.cap_fatal ? 'Rejected (major threat)' : 'Rejected (<10y)') : (hasDefCap ? 'Default moat (20y)' : 'Unassigned')));
  document.getElementById('audit-cap-tier').textContent = capTierText;

  const capGYearsEl = document.getElementById('audit-capg-years');
  const capGTierEl = document.getElementById('audit-capg-tier');
  if (capGYearsEl) {
    capGYearsEl.textContent = (effNG !== null && hasAssignedCap) ? `${effNG} years` : (hasDefCap ? '20 years (default)' : 'None');
    capGYearsEl.style.color = hasTwoClockDiff ? 'var(--amber)' : 'var(--text-main)';
  }
  if (capGTierEl) {
    if (ca && ca.rw_tier_lbl && hasAssignedCap) {
      const bindShort = ca.bind === 'REINVESTMENT_RUNWAY' ? 'limited by runway' : (ca.bind === 'MOAT_DURABILITY' ? 'limited by CAP' : 'matched');
      capGTierEl.textContent = `${ca.rw_tier_lbl}, ${rwTag}, ${bindShort}`;
    } else if (hasAssignedCap) {
      capGTierEl.textContent = `${rwTag}`;
    } else {
      capGTierEl.textContent = 'Unassigned';
    }
  }

  document.getElementById('audit-cap-rate').textContent = `${(k * 100).toFixed(2)}%`;
  document.getElementById('audit-cap-rate-sub').textContent = c.bs_fin ? 'Balance-sheet financial' : 'Operating company or fee financial';
  document.getElementById('audit-cap-market').textContent = fmtCapImplied(c.cap_implied, c.cap_implied_flag);
  document.getElementById('audit-cap-gap').textContent = (c.cap_gap !== null && c.cap_gap !== undefined) ? `${fmtSignedYears(c.cap_gap)} CAP margin` : '-';
  document.getElementById('audit-moat-arch').textContent = c.g3a_moat_archetype || 'None';
  const pricingMap = {
    'Y': 'Pass (at or above inflation and ROIC ≥ 12%)',
    'N': 'Fail (below inflation or sub-hurdle)',
    '2': 'High pricing power (score 2)',
    '1': 'Moderate pricing power (score 1)',
    '0': 'No pricing power (score 0)'
  };
  document.getElementById('audit-moat-pricing').textContent = pricingMap[c.g3b_pricing] || (c.g3b_pricing || 'Unassigned');
  const capDerivEl = document.getElementById('audit-cap-derivation');
  if (capDerivEl) {
    const derivHtml = renderCapBreakdownHtml(c);
    capDerivEl.innerHTML = derivHtml || '<span style="font-size:11px; color:var(--text-dim);">Gate 3/4 CAP not yet assigned.</span>';
  }

  // 2. Growth Rate, Buybacks & RONIC
  document.getElementById('audit-gexp-summary').textContent = `${fmtPct(c.g_org_exp)} → ${fmtPct(c.g_exp)}`;
  document.getElementById('audit-sales1y-val').textContent = fmtPct(c.sales_1y, true);
  document.getElementById('audit-opcost1y-val').textContent = fmtPct(c.opcost_1y, true);
  document.getElementById('audit-bb-val').textContent = fmtPct(c.buyback_yield, true);
  const hasOc = c.opcost_cagr !== null && c.opcost_cagr !== undefined;
  const hasS = c.sales_cagr !== null && c.sales_cagr !== undefined;
  const growthBase = hasS ? c.sales_cagr : (hasOc ? c.opcost_cagr : null);
  document.getElementById('audit-gdemand-val').textContent = growthBase !== null ? fmtPct(growthBase) : '-';
  document.getElementById('audit-salescagr-val').textContent = fmtPct(c.sales_cagr);
  document.getElementById('audit-salesyrs-val').textContent = c.sales_cagr_yrs ? `${c.sales_cagr_yrs}Y` : '10Y';
  document.getElementById('audit-opcostcagr-val').textContent = fmtPct(c.opcost_cagr);
  document.getElementById('audit-oecagr-val').textContent = fmtPct(c.cagr_oe_eps);
  const gwEl = document.getElementById('audit-g-waterfall');
  if (gwEl) {
    const ga = c.g_audit;
    if (ga && ga.steps && ga.steps.length) {
      const ruleLabelMap = {
        REV_P50: 'Sales-anchored',
        REV_P25: 'Sales-anchored',
        EARN_EROSION_HALF: '⚠ 50% earnings erosion cut',
        LOSS_TAINTED_ZERO: '⚠ Loss history (0% cap)',
        LOSS_TAINTED_HALF_EXCESS: '⚠ Loss history haircut',
        REFRANCHISING_GUARD: 'Refranchising adjustment',
        NO_DATA: 'No data'
      };
      const rLbl = ruleLabelMap[ga.rule] || fmtAuditFlag(ga.rule);
      const rColor = (ga.rule && ga.rule.startsWith('LOSS_') || ga.rule === 'EARN_EROSION_HALF')
        ? 'var(--amber)' : (ga.rule === 'REFRANCHISING_GUARD' ? 'var(--accent)' : 'var(--text-main)');
      const tamLbl = ga.tam ? (GROWTH_TAM_LABELS[ga.tam] || '') : '';
      const tamPriorHtml = (tamLbl && ga.gbase !== null && ga.gbase !== undefined && ga.pers !== null && ga.pers !== undefined)
        ? `<span>Market baseline: <b style="color:var(--text-main);">${escHtml(tamLbl)} (${fmtPct(ga.gbase)} base, ${Math.round(ga.pers * 100)}% weight)</b></span>`
        : '';
      const metaLine = `<div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:4px; color:var(--text-dim);">`
        + `<span>Window: <b style="color:var(--text-main);">FY${ga.w0} to FY${ga.w1}</b> (${ga.span}Y${ga.rst ? ', reset FY' + ga.rst : ''})</span>`
        + `<span>10Y dilution: <b style="color:${ga.dil > 1.05 ? 'var(--amber)' : 'var(--text-main)'};">${ga.dil !== null && ga.dil !== undefined ? ga.dil.toFixed(2) + 'x' : '1.00x'}</b></span>`
        + `<span>Check: <b style="color:${rColor};">${escHtml(rLbl)}</b></span>`
        + tamPriorHtml
        + `<span>10Y medians: <b style="color:var(--text-muted);">sales ${fmtPct(ga.rev50)}, operating profit ${fmtPct(ga.nop50)}, owner earnings ${fmtPct(ga.oe50)}</b></span>`
        + `</div>`;
      const stepRows = ga.steps.filter(st => st.l !== 'L0').map(st => {
        const vTxt = st.v !== null && st.v !== undefined ? fmtPct(st.v) : '—';
        const dTxt = st.d !== null && st.d !== undefined ? fmtPct(st.d, true) : '';
        const dCol = (st.d !== null && st.d < -0.0001) ? 'var(--amber)' : ((st.d !== null && st.d > 0.0001) ? 'var(--green)' : 'var(--text-dim)');
        const isFinal = st.l === 'L5a';
        const cleanLbl = GROWTH_STEP_LABELS[st.l] || st.lbl;
        return `<div title="${escHtml(cleanAuditTooltip(st.t || ''))}" style="display:flex; justify-content:space-between; gap:8px; padding:1.5px 0; ${isFinal ? 'margin-top:6px; color:var(--text-main); font-weight:600;' : ''}">`
          + `<span>${escHtml(cleanLbl)}</span>`
          + `<span style="white-space:nowrap; font-variant-numeric:tabular-nums;"><b style="color:${isFinal ? 'var(--accent)' : 'var(--text-main)'};">${vTxt}</b>${dTxt ? ` <span style="color:${dCol};">(${dTxt})</span>` : ''}</span>`
          + `</div>`;
      }).join('');
      gwEl.innerHTML = metaLine + stepRows;
    } else {
      gwEl.innerHTML = '<span style="color:var(--text-dim);">Detailed growth breakdown unavailable (fallback growth rate used).</span>';
    }
  }
  document.getElementById('audit-roic-val').textContent = `${fmtPct(c.roic_used)} → ${fmtPct(c.roic_exp)}`;
  document.getElementById('audit-roictang-val').textContent = fmtPct(c.roic_operating);
  document.getElementById('audit-roicgaap-val').textContent = fmtPct(c.roic_median);
  document.getElementById('audit-mashare-val').textContent = (c.ma_reinvest !== null && c.ma_reinvest !== undefined)
    ? `${fmtPct(c.ma_reinvest)} of profit → ${c.ma_alpha ? fmtPct(c.ma_alpha) + ' of growth bought' : 'organic'}` : '-';
  document.getElementById('audit-retention-val').textContent = fmtPct(c.retention_rate);
  const rwEl = document.getElementById('audit-ronic-waterfall');
  if (rwEl) {
    const ra = c.r_audit;
    if (ra && ra.steps && ra.steps.length) {
      const stCol = ra.status === 'VALUE_CREATING' ? 'var(--green)'
        : (ra.status === 'NAV_ANCHORED' ? 'var(--accent)' : 'var(--amber)');
      const rStatusMap = {
        VALUE_CREATING: 'Above hurdle rate',
        MA_DILUTED: 'Diluted by M&A (≤ hurdle)',
        SUB_HURDLE: 'Low reinvestment return (≤ hurdle)',
        NAV_ANCHORED: 'Book-value anchored',
        NO_DATA: 'Fallback (no ROIC data)'
      };
      const cleanSrc = RONIC_SOURCE_LABELS[ra.src] || ra.src || '18% default';
      const cleanSt = rStatusMap[ra.status] || ra.status_lbl || ra.status;
      const rMeta = `<div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:4px; color:var(--text-dim);">`
        + `<span>Basis: <b style="color:var(--text-main);">${ra.gaap ? 'GAAP / ROE' : 'Tangible operating'}</b></span>`
        + `<span>Source: <b style="color:var(--text-muted);">${escHtml(cleanSrc)}</b></span>`
        + `<span>Status: <b style="color:${stCol};">${escHtml(cleanSt)}</b></span>`
        + `<span>Terminal RONIC: <b style="color:var(--text-main);">${fmtPct(ra.rterm)}</b></span>`
        + `</div>`;
      const rRows = ra.steps.map(st => {
        const isSpread = st.l === 'L4';
        const isFinal = st.l === 'L3';
        const vTxt = st.v !== null && st.v !== undefined ? fmtPct(st.v, isSpread) : '—';
        const dTxt = st.d !== null && st.d !== undefined && Math.abs(st.d) > 0.0001 ? fmtPct(st.d, true) : '';
        const dCol = (st.d !== null && st.d < -0.0001) ? 'var(--amber)' : ((st.d !== null && st.d > 0.0001) ? 'var(--green)' : 'var(--text-dim)');
        const valCol = isFinal ? 'var(--accent)' : (isSpread ? (st.v > 0 ? 'var(--green)' : 'var(--amber)') : 'var(--text-main)');
        const cleanLbl = RONIC_STEP_LABELS[st.l] || st.lbl;
        return `<div title="${escHtml(cleanAuditTooltip(st.t || ''))}" style="display:flex; justify-content:space-between; gap:8px; padding:1.5px 0; ${isFinal ? 'margin-top:6px; color:var(--text-main); font-weight:600;' : ''}">`
          + `<span>${escHtml(cleanLbl)}</span>`
          + `<span style="white-space:nowrap; font-variant-numeric:tabular-nums;"><b style="color:${valCol};">${vTxt}</b>${dTxt ? ` <span style="color:${dCol};">(${dTxt})</span>` : ''}</span>`
          + `</div>`;
      }).join('');
      const rAuditFlags = (ra.flags || []).filter(f => f !== 'RD_ROIC_SUB_HURDLE' && f !== 'RD_RAMP_EARNINGS_DRAG');
      const rFlagHtml = rAuditFlags.length
        ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">${rAuditFlags.map(f => `<span style="display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; font-weight:600; background:rgba(56,189,248,0.14); color:var(--accent); border:1px solid rgba(56,189,248,0.35);">${escHtml(fmtAuditFlag(f))}</span>`).join('')}</div>`
        : '';
      rwEl.innerHTML = rMeta + rFlagHtml + rRows;
    } else {
      rwEl.innerHTML = '<span style="color:var(--text-dim);">Detailed RONIC breakdown unavailable.</span>';
    }
  }
  const rdDiagEl = document.getElementById('audit-rd-diag');
  if (rdDiagEl) {
    const rdRoic = (c.roic_rd_adj !== null && c.roic_rd_adj !== undefined) ? c.roic_rd_adj : (c.r_audit && c.r_audit.rd_roic);
    const rdInt = (c.rd_intensity !== null && c.rd_intensity !== undefined) ? c.rd_intensity : (c.r_audit && c.r_audit.rd_int);
    const rdLift = (c.rd_nopat_lift !== null && c.rd_nopat_lift !== undefined) ? c.rd_nopat_lift : (c.r_audit && c.r_audit.rd_lift);
    const rFlags = (c.r_audit && Array.isArray(c.r_audit.flags)) ? c.r_audit.flags : [];
    if (rdRoic !== null && rdRoic !== undefined) {
      const liftCol = (rdLift !== null && rdLift !== undefined) ? (rdLift >= 0.25 ? 'var(--accent)' : (rdLift < -0.15 ? 'var(--amber)' : 'var(--text-main)')) : 'var(--text-muted)';
      let badges = '';
      if (rFlags.includes('RD_ROIC_SUB_HURDLE')) {
        badges += ` <span title="Tangible ROIC drops below 12% if 5 years of R&amp;D are capitalized (reference only; does not change DCF)." style="display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; font-weight:600; background:rgba(245,158,11,0.16); color:var(--amber); border:1px solid rgba(245,158,11,0.35);">⚠ R&amp;D below hurdle</span>`;
      }
      if (rFlags.includes('RD_RAMP_EARNINGS_DRAG')) {
        badges += ` <span title="Rising R&amp;D spend lowers latest operating profit by at least 25% while R&amp;D-adjusted ROIC stays at or above 15% (reference only)." style="display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; font-weight:600; background:rgba(56,189,248,0.14); color:var(--accent); border:1px solid rgba(56,189,248,0.35);">ℹ R&amp;D growth ramp</span>`;
      }
      rdDiagEl.style.display = 'block';
      rdDiagEl.innerHTML = `<div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">`
        + `<span title="Estimated ROIC if 5 years of R&amp;D spending were capitalized (reference only; does not change DCF RONIC).">R&amp;D-adjusted ROIC: <b style="color:var(--text-main);">${fmtPct(rdRoic)}</b></span>`
        + `<span title="Latest full-year R&amp;D expense as a percentage of revenue.">R&amp;D / revenue: <b style="color:var(--text-muted);">${fmtPct(rdInt)}</b></span>`
        + `<span title="Latest net after-tax R&amp;D investment divided by operating profit. Positive means rising R&amp;D is depressing reported earnings; negative means R&amp;D cuts are lifting earnings.">Net R&amp;D profit impact: <b style="color:${liftCol};">${rdLift !== null && rdLift !== undefined ? fmtPct(rdLift, true) : '-'}</b></span>`
        + badges
        + `</div>`;
    } else {
      rdDiagEl.style.display = 'none';
      rdDiagEl.innerHTML = '';
    }
  }
  const nRoicTxt = effNRoic !== null ? `${effNRoic}Y` : 'CAP';
  const nGTxt = effNG !== null ? `${effNG}Y` : nRoicTxt;
  const s1RoicYrs = effNRoic !== null ? Math.max(1, Math.floor(effNRoic / 5)) : null;
  const s1GYrs = effNG !== null ? Math.max(1, Math.floor(effNG / 5)) : s1RoicYrs;
  const s1RoicTxt = s1RoicYrs !== null ? ` (${s1RoicYrs}Y hold, then linear fade)` : '';
  const s1GTxt = s1GYrs !== null ? ` (${s1GYrs}Y hold, then linear fade)` : '';
  document.getElementById('audit-roic-note').innerHTML = c.ronic_le_r
    ? `<b style="color: var(--amber);">⚠ RONIC ${fmtPct(c.roic_exp)} ≤ hurdle ${(k * 100).toFixed(2)}%: growth adds no value, so fair P/E is capped at 1 / hurdle. Review capital base against the moat gates.</b>`
    : `RONIC holds steady for the first 20% of moat CAP (${nRoicTxt}${s1RoicTxt}) and fades linearly toward a conservative terminal level (capped at 20%).`;
  const caBoxEl = document.getElementById('box-cap-alloc');
  const caSpanEl = document.getElementById('audit-capalloc-span');
  const caHeadEl = document.getElementById('audit-capalloc-headline');
  const caBodyEl = document.getElementById('audit-capalloc-body');
  if (caBoxEl && caBodyEl) {
    const capAlloc = c.cap_alloc || null;
    if (capAlloc && capAlloc.n_yrs >= 4) {
      caBoxEl.style.display = '';
      if (caSpanEl) caSpanEl.textContent = `FY${capAlloc.fy0} to FY${capAlloc.fy1}`;
      const v1 = capAlloc.val_per_1;
      const vCol = (v1 !== null && v1 !== undefined)
        ? (v1 >= 1.5 ? 'var(--green)' : (v1 >= 1.0 ? 'var(--text-main)' : 'var(--amber)'))
        : 'var(--text-muted)';
      const vTxt = (v1 !== null && v1 !== undefined)
        ? `${fmtNum(v1, 2)}x per 1 retained`
        : (capAlloc.val_note || 'n/a');
      if (caHeadEl) {
        caHeadEl.style.color = vCol;
        caHeadEl.textContent = vTxt;
        caHeadEl.title = 'Multiple-neutral intrinsic value created per 1 unit of Owner Earnings retained: change in earning power (Owner Earnings divided by hurdle rate) divided by cumulative retained Owner Earnings.';
      }
      const mixTxt = `Organic ${Math.round((capAlloc.org_pct || 0) * 100)}% - Acquisitions ${Math.round((capAlloc.ma_pct || 0) * 100)}% - Dividends ${Math.round((capAlloc.div_pct || 0) * 100)}% - Buybacks ${Math.round((capAlloc.bb_pct || 0) * 100)}%`;
      const bbRatio = capAlloc.bb_px_fv;
      const bbCol = (bbRatio !== null && bbRatio !== undefined)
        ? (bbRatio <= 0.95 ? 'var(--green)' : (bbRatio <= 1.15 ? 'var(--text-main)' : 'var(--amber)'))
        : 'var(--text-muted)';
      const bbTimingTxt = (bbRatio !== null && bbRatio !== undefined)
        ? `${fmtNum(bbRatio, 2)}x fair value (${capAlloc.bb_lbl}, ${capAlloc.bb_yrs}Y)`
        : 'No repurchases matched';
      caBodyEl.innerHTML = `<span title="Share of cumulative positive Owner Earnings deployed into organic reinvestment, cash acquisitions, dividends, and share buybacks.">Deployment mix: <b style="color:var(--text-main);">${escHtml(mixTxt)}</b></span>`
        + `<span title="Buyback-weighted average year-end share price divided by point-in-time historical fair value across repurchase years (below 1.00x means repurchases occurred below fair value).">Buyback timing: <b style="color:${bbCol};">${escHtml(bbTimingTxt)}</b></span>`;
    } else {
      caBoxEl.style.display = 'none';
      caBodyEl.innerHTML = '';
    }
  }
  document.getElementById('audit-fade-val').textContent = fmtPct(c.g_org_exp);
  document.getElementById('audit-glog-val').textContent = fmtPct(c.g_exp);
  const holdTail = hasTwoClockDiff
    ? `, then holds flat during Years ${effNG + 1} to ${effNRoic} while RONIC finishes fading over moat CAP (${nRoicTxt}).`
    : ` (matching moat CAP).`;
  const priorBase = (c.g_audit && c.g_audit.gbase !== null && c.g_audit.gbase !== undefined) ? c.g_audit.gbase : P.g_base;
  const priorLbl = (c.g_audit && c.g_audit.tam && GROWTH_TAM_LABELS[c.g_audit.tam])
    ? `${fmtPct(priorBase)} ${GROWTH_TAM_LABELS[c.g_audit.tam].toLowerCase()} baseline`
    : `${fmtPct(priorBase)} inflation`;
  document.getElementById('audit-gformula').textContent = `Model growth (0% to ${fmtPct(P.g_anchor_max)} cap, pulled toward ${priorLbl}) holds steady for the first 20% of growth runway (${nGTxt}${s1GTxt}) and fades linearly to ${fmtPct(Math.min(c.g_org_exp || 0, P.g_base))}${holdTail}`;

  // Active Assumption Badge
  ['box-filter-supply', 'box-filter-demand', 'box-filter-fade', 'box-filter-gravity'].forEach(id => {
    const el = document.getElementById(id); if (el) el.classList.remove('binding');
  });
  const badge = document.getElementById('audit-binding-badge');
  const fadeTxt = hasTwoClockDiff
    ? `→ ${fmtPct(Math.min(c.g_org_exp || 0, P.g_base))} over ${nGTxt} runway (CAP ${nRoicTxt})`
    : `→ ${fmtPct(Math.min(c.g_org_exp || 0, P.g_base))} over ${nGTxt}`;
  let bindTxt;
  let isConstrained = false;
  if (c.g_org_exp !== null && c.g_org_exp >= P.g_anchor_max - 1e-6) {
    bindTxt = `${fmtPct(P.g_anchor_max)} cap applied`;
    isConstrained = true;
    document.getElementById('box-filter-gravity').classList.add('binding');
  } else if (hasS) {
    const ruleShort = {
      EARN_EROSION_HALF: 'earnings cut',
      LOSS_TAINTED_ZERO: 'loss cap',
      LOSS_TAINTED_HALF_EXCESS: 'loss haircut',
      REFRANCHISING_GUARD: 'refranchising'
    }[c.g_audit && c.g_audit.rule] || '';
    const gRuleTag = ruleShort ? ` (${ruleShort})` : '';
    isConstrained = Boolean(ruleShort);
    bindTxt = `Model growth ${fmtPct(c.g_org_exp)}${gRuleTag}`;
    document.getElementById('box-filter-demand').classList.add('binding');
  } else if (hasOc) {
    bindTxt = `Cost-based growth ${fmtPct(c.g_org_exp)}`;
    isConstrained = true;
    document.getElementById('box-filter-demand').classList.add('binding');
  } else {
    bindTxt = `Fallback growth ${fmtPct(c.g_org_exp)}`;
    isConstrained = true;
    document.getElementById('box-filter-gravity').classList.add('binding');
  }
  badge.textContent = `${bindTxt} ${fadeTxt}`;
  badge.className = isConstrained ? 'binding-badge active-constraint' : 'binding-badge';

  // 3. Fair P/E Breakdown
  document.getElementById('audit-dcf-rate').textContent = `Hurdle ${(k * 100).toFixed(2)}%`;
  document.getElementById('audit-tgrowth-sub').textContent = hasTwoClockDiff
    ? `Yrs 1 to ${effNRoic} (growth ${effNG}Y, CAP ${effNRoic}Y) at ${(k * 100).toFixed(2)}%`
    : `Yrs 1 to ${effNRoic || 'CAP'} FCF at ${(k * 100).toFixed(2)}%`;
  document.getElementById('audit-parmult-summary').textContent = `${fmtNum(c.par_mult)}x`;
  document.getElementById('audit-tgrowth-val').textContent = (c.pe_mm !== null && c.pe_mm !== undefined) ? `${fmtNum(c.pe_mm)}x` : '-';
  document.getElementById('audit-troic-val').textContent = (c.pe_mck !== null && c.pe_mck !== undefined) ? `${fmtNum(c.pe_mck)}x` : '-';
  document.getElementById('audit-rawpar-val').textContent = (c.pe_vd !== null && c.pe_vd !== undefined) ? `${fmtNum(c.pe_vd)}x` : '-';
  const auditTermMultEl = document.getElementById('audit-termmult-val');
  if (auditTermMultEl) auditTermMultEl.textContent = (c.term_mult !== null && c.term_mult !== undefined) ? `${fmtNum(c.term_mult)}x` : '-';
  const auditTermValEl = document.getElementById('audit-termval-val');
  if (auditTermValEl) auditTermValEl.textContent = fmtPrice(c.term_val, c.quote_currency);
  document.getElementById('audit-reinv-val').textContent = (c.reinv_eff !== null && c.reinv_eff !== undefined) ? `${Math.round(c.reinv_eff * 100)}%` : '-';
  const hasHistRange = (c.mult_low_5y !== null && c.mult_low_5y !== undefined && c.mult_high_5y !== null && c.mult_high_5y !== undefined);
  document.getElementById('audit-mh-val').textContent = hasHistRange ? `${fmtNum(c.mult_low_5y)}x to ${fmtNum(c.mult_high_5y)}x` : 'n/a (<12m trading)';
  document.getElementById('audit-peakeps-val').textContent = fmtPrice(c.peak_eps, c.quote_currency)
    + ((c.peak_oe_eps !== null && c.peak_oe_eps !== undefined && c.peak_eps !== null && c.peak_eps > 0 && c.peak_oe_eps > c.peak_eps * 1.005)
      ? ` (5-year peak ${fmtPrice(c.peak_oe_eps, c.quote_currency)} in FY${c.peak_oe_year ?? '?'})` : '');
}
