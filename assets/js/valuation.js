const SB_STEP_SNAP = (v) => Math.round(v * 2) / 2;      // sliders use step="0.5"
const PEAK_EPS_TOL = 1e-4;
const CAP_IMPLIED_MAX = 40;
const EXPANSION_BUDGET_M_MAX = {
  G1_SECULAR: 2.15,
  G2_STEADY: 1.65,
  G3_MATURE: 1.30,
  G4_SATURATED: 1.15,
};

function computeExpansionBudgetCeiling(gOrgExp, runwayTier, salesUsdM, rwVal, gBase = 0.030) {
  if (gOrgExp === null || gOrgExp === undefined || (gOrgExp - gBase) <= 0.005) return 30;
  let mMax = EXPANSION_BUDGET_M_MAX[runwayTier] || 1.65;
  if (rwVal === 2 || rwVal === '2') mMax = Math.max(mMax, 1.65);
  let bMax = Math.log(mMax);
  if (salesUsdM !== null && salesUsdM !== undefined && salesUsdM >= 100000.0) {
    bMax *= 0.80;
  } else if (salesUsdM !== null && salesUsdM !== undefined && salesUsdM >= 50000.0) {
    bMax *= 0.90;
  }
  return Math.max(3, Math.min(30, Math.round(bMax / (0.60 * (gOrgExp - gBase)))));
}

function solveImpliedCap(targetPe, g0, roic0, r = 0.075, gTerm = 0.030, finiteConc = false, mtmHoldco = false, roicTermMax = 0.20, nGHorizon = null, effCapRef = null) {
  if (targetPe === null || targetPe === undefined || targetPe <= 0 || g0 === null || g0 === undefined || roic0 === null || roic0 === undefined || r <= 0) {
    return { val: null, flag: null };
  }
  if (mtmHoldco) return { val: null, flag: 'nav_anchored' };
  const ngLim = (nGHorizon === null || nGHorizon === undefined)
    ? CAP_IMPLIED_MAX
    : Math.max(1, Math.min(CAP_IMPLIED_MAX, Math.round(Number(nGHorizon))));
  const pes = [];
  for (let n = 0; n <= CAP_IMPLIED_MAX; n++) {
    const ng = (n === 0) ? 0 : Math.min(n, ngLim);
    pes.push(explicitDcfMultiple(g0, roic0, n, r, gTerm, finiteConc, null, roicTermMax, ng).total);
  }
  const pe0 = pes[0];
  let maxPe = -Infinity;
  for (const p of pes) { if (p > maxPe) maxPe = p; }
  if (maxPe <= pe0 + 0.05) {
    if (targetPe <= pe0 + 1e-6) return { val: 0.0, flag: 'at_or_below_0y' };
    return { val: null, flag: 'no_value_creation' };
  }
  if (targetPe <= pe0 + 1e-6) return { val: 0.0, flag: 'at_or_below_0y' };
  if (targetPe >= pes[pes.length - 1] - 1e-6) return { val: CAP_IMPLIED_MAX, flag: 'above_40y' };
  const r1Floor = (x) => Math.floor(x * 10.0 + 0.5) / 10.0;
  const roots = [];
  for (let n = 0; n < CAP_IMPLIED_MAX; n++) {
    const p0 = pes[n], p1 = pes[n + 1];
    if (Math.abs(p0 - targetPe) <= 1e-9) {
      roots.push(n);
    } else if ((p0 - targetPe) * (p1 - targetPe) <= 0 && Math.abs(p1 - p0) > 1e-9) {
      roots.push(n + (targetPe - p0) / (p1 - p0));
    }
  }
  if (roots.length) {
    let chosen = roots[0];
    if (effCapRef !== null && effCapRef !== undefined && roots.length > 1) {
      chosen = roots.reduce((best, cur) => Math.abs(cur - effCapRef) < Math.abs(best - effCapRef) ? cur : best, roots[0]);
    }
    return { val: r1Floor(Math.max(0.0, Math.min(CAP_IMPLIED_MAX, chosen))), flag: 'ok' };
  }
  let bestN = 0, bestErr = Infinity;
  for (let n = 0; n <= CAP_IMPLIED_MAX; n++) {
    const err = Math.abs(pes[n] - targetPe);
    if (err < bestErr) { bestErr = err; bestN = n; }
  }
  return { val: bestN, flag: 'ok' };
}

function initValuationSandbox(c) {
  if (!c) return;

  const cap = (c.g4_cap !== null && c.g4_cap !== undefined) ? c.g4_cap : null;
  const effCapG = (c.cap_g_fade !== null && c.cap_g_fade !== undefined)
    ? c.cap_g_fade
    : ((c.cap_dcf !== null && c.cap_dcf !== undefined) ? c.cap_dcf : null);
  const ca = c.c_audit || {};
  const baseRunwayHorizon = (c.cap_runway_horizon !== null && c.cap_runway_horizon !== undefined)
    ? Number(c.cap_runway_horizon)
    : ((effCapG !== null && effCapG !== undefined) ? Number(effCapG) : null);
  const baseRunwayUncon = (ca.rw_uncon !== null && ca.rw_uncon !== undefined)
    ? Number(ca.rw_uncon)
    : baseRunwayHorizon;
  const capG = null;  // Auto-tracks category growth runway (and adjusts via Option 3 if growth shifts)

  // Growth slider = sales WLS CAGR (moving it shifts sales, OpCost and Owner EPS growth by the same delta)
  const baseGrowth = (c.sales_cagr !== null && c.sales_cagr !== undefined) ? c.sales_cagr
    : ((c.cagr_oe_eps !== null && c.cagr_oe_eps !== undefined) ? c.cagr_oe_eps
    : ((c.sales_1y !== null && c.sales_1y !== undefined) ? c.sales_1y
    : ((c.g_org_exp !== null && c.g_org_exp !== undefined) ? c.g_org_exp : 0.08)));
  const salescagr = baseGrowth * 100;
  // RONIC slider starts at the RONIC₀ the DCF actually uses (after M&A blend and cap); moving it sets RONIC₀
  // directly (Python par_valuation scenario["ronic0"], a what-if only) so touching it never jumps.
  const roic = (c.roic_exp !== null && c.roic_exp !== undefined) ? (c.roic_exp * 100)
    : ((c.roic_used !== null && c.roic_used !== undefined) ? (c.roic_used * 100) : 18.0);
  const peakeps = (c.peak_eps !== null && c.peak_eps !== undefined && c.peak_eps > 0) ? c.peak_eps : null;
  const gest = null;   // what-if growth input starts empty (no analyst overrides)

  sbBaseline = {
    cap, capG, baseRunwayHorizon, baseRunwayUncon,
    salescagr, salescagrSnap: SB_STEP_SNAP(salescagr), roic, roicSnap: SB_STEP_SNAP(roic), peakeps, gest
  };
  sbCurrent = { cap, capG, capGAuto: true, salescagr: sbBaseline.salescagrSnap, roic: sbBaseline.roicSnap, peakeps, gest };

  syncSandboxInputs();
  recalcSandboxValuation();
}

function syncSandboxInputs() {
  const c = SCREENER_DATA.companies.find(item => item.id === selectedCompanyId) || {};
  const effCapDisp = (sbCurrent.cap !== null && sbCurrent.cap !== undefined) ? sbCurrent.cap : 20;

  document.querySelectorAll('.cap-pill-btn[data-cap]').forEach(btn => {
    btn.classList.toggle('active', sbCurrent.cap !== null && parseInt(btn.dataset.cap, 10) === sbCurrent.cap);
  });
  const sCap = document.getElementById('sb-slider-cap');
  if (sCap) sCap.value = effCapDisp;
  const capEl = document.getElementById('sb-val-cap');
  if (capEl) capEl.textContent = sbCurrent.cap !== null ? `${sbCurrent.cap}y` : 'Unassigned (20y default)';

  document.querySelectorAll('.cap-pill-btn[data-capg]').forEach(btn => {
    const dg = btn.dataset.capg;
    const isActive = (dg === 'auto')
      ? Boolean(sbCurrent.capGAuto)
      : (!sbCurrent.capGAuto && sbCurrent.capG !== null && parseInt(dg, 10) === sbCurrent.capG);
    btn.classList.toggle('active', isActive);
  });
  const capGAutoVal = (sbBaseline && sbBaseline.baseRunwayHorizon !== null && sbBaseline.baseRunwayHorizon !== undefined)
    ? sbBaseline.baseRunwayHorizon
    : effCapDisp;
  const sliderCapGVal = sbCurrent.capGAuto ? Math.min(effCapDisp, capGAutoVal) : (sbCurrent.capG !== null ? sbCurrent.capG : effCapDisp);
  const sCapG = document.getElementById('sb-slider-capg');
  if (sCapG) sCapG.value = Math.max(0, Math.min(30, sliderCapGVal));
  const capGEl = document.getElementById('sb-val-capg');
  if (capGEl) {
    if (sbCurrent.capGAuto) {
      const effGDisp = Math.min(effCapDisp, capGAutoVal);
      capGEl.textContent = capGAutoVal > effCapDisp
        ? `Auto (${effGDisp}y, capped by ${effCapDisp}y CAP)`
        : `Auto (${effGDisp}y)`;
    } else if (sbCurrent.capG === null) {
      capGEl.textContent = `Auto (${effCapDisp}y)`;
    } else if (sbCurrent.capG > effCapDisp) {
      capGEl.textContent = `${effCapDisp}y (capped by ${effCapDisp}y CAP)`;
    } else {
      capGEl.textContent = `${sbCurrent.capG}y`;
    }
  }

  // Sliders with dynamic min/max adjustment to avoid clipping outliers
  const sCagr = document.getElementById('sb-slider-salescagr');
  if (sCagr) {
    sCagr.min = Math.min(-20, Math.floor(sbCurrent.salescagr - 5));
    sCagr.max = Math.max(40, Math.ceil(sbCurrent.salescagr + 5));
    sCagr.value = sbCurrent.salescagr;
    document.getElementById('sb-val-salescagr').textContent = `${sbCurrent.salescagr.toFixed(1)}%`;
  }
  const sRoic = document.getElementById('sb-slider-roic');
  if (sRoic) {
    sRoic.min = Math.min(0, Math.floor(sbCurrent.roic - 5));
    sRoic.max = Math.max(150, Math.ceil(sbCurrent.roic + 10));
    sRoic.value = sbCurrent.roic;
    document.getElementById('sb-val-roic').textContent = `${sbCurrent.roic.toFixed(1)}%`;
  }
  const lblRoicText = document.getElementById('sb-label-roic-text');
  if (lblRoicText) {
    lblRoicText.textContent = `RONIC (${c.uses_gaap_roic ? (c.bs_fin ? 'ROE' : (c.roic_source === 'roe_median' ? 'ROE, invested capital ≤ 0' : 'GAAP ROIC')) : 'tangible ROIC'}):`;
  }
  const holdcoHint = document.getElementById('sb-holdco-hint');
  if (holdcoHint) holdcoHint.style.display = c.mtm_holdco ? 'block' : 'none';

  const inPeak = document.getElementById('sb-input-peakeps');
  if (inPeak) inPeak.value = (sbCurrent.peakeps !== null && sbCurrent.peakeps !== undefined) ? sbCurrent.peakeps.toFixed(2) : '';
  const valPeakEl = document.getElementById('sb-val-peakeps');
  if (valPeakEl) valPeakEl.textContent = (sbCurrent.peakeps !== null && sbCurrent.peakeps !== undefined) ? fmtPrice(sbCurrent.peakeps, c.quote_currency) : '-';

  const inGest = document.getElementById('sb-input-gest');
  if (inGest) inGest.value = (sbCurrent.gest !== null && sbCurrent.gest !== undefined) ? sbCurrent.gest.toFixed(1) : '';
  const valGestEl = document.getElementById('sb-val-gest');
  if (valGestEl) valGestEl.textContent = (sbCurrent.gest !== null && sbCurrent.gest !== undefined) ? `${sbCurrent.gest.toFixed(1)}%` : 'None';
}

function setSandboxCap(cap) {
  sbCurrent.cap = cap;
  syncSandboxInputs();
  recalcSandboxValuation();
}

function setSandboxCapG(capG) {
  if (capG === null || capG === undefined) {
    sbCurrent.capGAuto = true;
    sbCurrent.capG = null;
  } else {
    sbCurrent.capGAuto = false;
    sbCurrent.capG = capG;
  }
  syncSandboxInputs();
  recalcSandboxValuation();
}

function onSandboxSliderChange(key, val, unit) {
  const num = parseFloat(val);
  sbCurrent[key] = num;
  const labelEl = document.getElementById(`sb-val-${key}`);
  if (labelEl) labelEl.textContent = num.toFixed(1) + (unit || '');
  recalcSandboxValuation();
}

function onSandboxPeakChange() {
  const c = SCREENER_DATA.companies.find(item => item.id === selectedCompanyId) || {};
  const peInputEl = document.getElementById('sb-input-peakeps');
  const pe = parseFloat(peInputEl ? peInputEl.value.trim() : '');
  sbCurrent.peakeps = (!isNaN(pe) && pe > 0) ? pe : null;
  const valPeakEl = document.getElementById('sb-val-peakeps');
  if (valPeakEl) valPeakEl.textContent = (sbCurrent.peakeps !== null) ? fmtPrice(sbCurrent.peakeps, c.quote_currency) : '-';
  recalcSandboxValuation();
}

function onSandboxGestChange() {
  const gestVal = document.getElementById('sb-input-gest').value.trim();
  const parsedG = parseFloat(gestVal);
  sbCurrent.gest = (gestVal === '' || isNaN(parsedG)) ? null : parsedG;
  document.getElementById('sb-val-gest').textContent = sbCurrent.gest !== null ? `${sbCurrent.gest.toFixed(1)}%` : 'None';
  recalcSandboxValuation();
}

function clearSandboxGest() {
  const inGest = document.getElementById('sb-input-gest');
  if (inGest) inGest.value = '';
  sbCurrent.gest = null;
  document.getElementById('sb-val-gest').textContent = 'None';
  recalcSandboxValuation();
}

function resetSandboxValuation() {
  sbCurrent = { cap: sbBaseline.cap, capG: sbBaseline.capG, capGAuto: true, salescagr: sbBaseline.salescagrSnap, roic: sbBaseline.roicSnap, peakeps: sbBaseline.peakeps, gest: sbBaseline.gest };
  syncSandboxInputs();
  recalcSandboxValuation();
}

function sandboxTweaks() {
  const peakEdited = sbCurrent.peakeps !== null && sbCurrent.peakeps !== undefined &&
    (sbBaseline.peakeps === null || Math.abs(sbCurrent.peakeps - sbBaseline.peakeps) > PEAK_EPS_TOL);
  return {
    growth: Math.abs(sbCurrent.salescagr - sbBaseline.salescagrSnap) > 0.01,
    roic: Math.abs(sbCurrent.roic - sbBaseline.roicSnap) > 0.01,
    gest: sbCurrent.gest !== sbBaseline.gest,
    peak: peakEdited,
    cap: sbCurrent.cap !== sbBaseline.cap,
    capG: !sbCurrent.capGAuto
  };
}

function roicTerminal(roicStart, k, roicTermMax=0.20, nCap=null) {
  // Mirrors screener/ronic.py roic_terminal smooth ramp:
  // - nCap null/undefined: standard 50% reversion
  // - round(nCap) <= 3Y: full fade to min(roicStart, k)
  // - 4..9Y: linear blend from 0% to 50% excess-spread retention ((n - 3) / 7) * 0.5
  // - >= 10Y: standard 50% retention capped at roicTermMax
  if (nCap === null || nCap === undefined) {
    return Math.min(roicStart, roicTermMax, k + 0.5 * (roicStart - k));
  }
  const n = Math.round(Number(nCap));
  if (n <= 3) {
    return Math.min(roicStart, k);
  }
  if (n < 10) {
    const frac = 0.5 * ((n - 3) / 7.0);
    return Math.min(roicStart, roicTermMax, k + frac * (roicStart - k));
  }
  return Math.min(roicStart, roicTermMax, k + 0.5 * (roicStart - k));
}

function zeroGGrowInYears(curMult, termMult, g0, nG, gBase=0.030, maxYears=60, roic0=null, nCap=null, k=0.075, roicTermMax=0.20) {
  // Mirrors screener/gates.py zero_g_growin_years (self-contained three-phase fade fraction).
  if (curMult === null || curMult === undefined || curMult <= 0.0 ||
      termMult === null || termMult === undefined || termMult <= 0.0) return null;
  if (curMult <= termMult) return 0.0;
  const fadeFrac = (t, nH) => {
    if (nH <= 1) return 1.0;
    const s1 = Math.max(1, Math.floor(nH / 5));
    return t <= s1 ? 0.0 : Math.min(1.0, (t - s1) / Math.max(1, nH - s1));
  };
  const gTerm = Math.min(g0, gBase);
  const gPost = Math.max(0.0, gTerm);

  if (roic0 !== null && roic0 !== undefined && roic0 > 0.0) {
    const zeroCap = (nCap !== null && nCap !== undefined && Number(nCap) <= 0.0);
    const nR = zeroCap ? 1 : (
      (nCap !== null && nCap !== undefined) ? Math.max(1, Math.round(nCap)) :
      ((nG !== null && nG !== undefined && nG > 0) ? Math.max(1, Math.round(nG)) : 20)
    );
    const nGrow = zeroCap ? 1 : (
      (nG !== null && nG !== undefined) ? Math.min(nR, Math.max(1, Math.round(nG))) : nR
    );
    const roicStart = Number(roic0);
    const roicFin = roicTerminal(roicStart, k, roicTermMax, zeroCap ? 0 : nR);
    let e = 1.0;
    let cumFcf = 0.0;
    let vPrev = termMult;
    for (let t = 1; t <= maxYears; t++) {
      const gt = (t <= nGrow)
        ? (g0 - fadeFrac(t, nGrow) * (g0 - gTerm))
        : gPost;
      const rt = (t <= nR)
        ? (roicStart - fadeFrac(t, nR) * (roicStart - roicFin))
        : roicFin;
      const reinvT = (gt > 0.0 && rt > 0.0) ? (gt / rt) : (gt > 0.0 ? 1.0 : 0.0);
      const fcfT = e * Math.max(0.0, 1.0 - reinvT);
      const eNext = e * Math.max(0.0, 1.0 + gt);
      const cumNext = cumFcf + fcfT;
      const vNext = eNext * termMult + cumNext;
      if (vNext >= curMult && vNext > vPrev) {
        const raw = (t - 1.0) + (curMult - vPrev) / (vNext - vPrev);
        return Math.floor(raw * 10.0 + 0.5) / 10.0;
      }
      if (t > nGrow && gt <= 0.0 && fcfT <= 0.0) return maxYears;
      e = eNext;
      cumFcf = cumNext;
      vPrev = vNext;
    }
    return maxYears;
  }

  const nGrow = (nG !== null && nG !== undefined && nG > 0) ? Math.max(1, Math.round(nG)) : 20;
  const target = curMult / termMult;
  let e = 1.0;
  for (let t = 1; t <= maxYears; t++) {
    let gt;
    if (t <= nGrow) {
      const frac = fadeFrac(t, nGrow);
      gt = g0 - frac * (g0 - gTerm);
    } else {
      gt = gPost;
      if (gt <= 0.0) return maxYears;
    }
    const eNext = e * Math.max(0.0, 1.0 + gt);
    if (eNext <= 0.0) return maxYears;
    if (eNext >= target && eNext > e) {
      const raw = (t - 1.0) + Math.log(target / e) / Math.log(eNext / e);
      return Math.floor(raw * 10.0 + 0.5) / 10.0;
    }
    e = eNext;
  }
  return maxYears;
}

function explicitDcfMultiple(g0, roic0, nCap, k=0.075, gTerm=0.030, isFiniteConc=false, roicEndOverride=null, roicTermMax=0.20, nG=null) {
  // Mirrors screener/gates.py dcf_schedule_and_continuation (self-contained):
  // Each horizon holds starting rate across its first 20% (s1R = nSteps // 5, s1G = nGSteps // 5), then fades linearly.
  const zeroCap = (nCap !== null && nCap !== undefined && Number(nCap) <= 0.0);
  const nSteps = zeroCap ? 1 : Math.max(1, Math.round(nCap));
  const nGSteps = zeroCap ? 1 : ((nG !== null && nG !== undefined) ? Math.min(nSteps, Math.max(1, Math.round(nG))) : nSteps);
  const s1R = Math.max(1, Math.floor(nSteps / 5));
  const s1G = Math.max(1, Math.floor(nGSteps / 5));
  const fadeFrac = (t, nH, s1) => (nH <= 1 ? 1.0 : (t <= s1 ? 0.0 : Math.min(1.0, (t - s1) / Math.max(1, nH - s1))));
  const roicStart = roic0;
  const roicTerm = (roicEndOverride !== null && roicEndOverride !== undefined)
    ? roicEndOverride
    : roicTerminal(roicStart, k, roicTermMax, zeroCap ? 0 : nSteps);
  const gTermEff = Math.min(g0, gTerm);
  const gTv = (roicTerm <= k) ? 0.0 : Math.max(0.0, gTermEff);
  const dfTermZero = 1.0 / Math.pow(1.0 + k, nSteps);
  if (g0 > 0.0 && (roicStart <= 0.0 || roicTerm <= 0.0)) {
    return {
      pvStage1: 0.0,
      pvStage2: 0.0,
      total: 0.0,
      sumFcf1: 0.0,
      roicStart,
      roicTerm,
      nSteps,
      nGSteps,
      s1R,
      s1G,
      rows: [],
      fcfs5: [0.0, 0.0, 0.0, 0.0, 0.0],
      v5: 0.0,
      terminal: {
        gTerm: gTv,
        roicTerm,
        reinvTerm: 0.0,
        earnTerm: 1.0,
        fcfTerm: 0.0,
        termVal: 0.0,
        dfTerm: dfTermZero,
        pvStage2: 0.0,
        cumPv: 0.0
      }
    };
  }
  let pvStage1 = 0.0;
  let sumFcf1 = 0.0;
  let earn = 1.0;
  const rows = [];
  const fcfs = [];
  for (let t = 1; t <= nSteps; t++) {
    const fracR = fadeFrac(t, nSteps, s1R);
    const fracG = fadeFrac(t, nGSteps, s1G);
    const gT = g0 - fracG * (g0 - gTermEff);
    const roicT = roicStart - fracR * (roicStart - roicTerm);
    const reinvT = gT > 0.0 ? (gT / roicT) : 0.0;
    const fcfT = earn * (1.0 - reinvT);
    fcfs.push(fcfT);
    const dfT = 1.0 / Math.pow(1.0 + k, t);
    const pvT = fcfT * dfT;
    sumFcf1 += fcfT;
    pvStage1 += pvT;
    rows.push({
      t,
      gT,
      roicT,
      reinvT,
      earnT: earn,
      fcfT,
      dfT,
      pvT,
      cumPv: pvStage1
    });
    earn = earn * (1.0 + gT);
  }
  let pvStage2 = 0.0;
  const earnTerm = earn;
  const reinvTerm = gTv > 0.0 ? (gTv / roicTerm) : 0.0;
  const fcfTerm = earnTerm * (1.0 - reinvTerm);
  const dfTerm = 1.0 / Math.pow(1.0 + k, nSteps);
  let termVal = 0.0;
  if (!isFiniteConc) {
    termVal = fcfTerm / Math.max(0.01, k - gTv);
    pvStage2 = termVal * dfTerm;
  }
  const total = pvStage1 + pvStage2;
  const fcfs5 = fcfs.concat([fcfTerm, fcfTerm, fcfTerm, fcfTerm, fcfTerm]).slice(0, 5);
  const m5 = Math.min(5, nSteps);
  let pvFirst5 = 0.0;
  for (let t = 0; t < m5; t++) {
    pvFirst5 += fcfs[t] / Math.pow(1.0 + k, t + 1);
  }
  const v5 = Math.max(0.0, (total - pvFirst5) * Math.pow(1.0 + k, m5));
  return {
    pvStage1,
    pvStage2,
    total,
    sumFcf1,
    roicStart,
    roicTerm,
    nSteps,
    nGSteps,
    s1R,
    s1G,
    rows,
    fcfs5,
    v5,
    terminal: {
      gTerm: gTv,
      roicTerm,
      reinvTerm,
      earnTerm,
      fcfTerm,
      termVal,
      dfTerm,
      pvStage2,
      cumPv: total
    }
  };
}

function terminalMultiple(roic0, k=0.075, gTerm=0.030, isFiniteConc=false, roicEndOverride=null, roicTermMax=0.20, nCap=null) {
  // Mirrors screener/gates.py terminal_multiple: standalone McKinsey Value-Driver Terminal P/E at 3.0% historical
  // inflation pass-through and 'keeping the lights on' reinvestment (gTerm / roicTerm).
  if (isFiniteConc) return 0.0;
  const roicStart = roic0;
  const roicTerm = (roicEndOverride !== null && roicEndOverride !== undefined)
    ? roicEndOverride
    : roicTerminal(roicStart, k, roicTermMax, nCap);
  if (roicTerm <= k) return 1.0 / k;
  const gInf = Math.max(0.0, gTerm);
  return (1.0 - gInf / roicTerm) / Math.max(0.01, k - gInf);
}

function renderDcfScheduleTable(c, opts) {
  const tbody = document.getElementById('dcf-schedule-tbody');
  if (!tbody) return;
  const tableEl = document.getElementById('dcf-schedule-table');
  const ccy = c.quote_currency || '';
  const price = c.price;
  const e0 = opts.peak_eps;
  const g0 = opts.g_org_val;
  const roic0 = opts.roic_eff;
  const nCap = opts.n_cap;
  const k = opts.k;
  const gTerm = opts.g_base;
  const isFiniteConc = opts.isFiniteConc;
  const isMtmHoldco = opts.isMtmHoldco;
  const isTweaked = opts.isTweaked;
  const hasInputs = opts.hasValuationInputs;

  const modeBadge = document.getElementById('dcf-tab-mode-badge');
  const resetBtn = document.getElementById('dcf-tab-reset-btn');
  if (modeBadge) {
    if (isTweaked) {
      modeBadge.textContent = 'Sandbox scenario active';
      modeBadge.className = 'binding-badge active-constraint';
      if (resetBtn) resetBtn.style.display = 'inline-flex';
    } else {
      modeBadge.textContent = 'Baseline DCF';
      modeBadge.className = 'binding-badge';
      if (resetBtn) resetBtn.style.display = 'none';
    }
  }

  const twoClockBanner = document.getElementById('dcf-two-clock-banner');
  if (!hasInputs || !e0 || e0 <= 0) {
    document.getElementById('dcf-sum-e0').textContent = '-';
    document.getElementById('dcf-sum-price').textContent = `Current price: ${fmtPrice(price, ccy)}`;
    document.getElementById('dcf-sum-gfade').textContent = '-';
    document.getElementById('dcf-sum-cap').textContent = 'Runway unassigned';
    document.getElementById('dcf-sum-rfade').textContent = '-';
    document.getElementById('dcf-sum-disc').textContent = '-';
    document.getElementById('dcf-sum-fv').textContent = 'No data';
    document.getElementById('dcf-sum-split').textContent = '-';
    if (twoClockBanner) twoClockBanner.style.display = 'none';
    if (tableEl) tableEl.classList.add('is-empty');
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--text-dim);">DCF schedule unavailable (missing Owner EPS or valuation inputs, or flagged for data review).</td></tr>`;
    return;
  }

  const dcf = explicitDcfMultiple(g0, roic0, nCap, k, gTerm, isFiniteConc, null, opts.roic_term_max, opts.n_g);
  const navMult = (opts.navMult !== null && opts.navMult !== undefined) ? opts.navMult : (roic0 > 0 ? 1.0 / roic0 : 0.0);
  const effMult = isMtmHoldco ? navMult : dcf.total;
  const effFv = effMult * e0;
  const pv1Dollar = dcf.pvStage1 * e0;
  const pv2Dollar = dcf.pvStage2 * e0;
  const totalScheduleDollar = dcf.total * e0;
  const s1Share = dcf.total > 0 ? (dcf.pvStage1 / dcf.total) : 1.0;
  const s2Share = dcf.total > 0 ? (dcf.pvStage2 / dcf.total) : 0.0;
  const isDecoupled = Boolean(dcf.nGSteps && dcf.nGSteps < dcf.nSteps);

  // Populate Top Summary Strip
  const nonPosRonicGrowth = !isMtmHoldco && g0 > 0.0 && (dcf.roicStart <= 0.0 || dcf.roicTerm <= 0.0);
  const re0 = nonPosRonicGrowth ? null : (g0 > 0.0 ? g0 / dcf.roicStart : 0.0);
  const fcf0 = re0 !== null ? e0 * (1.0 - re0) : null;
  document.getElementById('dcf-sum-e0').textContent = fmtPrice(e0, ccy);
  document.getElementById('dcf-sum-price').textContent = `Current price: ${fmtPrice(price, ccy)} (${price && e0 ? fmtNum(price / e0) + 'x' : '-'})`;
  document.getElementById('dcf-sum-gfade').textContent = `${fmtPct(g0)} → ${fmtPct(dcf.terminal.gTerm)}`;
  document.getElementById('dcf-sum-cap').textContent = isDecoupled
    ? `Over ${dcf.nGSteps}Y runway (flat Yrs ${dcf.nGSteps + 1} to ${dcf.nSteps})`
    : `Over ${dcf.nSteps}Y (matches moat CAP)`;
  document.getElementById('dcf-sum-rfade').textContent = `${fmtPct(dcf.roicStart)} → ${fmtPct(dcf.roicTerm)}`;
  document.getElementById('dcf-sum-disc').textContent = `Over ${dcf.nSteps}Y moat CAP, hurdle ${(k * 100).toFixed(2)}%`;
  document.getElementById('dcf-sum-fv').textContent = `${fmtPrice(effFv, ccy)} (${fmtNum(effMult)}x)`;
  document.getElementById('dcf-sum-split').textContent = isMtmHoldco
    ? `Book-value anchor: 1.0x book value per share = ${fmtNum(effMult)}x Owner EPS`
    : (nonPosRonicGrowth
      ? `RONIC ≤ 0% with positive growth → No value`
      : `CAP: ${Math.round(s1Share * 100)}% (${fmtNum(dcf.pvStage1)}x), terminal: ${Math.round(s2Share * 100)}% (${fmtNum(dcf.pvStage2)}x)`);

  if (twoClockBanner) {
    if (isDecoupled && !isMtmHoldco && !nonPosRonicGrowth) {
      twoClockBanner.style.display = 'block';
      twoClockBanner.innerHTML = `<strong>⏱️ Separate growth and ROIC fade active:</strong> Organic growth finishes fading from ${fmtPct(g0)} to ${fmtPct(dcf.terminal.gTerm)} at <b>Year ${dcf.nGSteps} (growth runway)</b> and holds flat during <b>Years ${dcf.nGSteps + 1} to ${dcf.nSteps}</b>, while <b>RONIC</b> fades to ${fmtPct(dcf.roicTerm)} across <b>Years 1 to ${dcf.nSteps} (moat CAP)</b>.`;
    } else {
      twoClockBanner.style.display = 'none';
    }
  }

  const noteEl = document.getElementById('dcf-special-note');
  if (noteEl) {
    if (isMtmHoldco) {
      noteEl.style.display = 'block';
      noteEl.innerHTML = `<strong>ℹ️ Book-value anchored holding company or insurer:</strong> Because reported EPS includes unrealized portfolio gains, fair value is anchored at <b>1.0x book value per share = ${fmtPrice(effFv, ccy)} (${fmtNum(effMult)}x Owner EPS)</b>. The table below shows the illustrative operating cash-flow schedule at a ${(k * 100).toFixed(2)}% hurdle rate.`;
    } else if (nonPosRonicGrowth) {
      noteEl.style.display = 'block';
      noteEl.innerHTML = `<strong>⚠ No positive DCF value:</strong> RONIC (${fmtPct(dcf.roicStart)}) &le; 0% while organic growth is ${fmtPct(g0)}. Growing at a non-positive return on new capital destroys value, so status is <b>No value</b> (no discount or IRR).`;
    } else if (effFv <= 0) {
      noteEl.style.display = 'block';
      noteEl.innerHTML = `<strong>⚠ No positive DCF value:</strong> Required reinvestment (${fmtPct(re0)} of earnings) exceeds what the business earns on new capital, so the present value of cash flows is ${fmtNum(effMult)}x (status: <b>No value</b>, no discount or IRR).`;
    } else if (isFiniteConc) {
      noteEl.style.display = 'block';
      noteEl.innerHTML = `<strong>ℹ️ Expiring concession:</strong> Concession assets revert at expiry, so terminal value is <b>0.00</b> and fair value comes 100% from cash flows over ${dcf.nSteps} years.`;
    } else {
      noteEl.style.display = 'none';
    }
  }

  if (dcf.rows.length === 0) {
    if (tableEl) tableEl.classList.add('is-empty');
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 24px; color: var(--text-dim);">No DCF cash-flow schedule: RONIC (${fmtPct(dcf.roicStart)}) &le; 0% with positive growth (${fmtPct(g0)}) implies capital-destroying reinvestment (status: <b>No value</b>).</td></tr>`;
    return;
  }

  if (tableEl) tableEl.classList.remove('is-empty');
  const htmlRows = [];

  // Base Row (Year 0 — starting reference only; Year 1 starts conservatively at trailing Owner EPS)
  htmlRows.push(`<tr class="dcf-row-base">
    <td><b>Year 0 (base)</b><span class="dcf-sub">Trailing Owner EPS</span></td>
    <td>-<span class="dcf-sub">Start</span></td>
    <td>-<span class="dcf-sub">Start</span></td>
    <td>${fmtPrice(e0, ccy)}<span class="dcf-sub">1.00x base</span></td>
    <td>-<span class="dcf-sub">Starts Yr 1</span></td>
    <td>${(k * 100).toFixed(2)}%<span class="dcf-sub">Factor 1.000x</span></td>
    <td>-<span class="dcf-sub">Start</span></td>
    <td>-<span class="dcf-sub">0.00x P/E</span></td>
  </tr>`);

  // Year 1 .. CAP Rows
  dcf.rows.forEach(r => {
    const earnDollar = r.earnT * e0;
    const fcfDollar = r.fcfT * e0;
    const pvDollar = r.pvT * e0;
    const cumDollar = r.cumPv * e0;
    const pvSharePct = dcf.total > 0 ? (r.pvT / dcf.total) * 100 : 0;
    const inHoldPhase = isDecoupled && r.t > dcf.nGSteps;
    const isNgBoundary = isDecoupled && r.t === dcf.nGSteps;
    const inNearHold = r.t > 1 && r.t <= dcf.s1G;
    const phaseSub = r.t === 1
      ? `Trailing EPS base (conservative; funds Yr 2)`
      : (inNearHold
          ? `Year ${r.t}/${dcf.nSteps}: near-term hold (${dcf.s1G}Y)`
          : (isDecoupled
              ? (inHoldPhase ? `Year ${r.t}/${dcf.nSteps}: growth flat, RONIC fades` : `Year ${r.t}/${dcf.nSteps}: growth and RONIC fade`)
              : `CAP Year ${r.t} / ${dcf.nSteps}`));
    const ngPill = isNgBoundary ? `<span class="dcf-ng-pill" title="Growth runway ends at Year ${dcf.nGSteps}">Runway end</span>` : '';
    const gCellStyle = inHoldPhase ? 'color: var(--text-muted); font-weight: 500;' : 'color: var(--accent); font-weight: 600;';
    const gCellSub = inHoldPhase ? '<span class="dcf-sub">Inflation hold</span>' : (isNgBoundary ? '<span class="dcf-sub">Fade complete</span>' : (inNearHold ? '<span class="dcf-sub">Near-term hold</span>' : ''));
    htmlRows.push(`<tr${inHoldPhase ? ' class="dcf-row-hold"' : ''}>
      <td><b>Year ${r.t}</b>${ngPill}<span class="dcf-sub">${phaseSub}</span></td>
      <td style="${gCellStyle}">${fmtPct(r.gT)}${gCellSub}</td>
      <td>${fmtPct(r.roicT)}<span class="dcf-sub">Reinvest ${(r.reinvT * 100).toFixed(1)}%</span></td>
      <td>${fmtPrice(earnDollar, ccy)}<span class="dcf-sub">${r.earnT.toFixed(2)}x base</span></td>
      <td style="font-weight: 600;">${fmtPrice(fcfDollar, ccy)}<span class="dcf-sub">${r.fcfT.toFixed(2)}x base</span></td>
      <td>${(k * 100).toFixed(2)}%<span class="dcf-sub">Factor ${r.dfT.toFixed(3)}x</span></td>
      <td>${fmtPrice(pvDollar, ccy)}<span class="dcf-sub">${r.pvT.toFixed(2)}x (${pvSharePct.toFixed(1)}%)</span></td>
      <td style="font-weight: 600;">${fmtPrice(cumDollar, ccy)}<span class="dcf-sub">${r.cumPv.toFixed(2)}x P/E</span></td>
    </tr>`);
  });

  // CAP Period Subtotal Row
  const s1SubTxt = isDecoupled
    ? `Growth fades Yrs 1 to ${dcf.nGSteps}; RONIC fades Yrs 1 to ${dcf.nSteps}`
    : `Moat CAP period (Years 1 to ${dcf.nSteps})`;
  htmlRows.push(`<tr class="dcf-row-subtotal">
    <td>CAP period subtotal (Yrs 1 to ${dcf.nSteps})<span class="dcf-sub">${s1SubTxt}</span></td>
    <td>${fmtPct(g0)} → ${fmtPct(dcf.rows[dcf.rows.length - 1].gT)}</td>
    <td>${fmtPct(dcf.roicStart)} → ${fmtPct(dcf.roicTerm)}</td>
    <td>-</td>
    <td>${fmtPrice(dcf.sumFcf1 * e0, ccy)}<span class="dcf-sub">Total undiscounted FCF</span></td>
    <td>${(k * 100).toFixed(2)}%</td>
    <td>${fmtPrice(pv1Dollar, ccy)}<span class="dcf-sub">${dcf.pvStage1.toFixed(2)}x (${(s1Share * 100).toFixed(1)}%)</span></td>
    <td>${fmtPrice(pv1Dollar, ccy)}<span class="dcf-sub">${dcf.pvStage1.toFixed(2)}x P/E</span></td>
  </tr>`);

  // Terminal Value Row
  const tv = dcf.terminal;
  const earnTermDollar = tv.earnTerm * e0;
  const fcfTermDollar = tv.fcfTerm * e0;
  const tvUndiscDollar = tv.termVal * e0;
  htmlRows.push(`<tr class="dcf-row-terminal">
    <td>Terminal value (Year ${dcf.nSteps + 1}+ forever)<span class="dcf-sub">${isFiniteConc ? 'Concession expiry (no terminal value)' : 'Perpetuity value after CAP'}</span></td>
    <td>${fmtPct(tv.gTerm)}<span class="dcf-sub">Long-term inflation</span></td>
    <td>${fmtPct(tv.roicTerm)}<span class="dcf-sub">Reinvest ${(tv.reinvTerm * 100).toFixed(1)}%</span></td>
    <td>${fmtPrice(earnTermDollar, ccy)}<span class="dcf-sub">Year ${dcf.nSteps + 1} EPS</span></td>
    <td>${isFiniteConc ? fmtPrice(0, ccy) : fmtPrice(tvUndiscDollar, ccy)}<span class="dcf-sub">${isFiniteConc ? 'Expiry' : 'Year ' + (dcf.nSteps + 1) + ' FCF: ' + fmtPrice(fcfTermDollar, ccy)}</span></td>
    <td>${(k * 100).toFixed(2)}%<span class="dcf-sub">Factor ${tv.dfTerm.toFixed(3)}x</span></td>
    <td>${fmtPrice(pv2Dollar, ccy)}<span class="dcf-sub">${dcf.pvStage2.toFixed(2)}x (${(s2Share * 100).toFixed(1)}%)</span></td>
    <td>${fmtPrice(totalScheduleDollar, ccy)}<span class="dcf-sub">${dcf.total.toFixed(2)}x P/E</span></td>
  </tr>`);

  // Total Fair Value Footer Row
  const vsPct = (price && effFv > 0) ? (price / effFv - 1.0) : null;
  htmlRows.push(`<tr class="dcf-row-total">
    <td>Total DCF fair value<span class="dcf-sub">${vsPct !== null ? 'Current price ' + fmtPrice(price, ccy) + ' (' + fmtPct(vsPct, true) + ' vs fair value)' : ''}</span></td>
    <td>${fmtPct(g0)} → ${fmtPct(tv.gTerm)}</td>
    <td>${fmtPct(dcf.roicStart)} → ${fmtPct(tv.roicTerm)}</td>
    <td>${fmtPrice(e0, ccy)}<span class="dcf-sub">Starting EPS</span></td>
    <td>${fmtPrice((dcf.sumFcf1 + tv.termVal) * e0, ccy)}<span class="dcf-sub">Total undiscounted cash</span></td>
    <td>${(k * 100).toFixed(2)}%<span class="dcf-sub">Hurdle rate</span></td>
    <td>${fmtPrice(effFv, ccy)}<span class="dcf-sub">100.0% of fair value</span></td>
    <td>${fmtPrice(effFv, ccy)}<span class="dcf-sub">Fair P/E: ${fmtNum(effMult)}x</span></td>
  </tr>`);

  tbody.innerHTML = htmlRows.join('');
}

function solveImpliedDcfGrowth(targetPe, roic0, nCap, k=0.075, gTerm=0.030, isFiniteConc=false, g0Ref=0.0, roicTermMax=0.20, nG=null) {
  // Mirrors screener/gates.py solve_market_growth: grid scan [-20%, +50%] in 1pp steps, bisection in
  // every sign-change bracket; returns { g, flag } with flag in ok | saturated_low | saturated_high |
  // no_value_creation | multi_root.
  if (!targetPe || targetPe <= 0) return { g: null, flag: null };
  const LO = -0.20, HI = 0.50, STEP = 0.01;
  const nPts = Math.round((HI - LO) / STEP);
  const pe = (g) => explicitDcfMultiple(g, roic0, nCap, k, gTerm, isFiniteConc, null, roicTermMax, nG).total;
  const grid = [], pes = [];
  for (let i = 0; i <= nPts; i++) { const g = LO + i * STEP; grid.push(g); pes.push(pe(g)); }
  let increasing = true;
  for (let i = 0; i < nPts; i++) { if (pes[i + 1] < pes[i] - 1e-9) { increasing = false; break; } }
  const roots = [];
  for (let i = 0; i < nPts; i++) {
    const d0 = pes[i] - targetPe, d1 = pes[i + 1] - targetPe;
    if (d0 === 0) { roots.push(grid[i]); continue; }
    if (d0 * d1 < 0) {
      let lo = grid[i], hi = grid[i + 1], fLo = d0;
      for (let j = 0; j < 40; j++) {
        const mid = 0.5 * (lo + hi);
        const fMid = pe(mid) - targetPe;
        if ((fMid < 0) === (fLo < 0)) { lo = mid; fLo = fMid; } else { hi = mid; }
      }
      roots.push(0.5 * (lo + hi));
    }
  }
  if (pes[nPts] - targetPe === 0) roots.push(grid[nPts]);
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const nearest = () => roots.length ? r4(roots.reduce((a, b) => Math.abs(b - g0Ref) < Math.abs(a - g0Ref) ? b : a)) : null;
  if (increasing) {
    if (roots.length) return { g: r4(roots[0]), flag: 'ok' };
    return targetPe < pes[0] ? { g: r4(LO), flag: 'saturated_low' } : { g: r4(HI), flag: 'saturated_high' };
  }
  const i0 = Math.round(-LO / STEP), i10 = Math.round((0.10 - LO) / STEP);
  if (pes[i10] < pes[i0]) return { g: nearest(), flag: 'no_value_creation' };
  return { g: nearest(), flag: 'multi_root' };
}

function solveImpliedReturn(curMult, gOrgExp, roicEff, nCap, nG, k, parMult, gBase, roicTermMax, isMtmHoldco, isFiniteConc) {
  // Mirrors screener/gates.py solve_implied_return identically: solves DCF_PE(r) == curMult by 40-step bisection.
  const r4 = (x) => Math.round(x * 10000) / 10000;
  if (!curMult || curMult <= 0.0 || gOrgExp === null || gOrgExp === undefined || roicEff === null || roicEff === undefined || !k || k <= 0.0) {
    return null;
  }
  if (isMtmHoldco) {
    if (!parMult || parMult <= 0.0) return null;
    return r4(k * (parMult / curMult));
  }
  const nA = (nCap !== null && nCap !== undefined && Number(nCap) <= 0.0) ? 0.0 : ((nCap !== null && nCap !== undefined) ? nCap : 20.0);
  const nGrow = nA <= 0.0 ? 0.0 : ((nG !== null && nG !== undefined) ? Math.min(nA, Math.max(0.0, nG)) : nA);
  const gTermEff = isFiniteConc ? 0.0 : Math.min(gOrgExp, gBase);
  let lo = Math.max(0.002, gTermEff + 0.002);
  let hi = 0.60;
  const peLo = explicitDcfMultiple(gOrgExp, roicEff, nA, lo, gBase, isFiniteConc, null, roicTermMax, nGrow).total;
  const peHi = explicitDcfMultiple(gOrgExp, roicEff, nA, hi, gBase, isFiniteConc, null, roicTermMax, nGrow).total;
  if (peLo === null || peLo === undefined || peHi === null || peHi === undefined) return null;
  if (curMult >= peLo) return r4(lo);
  if (curMult <= peHi) return r4(hi);
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    const peM = explicitDcfMultiple(gOrgExp, roicEff, nA, mid, gBase, isFiniteConc, null, roicTermMax, nGrow).total;
    if (peM === null || peM === undefined) return null;
    if (peM > curMult) lo = mid; else hi = mid;
  }
  return r4(0.5 * (lo + hi));
}

const IMPLIED_RETURN_TRAP_FLOOR = 0.14;
const IMPLIED_RETURN_GROWTH_TRAP_CEIL = 0.05;
function impliedReturnWarning(ret) {
  if (ret === null || ret === undefined) return null;
  if (ret >= IMPLIED_RETURN_TRAP_FLOOR) return 'Potential value trap';
  if (ret <= IMPLIED_RETURN_GROWTH_TRAP_CEIL) return 'Potential growth trap';
  return null;
}

function impliedReturnColor(c, ret) {
  // Relative to the company's own hurdle r (7.50% operating / 9.25% balance-sheet financials);
  // >= 14% (potential value trap) and <= 5% (potential growth trap) are flagged yellow (amber).
  if (ret === null || ret === undefined) return 'var(--text-muted)';
  if (impliedReturnWarning(ret)) return 'var(--amber)';
  const r = (c.disc_rate !== null && c.disc_rate !== undefined) ? c.disc_rate : 0.075;
  return ret >= r + 0.015 ? 'var(--green)' : (ret >= r ? 'var(--accent)' : 'var(--text-muted)');
}

function fmtImpliedReturnHtml(c, ret) {
  if (ret === null || ret === undefined) return '-';
  const color = impliedReturnColor(c, ret);
  const warn = impliedReturnWarning(ret);
  if (warn) {
    return `<strong style="color: ${color}; cursor: help;" title="${warn}">${fmtPct(ret)} ⚠</strong>`;
  }
  return `<strong style="color: ${color};">${fmtPct(ret)}</strong>`;
}

const G6_LABELS = { netdebt: 'Net debt ÷ owner earnings', intcov: 'Interest cover', fcfconv: 'Cash conversion', p2p: 'Peak-to-peak' };
function g6Detail(c, k) {
  // Gate 6 rule check (screener/gates.py g6_checks): review flags only, the qualitative Gate 6 decides
  const v = k === 'netdebt' ? (c.g6_netdebt_yrs !== null && c.g6_netdebt_yrs !== undefined ? `${fmtNum(c.g6_netdebt_yrs)}y (≤ 4y)` : 'n/a')
    : k === 'intcov' ? (c.g6_intcov !== null && c.g6_intcov !== undefined ? `${c.g6_intcov >= 99 ? 'no interest' : fmtNum(c.g6_intcov) + 'x'} (> 5x)` : 'n/a')
    : k === 'fcfconv' ? (c.fcf_conv !== null && c.fcf_conv !== undefined ? `${fmtPct(c.fcf_conv)} (≥ 80%)` : 'n/a')
    : (c.p2p_ok === 'Y' ? 'new peak' : (c.p2p_ok === 'N' ? 'below prior peak' : 'n/a'));
  return v;
}
function g6Markers(c) {
  const chk = c.g6_checks || {};
  return `<span style="display: inline-flex; align-items: center; gap: 3px;">` + ['netdebt', 'intcov', 'fcfconv', 'p2p'].map(k => {
    const st = chk[k] || 'n/a';
    const sym = st === 'ok' ? '✓' : (st === 'flag' ? '⚠' : '–');
    const col = st === 'ok' ? 'var(--green)' : (st === 'flag' ? 'var(--amber)' : 'var(--text-dim)');
    return `<span title="${G6_LABELS[k]}: ${escHtml(g6Detail(c, k))}${st === 'info' ? ' (informational for balance-sheet financials)' : ''}" style="display: inline-block; width: 13px; text-align: center; font-weight: 700; color: ${col}; cursor: help;">${sym}</span>`;
  }).join('') + `</span>`;
}

function ronic0(roicActive, rTang, rGaap, maReinvest, g0, gaapBasis) {
  // Mirrors screener/gates.py ronic0: bought growth (M&A spend × GAAP ROIC) earns GAAP ROIC, the rest tangible ROIC
  const has = (v) => v !== null && v !== undefined;
  if (!gaapBasis && has(rTang) && has(rGaap) && rGaap > 0 && rTang > 1.25 * rGaap && maReinvest > 0 && g0 > 0) {
    const w = Math.max(0.0, Math.min(1.0, maReinvest * rGaap / g0));
    return [1.0 / ((1.0 - w) / rTang + w / rGaap), w];
  }
  return [roicActive, 0.0];
}

function recalcSandboxValuation() {
  // Mirrors screener/gates.py par_valuation (v7.1). With untouched inputs the Python baseline is reproduced exactly;
  // classification (balance-sheet financial, NAV HoldCo, opt-in finite concession, r) always comes from Python.
  const c = SCREENER_DATA.companies.find(item => item.id === selectedCompanyId);
  if (!c) return;
  const P = parParams(c);
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const r1 = (x) => Math.round(x * 10) / 10;
  const has = (v) => v !== null && v !== undefined;

  const price = c.price;
  const peak_eps = sbCurrent.peakeps;
  const fund_cap = sbCurrent.cap;
  const g_base = P.g_base;
  const tw = sandboxTweaks();

  // Step 3 — organic growth ceiling g₀ and per-share ceiling g_exp
  const bb_eff = has(c.bb_eff) ? c.bb_eff : 0.0;
  const bb_pos = Math.max(0.0, bb_eff);
  const bb_org = Math.min(0.0, bb_eff);
  let g_org_exp = c.g_org_exp, g_exp = c.g_exp;
  if (tw.growth || tw.gest) {
    const d = tw.growth ? (sbCurrent.salescagr - sbBaseline.salescagr) / 100.0 : 0.0;
    const hasSales = has(c.sales_cagr) || tw.growth;
    const s5 = tw.growth ? sbCurrent.salescagr / 100.0 : c.sales_cagr;
    const oc = has(c.opcost_cagr) ? c.opcost_cagr + d : null;
    const g_oe = has(c.cagr_oe_eps) ? c.cagr_oe_eps + d : null;
    const hasStmt = oc !== null || hasSales || has(c.sales_1y) || g_oe !== null;
    let raw_org;
    if (hasStmt) {
      if (hasSales) raw_org = s5;
      else if (oc !== null) raw_org = oc;
      else raw_org = (g_oe !== null) ? g_oe - bb_pos : (c.sales_1y + bb_org);
    } else {
      raw_org = g_base;
    }
    if (sbCurrent.gest !== null && !isNaN(sbCurrent.gest)) {
      const g_est_val = sbCurrent.gest / 100.0;
      g_org_exp = r4(Math.max(0.0, Math.min(P.g_anchor_max, g_est_val - bb_pos)));
      g_exp = r4(Math.max(0.0, Math.min(P.g_anchor_max + bb_pos, g_est_val)));
    } else {
      g_org_exp = r4(Math.max(0.0, Math.min(P.g_anchor_max, raw_org)));
      g_exp = r4(g_org_exp + bb_pos);
    }
  }

  // Step 2 — RONIC₀: the slider sets it directly (scenario ronic0 in Python); a growth change re-weights the M&A blend
  let roic_exp = has(c.roic_exp) ? c.roic_exp : 0.18;
  if (tw.roic) {
    roic_exp = r4(sbCurrent.roic / 100.0);
  } else if ((tw.growth || tw.gest) && has(c.roic_used)) {
    const raw = ronic0(c.roic_used, c.roic_operating, c.roic_median, c.ma_reinvest, g_org_exp, c.uses_gaap_roic)[0];
    roic_exp = r4(Math.min(P.roic_cap, raw));
  }

  // Valuation
  const hasHistMults = Boolean(c.mult_low_5y && c.mult_high_5y);
  const hasMoatArch = hasMoatArchetype(c);
  const hasPeakOverride = tw.peak;
  const autoNote = String(c.fin_note || '').split('[auto]')[1] || '';
  // Mirrors screener/gates.py BLOCKING_AUTO_NOTES: statements unusable until refetched / reviewed -> No data
  const BLOCKING_AUTO_NOTES = ['stale fundamentals', 'share count changed since FY', 'currency switch unresolved', 'earnings dominated by non-cash marks', 'all recent years spiked'];
  const isMtmHoldco = Boolean(c.mtm_holdco) && !tw.peak;
  const bvps = (has(c.bvps) && c.bvps > 0) ? c.bvps : null;
  const blockingNote = BLOCKING_AUTO_NOTES.find(tok => autoNote.includes(tok) && !(Boolean(c.mtm_holdco) && (bvps || tw.peak) && tok === 'earnings dominated by non-cash marks')) || null;
  const staleData = blockingNote !== null;
  const hasValuationInputs = Boolean(!staleData && price && peak_eps && peak_eps > 0 &&
    (hasHistMults || (fund_cap !== null && fund_cap !== undefined) || hasPeakOverride || hasMoatArch));
  let cur_mult = null, pe_vd = null, par_mult = null, par_val = null, vs_par = null, term_mult = null, term_val = null, vs_term = null, implied_return = null, excess_return = null, cap_implied = null, cap_implied_flag = null, cap_gap = null, payback_yrs = null, payback_buffer = null, g_market = null, g_market_flag = null, nav_mult = null;
  const g_org_val = has(g_org_exp) ? g_org_exp : g_base;
  const k = has(c.disc_rate) ? c.disc_rate : (c.bs_fin ? P.k_fin : P.k);
  const n_cap = (fund_cap !== null && fund_cap !== undefined) ? (fund_cap <= 0 ? 0.0 : fund_cap) : 20.0;
  let autoBudgetTapered = false;
  let effRunwayHorizon = sbCurrent.capGAuto
    ? (sbBaseline.baseRunwayHorizon !== null && sbBaseline.baseRunwayHorizon !== undefined ? sbBaseline.baseRunwayHorizon : n_cap)
    : ((sbCurrent.capG !== null && sbCurrent.capG !== undefined) ? Math.max(0.0, sbCurrent.capG) : n_cap);
  if (sbCurrent.capGAuto && (tw.growth || tw.gest) && n_cap > 0.0) {
    const ca = c.c_audit || {};
    const rwTier = ca.rw_tier || 'G2_STEADY';
    const revUsdM = has(ca.rev_b) ? (ca.rev_b * 1000.0) : null;
    const baseUncon = (sbBaseline.baseRunwayUncon !== null && sbBaseline.baseRunwayUncon !== undefined)
      ? sbBaseline.baseRunwayUncon
      : effRunwayHorizon;
    const budgetCeil = computeExpansionBudgetCeiling(g_org_val, rwTier, revUsdM, c.rw, g_base);
    autoBudgetTapered = budgetCeil < baseUncon;
    effRunwayHorizon = Math.max(Math.min(3.0, n_cap), Math.min(baseUncon, budgetCeil));
  }
  const n_g = n_cap <= 0.0
    ? 0.0
    : Math.min(n_cap, Math.max(0.0, effRunwayHorizon));
  if (sbCurrent.capGAuto) {
    const sCapG = document.getElementById('sb-slider-capg');
    if (sCapG) sCapG.value = Math.max(0, Math.min(30, Math.round(n_g)));
    const capGEl = document.getElementById('sb-val-capg');
    if (capGEl) {
      const ngR = Math.round(n_g);
      const capR = Math.round(n_cap);
      if (effRunwayHorizon > n_cap) {
        capGEl.textContent = `Auto (${ngR}y, capped by ${capR}y CAP)`;
      } else if (autoBudgetTapered) {
        capGEl.textContent = `Auto (${ngR}y, growth budget)`;
      } else {
        capGEl.textContent = `Auto (${ngR}y)`;
      }
    }
  }
  const roic_eff = roic_exp;
  const isFiniteConc = Boolean(c.finite_conc);
  let noValue = false;

  if (hasValuationInputs) {
    cur_mult = price / peak_eps;
    let fcfs5, v5;
    if (isMtmHoldco) {
      nav_mult = bvps ? (bvps / peak_eps) : (roic_eff > 0 ? (1.0 / roic_eff) : 0.0);
      pe_vd = nav_mult;
      term_mult = nav_mult;
      fcfs5 = [0.0, 0.0, 0.0, 0.0, 0.0];
      v5 = pe_vd * Math.pow(1.0 + k, 5);
    } else {
      const dcf = explicitDcfMultiple(g_org_val, roic_eff, n_cap, k, g_base, isFiniteConc, null, P.roic_term_max, n_g);
      pe_vd = dcf.total;
      term_mult = terminalMultiple(roic_eff, k, Math.min(g_org_val, g_base), isFiniteConc, null, P.roic_term_max, n_cap);
      fcfs5 = dcf.fcfs5;
      v5 = dcf.v5;
    }
    par_mult = pe_vd;
    par_val = (isMtmHoldco && bvps) ? bvps : par_mult * peak_eps;
    term_val = (isMtmHoldco && bvps) ? bvps : term_mult * peak_eps;
    vs_term = (term_val && term_val > 0) ? (price / term_val - 1.0) : null;
    if (par_val <= 0) {
      noValue = true;          // growth funded at RONIC far below g: no positive DCF value (no discount / IRR)
    } else {
      vs_par = price / par_val - 1.0;
      if (isMtmHoldco) {
        g_market_flag = 'nav_anchored';
      } else {
        const sol = solveImpliedDcfGrowth(cur_mult, roic_eff, n_cap, k, g_base, isFiniteConc, g_org_val, P.roic_term_max, n_g);
        g_market = sol.g;
        g_market_flag = sol.flag;
      }
      implied_return = solveImpliedReturn(cur_mult, g_org_val, roic_eff, n_cap, n_g, k, par_mult, g_base, P.roic_term_max, isMtmHoldco, isFiniteConc);
      excess_return = (implied_return !== null) ? r4(implied_return - k) : null;
      const eff_cap = (fund_cap !== null && fund_cap !== undefined) ? Math.max(0.0, fund_cap) : (hasMoatArch ? 20.0 : null);
      let ngInvLim = CAP_IMPLIED_MAX;
      if (n_cap <= 0.0) {
        ngInvLim = (effRunwayHorizon > 0.0) ? Math.round(effRunwayHorizon) : CAP_IMPLIED_MAX;
      } else if (effRunwayHorizon !== null && effRunwayHorizon !== undefined) {
        ngInvLim = Math.max(1, Math.round(effRunwayHorizon));
      } else if (n_g < n_cap) {
        ngInvLim = Math.max(1, Math.round(n_g));
      }
      const capSol = solveImpliedCap(cur_mult, g_org_val, roic_eff, k, g_base, isFiniteConc, isMtmHoldco, P.roic_term_max, ngInvLim, eff_cap);
      cap_implied = capSol.val;
      cap_implied_flag = capSol.flag;
      cap_gap = (eff_cap !== null && cap_implied !== null) ? r1(eff_cap - cap_implied) : null;
      const roicPb = (isMtmHoldco || isFiniteConc) ? null : roic_eff;
      payback_yrs = zeroGGrowInYears(cur_mult, term_mult, g_org_val, n_g, g_base, 60, roicPb, n_cap, k, P.roic_term_max);
      payback_buffer = (eff_cap !== null && payback_yrs !== null) ? r1(eff_cap - payback_yrs) : null;
    }
  }

  // Populate Delta Table
  const isPctZero = (d) => d === null || isNaN(d) || Math.abs(d) < 0.0002;
  const isMultZero = (d) => d === null || isNaN(d) || Math.abs(d) < 0.02;
  const isPriceZero = (d) => d === null || isNaN(d) || Math.abs(d) < 0.02;
  const isYearZero = (d) => d === null || isNaN(d) || Math.abs(d) < 0.05;
  const diffClass = (val, isZero, inv=false) => {
    if (isZero || val === null || isNaN(val)) return 'diff-neutral';
    const isPos = inv ? val < 0 : val > 0;
    return isPos ? 'diff-pos' : 'diff-neg';
  };
  const dGStart = (has(g_org_exp) && has(c.g_org_exp)) ? (g_org_exp - c.g_org_exp) : null;
  const dG = (has(g_exp) && has(c.g_exp)) ? (g_exp - c.g_exp) : null;
  const dMult = (par_mult !== null && has(c.par_mult)) ? (par_mult - c.par_mult) : null;
  const dVal = (par_val !== null && has(c.par_val)) ? (par_val - c.par_val) : null;
  const dVsPar = (vs_par !== null && has(c.vs_par)) ? (vs_par - c.vs_par) : null;
  const dTermMult = (term_mult !== null && has(c.term_mult)) ? (term_mult - c.term_mult) : null;
  const dTermVal = (term_val !== null && has(c.term_val)) ? (term_val - c.term_val) : null;
  const dRet = (implied_return !== null && has(c.implied_return)) ? (implied_return - c.implied_return) : null;
  const baseExRet = getExcessReturn(c);
  const dExRet = (excess_return !== null && baseExRet !== null) ? (excess_return - baseExRet) : null;
  const baseCap = c.g4_cap;
  const dCap = (fund_cap !== null && has(baseCap)) ? (fund_cap - baseCap) : null;
  const baseCapG = has(c.cap_g_fade) ? c.cap_g_fade : (has(c.cap_dcf) ? c.cap_dcf : baseCap);
  const dCapG = (n_g !== null && has(baseCapG)) ? (n_g - baseCapG) : null;
  const dCapGap = (cap_gap !== null && has(c.cap_gap)) ? (cap_gap - c.cap_gap) : null;
  const dPayback = (payback_yrs !== null && has(c.payback_yrs)) ? (payback_yrs - c.payback_yrs) : null;
  const dPaybackBuf = (payback_buffer !== null && has(c.payback_buffer)) ? (payback_buffer - c.payback_buffer) : null;
  const vsLbl = (v) => v !== null && v !== undefined ? fmtPct(v, true) + ' (' + (v <= 0 ? 'below' : 'above') + ')' : '-';

  const deltaRows = [
    `<tr><td title="Starting organic model growth rate (0% to 12% cap).">Model growth (organic)</td><td>${fmtPct(c.g_org_exp)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtPct(g_org_exp)}</td>
      <td class="${diffClass(dGStart, isPctZero(dGStart))}">${!isPctZero(dGStart) ? fmtPct(dGStart, true) : '-'}</td></tr>`,
    `<tr><td title="Expected per-share growth rate including positive net buybacks.">Per-share growth (+buybacks)</td><td>${fmtPct(c.g_exp)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtPct(g_exp)}</td>
      <td class="${diffClass(dG, isPctZero(dG))}">${!isPctZero(dG) ? fmtPct(dG, true) : '-'}</td></tr>`,
    `<tr><td title="RONIC used in the DCF (tangible ROIC blended with GAAP ROIC for cash acquisitions, capped at 50%; or ROE for financials).">RONIC</td><td>${fmtPct(c.roic_exp)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtPct(roic_exp)}</td>
      <td class="${diffClass(has(c.roic_exp) ? roic_exp - c.roic_exp : null, !has(c.roic_exp) || isPctZero(roic_exp - c.roic_exp))}">${has(c.roic_exp) && !isPctZero(roic_exp - c.roic_exp) ? fmtPct(roic_exp - c.roic_exp, true) : '-'}</td></tr>`,
    `<tr><td title="DCF fair P/E at the company's hurdle rate.">DCF fair P/E (hurdle ${(k * 100).toFixed(2)}%)</td>
      <td>${has(c.par_mult) ? fmtNum(c.par_mult) + 'x' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${par_mult !== null ? fmtNum(par_mult) + 'x' : '-'}</td>
      <td class="${diffClass(dMult, isMultZero(dMult))}">${!isMultZero(dMult) ? (dMult > 0 ? '+' : '') + fmtNum(dMult) + 'x' : '-'}</td></tr>`,
    `<tr><td title="DCF fair value per share = DCF fair P/E × active owner EPS.">DCF fair value</td><td>${fmtPrice(c.par_val, c.quote_currency)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtPrice(par_val, c.quote_currency)}</td>
      <td class="${diffClass(dVal, isPriceZero(dVal))}">${!isPriceZero(dVal) ? (dVal > 0 ? '+' : '') + fmtPrice(dVal, c.quote_currency) : '-'}</td></tr>`,
    `<tr><td title="Current share price premium (+) or discount (−) relative to DCF fair value.">vs fair value</td><td>${vsLbl(c.vs_par)}</td>
      <td style="font-weight: 600; color: var(--accent);">${vsLbl(vs_par)}</td>
      <td class="${diffClass(dVsPar, isPctZero(dVsPar), true)}">${!isPctZero(dVsPar) ? fmtPct(dVsPar, true) : '-'}</td></tr>`,
    `<tr><td title="0g P/E floor assuming 3.0% perpetual inflation growth and maintenance reinvestment.">0g P/E (inflation floor)</td>
      <td>${has(c.term_mult) ? fmtNum(c.term_mult) + 'x' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${term_mult !== null ? fmtNum(term_mult) + 'x' : '-'}</td>
      <td class="${diffClass(dTermMult, isMultZero(dTermMult))}">${!isMultZero(dTermMult) ? (dTermMult > 0 ? '+' : '') + fmtNum(dTermMult) + 'x' : '-'}</td></tr>`,
    `<tr><td title="0g price floor = 0g P/E × active owner EPS.">0g price (floor)</td><td>${fmtPrice(c.term_val, c.quote_currency)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtPrice(term_val, c.quote_currency)}</td>
      <td class="${diffClass(dTermVal, isPriceZero(dTermVal))}">${!isPriceZero(dTermVal) ? (dTermVal > 0 ? '+' : '') + fmtPrice(dTermVal, c.quote_currency) : '-'}</td></tr>`,
    `<tr><td title="Perpetual DCF Internal Rate of Return (IRR) at today's share price (% per year, equals hurdle rate at fair value; zero exit-multiple assumption).">Perpetual IRR</td><td>${impliedReturnWarning(c.implied_return) ? `<span style="color: var(--amber); font-weight: 600; cursor: help;" title="${impliedReturnWarning(c.implied_return)}">${fmtPct(c.implied_return)} ⚠</span>` : fmtPct(c.implied_return)}</td>
      <td style="font-weight: 600; color: ${impliedReturnWarning(implied_return) ? 'var(--amber)' : 'var(--accent)'};"${impliedReturnWarning(implied_return) ? ` title="${impliedReturnWarning(implied_return)}"` : ''}>${fmtPct(implied_return)}${impliedReturnWarning(implied_return) ? ' ⚠' : ''}</td>
      <td class="${diffClass(dRet, isPctZero(dRet))}">${!isPctZero(dRet) ? fmtPct(dRet, true) : '-'}</td></tr>`,
    `<tr><td title="Perpetual IRR minus company hurdle rate (${(k * 100).toFixed(2)}%). Positive at or below fair value.">Excess return (vs hurdle)</td><td>${baseExRet !== null ? (baseExRet >= 0 ? '+' : '') + (baseExRet * 100).toFixed(1) + 'pp' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${excess_return !== null ? (excess_return >= 0 ? '+' : '') + (excess_return * 100).toFixed(1) + 'pp' : '-'}</td>
      <td class="${diffClass(dExRet, isPctZero(dExRet))}">${!isPctZero(dExRet) ? (dExRet > 0 ? '+' : '') + (dExRet * 100).toFixed(1) + 'pp' : '-'}</td></tr>`,
    `<tr><td title="Moat CAP: years over which RONIC holds steady for the first 20% of the horizon and then fades linearly to terminal RONIC.">Moat CAP (ROIC fade)</td><td>${has(baseCap) ? baseCap + 'y' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${has(fund_cap) ? fund_cap + 'y' : '-'}</td>
      <td class="${diffClass(dCap, isYearZero(dCap))}">${!isYearZero(dCap) ? (dCap > 0 ? '+' : '') + dCap + 'y' : '-'}</td></tr>`,
    `<tr><td title="Growth runway: years over which organic growth holds steady for the first 20% of the horizon and then fades back to 3.0% inflation (capped at moat CAP).">Growth runway</td><td>${has(baseCapG) ? baseCapG + 'y' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${has(n_g) ? n_g + 'y' : '-'}</td>
      <td class="${diffClass(dCapG, isYearZero(dCapG))}">${!isYearZero(dCapG) ? (dCapG > 0 ? '+' : '') + dCapG + 'y' : '-'}</td></tr>`,
    `<tr><td title="Our moat CAP minus market-implied CAP.">CAP margin</td><td>${fmtSignedYears(c.cap_gap)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtSignedYears(cap_gap)}</td>
      <td class="${diffClass(dCapGap, isYearZero(dCapGap))}">${!isYearZero(dCapGap) ? fmtSignedYears(dCapGap) : '-'}</td></tr>`,
    `<tr><td title="Years of fading organic growth until the 0g floor plus cash flows reaches today's share price (0.0y = already at or below 0g).">0g grow-in (safe zone)</td><td>${has(c.payback_yrs) ? fmtNum(c.payback_yrs, 1) + 'y' : '-'}</td>
      <td style="font-weight: 600; color: var(--accent);">${payback_yrs !== null ? fmtNum(payback_yrs, 1) + 'y' : '-'}</td>
      <td class="${diffClass(dPayback, isYearZero(dPayback), true)}">${!isYearZero(dPayback) ? fmtSignedYears(dPayback) : '-'}</td></tr>`,
    `<tr><td title="Moat buffer = fundamental CAP minus 0g grow-in years (positive means price grows into the 0g floor inside moat life).">Moat buffer (CAP − grow-in)</td><td>${fmtSignedYears(c.payback_buffer)}</td>
      <td style="font-weight: 600; color: var(--accent);">${fmtSignedYears(payback_buffer)}</td>
      <td class="${diffClass(dPaybackBuf, isYearZero(dPaybackBuf))}">${!isYearZero(dPaybackBuf) ? fmtSignedYears(dPaybackBuf) : '-'}</td></tr>`
  ];
  document.getElementById('sb-delta-tbody').innerHTML = deltaRows.join('');

  // Status Box Verdict
  const sbBox = document.getElementById('sb-status-box');
  const sbVerdict = document.getElementById('sb-status-verdict');
  const sbIrrBadge = document.getElementById('sb-irr-badge');
  if (noValue) {
    sbBox.style.background = 'rgba(100, 116, 139, 0.12)';
    sbBox.style.borderColor = 'rgba(100, 116, 139, 0.3)';
    sbVerdict.innerHTML = `<span style="color: var(--text-dim);">✕ Scenario verdict: no positive DCF value (fair P/E ${fmtNum(par_mult)}x; growth funded at RONIC ${fmtPct(roic_exp)} below growth rate)</span>`;
    sbIrrBadge.className = 'badge badge-slate';
    sbIrrBadge.textContent = 'Perpetual IRR: -';
  } else if (!hasValuationInputs || vs_par === null) {
    sbBox.style.background = 'rgba(100, 116, 139, 0.12)';
    sbBox.style.borderColor = 'rgba(100, 116, 139, 0.3)';
    sbVerdict.innerHTML = `<span style="color: var(--text-dim);">Scenario verdict: valuation unavailable (${staleData ? 'data check: ' + escHtml(blockingNote) + '; refetch or review required' : 'missing price, peak EPS, or 5Y multiples'})</span>`;
    sbIrrBadge.className = 'badge badge-slate';
    sbIrrBadge.textContent = 'Perpetual IRR: -';
  } else {
    // Reports price vs fair value and perpetual IRR only (no cheap/expensive labels)
    sbBox.style.background = 'rgba(100, 116, 139, 0.12)';
    sbBox.style.borderColor = 'rgba(100, 116, 139, 0.3)';
    sbVerdict.innerHTML = `<span style="color: var(--text-main);">Scenario: price ${fmtPct(vs_par, true)} vs fair value</span>`;
    const sbWarn = impliedReturnWarning(implied_return);
    if (sbWarn) {
      sbIrrBadge.className = 'badge badge-amber';
      sbIrrBadge.textContent = `Perpetual IRR: ${fmtPct(implied_return)} ⚠`;
      sbIrrBadge.title = sbWarn;
    } else {
      sbIrrBadge.className = 'badge badge-slate';
      sbIrrBadge.textContent = `Perpetual IRR: ${fmtPct(implied_return)}`;
      sbIrrBadge.title = '';
    }
  }

  // Inline sandbox hints (12% organic cap on sales-growth slider + organic readout on total-growth override)
  const capHintEl = document.getElementById('sb-salescagr-hint');
  if (capHintEl) {
    const capPct = P.g_anchor_max * 100.0;
    if (sbCurrent.gest === null && sbCurrent.salescagr > capPct + 0.05) {
      capHintEl.textContent = `Capped at ${capPct.toFixed(1)}% organic growth in DCF.`;
      capHintEl.style.display = 'block';
    } else {
      capHintEl.textContent = '';
      capHintEl.style.display = 'none';
    }
  }
  const gestHintEl = document.getElementById('sb-gest-org-hint');
  if (gestHintEl) {
    if (sbCurrent.gest !== null && !isNaN(sbCurrent.gest)) {
      const orgTxt = fmtPct(g_org_exp);
      gestHintEl.textContent = bb_pos > 0.0005
        ? `Sets organic DCF growth to ${orgTxt} after ${fmtPct(bb_pos)} net buybacks.`
        : `Sets organic DCF growth to ${orgTxt}.`;
      gestHintEl.style.display = 'block';
    } else {
      gestHintEl.textContent = '';
      gestHintEl.style.display = 'none';
    }
  }

  // Render Tab 4: Explicit Year-by-Year DCF Schedule Table
  const anySandboxTweaked = tw.growth || tw.roic || tw.gest || tw.peak || tw.cap || tw.capG;
  renderDcfScheduleTable(c, {
    peak_eps, g_org_val, roic_eff, n_cap, n_g, k, g_base, isFiniteConc, isMtmHoldco,
    roic_term_max: P.roic_term_max, navMult: nav_mult, isTweaked: anySandboxTweaked, hasValuationInputs
  });

  // Runtime parity self-check: with untouched inputs the JS sandbox must reproduce the Python baseline.
  if (!anySandboxTweaked && hasValuationInputs && c.par_mult && par_mult) {
    const multDrift = Math.abs(par_mult / c.par_mult - 1.0);
    const valDrift = (par_val && c.par_val) ? Math.abs(par_val / c.par_val - 1.0) : 0.0;
    const retDrift = (implied_return !== null && has(c.implied_return)) ? Math.abs(implied_return - c.implied_return) : ((implied_return === null) === !has(c.implied_return) ? 0.0 : 1.0);
    const exDrift = (excess_return !== null && has(c.excess_return)) ? Math.abs(excess_return - c.excess_return) : ((excess_return === null) === !has(c.excess_return) ? 0.0 : 1.0);
    const gMktDrift = (g_market !== null && has(c.g_market)) ? Math.abs(g_market - c.g_market) : 0.0;
    const flagDrift = (g_market_flag || null) !== (c.g_market_flag || null);
    const capImpDrift = (cap_implied !== null && has(c.cap_implied)) ? Math.abs(cap_implied - c.cap_implied) > 0.15 : ((cap_implied === null) !== !has(c.cap_implied));
    const capImpFlagDrift = has(c.cap_implied_flag) && ((cap_implied_flag || null) !== (c.cap_implied_flag || null));
    const statusDrift = (noValue ? 'No value' : 'Valued') !== c.val_status;
    const pbDrift = (payback_yrs === null) !== !has(c.payback_yrs) || (payback_yrs !== null && Math.abs(payback_yrs - c.payback_yrs) > 0.15);
    if (multDrift > 0.005 || valDrift > 0.005 || retDrift > 0.002 || exDrift > 0.002 || gMktDrift > 0.002 || flagDrift || capImpDrift || capImpFlagDrift || statusDrift || pbDrift) {
      console.warn(`[parity] ${c.id}: JS sandbox vs Python baseline drift (Fair P/E ${fmtNum(par_mult)}x vs ${fmtNum(c.par_mult)}x, FV ${par_val} vs ${c.par_val}, ImpliedRet ${fmtPct(implied_return)} vs ${fmtPct(c.implied_return)}, CapImp ${cap_implied} (${cap_implied_flag}) vs ${c.cap_implied} (${c.cap_implied_flag}), PB ${payback_yrs} vs ${c.payback_yrs}, g_mkt ${g_market} (${g_market_flag}) vs ${c.g_market} (${c.g_market_flag}), status ${c.val_status})`);
      const modeBadge = document.getElementById('dcf-tab-mode-badge');
      if (modeBadge) {
        modeBadge.textContent = 'Baseline DCF ⚠ JS/Python parity drift';
        modeBadge.className = 'binding-badge active-constraint';
      }
    }
  }
}
