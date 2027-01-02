// --- 5th Tab: 5-Year Value Line Chart Logic ---
const VL_MIN_LOG_SPAN = 5.0;
let vlScaleMode = 'log';
let vlCurrentCompany = null;
let _vlResizeTimer = null;
let _vlActiveDismiss = null;
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', (ev) => {
    if (!_vlActiveDismiss) return;
    const wrap = document.getElementById('vl-chart-wrap');
    if (wrap && wrap.contains(ev.target)) return;
    _vlActiveDismiss();
    _vlActiveDismiss = null;
  });
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => {
    if (currentDossierTab !== 'valueline' || !vlCurrentCompany) return;
    clearTimeout(_vlResizeTimer);
    _vlResizeTimer = setTimeout(() => {
      if (currentDossierTab === 'valueline' && vlCurrentCompany) renderValueLine(vlCurrentCompany);
    }, 120);
  });
}

function setValueLineScale(mode) {
  vlScaleMode = mode === 'log' ? 'log' : 'linear';
  const linBtn = document.getElementById('vl-scale-linear');
  const logBtn = document.getElementById('vl-scale-log');
  if (linBtn) linBtn.classList.toggle('active', vlScaleMode === 'linear');
  if (logBtn) logBtn.classList.toggle('active', vlScaleMode === 'log');
  if (vlCurrentCompany) renderValueLine(vlCurrentCompany);
}

function _vlNiceLinearTicks(minV, maxV, targetCount) {
  if (!(maxV > minV)) return [minV];
  const rawStep = (maxV - minV) / Math.max(2, targetCount);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let step = mag;
  if (norm > 5) step = 10 * mag;
  else if (norm > 2.5) step = 5 * mag;
  else if (norm > 1.5) step = 2 * mag;
  const start = Math.floor(minV / step) * step;
  const ticks = [];
  for (let v = start; v <= maxV + step * 0.5; v += step) {
    if (v >= 0) ticks.push(Number(v.toPrecision(6)));
  }
  return ticks.length >= 2 ? ticks : [minV, maxV];
}

function _vlNiceLogTicks(minV, maxV) {
  const lo = Math.max(1e-3, minV);
  const hi = Math.max(lo * 1.1, maxV);
  const ratio = hi / lo;
  const minExp = Math.floor(Math.log10(lo));
  const maxExp = Math.ceil(Math.log10(hi));
  const mults = ratio < 12 ? [1, 1.5, 2, 3, 5, 7] : [1, 2, 5];
  const ticks = [];
  for (let e = minExp; e <= maxExp; e++) {
    const base = Math.pow(10, e);
    for (const m of mults) {
      const v = m * base;
      if (v >= lo * 0.98 && v <= hi * 1.02) ticks.push(Number(v.toPrecision(6)));
    }
  }
  if (ticks.length < 3) {
    const step = Math.pow(hi / lo, 1 / 4);
    return [lo, lo * step, lo * step * step, lo * step * step * step, hi];
  }
  return ticks;
}

function _vlFmtAxis(val) {
  if (val >= 10000) return `${(val / 1000).toFixed(0)}k`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
  if (val >= 100) return val.toFixed(0);
  if (val >= 10) return Number(val.toFixed(1)).toString();
  return Number(val.toFixed(2)).toString();
}

const VL_PROJECTION_YEARS = 3;

function _vlAddYearsIso(dateIso, years) {
  const parts = String(dateIso).slice(0, 10).split('-').map(Number);
  const yr = parts[0] + Number(years);
  const mo = parts[1];
  const isLeap = (yr % 4 === 0 && yr % 100 !== 0) || (yr % 400 === 0);
  const day = (mo === 2 && parts[2] === 29 && !isLeap) ? 28 : parts[2];
  return `${yr}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function computeValueLineProjection(c, lastStep, anchorDateIso, horizonYears = VL_PROJECTION_YEARS) {
  // Mirrors screener/value_line.py project_value_line: baseline-only Bellman continuation along the
  // Mauboussin-Fade DCF schedule (deliberately independent of Valuation Sandbox sliders).
  if (!c || c.val_status !== 'Valued' || !lastStep || !(lastStep.fv > 0) || !anchorDateIso || !(horizonYears > 0)) {
    return [];
  }
  const P = parParams(c);
  const gTerm = P.g_base;
  const roicTermMax = P.roic_term_max;
  const k = (c.disc_rate !== null && c.disc_rate !== undefined && c.disc_rate > 0)
    ? Number(c.disc_rate)
    : (c.bs_fin ? P.k_fin : P.k);
  const parseMs = (dIso) => Date.parse(dIso + 'T00:00:00Z');

  if (c.nav_anchor || c.mtm_holdco) {
    const outNav = [];
    for (let yr = 1; yr <= horizonYears; yr++) {
      const mult = Math.pow(1.0 + k, yr);
      const fvYr = Math.round(lastStep.fv * mult * 100) / 100;
      const g0Yr = c.nav_anchor
        ? fvYr
        : ((lastStep.g0 && lastStep.g0 > 0) ? Math.round(lastStep.g0 * mult * 100) / 100 : null);
      const dIso = _vlAddYearsIso(anchorDateIso, yr);
      outNav.push({
        yr,
        d: dIso,
        ms: parseMs(dIso),
        p: `+${yr}Y`,
        fv: fvYr,
        g0: g0Yr,
        eps: null,
        g: null,
        r: Math.round(k * 10000) / 10000,
        cum_fcf: 0.0,
        rem_cap: null,
        nav_anchor: true
      });
    }
    return outNav;
  }

  if (c.g_org_exp === null || c.g_org_exp === undefined || c.roic_exp === null || c.roic_exp === undefined) {
    return [];
  }
  const g0 = Number(c.g_org_exp);
  const roic0 = Number(c.roic_exp);
  const isFiniteConc = Boolean(c.finite_conc);
  const nCap = (c.g4_cap !== null && c.g4_cap !== undefined && Number(c.g4_cap) > 0)
    ? Math.max(1, Math.round(Number(c.g4_cap)))
    : 20;
  const rawCapG = (c.cap_g_fade !== null && c.cap_g_fade !== undefined && Number(c.cap_g_fade) > 0)
    ? Number(c.cap_g_fade)
    : ((c.cap_dcf !== null && c.cap_dcf !== undefined && Number(c.cap_dcf) > 0) ? Number(c.cap_dcf) : nCap);
  const nG = Math.min(nCap, Math.max(1, Math.round(rawCapG)));

  const dcf = explicitDcfMultiple(g0, roic0, nCap, k, gTerm, isFiniteConc, null, roicTermMax, nG);
  if (!(dcf.total > 0) || !dcf.rows.length) return [];
  const termMult = terminalMultiple(roic0, k, Math.min(g0, gTerm), isFiniteConc, null, roicTermMax, nCap);

  const eBase = lastStep.fv / dcf.total;
  let vCur = dcf.total;
  let eCur = 1.0;
  let cumFcf = 0.0;
  const out = [];

  for (let yr = 1; yr <= horizonYears; yr++) {
    let gYr, roicYr, fcfYr;
    if (yr <= dcf.nSteps) {
      const row = dcf.rows[yr - 1];
      gYr = row.gT;
      roicYr = row.roicT;
      fcfYr = row.fcfT;
    } else {
      gYr = dcf.terminal.gTerm;
      roicYr = dcf.terminal.roicTerm;
      const reinvYr = gYr > 0.0 ? (gYr / roicYr) : 0.0;
      fcfYr = eCur * (1.0 - reinvYr);
    }
    vCur = Math.max(0.0, vCur * (1.0 + k) - fcfYr);
    const eNext = eCur * (1.0 + gYr);
    cumFcf += fcfYr;

    const gNext = yr < dcf.nSteps ? dcf.rows[yr].gT : dcf.terminal.gTerm;
    const roicNext = yr < dcf.nSteps ? dcf.rows[yr].roicT : dcf.terminal.roicTerm;
    const dIso = _vlAddYearsIso(anchorDateIso, yr);

    out.push({
      yr,
      d: dIso,
      ms: parseMs(dIso),
      p: `+${yr}Y`,
      fv: Math.round(vCur * eBase * 100) / 100,
      g0: termMult > 0.0 ? Math.round(termMult * eNext * eBase * 100) / 100 : null,
      eps: Math.round(eNext * eBase * 100) / 100,
      g: Math.round(gNext * 10000) / 10000,
      r: Math.round(roicNext * 10000) / 10000,
      cum_fcf: Math.round(cumFcf * eBase * 100) / 100,
      rem_cap: Math.max(0, dcf.nSteps - yr),
      nav_anchor: false
    });
    eCur = eNext;
  }
  return out;
}

function renderValueLine(c) {
  vlCurrentCompany = c;
  const container = document.getElementById('vl-chart-container');
  const tooltip = document.getElementById('vl-tooltip');
  const tbody = document.getElementById('vl-step-tbody');
  const tableWrap = document.getElementById('vl-table-wrap');
  const noteEl = document.getElementById('vl-special-note');
  const ccyEl = document.getElementById('vl-currency-note');
  if (!container) return;
  if (tooltip) tooltip.style.display = 'none';
  _vlActiveDismiss = null;

  const ccy = c.quote_currency || '';
  if (ccyEl) ccyEl.textContent = ccy ? `All values in ${ccy} (split-adjusted)` : 'Split-adjusted';

  const vl = c.vl;
  let px = (vl && Array.isArray(vl.px)) ? vl.px : [];
  // Keep latest price point synced when shards were reused during a --prices-only build
  if (px.length && c.price && c.price > 0) {
    const liveDate = (SCREENER_DATA && SCREENER_DATA.price_updated_at) || '';
    const lastPt = px[px.length - 1];
    if (liveDate && lastPt && (liveDate > String(lastPt[0]) || Math.abs(Number(lastPt[1]) - c.price) > 0.005)) {
      px = px.slice();
      if (liveDate === String(lastPt[0])) {
        px[px.length - 1] = [liveDate, Math.round(c.price * 100) / 100];
      } else if (liveDate > String(lastPt[0])) {
        px.push([liveDate, Math.round(c.price * 100) / 100]);
      }
    }
  }
  const steps = (vl && Array.isArray(vl.steps)) ? vl.steps : [];

  const setTxt = (id, txt, color) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt;
    if (color !== undefined) el.style.color = color || '';
  };

  if (!px.length) {
    container.innerHTML = '<div class="vl-empty">No 5-year share price history available for this company.</div>';
    if (tableWrap) tableWrap.style.display = 'none';
    if (noteEl) noteEl.style.display = 'none';
    setTxt('vl-kpi-vs-fv', '-', '');
    setTxt('vl-kpi-fv-sub', 'Fair: -');
    setTxt('vl-kpi-vs-g0', '-', '');
    setTxt('vl-kpi-g0-sub', '0g: -');
    setTxt('vl-kpi-fv-cagr', '-', '');
    setTxt('vl-kpi-fv-span', '-');
    setTxt('vl-kpi-below', '-', '');
    setTxt('vl-kpi-below-sub', 'of monthly closes');
    return;
  }

  const parseMs = (dIso) => Date.parse(dIso + 'T00:00:00Z');
  const stepPts = steps.map(st => ({ ...st, ms: parseMs(st.d) }));

  // Helper: active step metadata & linearly interpolated value along the connected curve
  const activeStepAt = (ms) => {
    let cur = null;
    for (let i = 0; i < stepPts.length; i++) {
      if (stepPts[i].ms <= ms) cur = stepPts[i];
      else break;
    }
    return cur;
  };

  const interpValAt = (ms, key) => {
    const valid = stepPts.filter(s => s[key] && s[key] > 0);
    if (!valid.length) return null;
    if (ms < valid[0].ms) return null;
    if (ms >= valid[valid.length - 1].ms) return valid[valid.length - 1][key];
    for (let i = 0; i < valid.length - 1; i++) {
      const a = valid[i], b = valid[i + 1];
      if (ms >= a.ms && ms <= b.ms) {
        const span = b.ms - a.ms;
        if (span <= 0) return b[key];
        const frac = (ms - a.ms) / span;
        return a[key] + frac * (b[key] - a[key]);
      }
    }
    return valid[valid.length - 1][key];
  };

  // 1. Populate 4-tile Historical KPI Strip
  const lastPx = px[px.length - 1][1];
  const latestStep = steps.length ? steps[steps.length - 1] : null;
  const latestPeriodTag = latestStep ? (latestStep.p || ('FY' + latestStep.fy)) : '';
  const curFv = (latestStep && latestStep.fv > 0) ? latestStep.fv : ((c.par_val !== null && c.par_val !== undefined) ? c.par_val : null);
  const curG0 = (latestStep && latestStep.g0 > 0) ? latestStep.g0 : ((c.term_val !== null && c.term_val !== undefined) ? c.term_val : null);

  const ttmRef = _vlTtmRef(c);
  if (curFv && curFv > 0) {
    const vsFv = lastPx / curFv - 1.0;
    const fySuffix = (ttmRef && ttmRef.fv !== null && c.par_val > 0) ? `, FY: ${fmtPrice(c.par_val, ccy)}` : '';
    setTxt('vl-kpi-vs-fv', fmtPct(vsFv, true), vsFv <= 0 ? 'var(--green)' : 'var(--text-main)');
    setTxt('vl-kpi-fv-sub', `${latestPeriodTag ? 'Fair (' + latestPeriodTag + ')' : 'Fair'}: ${fmtPrice(curFv, ccy)}${fySuffix}`);
  } else {
    setTxt('vl-kpi-vs-fv', '-', 'var(--text-dim)');
    setTxt('vl-kpi-fv-sub', 'Fair: -');
  }

  if (curG0 && curG0 > 0) {
    const vsG0 = lastPx / curG0 - 1.0;
    const fySuffix = (ttmRef && ttmRef.g0 !== null && c.term_val > 0) ? `, FY: ${fmtPrice(c.term_val, ccy)}` : '';
    setTxt('vl-kpi-vs-g0', fmtPct(vsG0, true), vsG0 <= 0 ? 'var(--green)' : 'var(--text-main)');
    setTxt('vl-kpi-g0-sub', `${latestPeriodTag ? '0g (' + latestPeriodTag + ')' : '0g'}: ${fmtPrice(curG0, ccy)}${fySuffix}`);
  } else {
    setTxt('vl-kpi-vs-g0', '-', 'var(--text-dim)');
    setTxt('vl-kpi-g0-sub', '0g: -');
  }

  const annSteps = steps.filter(s => s.ann === 1 && s.fv && s.fv > 0);
  const validFvSteps = annSteps.length >= 2 ? annSteps : steps.filter(s => s.fv && s.fv > 0);
  const hasNavSteps = validFvSteps.some(s => s.nav === 1);
  const hasDcfSteps = validFvSteps.some(s => !s.nav);
  const hasRegimeSwitch = hasNavSteps && hasDcfSteps;
  let hasDepressedBase = false;
  if (validFvSteps.length >= 2) {
    const s0 = validFvSteps[0];
    const s1 = validFvSteps[validFvSteps.length - 1];
    const yrSpan = Math.max(1, s1.fy - s0.fy);
    const fvCagr = Math.pow(s1.fv / s0.fv, 1.0 / yrSpan) - 1.0;
    hasDepressedBase = Boolean(s0.g0 && s0.g0 > 0 && s0.fv < s0.g0 * 0.5);
    const cagrEl = document.getElementById('vl-kpi-fv-cagr');
    if (hasRegimeSwitch || hasDepressedBase) {
      setTxt('vl-kpi-fv-cagr', 'n/a', 'var(--amber)');
      if (cagrEl) cagrEl.title = `Raw growth ${fmtPct(fvCagr, true)}/yr is not comparable: ${hasRegimeSwitch ? 'valuation basis switched between book value per share and earnings DCF' : 'starting FY' + s0.fy + ' fair value was depressed below 0g floor'}.`;
      setTxt('vl-kpi-fv-span', hasRegimeSwitch ? `FY${s0.fy} → FY${s1.fy} (Book ↔ DCF)` : `FY${s0.fy} → FY${s1.fy} (low base)`);
    } else {
      setTxt('vl-kpi-fv-cagr', fmtPct(fvCagr, true), fvCagr >= 0 ? 'var(--accent)' : 'var(--red)');
      if (cagrEl) cagrEl.title = '';
      setTxt('vl-kpi-fv-span', `FY${s0.fy} → FY${s1.fy} (${yrSpan}y)`);
    }
  } else {
    setTxt('vl-kpi-fv-cagr', '-', 'var(--text-dim)');
    setTxt('vl-kpi-fv-span', validFvSteps.length === 1 ? `FY${validFvSteps[0].fy} only` : 'Insufficient history');
  }

  let belowFvCnt = 0, belowG0Cnt = 0, scoredMonths = 0;
  for (const [dIso, pVal] of px) {
    const ms = parseMs(dIso);
    const fvAt = interpValAt(ms, 'fv');
    const g0At = interpValAt(ms, 'g0');
    if (fvAt && fvAt > 0) {
      scoredMonths++;
      if (pVal <= fvAt) belowFvCnt++;
      if (g0At && g0At > 0 && pVal <= g0At) belowG0Cnt++;
    }
  }
  if (scoredMonths > 0) {
    const pctFv = Math.round((belowFvCnt / scoredMonths) * 100);
    const pctG0 = Math.round((belowG0Cnt / scoredMonths) * 100);
    setTxt('vl-kpi-below', `${pctFv}% / ${pctG0}%`, 'var(--text-main)');
    setTxt('vl-kpi-below-sub', `${belowFvCnt} and ${belowG0Cnt} of ${scoredMonths} months`);
  } else {
    setTxt('vl-kpi-below', '-', 'var(--text-dim)');
    setTxt('vl-kpi-below-sub', 'no valued months');
  }

  if (noteEl) {
    if (!steps.length) {
      noteEl.style.display = 'block';
      noteEl.textContent = 'Historical fair value and 0g value lines are unavailable for this company (unvalued, missing owner EPS, or data flag). Showing 5-year share price only.';
    } else if (hasRegimeSwitch) {
      noteEl.style.display = 'block';
      noteEl.textContent = 'Valuation basis switched between book value per share and earnings DCF during this 5-year window (marked Book value in the table below), causing step jumps in the historical fair-value line.';
    } else if (hasDepressedBase) {
      noteEl.style.display = 'block';
      noteEl.textContent = 'Starting-year fair value reflects a depressed earnings trough (below the 0g floor), so multi-year fair-value growth is marked not comparable.';
    } else if (c.nav_anchor) {
      noteEl.style.display = 'block';
      noteEl.textContent = 'Book-value anchored holding company or insurer: fair value and 0g value track book value per share.';
    } else {
      noteEl.style.display = 'none';
    }
  }

  // 2. Build Full-Width Responsive Interactive SVG Chart (-5Y History + +3Y Model Projection)
  const drawerBodyEl = document.getElementById('dossier-content');
  const fallbackW = (drawerBodyEl && drawerBodyEl.clientWidth > 200)
    ? Math.max(280, drawerBodyEl.clientWidth - 48)
    : Math.max(280, ((typeof window !== 'undefined' && window.innerWidth) ? Math.min(720, window.innerWidth - 56) : 680));
  const measuredW = (container.clientWidth && container.clientWidth > 200)
    ? container.clientWidth
    : fallbackW;
  const W = Math.max(280, Math.round(measuredW));
  const isNarrow = W < 520;
  const stackRoicHdr = W < 620;
  const H = isNarrow
    ? Math.round(Math.max(225, Math.min(265, W * 0.66)))
    : Math.round(Math.max(300, Math.min(380, W * 0.40)));
  const pad = {
    top: isNarrow ? 42 : 44,
    right: isNarrow ? 10 : 18,
    bottom: isNarrow ? 26 : 30,
    left: isNarrow ? 48 : 58
  };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const roicObj = (vl && vl.roic && Array.isArray(vl.roic.pts) && vl.roic.pts.length >= 2) ? vl.roic : null;
  const roicGap = roicObj ? (stackRoicHdr ? 46 : 36) : 0;
  const roicPlotH = roicObj ? (isNarrow ? 78 : 94) : 0;
  const roicTop = pad.top + plotH + roicGap;
  const roicBottom = roicObj ? (roicTop + roicPlotH) : (pad.top + plotH);
  const totalH = roicBottom + pad.bottom;

  const lastPxIso = px[px.length - 1][0];
  const projPts = (latestStep && latestStep.fv > 0)
    ? computeValueLineProjection(c, latestStep, lastPxIso, VL_PROJECTION_YEARS)
    : [];

  const tMin = parseMs(px[0][0]);
  const tNow = Math.max(tMin + 86400000, parseMs(lastPxIso));
  const tMax = projPts.length ? Math.max(tNow + 86400000, projPts[projPts.length - 1].ms) : tNow;
  const xOf = (ms) => pad.left + ((ms - tMin) / (tMax - tMin)) * plotW;

  const allVals = [];
  for (const [, v] of px) if (v > 0) allVals.push(v);
  for (const st of steps) {
    if (st.fv && st.fv > 0) allVals.push(st.fv);
    if (st.g0 && st.g0 > 0) allVals.push(st.g0);
  }
  for (const pt of projPts) {
    if (pt.fv && pt.fv > 0) allVals.push(pt.fv);
    if (pt.g0 && pt.g0 > 0) allVals.push(pt.g0);
  }
  if (c.par_val && c.par_val > 0) allVals.push(c.par_val);
  if (c.term_val && c.term_val > 0) allVals.push(c.term_val);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const isLog = vlScaleMode === 'log' && rawMin > 0;

  let yMin, yMax, yTicks, yOf;
  if (isLog) {
    const rawLogSpan = Math.max(0.5, Math.log(Math.max(1.01, rawMax / Math.max(1e-4, rawMin))));
    let logLo = Math.max(1e-4, rawMin / Math.exp(0.06 * rawLogSpan));
    let logHi = Math.max(logLo * 1.05, rawMax * Math.exp(0.08 * rawLogSpan));
    if (logHi / logLo < VL_MIN_LOG_SPAN) {
      const geoMid = Math.sqrt(logLo * logHi);
      const halfSpan = Math.sqrt(VL_MIN_LOG_SPAN);
      logLo = Math.max(1e-4, geoMid / halfSpan);
      logHi = geoMid * halfSpan;
    }
    yMin = logLo;
    yMax = logHi;
    yTicks = _vlNiceLogTicks(yMin, yMax);
    const logMin = Math.log(yMin);
    const logMax = Math.log(Math.max(yMin * 1.01, yMax));
    yOf = (v) => pad.top + plotH - ((Math.log(Math.max(1e-4, v)) - logMin) / (logMax - logMin)) * plotH;
  } else {
    const span = Math.max(1e-4, rawMax - rawMin);
    yMin = Math.max(0, rawMin - span * 0.08);
    yMax = rawMax + span * 0.10;
    yTicks = _vlNiceLinearTicks(yMin, yMax, 5);
    yMin = Math.min(yMin, yTicks[0]);
    yMax = Math.max(yMax, yTicks[yTicks.length - 1]);
    yOf = (v) => pad.top + plotH - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;
  }

  // X-axis year ticks (Jan 1 of each calendar year inside [tMin, tMax])
  const startYr = new Date(tMin).getUTCFullYear();
  const endYr = new Date(tMax).getUTCFullYear();
  const xTicks = [];
  for (let yr = startYr; yr <= endYr; yr++) {
    const ms = Date.UTC(yr, 0, 1);
    if (ms >= tMin && ms <= tMax) xTicks.push({ ms, label: String(yr) });
  }

  // Build connected historical polylines for Fair Value and 0g Value (clamped to [tMin, tNow])
  const buildLineCoords = (key) => {
    const pts = [];
    for (const st of stepPts) {
      const val = st[key];
      if (!(val > 0)) continue;
      const clampedMs = Math.min(tNow, Math.max(tMin, st.ms));
      pts.push({ x: xOf(clampedMs), y: yOf(val), val, st });
    }
    return pts;
  };

  const coordsToPath = (pts) => {
    if (!pts.length) return '';
    return pts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  };

  const fvPts = buildLineCoords('fv');
  const g0Pts = buildLineCoords('g0');
  const fvPath = coordsToPath(fvPts);
  const g0Path = coordsToPath(g0Pts);

  // Shaded historical valuation band polygon between Fair Value and 0g Value
  const bandPts = stepPts
    .filter(st => st.fv > 0 && st.g0 > 0)
    .map(st => {
      const clampedMs = Math.min(tNow, Math.max(tMin, st.ms));
      return { x: xOf(clampedMs), yFv: yOf(st.fv), yG0: yOf(st.g0) };
    });
  let bandSvg = '';
  if (bandPts.length >= 2) {
    const topEdge = bandPts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.yFv.toFixed(1)}`).join(' ');
    const botEdge = bandPts.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${pt.yG0.toFixed(1)}`).join(' ');
    bandSvg = `<path d="${topEdge} ${botEdge} Z" fill="rgba(56, 189, 248, 0.11)" />`;
  }

  // Continuous Share Price path
  const pxCoords = px.map(([dIso, v]) => ({
    dIso,
    ms: parseMs(dIso),
    v,
    x: xOf(parseMs(dIso)),
    y: yOf(v),
  }));
  const pxPath = pxCoords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const lastPt = pxCoords[pxCoords.length - 1];

  // +3Y Forward Model Projection visuals (shaded zone, Today divider, price ref line, projected curves & band)
  const xNow = xOf(tNow);
  const xRight = W - pad.right;
  const projCoords = projPts.map(pt => ({
    x: xOf(pt.ms),
    yFv: pt.fv > 0 ? yOf(pt.fv) : null,
    yG0: pt.g0 > 0 ? yOf(pt.g0) : null,
    pt
  }));

  let projBgSvg = '';
  let projBandSvg = '';
  let projLinesSvg = '';
  let projPxRefSvg = '';
  let projDotsSvg = '';

  if (projCoords.length) {
    const zoneW = Math.max(0, xRight - xNow);
    const lastProj = projPts[projPts.length - 1];
    const projYrs = Math.max(1, lastProj.yr || projPts.length);
    const projFvCagr = (latestStep && latestStep.fv > 0 && lastProj.fv > 0)
      ? (Math.pow(lastProj.fv / latestStep.fv, 1.0 / projYrs) - 1.0)
      : null;
    const projG0Cagr = (latestStep && latestStep.g0 > 0 && lastProj.g0 > 0)
      ? (Math.pow(lastProj.g0 / latestStep.g0, 1.0 / projYrs) - 1.0)
      : null;
    let projRateTxt = '';
    if (lastProj.nav_anchor && projFvCagr !== null) {
      projRateTxt = `Book value ${fmtPct(projFvCagr, true)}/yr`;
    } else {
      const bits = [];
      if (projFvCagr !== null) bits.push(`${isNarrow ? 'Fair' : 'Fair value'} ${fmtPct(projFvCagr, true)}/yr`);
      if (projG0Cagr !== null) bits.push(`EPS ${fmtPct(projG0Cagr, true)}/yr`);
      projRateTxt = bits.join(', ');
    }
    const hdrFs = isNarrow ? '11' : '11.5';
    const projRateSvg = projRateTxt
      ? `<text class="vl-proj-cagr" x="${(xRight - 2).toFixed(1)}" y="31" text-anchor="end" fill="#cbd5e1" font-size="${hdrFs}" font-weight="500" opacity="0.92" font-family="inherit">${escHtml(projRateTxt)}</text>`
      : '';
    const headerLblSvg = zoneW >= 155
      ? `<text x="${(xNow + 4).toFixed(1)}" y="15" fill="#94a3b8" font-size="${hdrFs}" font-weight="600" font-family="inherit">Today</text>
         <text x="${(xRight - 2).toFixed(1)}" y="15" text-anchor="end" fill="#7dd3fc" font-size="${hdrFs}" font-weight="600" opacity="0.9" font-family="inherit">+${VL_PROJECTION_YEARS}Y model</text>`
      : `<text x="${(xRight - 2).toFixed(1)}" y="15" text-anchor="end" fill="#7dd3fc" font-size="${hdrFs}" font-weight="600" opacity="0.9" font-family="inherit">Today → +${VL_PROJECTION_YEARS}Y model</text>`;
    projBgSvg = `
      <rect class="vl-proj-zone" x="${xNow.toFixed(1)}" y="${pad.top}" width="${zoneW.toFixed(1)}" height="${plotH}" fill="rgba(56, 189, 248, 0.035)" />
      <line class="vl-proj-divider" x1="${xNow.toFixed(1)}" y1="${pad.top}" x2="${xNow.toFixed(1)}" y2="${pad.top + plotH}" stroke="rgba(148, 163, 184, 0.40)" stroke-width="1" stroke-dasharray="3 3" />
      ${headerLblSvg}
      ${projRateSvg}
    `;

    // Horizontal dashed reference line extending today's share price across the projected zone
    projPxRefSvg = `<line class="vl-px-ref" x1="${xNow.toFixed(1)}" y1="${lastPt.y.toFixed(1)}" x2="${xRight.toFixed(1)}" y2="${lastPt.y.toFixed(1)}" stroke="rgba(248, 250, 252, 0.42)" stroke-width="1.2" stroke-dasharray="4 4"><title>Today's share price: ${escHtml(fmtPrice(lastPx, ccy))}</title></line>`;

    // Projected shaded band between Fair Value and 0g Value
    const projBandNodes = [];
    if (fvPts.length && g0Pts.length) {
      projBandNodes.push({ x: xNow, yFv: fvPts[fvPts.length - 1].y, yG0: g0Pts[g0Pts.length - 1].y });
    }
    for (const pc of projCoords) {
      if (pc.yFv !== null && pc.yG0 !== null) {
        projBandNodes.push({ x: pc.x, yFv: pc.yFv, yG0: pc.yG0 });
      }
    }
    if (projBandNodes.length >= 2) {
      const pTop = projBandNodes.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.yFv.toFixed(1)}`).join(' ');
      const pBot = projBandNodes.slice().reverse().map(pt => `L ${pt.x.toFixed(1)} ${pt.yG0.toFixed(1)}`).join(' ');
      projBandSvg = `<path class="vl-proj-band" d="${pTop} ${pBot} Z" fill="rgba(56, 189, 248, 0.055)" />`;
    }

    // Projected Fair Value & 0g Value dotted continuations
    const projFvChain = fvPts.length ? [{ x: xNow, y: fvPts[fvPts.length - 1].y }] : [];
    const projG0Chain = g0Pts.length ? [{ x: xNow, y: g0Pts[g0Pts.length - 1].y }] : [];
    for (const pc of projCoords) {
      if (pc.yFv !== null) projFvChain.push({ x: pc.x, y: pc.yFv });
      if (pc.yG0 !== null) projG0Chain.push({ x: pc.x, y: pc.yG0 });
    }
    const projFvPath = projFvChain.length >= 2 ? coordsToPath(projFvChain) : '';
    const projG0Path = projG0Chain.length >= 2 ? coordsToPath(projG0Chain) : '';
    if (projG0Path) {
      projLinesSvg += `<path class="vl-proj-g0" d="${projG0Path}" fill="none" stroke="rgba(16, 185, 129, 0.78)" stroke-width="1.8" stroke-dasharray="2 3" stroke-linejoin="round" stroke-linecap="round" />`;
    }
    if (projFvPath) {
      projLinesSvg += `<path class="vl-proj-fv" d="${projFvPath}" fill="none" stroke="rgba(56, 189, 248, 0.82)" stroke-width="2" stroke-dasharray="4 3" stroke-linejoin="round" stroke-linecap="round" />`;
    }

    // Projected milestone dots (+1Y, +2Y, +3Y)
    projCoords.forEach((pc, idx) => {
      const rDot = idx === projCoords.length - 1 ? 3 : 2.3;
      if (pc.yFv !== null) {
        projDotsSvg += `<circle class="vl-proj-dot" cx="${pc.x.toFixed(1)}" cy="${pc.yFv.toFixed(1)}" r="${rDot}" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"><title>${pc.pt.p} projected fair value: ${escHtml(fmtPrice(pc.pt.fv, ccy))}</title></circle>`;
      }
      if (pc.yG0 !== null) {
        projDotsSvg += `<circle class="vl-proj-dot" cx="${pc.x.toFixed(1)}" cy="${pc.yG0.toFixed(1)}" r="${rDot}" fill="#0f172a" stroke="#10b981" stroke-width="1.5"><title>${pc.pt.p} projected 0g value: ${escHtml(fmtPrice(pc.pt.g0, ccy))}</title></circle>`;
      }
    });
  }

  // Gridlines & axis labels (collision-guarded across mobile/tablet/desktop)
  let gridSvg = '';
  const minYGap = isNarrow ? 24 : 20;
  let lastDrawnY = null;
  for (const tv of yTicks) {
    const y = yOf(tv);
    if (y < pad.top - 2 || y > pad.top + plotH + 2) continue;
    if (lastDrawnY !== null && Math.abs(y - lastDrawnY) < minYGap) continue;
    lastDrawnY = y;
    gridSvg += `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.14)" stroke-width="1" />`;
    gridSvg += `<text x="${pad.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="11" font-family="inherit">${_vlFmtAxis(tv)}</text>`;
  }
  const minXGap = isNarrow ? 48 : 42;
  let lastDrawnX = null;
  for (const xt of xTicks) {
    const x = xOf(xt.ms);
    const isFutureTick = projCoords.length && xt.ms > tNow;
    const tickLbl = isFutureTick ? `${xt.label}E` : xt.label;
    gridSvg += `<line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${pad.top + plotH}" stroke="rgba(148,163,184,0.10)" stroke-width="1" />`;
    if (roicObj) {
      gridSvg += `<line x1="${x.toFixed(1)}" y1="${roicTop}" x2="${x.toFixed(1)}" y2="${roicBottom}" stroke="rgba(148,163,184,0.10)" stroke-width="1" />`;
    }
    if ((lastDrawnX !== null && (x - lastDrawnX) < minXGap) || x > W - 20 || x < pad.left - 8) continue;
    lastDrawnX = x;
    gridSvg += `<text x="${x.toFixed(1)}" y="${totalH - 8}" text-anchor="middle" fill="${isFutureTick ? '#7dd3fc' : '#94a3b8'}" opacity="${isFutureTick ? '0.88' : '1'}" font-size="${isNarrow ? '11' : '11.5'}" font-family="inherit">${tickLbl}</text>`;
  }

  // Synchronized Bottom Strip: 5Y Rolling TTM ROIC / ROE / Operating Margin
  let roicStripSvg = '';
  let roicCoords = [];
  let roicYOf = null;
  let roicShortLbl = 'TTM ROIC';
  let roicShowHurdle = false;
  const roicMoatHurdle = 0.12;
  if (roicObj) {
    const rMode = roicObj.m || 'roic';
    const rBasis = roicObj.b || 'ttm';
    roicShowHurdle = (rMode !== 'opm');
    const basisPrefix = isNarrow ? (rBasis === 'ttm' ? 'TTM' : 'Annual') : (rBasis === 'ttm' ? 'Rolling TTM' : 'Annual');
    const metricName = rMode === 'roe' ? 'ROE' : (rMode === 'opm' ? (isNarrow ? 'Op. margin' : 'Operating margin (low invested capital)') : (isNarrow ? 'ROIC' : 'GAAP ROIC'));
    roicShortLbl = rMode === 'roe'
      ? (rBasis === 'ttm' ? 'TTM ROE' : 'Annual ROE')
      : (rMode === 'opm' ? (rBasis === 'ttm' ? 'TTM Op. margin' : 'Annual Op. margin') : (rBasis === 'ttm' ? 'TTM ROIC' : 'Annual ROIC'));
    const rVals = roicObj.pts.map(pt => Number(pt[1])).filter(v => Number.isFinite(v));
    if (roicShowHurdle) rVals.push(roicMoatHurdle);
    if (roicObj.med !== null && roicObj.med !== undefined) rVals.push(Number(roicObj.med));
    let rMin = Math.min(...rVals);
    let rMax = Math.max(...rVals);
    const rSpan = Math.max(0.06, rMax - rMin);
    rMin = rMin - rSpan * 0.14;
    rMax = rMax + rSpan * 0.14;
    const rTicks = _vlNiceLinearTicks(rMin, rMax, 3);
    rMin = Math.min(rMin, rTicks[0]);
    rMax = Math.max(rMax, rTicks[rTicks.length - 1]);
    roicYOf = (v) => roicTop + roicPlotH - ((v - rMin) / Math.max(1e-6, rMax - rMin)) * roicPlotH;

    roicCoords = roicObj.pts.map(([dIso, v, lbl]) => {
      const ms = parseMs(dIso);
      const clampedMs = Math.min(tNow, Math.max(tMin, ms));
      return { dIso, ms: clampedMs, v: Number(v), lbl: lbl || dIso.slice(0, 7), x: xOf(clampedMs), y: roicYOf(Number(v)) };
    });
    // Extend final ROIC reading flat to Today (xNow) if last filing predates latest monthly price
    if (roicCoords.length && roicCoords[roicCoords.length - 1].ms < tNow) {
      const lastR = roicCoords[roicCoords.length - 1];
      roicCoords.push({ ...lastR, ms: tNow, x: xNow });
    }
    const roicPath = coordsToPath(roicCoords);
    const lastRoic = roicCoords[roicCoords.length - 1];
    const baseY = roicShowHurdle ? Math.min(roicBottom, Math.max(roicTop, roicYOf(roicMoatHurdle))) : roicBottom;
    const roicArea = roicCoords.length >= 2
      ? `${roicPath} L ${lastRoic.x.toFixed(1)} ${baseY.toFixed(1)} L ${roicCoords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
      : '';

    const tr = roicObj.trend || 'steady';
    const trTxt = tr === 'expanding' ? '↗ Expanding' : (tr === 'cooling' ? '↘ Cooling' : '→ Steady');
    const trCol = tr === 'expanding' ? '#10b981' : (tr === 'cooling' ? '#f59e0b' : '#94a3b8');
    const medTxt = (roicObj.med !== null && roicObj.med !== undefined) ? ` - 5Y median ${fmtPct(roicObj.med)}` : '';
    const hdrRightTxt = `Latest ${fmtPct(lastRoic.v)}${medTxt}`;

    // Projection zone tint & Today divider continued into bottom strip
    if (projCoords.length) {
      const zoneW = Math.max(0, xRight - xNow);
      roicStripSvg += `<rect x="${xNow.toFixed(1)}" y="${roicTop}" width="${zoneW.toFixed(1)}" height="${roicPlotH}" fill="rgba(56, 189, 248, 0.035)" />`;
      roicStripSvg += `<line x1="${xNow.toFixed(1)}" y1="${roicTop}" x2="${xNow.toFixed(1)}" y2="${roicBottom}" stroke="rgba(148, 163, 184, 0.40)" stroke-width="1" stroke-dasharray="3 3" />`;
    }
    // Strip Y-axis gridlines & labels (>= 11px, collision-guarded)
    const minRGap = 22;
    let lastDrawnRY = null;
    for (const tv of rTicks) {
      const y = roicYOf(tv);
      if (y < roicTop - 2 || y > roicBottom + 2) continue;
      if (lastDrawnRY !== null && Math.abs(y - lastDrawnRY) < minRGap) continue;
      lastDrawnRY = y;
      roicStripSvg += `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.12)" stroke-width="1" />`;
      roicStripSvg += `<text x="${pad.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="11" font-family="inherit">${(tv * 100).toFixed(0)}%</text>`;
    }
    // 5Y median & Moat hurdle (12%) dashed lines across full width (with label collision avoidance)
    const hasMed = roicObj.med !== null && roicObj.med !== undefined;
    const yMed = hasMed ? roicYOf(Number(roicObj.med)) : null;
    const yHur = roicShowHurdle ? roicYOf(roicMoatHurdle) : null;
    const showMedLine = yMed !== null && yMed >= roicTop && yMed <= roicBottom;
    const showHurLine = yHur !== null && yHur >= roicTop && yHur <= roicBottom;
    const labelsClose = showMedLine && showHurLine && Math.abs(yMed - yHur) < 15;

    if (showMedLine) {
      roicStripSvg += `<line class="vl-roic-median" x1="${pad.left}" y1="${yMed.toFixed(1)}" x2="${xRight.toFixed(1)}" y2="${yMed.toFixed(1)}" stroke="rgba(203, 213, 225, 0.72)" stroke-width="1.3" stroke-dasharray="4 3" />`;
      const medLblBelow = (labelsClose && yMed > yHur) || (yMed - roicTop < 14);
      const yMedTxt = medLblBelow ? Math.min(roicBottom - 2, yMed + 12) : Math.max(roicTop + 11, yMed - 4);
      roicStripSvg += `<text x="${(xRight - 2).toFixed(1)}" y="${yMedTxt.toFixed(1)}" text-anchor="end" fill="#cbd5e1" opacity="0.92" font-size="11" font-weight="600" font-family="inherit">5Y median ${fmtPct(roicObj.med)}</text>`;
    }
    if (showHurLine) {
      roicStripSvg += `<line class="vl-roic-hurdle" x1="${pad.left}" y1="${yHur.toFixed(1)}" x2="${xRight.toFixed(1)}" y2="${yHur.toFixed(1)}" stroke="rgba(245, 158, 11, 0.62)" stroke-width="1.3" stroke-dasharray="4 3" />`;
      const hurLblBelow = (labelsClose && yHur >= yMed) || (yHur - roicTop < 14);
      const yHurTxt = hurLblBelow ? Math.min(roicBottom - 2, yHur + 12) : Math.max(roicTop + 11, yHur - 4);
      roicStripSvg += `<text x="${(xRight - 2).toFixed(1)}" y="${yHurTxt.toFixed(1)}" text-anchor="end" fill="#f59e0b" opacity="0.92" font-size="11" font-weight="600" font-family="inherit">Moat hurdle 12%</text>`;
    }
    // Area fill & Rolling ROIC line
    if (roicArea) {
      roicStripSvg += `<path d="${roicArea}" fill="rgba(167, 139, 250, 0.12)" />`;
    }
    if (roicPath) {
      roicStripSvg += `<path class="vl-roic-path" d="${roicPath}" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />`;
    }
    roicStripSvg += `<circle cx="${lastRoic.x.toFixed(1)}" cy="${lastRoic.y.toFixed(1)}" r="3.4" fill="#a78bfa" stroke="#0f172a" stroke-width="1.4" />`;
    // Strip header row (Sentence case, >= 11px, '-' separators; stacked on < 620px to avoid label collision)
    const roicHdrFs = isNarrow ? '11' : '11.5';
    const roicTitleY = stackRoicHdr ? (roicTop - 25) : (roicTop - 10);
    roicStripSvg += `<text x="${pad.left}" y="${roicTitleY.toFixed(1)}" fill="#cbd5e1" font-size="${roicHdrFs}" font-weight="600" font-family="inherit">Capital efficiency - ${escHtml(basisPrefix)} ${escHtml(metricName)} <tspan fill="${trCol}" font-weight="700"> - ${trTxt}</tspan></text>`;
    if (stackRoicHdr) {
      roicStripSvg += `<text x="${pad.left}" y="${(roicTop - 9).toFixed(1)}" text-anchor="start" fill="#94a3b8" font-size="${roicHdrFs}" font-weight="500" font-family="inherit">${escHtml(hdrRightTxt)}</text>`;
    } else {
      roicStripSvg += `<text x="${xRight.toFixed(1)}" y="${(roicTop - 10).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="${roicHdrFs}" font-weight="500" font-family="inherit">${escHtml(hdrRightTxt)}</text>`;
    }
  }

  const roicValAt = (ms) => {
    if (!roicCoords.length) return null;
    if (ms < roicCoords[0].ms) return null;
    if (ms >= roicCoords[roicCoords.length - 1].ms) return roicCoords[roicCoords.length - 1];
    for (let i = 0; i < roicCoords.length - 1; i++) {
      const a = roicCoords[i], b = roicCoords[i + 1];
      if (ms >= a.ms && ms <= b.ms) {
        const span = b.ms - a.ms;
        if (span <= 0) return b;
        const frac = (ms - a.ms) / span;
        return { v: a.v + frac * (b.v - a.v), lbl: a.lbl, x: xOf(ms), y: roicYOf(a.v + frac * (b.v - a.v)) };
      }
    }
    return roicCoords[roicCoords.length - 1];
  };

  // Screener audited FY reference ticks & hollow dots when post-FY TTM diverges from FY anchor
  let fyRefSvg = '';
  if (ttmRef) {
    const annPts = stepPts.filter(st => st.ann === 1);
    const latestAnn = annPts.length ? annPts[annPts.length - 1] : null;
    const xRefStart = latestAnn ? xOf(Math.min(tNow, Math.max(tMin, latestAnn.ms))) : pad.left;
    const xRefEnd = lastPt.x;
    const fyTag = latestAnn ? ('FY' + latestAnn.fy) : 'Screener FY';
    if (ttmRef.fv !== null && c.par_val > 0) {
      const yFvRef = yOf(c.par_val);
      fyRefSvg += `<line class="vl-fy-ref" x1="${xRefStart.toFixed(1)}" y1="${yFvRef.toFixed(1)}" x2="${xRefEnd.toFixed(1)}" y2="${yFvRef.toFixed(1)}" stroke="rgba(56, 189, 248, 0.55)" stroke-width="1.3" stroke-dasharray="2 3" />`;
      fyRefSvg += `<circle class="vl-fy-ref" cx="${xRefEnd.toFixed(1)}" cy="${yFvRef.toFixed(1)}" r="3.2" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"><title>Screener ${fyTag} fair value: ${escHtml(fmtPrice(c.par_val, ccy))}</title></circle>`;
    }
    if (ttmRef.g0 !== null && c.term_val > 0) {
      const yG0Ref = yOf(c.term_val);
      fyRefSvg += `<line class="vl-fy-ref" x1="${xRefStart.toFixed(1)}" y1="${yG0Ref.toFixed(1)}" x2="${xRefEnd.toFixed(1)}" y2="${yG0Ref.toFixed(1)}" stroke="rgba(16, 185, 129, 0.55)" stroke-width="1.3" stroke-dasharray="2 3" />`;
      fyRefSvg += `<circle class="vl-fy-ref" cx="${xRefEnd.toFixed(1)}" cy="${yG0Ref.toFixed(1)}" r="3.2" fill="#0f172a" stroke="#10b981" stroke-width="1.6"><title>Screener ${fyTag} 0g value: ${escHtml(fmtPrice(c.term_val, ccy))}</title></circle>`;
    }
  }

  // Today terminal dots on historical Fair Value & 0g curves
  let endTagsSvg = '';
  if (fvPts.length) {
    const s = fvPts[fvPts.length - 1];
    endTagsSvg += `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="3" fill="#38bdf8" />`;
  }
  if (g0Pts.length) {
    const s = g0Pts[g0Pts.length - 1];
    endTagsSvg += `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="3" fill="#10b981" />`;
  }

  container.innerHTML = `
    <svg class="vl-chart-svg" viewBox="0 0 ${W} ${totalH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Value line and capital efficiency chart (5Y history and +3Y projection) for ${escHtml(c.company)}">
      ${projBgSvg}
      ${gridSvg}
      ${bandSvg}
      ${projBandSvg}
      ${projPxRefSvg}
      ${g0Path ? `<path d="${g0Path}" fill="none" stroke="#10b981" stroke-width="2" stroke-dasharray="6 3" stroke-linejoin="round" stroke-linecap="round" />` : ''}
      ${fvPath ? `<path d="${fvPath}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />` : ''}
      ${projLinesSvg}
      ${fyRefSvg}
      <path d="${pxPath}" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      ${endTagsSvg}
      ${projDotsSvg}
      <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="3.8" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5" />
      ${roicStripSvg}
      <line id="vl-crosshair" x1="0" y1="${pad.top}" x2="0" y2="${roicBottom}" stroke="rgba(148,163,184,0.55)" stroke-width="1" stroke-dasharray="3 3" style="display:none;" />
      <circle id="vl-dot-px" r="4" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5" style="display:none;" />
      <circle id="vl-dot-fv" r="4" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5" style="display:none;" />
      <circle id="vl-dot-g0" r="4" fill="#10b981" stroke="#0f172a" stroke-width="1.5" style="display:none;" />
      <circle id="vl-dot-roic" r="4" fill="#a78bfa" stroke="#0f172a" stroke-width="1.5" style="display:none;" />
      <rect id="vl-hit-area" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${roicBottom - pad.top}" fill="transparent" style="cursor: crosshair;" />
    </svg>
  `;

  // Interactive hover/touch crosshair binding (historical monthly closes + +1Y..+3Y projected milestones)
  const svgEl = container.querySelector('svg');
  const hitEl = svgEl && svgEl.querySelector('#vl-hit-area');
  const crossEl = svgEl && svgEl.querySelector('#vl-crosshair');
  const dotPx = svgEl && svgEl.querySelector('#vl-dot-px');
  const dotFv = svgEl && svgEl.querySelector('#vl-dot-fv');
  const dotG0 = svgEl && svgEl.querySelector('#vl-dot-g0');
  const dotRoic = svgEl && svgEl.querySelector('#vl-dot-roic');
  const wrapEl = document.getElementById('vl-chart-wrap');

  const showAtClientX = (clientX) => {
    if (!svgEl || !wrapEl || !tooltip) return;
    const rect = svgEl.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * W;

    // Check whether cursor is closer to a forward projected milestone than to Today's price
    const snapProjected = projCoords.length > 0 && svgX > xNow && Math.abs(svgX - projCoords[0].x) <= Math.abs(svgX - lastPt.x);
    let focusX = lastPt.x;

    if (snapProjected) {
      let bestP = projCoords[0], bestPDist = Infinity;
      for (const pc of projCoords) {
        const dist = Math.abs(pc.x - svgX);
        if (dist < bestPDist) { bestPDist = dist; bestP = pc; }
      }
      focusX = bestP.x;
      const pt = bestP.pt;
      if (crossEl) {
        crossEl.setAttribute('x1', bestP.x.toFixed(1));
        crossEl.setAttribute('x2', bestP.x.toFixed(1));
        crossEl.style.display = 'block';
      }
      if (dotPx) dotPx.style.display = 'none';
      if (dotRoic) dotRoic.style.display = 'none';
      if (dotFv) {
        if (bestP.yFv !== null) {
          dotFv.setAttribute('cx', bestP.x.toFixed(1));
          dotFv.setAttribute('cy', bestP.yFv.toFixed(1));
          dotFv.style.display = 'block';
        } else {
          dotFv.style.display = 'none';
        }
      }
      if (dotG0) {
        if (bestP.yG0 !== null) {
          dotG0.setAttribute('cx', bestP.x.toFixed(1));
          dotG0.setAttribute('cy', bestP.yG0.toFixed(1));
          dotG0.style.display = 'block';
        } else {
          dotG0.style.display = 'none';
        }
      }

      const fvVsPx = (pt.fv > 0 && lastPx > 0) ? (pt.fv / lastPx - 1.0) : null;
      const g0VsPx = (pt.g0 > 0 && lastPx > 0) ? (pt.g0 / lastPx - 1.0) : null;
      const fvColor = (fvVsPx !== null && fvVsPx >= 0) ? 'var(--green)' : 'var(--text-muted)';
      const g0Color = (g0VsPx !== null && g0VsPx >= 0) ? 'var(--green)' : 'var(--text-muted)';

      tooltip.innerHTML = `
        <div class="vl-tooltip-hdr">
          <span>Year +${pt.yr} (${pt.d.slice(0, 4)})</span>
          <span style="color: #7dd3fc; font-weight: 600;">Projected</span>
        </div>
        ${pt.fv > 0 ? `
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #38bdf8;"><span class="fr-dot" style="background: #38bdf8;"></span>Projected fair value</span>
          <span><strong>${fmtPrice(pt.fv, ccy)}</strong>${fvVsPx !== null ? ` <span style="color:${fvColor}; font-size:11px;">(${fmtPct(fvVsPx, true)} vs price)</span>` : ''}</span>
        </div>` : ''}
        ${pt.g0 > 0 ? `
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #10b981;"><span class="fr-dot" style="background: #10b981;"></span>Projected 0g value</span>
          <span><strong>${fmtPrice(pt.g0, ccy)}</strong>${g0VsPx !== null ? ` <span style="color:${g0Color}; font-size:11px;">(${fmtPct(g0VsPx, true)} vs price)</span>` : ''}</span>
        </div>` : ''}
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: rgba(248, 250, 252, 0.72);"><span class="vl-swatch-px-ref"></span>Today&rsquo;s price</span>
          <span>${fmtPrice(lastPx, ccy)}</span>
        </div>
        ${pt.nav_anchor ? `
        <div class="vl-tooltip-meta">
          <span>Book value at hurdle: ${fmtPct(pt.r)}</span>
          <span>Total FCF: ${fmtPrice(0, ccy)}</span>
        </div>` : `
        <div class="vl-tooltip-meta">
          <span>EPS: ${pt.eps !== null ? fmtPrice(pt.eps, ccy) : '-'}</span>
          <span>Growth: ${pt.g !== null ? fmtPct(pt.g) : '-'}</span>
          <span>RONIC: ${pt.r !== null ? fmtPct(pt.r) : '-'}</span>
        </div>
        <div class="vl-tooltip-meta" style="margin-top: 1px; padding-top: 0;">
          <span>Total FCF: ${fmtPrice(pt.cum_fcf, ccy)}</span>
          <span>CAP left: ${pt.rem_cap}y</span>
        </div>`}
      `;
    } else {
      // Snap to nearest historical monthly price point
      let best = pxCoords[0], bestDist = Infinity;
      for (const pt of pxCoords) {
        const dist = Math.abs(pt.x - svgX);
        if (dist < bestDist) { bestDist = dist; best = pt; }
      }
      focusX = best.x;
      const st = activeStepAt(best.ms);
      const fvAt = interpValAt(best.ms, 'fv');
      const g0At = interpValAt(best.ms, 'g0');
      const roicAt = roicValAt(best.ms);
      if (crossEl) {
        crossEl.setAttribute('x1', best.x.toFixed(1));
        crossEl.setAttribute('x2', best.x.toFixed(1));
        crossEl.style.display = 'block';
      }
      if (dotPx) {
        dotPx.setAttribute('cx', best.x.toFixed(1));
        dotPx.setAttribute('cy', best.y.toFixed(1));
        dotPx.style.display = 'block';
      }
      if (dotFv) {
        if (fvAt && fvAt > 0) {
          dotFv.setAttribute('cx', best.x.toFixed(1));
          dotFv.setAttribute('cy', yOf(fvAt).toFixed(1));
          dotFv.style.display = 'block';
        } else {
          dotFv.style.display = 'none';
        }
      }
      if (dotG0) {
        if (g0At && g0At > 0) {
          dotG0.setAttribute('cx', best.x.toFixed(1));
          dotG0.setAttribute('cy', yOf(g0At).toFixed(1));
          dotG0.style.display = 'block';
        } else {
          dotG0.style.display = 'none';
        }
      }
      if (dotRoic) {
        if (roicAt && roicYOf) {
          dotRoic.setAttribute('cx', best.x.toFixed(1));
          dotRoic.setAttribute('cy', roicYOf(roicAt.v).toFixed(1));
          dotRoic.style.display = 'block';
        } else {
          dotRoic.style.display = 'none';
        }
      }

      const vsFvStr = (fvAt && fvAt > 0) ? fmtPct(best.v / fvAt - 1.0, true) : '';
      const vsG0Str = (g0At && g0At > 0) ? fmtPct(best.v / g0At - 1.0, true) : '';
      const fvDiffColor = (fvAt && fvAt > 0 && best.v <= fvAt) ? 'var(--green)' : 'var(--text-muted)';
      const g0DiffColor = (g0At && g0At > 0 && best.v <= g0At) ? 'var(--green)' : 'var(--text-muted)';
      const periodTag = st ? (st.p || ('FY' + st.fy)) : 'Unvalued';
      const roicSpreadVal = (roicAt && roicShowHurdle) ? (roicAt.v - roicMoatHurdle) : null;
      const roicSpreadStr = roicSpreadVal !== null ? `${roicSpreadVal >= 0 ? '+' : ''}${(roicSpreadVal * 100).toFixed(1)}pp` : '';
      const roicSpreadCol = (roicSpreadVal !== null && roicSpreadVal >= 0) ? 'var(--green)' : 'var(--amber)';

      tooltip.innerHTML = `
        <div class="vl-tooltip-hdr">
          <span>${best.dIso.slice(0, 7)}</span>
          <span style="color: var(--text-dim); font-weight: 500;">${periodTag}</span>
        </div>
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #f8fafc;"><span class="fr-dot" style="background: #f8fafc;"></span>Share price</span>
          <strong>${fmtPrice(best.v, ccy)}</strong>
        </div>
        ${fvAt && fvAt > 0 ? `
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #38bdf8;"><span class="fr-dot" style="background: #38bdf8;"></span>Fair value</span>
          <span><strong>${fmtPrice(fvAt, ccy)}</strong> <span style="color:${fvDiffColor}; font-size:11px;">(${vsFvStr})</span></span>
        </div>` : ''}
        ${g0At && g0At > 0 ? `
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #10b981;"><span class="fr-dot" style="background: #10b981;"></span>0g value</span>
          <span><strong>${fmtPrice(g0At, ccy)}</strong> <span style="color:${g0DiffColor}; font-size:11px;">(${vsG0Str})</span></span>
        </div>` : ''}
        ${roicAt ? `
        <div class="vl-tooltip-row">
          <span class="vl-tooltip-lbl" style="color: #a78bfa;"><span class="fr-dot" style="background: #a78bfa;"></span>${escHtml(roicShortLbl)}</span>
          <span><strong>${fmtPct(roicAt.v)}</strong>${roicSpreadStr ? ` <span style="color:${roicSpreadCol}; font-size:11px;">(${roicSpreadStr} vs 12%)</span>` : ''}</span>
        </div>` : ''}
        ${st ? `
        <div class="vl-tooltip-meta">
          <span>EPS: ${st.eps !== null && st.eps !== undefined ? fmtPrice(st.eps, ccy) : '-'}</span>
          <span>Growth: ${st.g !== null && st.g !== undefined ? fmtPct(st.g) : '-'}</span>
          <span>RONIC: ${st.r !== null && st.r !== undefined ? fmtPct(st.r) : '-'}</span>
        </div>` : ''}
      `;
    }

    tooltip.style.display = 'block';
    const wrapRect = wrapEl.getBoundingClientRect();
    const relX = (focusX / W) * rect.width + (rect.left - wrapRect.left);
    const ttW = tooltip.offsetWidth || 195;
    let leftPx = (relX + 14 + ttW > wrapRect.width - 6)
      ? Math.max(4, relX - ttW - 14)
      : relX + 14;
    leftPx = Math.max(4, Math.min(leftPx, Math.max(4, wrapRect.width - ttW - 4)));
    tooltip.style.left = `${leftPx.toFixed(0)}px`;
    tooltip.style.top = isNarrow ? '8px' : '14px';
    _vlActiveDismiss = hideHover;
  };

  const hideHover = () => {
    if (crossEl) crossEl.style.display = 'none';
    if (dotPx) dotPx.style.display = 'none';
    if (dotFv) dotFv.style.display = 'none';
    if (dotG0) dotG0.style.display = 'none';
    if (dotRoic) dotRoic.style.display = 'none';
    if (tooltip) tooltip.style.display = 'none';
    if (_vlActiveDismiss === hideHover) _vlActiveDismiss = null;
  };

  if (hitEl) {
    hitEl.addEventListener('mousemove', (ev) => showAtClientX(ev.clientX));
    hitEl.addEventListener('click', (ev) => showAtClientX(ev.clientX));
    hitEl.addEventListener('mouseleave', hideHover);
    hitEl.addEventListener('touchstart', (ev) => {
      if (ev.touches && ev.touches[0]) showAtClientX(ev.touches[0].clientX);
    }, { passive: true });
    hitEl.addEventListener('touchmove', (ev) => {
      if (ev.touches && ev.touches[0]) showAtClientX(ev.touches[0].clientX);
    }, { passive: true });
  }

  // 3. Populate Projected (+3Y..+1Y) & Historical Annual Anchor Audit Table
  if (tbody && tableWrap) {
    const tableRows = annSteps.length ? annSteps : steps;
    if (!tableRows.length && !projPts.length) {
      tableWrap.style.display = 'none';
      tbody.innerHTML = '';
    } else {
      tableWrap.style.display = 'block';
      const projRowsHtml = projPts.slice().reverse().map((pt) => `
        <tr class="vl-row-proj">
          <td>${pt.p}<span class="vl-proj-tag">Projected</span></td>
          <td>${pt.d}</td>
          <td>${pt.eps !== null && pt.eps !== undefined ? fmtPrice(pt.eps, ccy) : '-'}</td>
          <td>${pt.g !== null && pt.g !== undefined ? fmtPct(pt.g) : '-'}</td>
          <td>${pt.r !== null && pt.r !== undefined ? fmtPct(pt.r) : '-'}</td>
          <td style="color: var(--green);">${pt.g0 !== null && pt.g0 !== undefined ? fmtPrice(pt.g0, ccy) : '-'}</td>
          <td style="color: var(--accent); font-weight: 600;">${pt.fv !== null && pt.fv !== undefined ? fmtPrice(pt.fv, ccy) : '-'}</td>
        </tr>
      `).join('');
      const revRows = tableRows.slice().reverse();
      const histRowsHtml = revRows.map((st, idx) => {
        const isOldest = idx === revRows.length - 1;
        const isClampedStart = isOldest && px.length && st.d <= px[0][0];
        const periodTag = idx === 0 ? ' (latest)' : (isClampedStart ? ' (window start)' : '');
        const navBadge = st.nav === 1 ? `<span class="vl-proj-tag" style="background: rgba(245,158,11,0.16); color: var(--amber); border-color: rgba(245,158,11,0.35);" title="Anchored to book value per share in this year">Book value</span>` : '';
        return `
        <tr${idx === 0 ? ' class="dcf-row-subtotal"' : ''}>
          <td>FY${st.fy}${periodTag}${navBadge}</td>
          <td>${st.d}</td>
          <td>${st.eps !== null && st.eps !== undefined ? fmtPrice(st.eps, ccy) : '-'}</td>
          <td>${st.g !== null && st.g !== undefined ? fmtPct(st.g) : '-'}</td>
          <td>${st.r !== null && st.r !== undefined ? fmtPct(st.r) : '-'}</td>
          <td style="color: var(--green);">${st.g0 !== null && st.g0 !== undefined ? fmtPrice(st.g0, ccy) : '-'}</td>
          <td style="color: var(--accent); font-weight: 600;">${st.fv !== null && st.fv !== undefined ? fmtPrice(st.fv, ccy) : '-'}</td>
        </tr>
      `;
      }).join('');
      tbody.innerHTML = projRowsHtml + histRowsHtml;
    }
  }
}
