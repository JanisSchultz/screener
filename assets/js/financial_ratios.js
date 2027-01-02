// --- 2nd Tab: Financial Ratios (Statements, Regime-Aware Key Ratios, Dividends & Buybacks) ---
let frCurrentCompany = null;
let frLastCompanyId = null;
let frPeriodMode = 'annual';
let frBsAddBuybacks = false;
let frUeProfitMode = 'ebit';
let frPayoutYear = null;
let _frResizeTimer = null;
let _frActiveDismiss = null;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => {
    if (currentDossierTab !== 'ratios' || !frCurrentCompany) return;
    clearTimeout(_frResizeTimer);
    _frResizeTimer = setTimeout(() => {
      if (currentDossierTab === 'ratios' && frCurrentCompany) renderFinancialRatios(frCurrentCompany);
    }, 120);
  });
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', (ev) => {
    if (!_frActiveDismiss) return;
    const tgt = ev && ev.target;
    if (tgt && tgt.closest && (tgt.closest('.fr-hit') || tgt.closest('.fr-spark-hit'))) return;
    const fn = _frActiveDismiss;
    _frActiveDismiss = null;
    fn();
  });
}

function _frResolvePeriodMode(fr) {
  const modeMap = {
    annual: { data: fr && fr.a, lblKey: 'fy', label: '10-year annual' },
    ttm: { data: fr && fr.t, lblKey: 'lbl', label: 'Trailing 12 months' },
    quarterly: { data: fr && fr.q, lblKey: 'lbl', label: 'Quarterly' },
  };
  let activeMode = frPeriodMode;
  const mInfo = modeMap[activeMode];
  const pts = (mInfo && mInfo.data && mInfo.data[mInfo.lblKey]) ? mInfo.data[mInfo.lblKey] : [];
  if (!pts.length && activeMode !== 'annual') activeMode = 'annual';
  return { activeMode, modeMap };
}

function _frSyncPeriodButtons(activeMode, modeMap) {
  document.querySelectorAll('.fr-period-btn[data-fr-mode]').forEach(btn => {
    const m = btn.getAttribute('data-fr-mode');
    const info = modeMap[m];
    const arr = (info && info.data) ? info.data[info.lblKey] : [];
    btn.disabled = !arr || arr.length === 0;
    const isAct = activeMode === m;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
  });
}

function setFrPeriodMode(mode) {
  if (_frActiveDismiss) {
    const fn = _frActiveDismiss;
    _frActiveDismiss = null;
    fn();
  }
  frPeriodMode = (mode === 'ttm' || mode === 'quarterly') ? mode : 'annual';
  if (frCurrentCompany && frCurrentCompany.fr) {
    renderFrStatements(frCurrentCompany.fr);
    renderFrKeyRatios(frCurrentCompany.fr);
    renderFrUnitEconomics(frCurrentCompany.fr);
    renderFrCapitalReturns(frCurrentCompany.fr);
  }
}

function setFrUeProfitMode(mode) {
  frUeProfitMode = mode === 'oe' ? 'oe' : 'ebit';
  document.querySelectorAll('.fr-period-btn[data-ue-prof]').forEach(btn => {
    const isAct = btn.getAttribute('data-ue-prof') === frUeProfitMode;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
  });
  if (frCurrentCompany && frCurrentCompany.fr) {
    renderFrUnitEconomics(frCurrentCompany.fr);
  }
}

function toggleFrBsBuybacks() {
  if (_frActiveDismiss) {
    const fn = _frActiveDismiss;
    _frActiveDismiss = null;
    fn();
  }
  frBsAddBuybacks = !frBsAddBuybacks;
  if (frCurrentCompany && frCurrentCompany.fr) {
    renderFrStatements(frCurrentCompany.fr);
  }
}

function onFrPayoutYearChange(val) {
  if (val === 'ttm') {
    frPayoutYear = 'ttm';
  } else {
    const y = Number(val);
    if (Number.isFinite(y)) frPayoutYear = y;
  }
  if (frCurrentCompany && frCurrentCompany.fr) renderFrPayoutDonut(frCurrentCompany.fr);
}

function _frIsNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function _frMedian(arr) {
  const nums = (arr || []).filter(_frIsNum).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

function _frFmtMoneyM(valM, ccy) {
  if (!_frIsNum(valM)) return '-';
  const sign = valM < 0 ? '-' : '';
  const absV = Math.abs(valM);
  const unit = ccy ? ` ${ccy}` : '';
  if (absV >= 1000000) return `${sign}${(absV / 1000000).toFixed(2)}T${unit}`;
  if (absV >= 1000) return `${sign}${(absV / 1000).toFixed(absV >= 10000 ? 1 : 2)}B${unit}`;
  return `${sign}${absV.toFixed(absV >= 100 ? 0 : 1)}M${unit}`;
}

function _frFmtPct(v, digits) {
  if (!_frIsNum(v)) return '-';
  return `${(v * 100).toFixed(digits ?? 1)}%`;
}

function _frFmtMult(v) {
  if (!_frIsNum(v)) return '-';
  const absV = Math.abs(v);
  return `${v.toFixed(absV >= 100 ? 0 : (absV >= 10 ? 1 : 2))}x`;
}

function _frFmtRatio(v) {
  if (!_frIsNum(v)) return '-';
  return v.toFixed(2);
}

function _frFmtPerShare(v, ccy) {
  if (!_frIsNum(v)) return '-';
  const absV = Math.abs(v);
  const dec = absV >= 100 ? 1 : 2;
  return `${v.toFixed(dec)}${ccy ? ' ' + ccy : ''}`;
}

function _frFmtShares(vM) {
  if (!_frIsNum(vM)) return '-';
  if (Math.abs(vM) >= 1000) return `${(vM / 1000).toFixed(2)}B`;
  return `${vM.toFixed(Math.abs(vM) >= 100 ? 1 : 2)}M`;
}

function _frFmtHeadcount(n) {
  if (!_frIsNum(n) || n <= 0) return '-';
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

function _frFmtPerEmployee(val, ccy) {
  if (!_frIsNum(val)) return '-';
  const sign = val < 0 ? '-' : '';
  const absV = Math.abs(val);
  const unit = ccy ? ` ${ccy}` : '';
  if (absV >= 1000000) return `${sign}${(absV / 1000000).toFixed(absV >= 10000000 ? 1 : 2)}M${unit}`;
  if (absV >= 1000) return `${sign}${Math.round(absV / 1000)}k${unit}`;
  return `${sign}${Math.round(absV)}${unit}`;
}

function _frRenderComboChart(chartId, tooltipId, cfg) {
  const el = document.getElementById(chartId);
  const tip = document.getElementById(tooltipId);
  if (!el) return false;
  if (tip) tip.style.display = 'none';

  const labels = cfg.labels || [];
  const n = labels.length;
  const b1 = cfg.bar1 || [];
  const b1Slices = cfg.bar1Slices || null;
  const b1Stack = cfg.bar1Stack || null;
  const b2 = cfg.bar2 || null;
  const line = cfg.line || [];
  const line2 = cfg.line2 || null;

  const wrap = el.parentElement;
  const hasAnyData = b1.some(_frIsNum) || (b2 && b2.some(_frIsNum)) || line.some(_frIsNum) || (line2 && line2.some(_frIsNum));
  if (wrap && wrap.classList) wrap.classList.toggle('is-empty', !n || !hasAnyData);
  if (!n || !hasAnyData) {
    el.innerHTML = `<div class="fr-empty">${escHtml(cfg.emptyText || 'No historical data available')}</div>`;
    return false;
  }

  const W = Math.max(220, Math.floor((wrap && wrap.clientWidth) ? wrap.clientWidth : 380));
  const H = cfg.height || 195;
  const padL = 8;
  const padR = 8;
  const padT = (cfg.barScaleFmt || cfg.lineScaleFmt) ? 20 : 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // Bar scale (supports signed negative bars and optional stacked segment on bar 1)
  const barVals = [];
  for (let i = 0; i < n; i++) {
    if (_frIsNum(b1[i])) {
      barVals.push(b1[i]);
      const vs = (b1Stack && _frIsNum(b1Stack[i]) && b1Stack[i] > 0) ? b1Stack[i] : 0;
      if (vs > 0 && b1[i] >= 0) barVals.push(b1[i] + vs);
    }
    if (b2 && _frIsNum(b2[i])) barVals.push(b2[i]);
  }
  let bMin = Math.min(0, ...barVals);
  let bMax = Math.max(0, ...barVals);
  if (bMax === bMin) { bMax = bMin + 1; }
  const bSpan = bMax - bMin;
  const yBar = (v) => padT + plotH * (1 - (v - bMin) / bSpan);
  const yZero = yBar(0);

  // Line scale (secondary right axis, padded cleanly inside plot)
  const lineVals = line.filter(_frIsNum);
  let lMin = lineVals.length ? Math.min(...lineVals) : 0;
  let lMax = lineVals.length ? Math.max(...lineVals) : 1;
  if (cfg.lineZeroFloor && lMin > 0) lMin = 0;
  if (Math.abs(lMax - lMin) < 1e-6) {
    lMin -= 0.05;
    lMax += 0.05;
  }
  const lPad = (lMax - lMin) * 0.14;
  const lLo = lMin - lPad * 0.4;
  const lHi = lMax + lPad;
  const yLine = (v) => padT + plotH * (1 - (v - lLo) / (lHi - lLo));
  const lColor = cfg.lineColor || '#f59e0b';

  const slotW = plotW / n;
  const svgParts = [];
  svgParts.push(`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible;">`);

  // Subtle corner scale cues (zero horizontal width lost on mobile)
  if (cfg.barScaleFmt && barVals.length) {
    const refBarVal = bMax > 0 ? bMax : bMin;
    const barScaleLbl = `Max ${cfg.barScaleFmt(refBarVal)}`;
    svgParts.push(`<text x="${padL}" y="12" text-anchor="start" fill="#64748b" font-size="11">${escHtml(barScaleLbl)}</text>`);
  }
  if (cfg.lineScaleFmt && lineVals.length) {
    const lineScaleLbl = `Max ${cfg.lineScaleFmt(lMax)}`;
    svgParts.push(`<text x="${W - padR}" y="12" text-anchor="end" fill="${lColor}" font-size="11" opacity="0.88">${escHtml(lineScaleLbl)}</text>`);
  }

  // Subtle horizontal plot gridlines
  for (let g = 0; g <= 3; g++) {
    const gy = padT + (plotH * g) / 3;
    svgParts.push(`<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="rgba(148,163,184,0.1)" stroke-width="1"/>`);
  }
  if (bMin < 0 && bMax > 0) {
    svgParts.push(`<line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="rgba(148,163,184,0.32)" stroke-width="1"/>`);
  }

  const _frRoundedSegPath = (x, width, yTop, yBot, roundTop, roundBot) => {
    const h = yBot - yTop;
    if (h < 0.35) return '';
    const xR = x + width;
    const rT = roundTop ? Math.min(3, width / 2, h / 2) : 0;
    const rB = roundBot ? Math.min(2.5, width / 2, h / 2) : 0;
    return `M ${x.toFixed(1)} ${(yTop + rT).toFixed(1)}`
      + (rT > 0 ? ` Q ${x.toFixed(1)} ${yTop.toFixed(1)} ${(x + rT).toFixed(1)} ${yTop.toFixed(1)}` : ` L ${x.toFixed(1)} ${yTop.toFixed(1)}`)
      + ` L ${(xR - rT).toFixed(1)} ${yTop.toFixed(1)}`
      + (rT > 0 ? ` Q ${xR.toFixed(1)} ${yTop.toFixed(1)} ${xR.toFixed(1)} ${(yTop + rT).toFixed(1)}` : ` L ${xR.toFixed(1)} ${yTop.toFixed(1)}`)
      + ` L ${xR.toFixed(1)} ${(yBot - rB).toFixed(1)}`
      + (rB > 0 ? ` Q ${xR.toFixed(1)} ${yBot.toFixed(1)} ${(xR - rB).toFixed(1)} ${yBot.toFixed(1)}` : ` L ${xR.toFixed(1)} ${yBot.toFixed(1)}`)
      + ` L ${(x + rB).toFixed(1)} ${yBot.toFixed(1)}`
      + (rB > 0 ? ` Q ${x.toFixed(1)} ${yBot.toFixed(1)} ${x.toFixed(1)} ${(yBot - rB).toFixed(1)}` : ` L ${x.toFixed(1)} ${yBot.toFixed(1)}`)
      + ' Z';
  };

  // Bars
  for (let i = 0; i < n; i++) {
    const cx = padL + slotW * (i + 0.5);
    if (b2) {
      const bw = Math.max(5, Math.min(22, slotW * 0.36));
      const gap = Math.max(2, Math.min(4, slotW * 0.06));
      const v1 = b1[i];
      const vs = (b1Stack && _frIsNum(b1Stack[i]) && b1Stack[i] > 0) ? b1Stack[i] : 0;
      if (_frIsNum(v1)) {
        const y1 = yBar(v1);
        const h1 = Math.max(2, Math.abs(yZero - y1));
        const top1 = v1 >= 0 ? y1 : yZero;
        const c1 = (cfg.signedBar1 && v1 < 0) ? '#f43f5e' : (cfg.bar1Color || '#10b981');
        const x1 = cx - bw - gap / 2;
        const x1R = x1 + bw;
        const activeSlices = [];
        if (b1Slices && v1 > 0 && b1Slices.some(s => s && Array.isArray(s.values) && _frIsNum(s.values[i]))) {
          for (let sIdx = 0; sIdx < b1Slices.length; sIdx++) {
            const sv = b1Slices[sIdx].values[i];
            if (_frIsNum(sv) && sv > 0) {
              activeSlices.push({ val: sv, color: b1Slices[sIdx].color });
            }
          }
        }
        if (activeSlices.length) {
          let cumVal = 0;
          for (let k = 0; k < activeSlices.length; k++) {
            const yBot = yBar(cumVal);
            cumVal += activeSlices[k].val;
            const yTop = yBar(cumVal);
            const segD = _frRoundedSegPath(x1, bw, yTop, yBot, (k === activeSlices.length - 1) && !(vs > 0), k === 0);
            if (segD) {
              svgParts.push(`<path class="fr-bs-asset-seg" d="${segD}" fill="${activeSlices[k].color}" opacity="0.93"/>`);
            }
          }
          if (vs > 0) {
            const yTop = yBar(v1 + vs);
            const hStack = Math.max(1.5, top1 - yTop);
            const capTop = top1 - hStack;
            const rT = Math.min(3, bw / 2, hStack / 2);
            const capD = `M ${x1.toFixed(1)} ${top1.toFixed(1)} L ${x1.toFixed(1)} ${(capTop + rT).toFixed(1)} Q ${x1.toFixed(1)} ${capTop.toFixed(1)} ${(x1 + rT).toFixed(1)} ${capTop.toFixed(1)} L ${(x1R - rT).toFixed(1)} ${capTop.toFixed(1)} Q ${x1R.toFixed(1)} ${capTop.toFixed(1)} ${x1R.toFixed(1)} ${(capTop + rT).toFixed(1)} L ${x1R.toFixed(1)} ${top1.toFixed(1)} Z`;
            svgParts.push(`<path class="fr-bs-stack-cap" d="${capD}" fill="rgba(56,189,248,0.38)" stroke="#38bdf8" stroke-width="1.2" stroke-linejoin="round"/>`);
          }
        } else if (vs > 0 && v1 >= 0) {
          const baseB = top1 + h1;
          const rB = Math.min(2.5, bw / 2, h1 / 2);
          const baseD = `M ${x1.toFixed(1)} ${top1.toFixed(1)} L ${x1R.toFixed(1)} ${top1.toFixed(1)} L ${x1R.toFixed(1)} ${(baseB - rB).toFixed(1)} Q ${x1R.toFixed(1)} ${baseB.toFixed(1)} ${(x1R - rB).toFixed(1)} ${baseB.toFixed(1)} L ${(x1 + rB).toFixed(1)} ${baseB.toFixed(1)} Q ${x1.toFixed(1)} ${baseB.toFixed(1)} ${x1.toFixed(1)} ${(baseB - rB).toFixed(1)} Z`;
          svgParts.push(`<path d="${baseD}" fill="${c1}" opacity="0.92"/>`);
          const yTop = yBar(v1 + vs);
          const hStack = Math.max(1.5, top1 - yTop);
          const capTop = top1 - hStack;
          const rT = Math.min(3, bw / 2, hStack / 2);
          const capD = `M ${x1.toFixed(1)} ${top1.toFixed(1)} L ${x1.toFixed(1)} ${(capTop + rT).toFixed(1)} Q ${x1.toFixed(1)} ${capTop.toFixed(1)} ${(x1 + rT).toFixed(1)} ${capTop.toFixed(1)} L ${(x1R - rT).toFixed(1)} ${capTop.toFixed(1)} Q ${x1R.toFixed(1)} ${capTop.toFixed(1)} ${x1R.toFixed(1)} ${(capTop + rT).toFixed(1)} L ${x1R.toFixed(1)} ${top1.toFixed(1)} Z`;
          svgParts.push(`<path class="fr-bs-stack-cap" d="${capD}" fill="rgba(56,189,248,0.38)" stroke="#38bdf8" stroke-width="1.2" stroke-linejoin="round"/>`);
        } else {
          svgParts.push(`<rect x="${x1.toFixed(1)}" y="${top1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="${c1}" opacity="0.92"/>`);
        }
      }
      const v2 = b2[i];
      if (_frIsNum(v2)) {
        const y2 = yBar(v2);
        const h2 = Math.max(2, Math.abs(yZero - y2));
        const top2 = v2 >= 0 ? y2 : yZero;
        const c2 = (cfg.signedBar2 && v2 < 0) ? '#f43f5e' : (cfg.bar2Color || '#818cf8');
        svgParts.push(`<rect x="${(cx + gap / 2).toFixed(1)}" y="${top2.toFixed(1)}" width="${bw.toFixed(1)}" height="${h2.toFixed(1)}" rx="3" fill="${c2}" opacity="0.92"/>`);
      }
    } else {
      const bw = Math.max(7, Math.min(30, slotW * 0.54));
      const v1 = b1[i];
      const bStyle = (cfg.barStyles && cfg.barStyles[i]) ? cfg.barStyles[i] : null;
      if (_frIsNum(v1)) {
        const y1 = yBar(v1);
        const h1 = Math.max(2, Math.abs(yZero - y1));
        const top1 = v1 >= 0 ? y1 : yZero;
        const c1 = (cfg.signedBar1 && v1 < 0) ? '#f43f5e' : (cfg.bar1Color || '#10b981');
        if (bStyle === 'announced') {
          svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${top1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="rgba(16,185,129,0.28)" stroke="#10b981" stroke-width="1.6" stroke-dasharray="3,2"/>`);
        } else if (bStyle === 'ytd') {
          const ytdFill = (cfg.signedBar1 && v1 < 0) ? 'rgba(244,63,94,0.34)' : 'rgba(16,185,129,0.34)';
          svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${top1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="${ytdFill}" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="3,2"/>`);
        } else if (bStyle === 'ttm') {
          svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${top1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="${c1}" opacity="0.88" stroke="#38bdf8" stroke-width="1.6"/>`);
        } else {
          svgParts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${top1.toFixed(1)}" width="${bw.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="${c1}" opacity="0.92"/>`);
        }
      }
    }
  }

  // Optional secondary line overlay (drawn behind primary line on its own scale)
  if (line2) {
    const l2Vals = line2.filter(_frIsNum);
    if (l2Vals.length) {
      let l2Min = Math.min(...l2Vals);
      let l2Max = Math.max(...l2Vals);
      if (Math.abs(l2Max - l2Min) < 1e-6) {
        l2Min -= 0.05;
        l2Max += 0.05;
      }
      const l2Pad = (l2Max - l2Min) * 0.14;
      const l2Lo = l2Min - l2Pad * 0.4;
      const l2Hi = l2Max + l2Pad;
      const yLine2 = (v) => padT + plotH * (1 - (v - l2Lo) / (l2Hi - l2Lo));
      const l2Color = cfg.line2Color || '#38bdf8';
      const dashAttr = cfg.line2Dashed ? ' stroke-dasharray="4,3"' : '';
      const pts2 = [];
      for (let i = 0; i < n; i++) {
        if (_frIsNum(line2[i])) {
          pts2.push({ x: padL + slotW * (i + 0.5), y: yLine2(line2[i]), idx: i });
        }
      }
      if (pts2.length >= 2) {
        const pathD2 = pts2.map((p, k) => `${k === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        svgParts.push(`<path d="${pathD2}" fill="none" stroke="${l2Color}" stroke-width="1.8"${dashAttr} stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>`);
      }
      pts2.forEach(p => {
        svgParts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.7" fill="${l2Color}" stroke="#0f172a" stroke-width="1.1"/>`);
      });
    }
  }

  // Line overlay
  const pts = [];
  for (let i = 0; i < n; i++) {
    if (_frIsNum(line[i])) {
      pts.push({ x: padL + slotW * (i + 0.5), y: yLine(line[i]), idx: i });
    }
  }
  if (pts.length >= 2) {
    const pathD = pts.map((p, k) => `${k === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    svgParts.push(`<path d="${pathD}" fill="none" stroke="${lColor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  }
  pts.forEach(p => {
    const bStyle = (cfg.barStyles && cfg.barStyles[p.idx]) ? cfg.barStyles[p.idx] : null;
    if (bStyle === 'announced') {
      svgParts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.8" fill="#0f172a" stroke="${lColor}" stroke-width="2"/>`);
    } else {
      svgParts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4" fill="${lColor}" stroke="#0f172a" stroke-width="1.3"/>`);
    }
  });

  // Measure-aware x-axis labels (zero collisions; always prioritize TTM/YTD/Ann.)
  const dispLabels = labels.map(raw => {
    const s = String(raw);
    if (W < 340 && s.length === 4 && s >= '1900' && s <= '2199') return s.slice(2);
    return s;
  });
  const maxLblLen = Math.max(2, ...dispLabels.map(s => s.length));
  const minGapPx = maxLblLen * 6.4 + 6;
  const labelStep = Math.max(1, Math.ceil((n * minGapPx) / Math.max(1, plotW)));
  const drawnCenters = [];
  const drawLabelIdx = new Set();

  // Reserve special end labels first (TTM, YTD, Ann.)
  for (let i = n - 1; i >= 0; i--) {
    const bStyle = (cfg.barStyles && cfg.barStyles[i]) ? cfg.barStyles[i] : null;
    if (bStyle === 'ttm' || bStyle === 'ytd' || bStyle === 'announced') {
      const cx = padL + slotW * (i + 0.5);
      if (drawnCenters.every(ox => Math.abs(cx - ox) >= 24)) {
        drawLabelIdx.add(i);
        drawnCenters.push(cx);
      }
    }
  }
  // Fill historical labels cleanly respecting minGapPx
  for (let i = 0; i < n; i++) {
    if (drawLabelIdx.has(i)) continue;
    if (i % labelStep !== 0 && i !== n - 1) continue;
    const cx = padL + slotW * (i + 0.5);
    if (drawnCenters.every(ox => Math.abs(cx - ox) >= minGapPx)) {
      drawLabelIdx.add(i);
      drawnCenters.push(cx);
    }
  }
  for (let i = 0; i < n; i++) {
    if (!drawLabelIdx.has(i)) continue;
    const bStyle = (cfg.barStyles && cfg.barStyles[i]) ? cfg.barStyles[i] : null;
    const isSpecial = bStyle === 'ttm' || bStyle === 'ytd' || bStyle === 'announced';
    const cx = padL + slotW * (i + 0.5);
    const lblColor = bStyle === 'announced' ? '#10b981' : ((bStyle === 'ttm' || bStyle === 'ytd') ? '#38bdf8' : '#94a3b8');
    svgParts.push(`<text x="${cx.toFixed(1)}" y="${(H - 7).toFixed(1)}" text-anchor="middle" fill="${lblColor}" font-size="11" font-weight="${isSpecial ? '700' : '400'}">${escHtml(dispLabels[i])}</text>`);
  }

  // Hover / tap highlight column + hit rects
  svgParts.push(`<rect id="${chartId}-hl" x="0" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" rx="4" fill="rgba(248,250,252,0.08)" style="display:none;pointer-events:none;"/>`);
  for (let i = 0; i < n; i++) {
    const rx = padL + slotW * i;
    svgParts.push(`<rect class="fr-hit" data-idx="${i}" x="${rx.toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:pointer;"/>`);
  }
  svgParts.push('</svg>');
  el.innerHTML = svgParts.join('');

  if (!tip) return true;
  const hl = document.getElementById(`${chartId}-hl`);
  let pinnedIdx = -1;
  const showAt = (i) => {
    if (hl) {
      hl.setAttribute('x', (padL + slotW * i).toFixed(1));
      hl.style.display = 'block';
    }
    tip.innerHTML = cfg.tooltipHtml(i);
    tip.style.display = 'block';
    const cx = padL + slotW * (i + 0.5);
    const curW = (wrap && wrap.clientWidth) ? wrap.clientWidth : W;
    const tipW = tip.offsetWidth || 185;
    let left = cx + 12;
    if (left + tipW > curW - 4) left = cx - tipW - 12;
    left = Math.max(4, Math.min(curW - tipW - 4, left));
    const tipH = tip.offsetHeight || 110;
    const topPx = Math.max(0, Math.min(H - padB - tipH - 2, 6));
    tip.style.left = `${left.toFixed(0)}px`;
    tip.style.top = `${topPx.toFixed(0)}px`;
  };
  const hideTip = () => {
    if (hl) hl.style.display = 'none';
    tip.style.display = 'none';
  };

  el.querySelectorAll('.fr-hit').forEach(rect => {
    rect.addEventListener('mouseenter', () => {
      if (pinnedIdx >= 0) return;
      showAt(Number(rect.getAttribute('data-idx')));
    });
    rect.addEventListener('mouseleave', () => {
      if (pinnedIdx >= 0) return;
      hideTip();
    });
    rect.addEventListener('click', (ev) => {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      const i = Number(rect.getAttribute('data-idx'));
      if (pinnedIdx === i) {
        pinnedIdx = -1;
        hideTip();
        _frActiveDismiss = null;
      } else {
        if (_frActiveDismiss) _frActiveDismiss();
        pinnedIdx = i;
        showAt(i);
        _frActiveDismiss = () => {
          pinnedIdx = -1;
          hideTip();
        };
      }
    });
  });
  return true;
}

function _frResolve5yCagr(fr, curKey, fyKey, arrKey) {
  const cur = (fr && fr.cur) ? fr.cur : {};
  if (_frIsNum(cur[curKey])) {
    return { val: cur[curKey], endFy: _frIsNum(cur[fyKey]) ? cur[fyKey] : null };
  }
  const a = (fr && fr.a) ? fr.a : {};
  const fys = a.fy || [];
  const vals = a[arrKey] || [];
  const byFy = new Map();
  for (let i = 0; i < fys.length; i++) {
    if (_frIsNum(fys[i]) && _frIsNum(vals[i])) byFy.set(fys[i], vals[i]);
  }
  if (!byFy.size) return { val: null, endFy: null };
  const endFy = Math.max(...byFy.keys());
  const startVal = byFy.get(endFy - 5);
  const endVal = byFy.get(endFy);
  if (!_frIsNum(startVal) || !_frIsNum(endVal) || startVal <= 0 || endVal <= 0) {
    return { val: null, endFy: null };
  }
  return { val: Math.pow(endVal / startVal, 0.2) - 1, endFy };
}

function _frResolve5yAdjAssetsCagr(fr) {
  const cur = (fr && fr.cur) ? fr.cur : {};
  if (_frIsNum(cur.adj_assets_cagr_5y)) {
    return { val: cur.adj_assets_cagr_5y, endFy: _frIsNum(cur.adj_assets_cagr_fy) ? cur.adj_assets_cagr_fy : null };
  }
  const a = (fr && fr.a) ? fr.a : {};
  const fys = a.fy || [];
  const ast = a.assets || [];
  const cbb = a.cum_bb || [];
  const byFy = new Map();
  for (let i = 0; i < fys.length; i++) {
    if (_frIsNum(fys[i]) && _frIsNum(ast[i])) {
      const b = (_frIsNum(cbb[i]) && cbb[i] > 0) ? cbb[i] : 0;
      byFy.set(fys[i], ast[i] + b);
    }
  }
  if (!byFy.size) return { val: null, endFy: null };
  const endFy = Math.max(...byFy.keys());
  const startVal = byFy.get(endFy - 5);
  const endVal = byFy.get(endFy);
  if (!_frIsNum(startVal) || !_frIsNum(endVal) || startVal <= 0 || endVal <= 0) {
    return { val: null, endFy: null };
  }
  return { val: Math.pow(endVal / startVal, 0.2) - 1, endFy };
}

function _frSetCagrBadge(badgeId, valId, res, metricName, colorBySign) {
  const badge = document.getElementById(badgeId);
  const valEl = document.getElementById(valId);
  if (valEl) {
    if (res && _frIsNum(res.val)) {
      const sign = res.val > 0 ? '+' : '';
      valEl.textContent = `${sign}${(res.val * 100).toFixed(1)}%`;
      if (colorBySign) {
        valEl.style.color = res.val > 0 ? 'var(--green)' : (res.val < 0 ? 'var(--red)' : 'var(--text-main)');
      } else {
        valEl.style.color = 'var(--text-main)';
      }
    } else {
      valEl.textContent = '-';
      valEl.style.color = 'var(--text-dim)';
    }
  }
  if (badge) {
    if (res && _frIsNum(res.val) && _frIsNum(res.endFy)) {
      badge.title = `5-year compound annual ${metricName} growth rate (FY${res.endFy - 5} to FY${res.endFy})`;
    } else if (res && _frIsNum(res.val)) {
      badge.title = `5-year compound annual ${metricName} growth rate`;
    } else {
      badge.title = `5-year compound annual ${metricName} growth rate unavailable (requires positive values 5 fiscal years apart)`;
    }
  }
}

function renderFrStatements(fr) {
  if (!fr) return;
  const ccy = fr.ccy || '';
  const { activeMode, modeMap } = _frResolvePeriodMode(fr);
  _frSyncPeriodButtons(activeMode, modeMap);

  const src = modeMap[activeMode].data || {};
  const labels = src[modeMap[activeMode].lblKey] || [];
  const metaLbl = modeMap[activeMode].label;
  const isMeta = document.getElementById('fr-is-meta');
  const bsMeta = document.getElementById('fr-bs-meta');
  if (isMeta) isMeta.textContent = metaLbl;
  if (bsMeta) bsMeta.textContent = metaLbl;

  const rawCumBb = src.cum_bb || [];
  const anyCompanyCumBb = [fr.a, fr.t, fr.q].some(
    blk => blk && Array.isArray(blk.cum_bb) && blk.cum_bb.some(v => _frIsNum(v) && v > 0)
  );
  const hasCumBb = anyCompanyCumBb && rawCumBb.some(v => _frIsNum(v) && v > 0);
  const showBbAdj = Boolean(frBsAddBuybacks && hasCumBb);

  const bbBtn = document.getElementById('fr-bs-bb-toggle');
  if (bbBtn) {
    bbBtn.disabled = !hasCumBb;
    bbBtn.classList.toggle('active', showBbAdj);
    bbBtn.setAttribute('aria-checked', showBbAdj ? 'true' : 'false');
    bbBtn.title = hasCumBb
      ? 'Stack cumulative net share buybacks onto total assets and add them back to book equity.'
      : 'No cumulative share buybacks recorded for this company.';
  }

  const bsCagrLbl = document.getElementById('fr-bs-cagr-lbl');
  if (bsCagrLbl) bsCagrLbl.textContent = showBbAdj ? '5Y adjusted asset CAGR' : '5Y asset CAGR';
  _frSetCagrBadge('fr-is-cagr', 'fr-is-cagr-val', _frResolve5yCagr(fr, 'rev_cagr_5y', 'rev_cagr_fy', 'rev'), 'revenue', true);
  _frSetCagrBadge(
    'fr-bs-cagr',
    'fr-bs-cagr-val',
    showBbAdj ? _frResolve5yAdjAssetsCagr(fr) : _frResolve5yCagr(fr, 'assets_cagr_5y', 'assets_cagr_fy', 'assets'),
    showBbAdj ? 'buyback-adjusted assets' : 'total assets',
    false
  );

  const revs = src.rev || [];
  const nis = src.ni || [];
  const netMargins = labels.map((_, i) => (_frIsNum(nis[i]) && _frIsNum(revs[i]) && revs[i] > 0) ? (nis[i] / revs[i]) : null);

  const hasIs = _frRenderComboChart('fr-is-chart', 'fr-is-tooltip', {
    labels,
    bar1: revs,
    bar2: nis,
    line: netMargins,
    bar1Color: '#10b981',
    bar2Color: '#818cf8',
    signedBar2: true,
    lineColor: '#f59e0b',
    barScaleFmt: (v) => _frFmtMoneyM(v, ''),
    lineScaleFmt: (v) => _frFmtPct(v, 0),
    height: 214,
    tooltipHtml: (i) => {
      const period = activeMode === 'annual' ? `FY${labels[i]}` : labels[i];
      return `<div class="fr-tooltip-hdr"><span>${escHtml(period)}</span></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#10b981;"></span>Revenue</span><b>${_frFmtMoneyM(revs[i], ccy)}</b></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#818cf8;"></span>Net income</span><b>${_frFmtMoneyM(nis[i], ccy)}</b></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#f59e0b;"></span>Net margin</span><b>${_frFmtPct(netMargins[i], 1)}</b></div>`;
    },
  });
  const isLeg = document.getElementById('fr-is-legend');
  if (isLeg) isLeg.style.display = hasIs ? 'flex' : 'none';

  const assets = src.assets || [];
  const rawTang = src.a_tang || [];
  const rawCash = src.a_cash || [];
  const rawGw = src.a_gw || [];
  const hasSliceAt = labels.map((_, i) => (
    _frIsNum(assets[i]) && assets[i] > 0
    && (_frIsNum(rawTang[i]) || _frIsNum(rawCash[i]) || _frIsNum(rawGw[i]))
  ));
  const sliceTang = labels.map((_, i) => hasSliceAt[i] ? Math.max(0, rawTang[i] || 0) : null);
  const sliceCash = labels.map((_, i) => hasSliceAt[i] ? Math.max(0, rawCash[i] || 0) : null);
  const sliceGw = labels.map((_, i) => hasSliceAt[i] ? Math.max(0, rawGw[i] || 0) : null);
  const sliceOther = labels.map((_, i) => (
    hasSliceAt[i]
      ? Math.max(0, +(assets[i] - (sliceTang[i] || 0) - (sliceCash[i] || 0) - (sliceGw[i] || 0)).toFixed(1))
      : null
  ));
  const otherAssetLbl = fr.bs_fin ? 'Loans and investments' : 'Other assets';

  const liabs = src.liab || [];
  const eqs = src.eq || [];
  const cumBb = labels.map((_, i) => (_frIsNum(rawCumBb[i]) && rawCumBb[i] > 0) ? rawCumBb[i] : 0);
  const adjEqs = labels.map((_, i) => _frIsNum(eqs[i]) ? (eqs[i] + cumBb[i]) : null);
  const activeEqs = showBbAdj ? adjEqs : eqs;
  const liabEq = labels.map((_, i) => (_frIsNum(liabs[i]) && _frIsNum(activeEqs[i]) && activeEqs[i] > 0) ? (liabs[i] / activeEqs[i]) : null);

  const bsLegOtherLbl = document.getElementById('fr-bs-leg-other-lbl');
  if (bsLegOtherLbl) bsLegOtherLbl.textContent = otherAssetLbl;
  const bsLegBb = document.getElementById('fr-bs-leg-bb');
  if (bsLegBb) bsLegBb.style.display = showBbAdj ? 'inline-flex' : 'none';
  const bsLegLineLbl = document.getElementById('fr-bs-leg-line-lbl');
  if (bsLegLineLbl) bsLegLineLbl.textContent = showBbAdj ? 'Liabilities / adjusted equity' : 'Liabilities / equity';

  const bsAssetSlices = [
    { key: 'tang', label: 'Tangible operating', color: '#10b981', values: sliceTang },
    { key: 'cash', label: 'Cash and short-term', color: '#2dd4bf', values: sliceCash },
    { key: 'gw', label: 'Goodwill and intangibles', color: '#f472b6', values: sliceGw },
    { key: 'other', label: otherAssetLbl, color: '#64748b', values: sliceOther },
  ];

  const hasBs = _frRenderComboChart('fr-bs-chart', 'fr-bs-tooltip', {
    labels,
    bar1: assets,
    bar1Slices: bsAssetSlices,
    bar1Stack: showBbAdj ? cumBb : null,
    bar2: liabs,
    line: liabEq,
    bar1Color: '#10b981',
    bar2Color: '#818cf8',
    lineColor: '#f59e0b',
    lineZeroFloor: true,
    barScaleFmt: (v) => _frFmtMoneyM(v, ''),
    lineScaleFmt: (v) => _frFmtPct(v, 0),
    height: 214,
    tooltipHtml: (i) => {
      const period = activeMode === 'annual' ? `FY${labels[i]}` : labels[i];
      const taVal = assets[i];
      const cbbVal = cumBb[i];
      const totAdjAssets = _frIsNum(taVal) ? (taVal + cbbVal) : null;
      let rowsHtml = `<div class="fr-tooltip-hdr"><span>${escHtml(period)}</span></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Total assets</span><b>${_frFmtMoneyM(taVal, ccy)}</b></div>`;
      if (hasSliceAt[i] && _frIsNum(taVal) && taVal > 0) {
        for (let sIdx = bsAssetSlices.length - 1; sIdx >= 0; sIdx--) {
          const sl = bsAssetSlices[sIdx];
          const sv = sl.values[i];
          if (_frIsNum(sv) && sv > 0) {
            const pctStr = _frFmtPct(sv / taVal, 0);
            rowsHtml += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-sq" style="background:${sl.color};"></span>${escHtml(sl.label)}</span><b>${_frFmtMoneyM(sv, '')} (${pctStr})</b></div>`;
          }
        }
      }
      if (showBbAdj) {
        rowsHtml += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot-bb-stack"></span>Cumulative buybacks</span><b>${_frFmtMoneyM(cbbVal, ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Assets plus buybacks</span><b>${_frFmtMoneyM(totAdjAssets, ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#818cf8;"></span>Total liabilities</span><b>${_frFmtMoneyM(liabs[i], ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Book equity</span><b>${_frFmtMoneyM(eqs[i], ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Adjusted equity</span><b>${_frFmtMoneyM(adjEqs[i], ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#f59e0b;"></span>Liabilities / adjusted equity</span><b>${_frFmtPct(liabEq[i], 1)}</b></div>`;
      } else {
        rowsHtml += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#818cf8;"></span>Total liabilities</span><b>${_frFmtMoneyM(liabs[i], ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Book equity</span><b>${_frFmtMoneyM(eqs[i], ccy)}</b></div>`
          + (cbbVal > 0 ? `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot-bb-stack"></span>Cumulative buybacks</span><b>${_frFmtMoneyM(cbbVal, ccy)}</b></div>` : '')
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#f59e0b;"></span>Liabilities / equity</span><b>${_frFmtPct(liabEq[i], 1)}</b></div>`;
      }
      return rowsHtml;
    },
  });
  const bsLeg = document.getElementById('fr-bs-legend');
  if (bsLeg) bsLeg.style.display = hasBs ? 'flex' : 'none';
}

function _frBuildSparkSvg(tile, width) {
  const W = Math.max(180, width || 260);
  const H = 82;
  const padT = 10;
  const padB = 18;
  const padL = 4;
  const padR = 4;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const items = tile.items || [];
  const valid = items.filter(it => _frIsNum(it.v));
  if (!valid.length) {
    return `<div class="fr-empty" style="padding: 20px 6px;">No data</div>`;
  }

  // Gentle outlier visual clip so one extreme spike does not flatten the other 9 bars
  const med = _frMedian(valid.map(it => it.v));
  const clipVal = (v) => {
    let out = v;
    if (_frIsNum(tile.clipHi)) out = Math.min(out, tile.clipHi);
    if (_frIsNum(tile.clipLo)) out = Math.max(out, tile.clipLo);
    if (_frIsNum(med) && med > 0 && tile.softOutlierCap && out > med * 3.5) {
      out = Math.min(out, Math.max(med * 3.5, tile.softOutlierFloor || 0));
    }
    return out;
  };

  const scaled = valid.map(it => clipVal(it.v));
  let vMin = Math.min(0, ...scaled);
  let vMax = Math.max(0, ...scaled);
  if (_frIsNum(tile.refLine)) {
    vMax = Math.max(vMax, tile.refLine);
    vMin = Math.min(vMin, tile.refLine);
  }
  if (vMax === vMin) vMax = vMin + 1;
  const span = vMax - vMin;
  const yPos = (v) => padT + plotH * (1 - (v - vMin) / span);
  const yZero = yPos(0);

  const n = items.length;
  const slotW = plotW / n;
  const bw = Math.max(6, Math.min(28, slotW * 0.62));

  const parts = [];
  parts.push(`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible;">`);

  if (vMin < 0 && vMax > 0) {
    parts.push(`<line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`);
  } else {
    parts.push(`<line x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH).toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-width="1"/>`);
  }

  // Optional 10Y median dotted reference line
  if (_frIsNum(med)) {
    const ym = yPos(clipVal(med));
    parts.push(`<line x1="${padL}" y1="${ym.toFixed(1)}" x2="${W - padR}" y2="${ym.toFixed(1)}" stroke="rgba(148,163,184,0.38)" stroke-width="1" stroke-dasharray="3,3"/>`);
  }
  // Optional hurdle-rate reference line on ROIC / ROE
  if (_frIsNum(tile.refLine)) {
    const yr = yPos(tile.refLine);
    parts.push(`<line x1="${padL}" y1="${yr.toFixed(1)}" x2="${W - padR}" y2="${yr.toFixed(1)}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="4,3" opacity="0.85"/>`);
  }

  items.forEach((it, idx) => {
    const cx = padL + slotW * (idx + 0.5);
    if (_frIsNum(it.v)) {
      const sv = clipVal(it.v);
      const yv = yPos(sv);
      const bh = Math.max(3, Math.abs(yZero - yv));
      const topY = sv >= 0 ? yv : yZero;
      let fill = '#3b82f6';
      if (it.isLive) {
        fill = '#38bdf8';
      } else if (tile.colorMode === 'leverage') {
        if (it.v < 0) fill = '#10b981';
        else if (it.v > 3.0) fill = '#f43f5e';
        else fill = '#3b82f6';
      } else if (tile.colorMode === 'owc') {
        fill = it.v <= 0 ? '#10b981' : '#3b82f6';
      } else if (it.v < 0) {
        fill = '#f43f5e';
      }
      parts.push(`<rect class="fr-spark-bar" data-sidx="${idx}" x="${(cx - bw / 2).toFixed(1)}" y="${topY.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${fill}" opacity="${it.isLive ? '1' : '0.88'}"/>`);
      if (it.isLive) {
        parts.push(`<circle cx="${cx.toFixed(1)}" cy="${Math.max(4, topY - 4).toFixed(1)}" r="2.5" fill="#38bdf8"/>`);
      }
    }
    parts.push(`<rect class="fr-spark-hit" data-sidx="${idx}" x="${(padL + slotW * idx).toFixed(1)}" y="0" width="${slotW.toFixed(1)}" height="${H - 12}" fill="transparent" style="cursor:pointer;"/>`);
  });

  // Start and end axis labels (11px minimum)
  const firstLbl = items[0] ? items[0].lbl : '';
  const lastLbl = items[n - 1] ? items[n - 1].lbl : '';
  parts.push(`<text x="${(padL + slotW * 0.5).toFixed(1)}" y="${(H - 3).toFixed(1)}" text-anchor="start" fill="#64748b" font-size="11">${escHtml(firstLbl)}</text>`);
  if (n > 1) {
    parts.push(`<text x="${(W - padR).toFixed(1)}" y="${(H - 3).toFixed(1)}" text-anchor="end" fill="${items[n - 1].isLive ? '#38bdf8' : '#64748b'}" font-size="11">${escHtml(lastLbl)}</text>`);
  }

  parts.push('</svg>');
  return parts.join('');
}

function renderFrKeyRatios(fr) {
  const grid = document.getElementById('fr-ratio-grid');
  if (!grid) return;
  if (!fr) {
    grid.innerHTML = '<div class="fr-empty">No historical ratio data available</div>';
    return;
  }

  const { activeMode, modeMap } = _frResolvePeriodMode(fr);
  _frSyncPeriodButtons(activeMode, modeMap);
  const src = modeMap[activeMode].data || {};
  const lblKey = modeMap[activeMode].lblKey;
  const periods = src[lblKey] || [];
  if (!periods.length) {
    grid.innerHTML = '<div class="fr-empty">No historical ratio data available</div>';
    return;
  }

  const cur = fr.cur || {};
  const ccy = fr.ccy || '';
  const isRoe = fr.mode === 'roe';
  const isAnnual = activeMode === 'annual';
  const isTtm = activeMode === 'ttm';
  const isQtr = activeMode === 'quarterly';
  const hurdle = _frIsNum(fr.hurdle) ? fr.hurdle : (isRoe ? 0.0925 : 0.075);

  const regimeLbl = document.getElementById('fr-regime-label');
  if (regimeLbl) {
    regimeLbl.textContent = isRoe
      ? 'Financial metrics - ROE'
      : (fr.roic_basis === 'gaap' ? 'Operating metrics - GAAP ROIC' : 'Operating metrics - Operating ROIC');
  }
  const subEl = document.getElementById('fr-ratios-sub');
  if (subEl) {
    subEl.textContent = isAnnual
      ? '10-year annual - live multiple highlighted'
      : (isTtm ? 'Trailing 12 months - live multiple highlighted' : 'Quarterly - flow-to-stock ratios annualized');
  }

  const lastPeriodLbl = isAnnual ? `FY${periods[periods.length - 1]}` : String(periods[periods.length - 1]);
  const allowLive = !isQtr;

  const makeSeries = (arr, liveVal, includeLive) => {
    const items = periods.map((p, i) => ({ lbl: String(p), v: (arr && arr[i] !== undefined) ? arr[i] : null, isLive: false }));
    if (allowLive && includeLive && _frIsNum(liveVal)) {
      items.push({ lbl: 'Live', v: liveVal, isLive: true });
    }
    return items;
  };

  const latestVal = (arr, liveVal, useLiveInAnnual) => {
    if (allowLive && useLiveInAnnual && _frIsNum(liveVal)) return liveVal;
    if (arr) {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (_frIsNum(arr[i])) return arr[i];
      }
    }
    return allowLive && _frIsNum(liveVal) ? liveVal : null;
  };

  const periodTag = (liveVal, useLive, liveLabel, annInQtr) => {
    if (allowLive && useLive && _frIsNum(liveVal)) return liveLabel;
    if (isQtr && annInQtr) return `${lastPeriodLbl} annualized`;
    if (isTtm) return `TTM ${lastPeriodLbl}`;
    return lastPeriodLbl;
  };

  const ndVal = latestVal(src.nd_ebitda, cur.nd_ebitda, isAnnual);

  const tiles = isRoe ? [
    {
      name: 'Book value per share',
      val: _frFmtPerShare(latestVal(src.bvps, cur.bvps, isAnnual), ccy),
      tag: periodTag(cur.bvps, isAnnual, 'Latest', false),
      items: makeSeries(src.bvps, null, false),
      fmt: (v) => _frFmtPerShare(v, ccy),
      tip: 'Shareholders equity divided by diluted shares.',
    },
    {
      name: 'P/E',
      val: _frFmtMult(latestVal(src.pe, cur.pe, true)),
      tag: periodTag(cur.pe, true, 'Live TTM', true),
      items: makeSeries(src.pe, cur.pe, true),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 60,
      tip: 'Share price divided by net earnings per share.',
    },
    {
      name: 'ROE',
      val: _frFmtPct(latestVal(src.roe, cur.roe, isAnnual), 1),
      tag: isQtr ? `${lastPeriodLbl} annualized` : `Hurdle ${_frFmtPct(hurdle, 2)}`,
      items: makeSeries(src.roe, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      annInQtr: true,
      refLine: hurdle,
      clipHi: 1.0,
      clipLo: -0.5,
      tip: 'Return on equity with amber dashed hurdle-rate reference line.',
    },
    {
      name: 'P/B',
      val: _frFmtMult(latestVal(src.pb, cur.pb, true)),
      tag: periodTag(cur.pb, true, 'Live', false),
      items: makeSeries(src.pb, cur.pb, true),
      fmt: _frFmtMult,
      softOutlierCap: true,
      softOutlierFloor: 15,
      tip: 'Market value divided by shareholders book equity.',
    },
    {
      name: 'Return on tangible equity',
      val: _frFmtPct(latestVal(src.rote, cur.rote, isAnnual), 1),
      tag: periodTag(null, false, '', true),
      items: makeSeries(src.rote, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      annInQtr: true,
      clipHi: 1.2,
      clipLo: -0.5,
      tip: 'Net income divided by tangible common equity (excluding goodwill and intangibles).',
    },
    {
      name: 'P/S',
      val: _frFmtMult(latestVal(src.ps, cur.ps, true)),
      tag: periodTag(cur.ps, true, 'Live TTM', true),
      items: makeSeries(src.ps, cur.ps, true),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 20,
      tip: 'Market capitalization divided by total revenue.',
    },
    {
      name: 'Equity / assets',
      val: _frFmtPct(latestVal(src.eq_assets, cur.eq_assets, isAnnual), 1),
      tag: periodTag(null, false, '', false),
      items: makeSeries(src.eq_assets, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      tip: 'Shareholders equity as a share of total assets (capital cushion for financial companies).',
    },
    {
      name: 'Net margin',
      val: _frFmtPct(latestVal(src.nm, cur.nm, isAnnual), 1),
      tag: periodTag(cur.nm, isAnnual, 'TTM', false),
      items: makeSeries(src.nm, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      clipLo: -0.5,
      tip: 'Net income divided by total revenue.',
    },
    {
      name: 'EPS',
      val: _frFmtPerShare(latestVal(src.eps, cur.eps, isAnnual), ccy),
      tag: periodTag(cur.eps, isAnnual, 'TTM', false),
      items: makeSeries(src.eps, null, false),
      fmt: (v) => _frFmtPerShare(v, ccy),
      tip: 'Diluted GAAP earnings per share.',
    },
    {
      name: 'Sales per share',
      val: _frFmtPerShare(latestVal(src.sps, cur.sps, isAnnual), ccy),
      tag: periodTag(cur.sps, isAnnual, 'TTM', false),
      items: makeSeries(src.sps, null, false),
      fmt: (v) => _frFmtPerShare(v, ccy),
      tip: 'Total revenue divided by diluted share count.',
    },
  ] : [
    {
      name: 'Sales per share',
      val: _frFmtPerShare(latestVal(src.sps, cur.sps, isAnnual), ccy),
      tag: periodTag(cur.sps, isAnnual, 'TTM', false),
      items: makeSeries(src.sps, null, false),
      fmt: (v) => _frFmtPerShare(v, ccy),
      tip: 'Total revenue divided by diluted share count.',
    },
    {
      name: 'P/E',
      val: _frFmtMult(latestVal(src.pe, cur.pe, true)),
      tag: periodTag(cur.pe, true, 'Live TTM', true),
      items: makeSeries(src.pe, cur.pe, true),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 60,
      tip: 'Share price divided by net earnings per share.',
    },
    {
      name: 'ROIC',
      val: _frFmtPct(latestVal(src.roic, cur.roic, isAnnual), 1),
      tag: isQtr ? `${lastPeriodLbl} annualized` : `Hurdle ${_frFmtPct(hurdle, 1)}`,
      items: makeSeries(src.roic, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      annInQtr: true,
      refLine: hurdle,
      clipHi: 1.5,
      clipLo: -0.5,
      tip: 'Return on invested capital (operating or GAAP basis) with amber dashed hurdle-rate line. Invested capital (equity plus debt minus cash) is already unaffected by share buybacks.',
    },
    {
      name: 'EV / EBIT',
      val: _frFmtMult(latestVal(src.ev_ebit, cur.ev_ebit, true)),
      tag: periodTag(cur.ev_ebit, true, 'Live TTM', true),
      items: makeSeries(src.ev_ebit, cur.ev_ebit, true),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 50,
      tip: 'Enterprise value (market cap plus net debt) divided by operating profit.',
    },
    {
      name: 'Operating margin',
      val: _frFmtPct(latestVal(src.opm, cur.opm, isAnnual), 1),
      tag: periodTag(cur.opm, isAnnual, 'TTM', false),
      items: makeSeries(src.opm, null, false),
      fmt: (v) => _frFmtPct(v, 1),
      clipLo: -0.5,
      tip: 'Operating profit (EBIT) divided by revenue.',
    },
    {
      name: 'P/S',
      val: _frFmtMult(latestVal(src.ps, cur.ps, true)),
      tag: periodTag(cur.ps, true, 'Live TTM', true),
      items: makeSeries(src.ps, cur.ps, true),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 20,
      tip: 'Market capitalization divided by revenue.',
    },
    {
      name: 'Net debt / EBITDA',
      val: _frIsNum(ndVal) ? `${ndVal.toFixed(2)}x` : '-',
      tag: (_frIsNum(ndVal) && ndVal < 0) ? 'Net cash' : (isQtr ? `${lastPeriodLbl} annualized` : 'Leverage'),
      items: makeSeries(src.nd_ebitda, null, false),
      fmt: (v) => (_frIsNum(v) ? `${v.toFixed(2)}x` : '-'),
      annInQtr: true,
      colorMode: 'leverage',
      clipHi: 8.0,
      clipLo: -4.0,
      tip: 'Net debt divided by EBITDA. Emerald bars indicate net cash; rose bars indicate leverage above 3.0x.',
    },
    {
      name: 'P/B',
      val: _frFmtMult(latestVal(src.pb, cur.pb, true)),
      tag: periodTag(cur.pb, true, 'Live', false),
      items: makeSeries(src.pb, cur.pb, true),
      fmt: _frFmtMult,
      softOutlierCap: true,
      softOutlierFloor: 25,
      tip: 'Market capitalization divided by shareholders book equity.',
    },
    {
      name: 'EPS',
      val: _frFmtPerShare(latestVal(src.eps, cur.eps, isAnnual), ccy),
      tag: periodTag(cur.eps, isAnnual, 'TTM', false),
      items: makeSeries(src.eps, null, false),
      fmt: (v) => _frFmtPerShare(v, ccy),
      tip: 'Diluted GAAP earnings per share.',
    },
    {
      name: 'FCF conversion',
      val: _frFmtPct(latestVal(src.fcf_conv, cur.fcf_conv, isAnnual), 0),
      tag: isQtr ? lastPeriodLbl : 'FCF / net income',
      items: makeSeries(src.fcf_conv, null, false),
      fmt: (v) => _frFmtPct(v, 0),
      clipHi: 2.0,
      clipLo: -0.5,
      tip: 'Free cash flow divided by net income.',
    },
  ];

  _frMountSparkGrid(grid, tiles, 'fr-spark', isAnnual, isTtm);
}

function _frMountSparkGrid(grid, tiles, idPrefix, isAnnual, isTtm) {
  grid.innerHTML = tiles.map((t, idx) => {
    const histOnly = t.items.filter(it => !it.isLive && _frIsNum(it.v)).map(it => it.v);
    const medV = _frMedian(histOnly);
    const medStr = _frIsNum(medV) ? `Median ${t.fmt(medV)}` : '';
    return `<div class="fr-tile" title="${escHtml(t.tip || '')}">`
      + `<div class="fr-tile-top"><span class="fr-tile-name">${escHtml(t.name)}</span><span class="fr-tile-med">${escHtml(medStr)}</span></div>`
      + `<div class="fr-tile-val-row"><span class="fr-tile-val">${escHtml(t.val)}</span><span class="fr-tile-tag">${escHtml(t.tag)}</span></div>`
      + `<div class="fr-tile-chart" id="${idPrefix}-${idx}"><div class="fr-tile-tip" id="${idPrefix}-tip-${idx}"></div></div>`
      + `</div>`;
  }).join('');

  tiles.forEach((t, idx) => {
    const box = document.getElementById(`${idPrefix}-${idx}`);
    if (!box) return;
    const tipEl = document.getElementById(`${idPrefix}-tip-${idx}`);
    const w = Math.max(180, box.clientWidth || 260);
    const svgHtml = _frBuildSparkSvg(t, w);
    box.insertAdjacentHTML('afterbegin', svgHtml);
    if (!tipEl) return;
    const n = t.items.length;
    const slotW = (w - 8) / Math.max(1, n);
    let pinnedSidx = -1;
    const clearSparkActive = () => {
      box.querySelectorAll('.fr-spark-bar.is-active').forEach(b => b.classList.remove('is-active'));
    };
    const showSparkAt = (sidx) => {
      const it = t.items[sidx];
      if (!it) return;
      clearSparkActive();
      const activeBar = box.querySelector(`.fr-spark-bar[data-sidx="${sidx}"]`);
      if (activeBar && activeBar.classList) activeBar.classList.add('is-active');
      let pLbl;
      if (it.isLive) pLbl = 'Live';
      else if (isAnnual) pLbl = `FY${it.lbl}`;
      else if (isTtm) pLbl = `TTM ${it.lbl}`;
      else pLbl = t.annInQtr ? `${it.lbl} (annualized)` : it.lbl;
      tipEl.textContent = `${pLbl} - ${_frIsNum(it.v) ? t.fmt(it.v) : 'No data'}`;
      tipEl.style.display = 'block';
      const curW = box.clientWidth || w;
      const cx = 4 + slotW * (sidx + 0.5);
      const tw = tipEl.offsetWidth || 96;
      const left = Math.max(2, Math.min(curW - tw - 2, cx - tw / 2));
      tipEl.style.left = `${left.toFixed(0)}px`;
      tipEl.style.top = '-6px';
    };
    const hideSpark = () => {
      clearSparkActive();
      tipEl.style.display = 'none';
    };
    box.querySelectorAll('.fr-spark-hit').forEach(hit => {
      hit.addEventListener('mouseenter', () => {
        if (pinnedSidx >= 0) return;
        showSparkAt(Number(hit.getAttribute('data-sidx')));
      });
      hit.addEventListener('mouseleave', () => {
        if (pinnedSidx >= 0) return;
        hideSpark();
      });
      hit.addEventListener('click', (ev) => {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const sidx = Number(hit.getAttribute('data-sidx'));
        if (pinnedSidx === sidx) {
          pinnedSidx = -1;
          hideSpark();
          _frActiveDismiss = null;
        } else {
          if (_frActiveDismiss) _frActiveDismiss();
          pinnedSidx = sidx;
          showSparkAt(sidx);
          _frActiveDismiss = () => {
            pinnedSidx = -1;
            hideSpark();
          };
        }
      });
    });
  });
}

function renderFrUnitEconomics(fr) {
  const grid = document.getElementById('fr-ue-grid');
  if (!grid) return;
  if (!fr) {
    grid.innerHTML = '<div class="fr-empty">No unit economics data available</div>';
    return;
  }

  const { activeMode, modeMap } = _frResolvePeriodMode(fr);
  _frSyncPeriodButtons(activeMode, modeMap);
  const src = modeMap[activeMode].data || {};
  const lblKey = modeMap[activeMode].lblKey;
  const periods = src[lblKey] || [];
  const cur = fr.cur || {};
  const ccy = fr.ccy || '';
  const isFinUe = fr.ue_mode === 'fin';
  const isAnnual = activeMode === 'annual';
  const isTtm = activeMode === 'ttm';
  const isQtr = activeMode === 'quarterly';

  const regEl = document.getElementById('fr-ue-regime-label');
  if (regEl) {
    regEl.textContent = isFinUe ? 'Financial institution model' : 'Operating model';
  }
  const subEl = document.getElementById('fr-ue-sub');
  if (subEl) {
    subEl.textContent = isAnnual
      ? 'Trailing 12-month labor productivity and 10-year annual unit economics'
      : (isTtm ? 'Trailing 12-month labor productivity and rolling 12-month unit economics' : 'Trailing 12-month labor productivity and quarterly unit economics');
  }
  const floatLeg = document.getElementById('fr-ue-leg-float');
  if (floatLeg) floatLeg.style.display = isFinUe ? 'none' : '';
  const ueLeg = document.getElementById('fr-ue-legend');
  if (ueLeg) ueLeg.style.display = '';

  // 4-Chip TTM Labor Productivity Strip
  const empEl = document.getElementById('fr-ue-emp');
  const empSub = document.getElementById('fr-ue-emp-sub');
  const revEmpEl = document.getElementById('fr-ue-rev-emp');
  const profLblEl = document.getElementById('fr-ue-prof-lbl');
  const profEmpEl = document.getElementById('fr-ue-prof-emp');
  const profSubEl = document.getElementById('fr-ue-prof-emp-sub');
  const sbcEmpEl = document.getElementById('fr-ue-sbc-emp');
  const sbcSubEl = document.getElementById('fr-ue-sbc-emp-sub');

  const hasEmp = _frIsNum(cur.emp) && cur.emp > 0;
  if (empEl) empEl.textContent = hasEmp ? _frFmtHeadcount(cur.emp) : '-';
  if (empSub) empSub.textContent = hasEmp ? `${Math.round(cur.emp).toLocaleString()} reported headcount` : 'Headcount not reported';
  if (revEmpEl) revEmpEl.textContent = hasEmp ? _frFmtPerEmployee(cur.rev_emp, ccy) : '-';

  const useOe = frUeProfitMode === 'oe';
  if (profLblEl) profLblEl.textContent = useOe ? 'Owner Earnings / employee' : 'Operating profit / employee';
  const profVal = useOe ? cur.oe_emp : cur.ebit_emp;
  if (profEmpEl) {
    profEmpEl.textContent = (hasEmp && _frIsNum(profVal)) ? _frFmtPerEmployee(profVal, ccy) : '-';
    profEmpEl.style.color = (hasEmp && _frIsNum(profVal) && profVal < 0) ? 'var(--red)' : 'var(--text-main)';
  }
  if (profSubEl) {
    if (useOe) {
      profSubEl.textContent = _frIsNum(cur.oe_emp_fy) ? `Clean FY${cur.oe_emp_fy} basis` : 'Normalized clean basis';
    } else {
      profSubEl.textContent = isFinUe ? 'Trailing 12-month operating profit' : 'Trailing 12-month EBIT';
    }
  }
  if (sbcEmpEl) sbcEmpEl.textContent = (hasEmp && _frIsNum(cur.sbc_emp)) ? _frFmtPerEmployee(cur.sbc_emp, ccy) : '-';
  if (sbcSubEl) {
    sbcSubEl.textContent = _frIsNum(cur.sbc_rev)
      ? `${_frFmtPct(cur.sbc_rev, 1)} of revenue`
      : 'Stock-based compensation';
  }

  if (!periods.length) {
    grid.innerHTML = '<div class="fr-empty">No historical unit economics series available</div>';
    return;
  }

  const lastPeriodLbl = isAnnual ? `FY${periods[periods.length - 1]}` : String(periods[periods.length - 1]);
  const allowLive = !isQtr;
  const makeSeries = (arr) => periods.map((p, i) => ({ lbl: String(p), v: (arr && arr[i] !== undefined) ? arr[i] : null, isLive: false }));
  const latestVal = (arr, curVal, useCurInAnnual) => {
    if (allowLive && useCurInAnnual && _frIsNum(curVal)) return curVal;
    if (arr) {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (_frIsNum(arr[i])) return arr[i];
      }
    }
    return allowLive && _frIsNum(curVal) ? curVal : null;
  };
  const periodTag = (curVal, useCurInAnnual, curLabel, annInQtr) => {
    if (allowLive && useCurInAnnual && fr.has_newer_qtr && _frIsNum(curVal)) return curLabel;
    if (isQtr && annInQtr) return `${lastPeriodLbl} annualized`;
    if (isTtm) return `TTM ${lastPeriodLbl}`;
    return lastPeriodLbl;
  };

  const owcLatest = latestVal(src.owc_rev, cur.owc_rev, isAnnual);

  const tiles = isFinUe ? [
    {
      name: 'Pre-tax margin',
      val: _frFmtPct(latestVal(src.ptm, cur.ptm, isAnnual), 1),
      tag: periodTag(cur.ptm, isAnnual, 'TTM', false),
      items: makeSeries(src.ptm),
      fmt: (v) => _frFmtPct(v, 1),
      clipLo: -0.5,
      tip: 'Pre-tax operating income divided by net revenue.',
    },
    {
      name: 'Net margin',
      val: _frFmtPct(latestVal(src.nm, cur.nm, isAnnual), 1),
      tag: periodTag(cur.nm, isAnnual, 'TTM', false),
      items: makeSeries(src.nm),
      fmt: (v) => _frFmtPct(v, 1),
      clipLo: -0.5,
      tip: 'Net income divided by net revenue.',
    },
    {
      name: 'Return on assets',
      val: _frFmtPct(latestVal(src.roa, cur.roa, isAnnual), 2),
      tag: periodTag(cur.roa, isAnnual, 'TTM', true),
      items: makeSeries(src.roa),
      fmt: (v) => _frFmtPct(v, 2),
      annInQtr: true,
      clipLo: -0.05,
      tip: 'Net income divided by total assets (pairs with Equity / assets in Key ratios to decompose ROE).',
    },
  ] : [
    {
      name: 'Gross margin',
      val: _frFmtPct(latestVal(src.gm, cur.gm, isAnnual), 1),
      tag: periodTag(cur.gm, isAnnual, 'TTM', false),
      items: makeSeries(src.gm),
      fmt: (v) => _frFmtPct(v, 1),
      clipLo: -0.2,
      tip: 'Gross profit divided by revenue (direct unit markup before overhead).',
    },
    {
      name: 'Operating % of gross profit',
      val: _frFmtPct(latestVal(src.ebit_gp, cur.ebit_gp, isAnnual), 1),
      tag: periodTag(cur.ebit_gp, isAnnual, 'TTM', false),
      items: makeSeries(src.ebit_gp),
      fmt: (v) => _frFmtPct(v, 1),
      clipHi: 1.0,
      clipLo: -0.5,
      tip: 'Operating profit (EBIT) divided by gross profit (share of gross profit kept after SG&A and R&D).',
    },
    {
      name: 'Tangible capital turns',
      val: _frFmtMult(latestVal(src.cap_turn, cur.cap_turn, isAnnual)),
      tag: periodTag(cur.cap_turn, isAnnual, 'TTM', true),
      items: makeSeries(src.cap_turn),
      fmt: _frFmtMult,
      annInQtr: true,
      softOutlierCap: true,
      softOutlierFloor: 25,
      tip: 'Annualized revenue generated per unit of tangible invested capital (physical assets and working capital).',
    },
    {
      name: 'Operating working capital % of sales',
      val: _frFmtPct(owcLatest, 1),
      tag: (_frIsNum(owcLatest) && owcLatest <= 0) ? 'Negative float' : periodTag(cur.owc_rev, isAnnual, 'TTM', true),
      items: makeSeries(src.owc_rev),
      fmt: (v) => _frFmtPct(v, 1),
      annInQtr: true,
      colorMode: 'owc',
      clipHi: 1.25,
      clipLo: -0.8,
      tip: 'Non-cash current assets minus non-debt current liabilities divided by annualized revenue. Emerald bars indicate customer or supplier float funding operations.',
    },
    {
      name: 'CapEx % of sales',
      val: _frFmtPct(latestVal(src.capex_rev, cur.capex_rev, isAnnual), 1),
      tag: periodTag(cur.capex_rev, isAnnual, 'TTM', false),
      items: makeSeries(src.capex_rev),
      fmt: (v) => _frFmtPct(v, 1),
      clipHi: 0.8,
      tip: 'Capital expenditures divided by revenue (physical reinvestment required per unit of sales).',
    },
    {
      name: 'Stock pay % of sales',
      val: _frFmtPct(latestVal(src.sbc_rev, cur.sbc_rev, isAnnual), 1),
      tag: periodTag(cur.sbc_rev, isAnnual, 'TTM', false),
      items: makeSeries(src.sbc_rev),
      fmt: (v) => _frFmtPct(v, 1),
      clipHi: 0.4,
      tip: 'Stock-based compensation divided by revenue.',
    },
  ];

  _frMountSparkGrid(grid, tiles, 'fr-ue-spark', isAnnual, isTtm);
}

function renderFrPayoutDonut(fr) {
  const body = document.getElementById('fr-payout-body');
  const sel = document.getElementById('fr-payout-year');
  if (!body || !fr || !fr.a || !fr.a.fy || !fr.a.fy.length) {
    if (body) body.innerHTML = '<div class="fr-empty">No payout data available</div>';
    return;
  }
  const a = fr.a;
  const t = fr.t || {};
  const fys = a.fy;
  const ccy = fr.ccy || '';
  const tLen = (t.lbl && t.lbl.length) ? t.lbl.length : 0;
  const hasTtmOpt = Boolean(fr.has_newer_qtr && tLen > 0 && (_frIsNum(t.pay[tLen - 1]) || _frIsNum(t.ni[tLen - 1])));
  const ttmLbl = hasTtmOpt ? `TTM (${t.lbl[tLen - 1]})` : '';

  // Populate selector: optional TTM at top, then fiscal years descending
  if (sel) {
    const prev = frPayoutYear;
    const opts = [];
    if (hasTtmOpt) opts.push(`<option value="ttm">${escHtml(ttmLbl)}</option>`);
    [...fys].reverse().forEach(fy => opts.push(`<option value="${fy}">${fy}</option>`));
    sel.innerHTML = opts.join('');

    let target = prev;
    const validChoice = (target === 'ttm' && hasTtmOpt) || (typeof target === 'number' && fys.includes(target));
    if (!validChoice) {
      if (hasTtmOpt && _frIsNum(t.pay[tLen - 1])) {
        target = 'ttm';
      } else {
        target = fys[fys.length - 1];
        for (let i = fys.length - 1; i >= 0; i--) {
          if (_frIsNum(a.pay[i]) || _frIsNum(a.ni[i])) { target = fys[i]; break; }
        }
      }
    }
    frPayoutYear = target;
    sel.value = String(target);
  }

  let pay, dps, ni, sh, periodLabel;
  if (frPayoutYear === 'ttm' && hasTtmOpt) {
    const ti = tLen - 1;
    pay = t.pay ? t.pay[ti] : null;
    dps = t.dps ? t.dps[ti] : null;
    ni = t.ni ? t.ni[ti] : null;
    sh = t.sh ? t.sh[ti] : null;
    periodLabel = ttmLbl;
  } else {
    const idx = fys.indexOf(frPayoutYear);
    pay = idx >= 0 ? a.pay[idx] : null;
    dps = idx >= 0 ? a.dps[idx] : null;
    ni = idx >= 0 ? a.ni[idx] : null;
    sh = idx >= 0 ? a.sh[idx] : null;
    periodLabel = `FY${frPayoutYear}`;
  }
  const divTotal = (_frIsNum(dps) && _frIsNum(sh)) ? (dps * sh) : null;

  const size = 128;
  const r = 48;
  const circ = 2 * Math.PI * r;

  if (!_frIsNum(pay)) {
    const reason = (_frIsNum(ni) && ni <= 0)
      ? `Net income was negative in ${periodLabel}`
      : `No payout ratio reported for ${periodLabel}`;
    body.innerHTML = `<div class="fr-donut-wrap">`
      + `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`
      + `<circle cx="64" cy="64" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="14"/>`
      + `<text x="64" y="69" text-anchor="middle" fill="#94a3b8" font-size="14" font-weight="700">-</text>`
      + `</svg>`
      + `<div class="fr-donut-legend"><div class="fr-sub-meta">${escHtml(reason)}</div></div>`
      + `</div>`;
    return;
  }

  const clamped = Math.max(0, Math.min(1, pay));
  const dash = clamped * circ;
  const ringColor = pay > 1.0 ? '#f59e0b' : '#10b981';
  const retainedPct = Math.max(0, 1 - pay);
  const retainedM = (_frIsNum(ni) && _frIsNum(divTotal)) ? (ni - divTotal) : null;

  body.innerHTML = `<div class="fr-donut-wrap">`
    + `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;">`
    + `<circle cx="64" cy="64" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="14"/>`
    + (clamped > 0
        ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${ringColor}" stroke-width="14" stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" stroke-linecap="butt" transform="rotate(-90 64 64)"/>`
        : '')
    + `<text x="64" y="69" text-anchor="middle" fill="#f1f5f9" font-size="17" font-weight="700">${_frFmtPct(pay, 1)}</text>`
    + `</svg>`
    + `<div class="fr-donut-legend">`
    + `<div class="fr-donut-row"><div class="fr-donut-row-top"><span class="fr-dot" style="background:${ringColor};"></span>Dividends paid</div><div class="fr-donut-row-val">${_frFmtPct(pay, 1)}${_frIsNum(divTotal) && divTotal > 0 ? ' - ' + _frFmtMoneyM(divTotal, ccy) : ''}</div></div>`
    + `<div class="fr-donut-row"><div class="fr-donut-row-top"><span class="fr-dot" style="background:#475569;"></span>Retained earnings</div><div class="fr-donut-row-val">${pay > 1.0 ? '0.0% (exceeds net income)' : _frFmtPct(retainedPct, 1) + (_frIsNum(retainedM) ? ' - ' + _frFmtMoneyM(retainedM, ccy) : '')}</div></div>`
    + (pay === 0 ? `<div class="fr-sub-meta">No regular dividend paid in ${escHtml(periodLabel)}.</div>` : '')
    + `</div></div>`;
}

function renderFrCapitalReturns(fr) {
  if (!fr || !fr.a) return;
  const a = fr.a;
  const t = fr.t || {};
  const q = fr.q || {};
  const cur = fr.cur || {};
  const divFwd = fr.div_fwd || null;
  const ccy = fr.ccy || '';
  const fys = a.fy || [];
  const { activeMode, modeMap } = _frResolvePeriodMode(fr);
  _frSyncPeriodButtons(activeMode, modeMap);
  const isAnnual = activeMode === 'annual';
  const isTtm = activeMode === 'ttm';
  const isQtr = activeMode === 'quarterly';

  // 4-Chip Summary Strip (consistent TTM cash return basis)
  const dyEl = document.getElementById('fr-kpi-dy');
  const dySub = document.getElementById('fr-kpi-dy-sub');
  const bbyEl = document.getElementById('fr-kpi-bby');
  const bbySub = document.getElementById('fr-kpi-bby-sub');
  const tsyEl = document.getElementById('fr-kpi-tsy');
  const shEl = document.getElementById('fr-kpi-shchg');
  const shSub = document.getElementById('fr-kpi-shchg-sub');

  const dyV = _frIsNum(cur.dy) ? cur.dy : null;
  const bbyV = _frIsNum(cur.bby) ? cur.bby : null;
  const tsyV = (_frIsNum(dyV) || _frIsNum(bbyV)) ? ((dyV || 0) + (bbyV || 0)) : null;

  if (dyEl) dyEl.textContent = _frIsNum(dyV) ? _frFmtPct(dyV, 2) : '-';
  if (dySub) {
    dySub.textContent = (divFwd && _frIsNum(divFwd.dy) && divFwd.dy > 0)
      ? `Announced ${_frFmtPct(divFwd.dy, 2)}`
      : 'Trailing 12 months';
  }
  if (bbyEl) {
    bbyEl.textContent = _frIsNum(bbyV) ? `${bbyV >= 0 ? '+' : ''}${(bbyV * 100).toFixed(2)}%` : '-';
    bbyEl.style.color = _frIsNum(bbyV) ? (bbyV > 0.005 ? 'var(--green)' : (bbyV < -0.01 ? 'var(--red)' : 'var(--text-main)')) : 'var(--text-main)';
  }
  if (bbySub) {
    bbySub.textContent = _frIsNum(cur.bb_ttm_m)
      ? `${_frFmtMoneyM(cur.bb_ttm_m, ccy)} TTM`
      : 'Trailing 12 months';
  }
  if (tsyEl) {
    tsyEl.textContent = _frIsNum(tsyV) ? `${tsyV >= 0 ? '+' : ''}${(tsyV * 100).toFixed(2)}%` : '-';
    tsyEl.style.color = _frIsNum(tsyV) ? (tsyV > 0.01 ? 'var(--green)' : (tsyV < 0 ? 'var(--red)' : 'var(--text-main)')) : 'var(--text-main)';
  }
  if (shEl) {
    if (_frIsNum(cur.sh_chg)) {
      shEl.textContent = `${cur.sh_chg > 0 ? '+' : ''}${(cur.sh_chg * 100).toFixed(1)}%`;
      shEl.style.color = cur.sh_chg <= -0.02 ? 'var(--green)' : (cur.sh_chg >= 0.05 ? 'var(--red)' : 'var(--text-main)');
      if (shSub) shSub.textContent = cur.sh_yrs ? `Over ${cur.sh_yrs} years` : 'Diluted shares';
    } else {
      shEl.textContent = '-';
      shEl.style.color = 'var(--text-main)';
      if (shSub) shSub.textContent = 'Diluted shares';
    }
  }

  // Payout Donut (with TTM option when newer quarters exist)
  renderFrPayoutDonut(fr);

  // Announced Dividend Dates Banner
  const annBanner = document.getElementById('fr-div-announced-meta');
  const todayIso = (SCREENER_DATA && SCREENER_DATA.price_updated_at) ? String(SCREENER_DATA.price_updated_at).slice(0, 10) : new Date().toISOString().slice(0, 10);
  if (annBanner) {
    if (divFwd && (_frIsNum(divFwd.dps) || divFwd.ex || divFwd.pay)) {
      const isUpcoming = Boolean((divFwd.ex && divFwd.ex >= todayIso) || (divFwd.pay && divFwd.pay >= todayIso));
      const segs = [];
      if (_frIsNum(divFwd.dps) && divFwd.dps > 0) {
        segs.push(`<strong>Announced rate: ${_frFmtPerShare(divFwd.dps, ccy)}</strong>${_frIsNum(divFwd.dy) ? ' (' + _frFmtPct(divFwd.dy, 2) + ')' : ''}`);
      }
      if (divFwd.ex) {
        const exPrefix = divFwd.ex >= todayIso ? 'Upcoming ex-date' : 'Latest ex-date';
        segs.push(`${exPrefix}: <strong>${escHtml(divFwd.ex)}</strong>`);
      }
      if (divFwd.pay) {
        const payPrefix = divFwd.pay >= todayIso ? 'Upcoming pay date' : 'Pay date';
        segs.push(`${payPrefix}: <strong>${escHtml(divFwd.pay)}</strong>`);
      }
      annBanner.innerHTML = segs.join(' - ');
      annBanner.classList.toggle('is-upcoming', isUpcoming);
      annBanner.style.display = 'block';
    } else {
      annBanner.style.display = 'none';
      annBanner.innerHTML = '';
    }
  }

  // --- Dividend Growth Combo Chart (Annual + TTM + Announced, or TTM + Announced, or Quarterly) ---
  const tLen = (t.lbl && t.lbl.length) ? t.lbl.length : 0;
  const hasTtmDiv = Boolean(fr.has_newer_qtr && tLen > 0 && _frIsNum(t.dps && t.dps[tLen - 1]) && t.dps[tLen - 1] > 0.0005);
  const hasAnnDiv = Boolean(divFwd && _frIsNum(divFwd.dps) && divFwd.dps > 0.0005);

  let dLabels = [], dDps = [], dDy = [], dPay = [], dStyles = [], dPeriodTitles = [];
  if (isAnnual) {
    dLabels = fys.map(String);
    dDps = [...(a.dps || [])];
    dDy = [...(a.dy || [])];
    dPay = [...(a.pay || [])];
    dStyles = fys.map(() => null);
    dPeriodTitles = fys.map(fy => `FY${fy}`);
    if (hasTtmDiv) {
      const ti = tLen - 1;
      dLabels.push('TTM');
      dDps.push(t.dps[ti]);
      dDy.push(_frIsNum(cur.dy) ? cur.dy : (t.dy ? t.dy[ti] : null));
      dPay.push(t.pay ? t.pay[ti] : null);
      dStyles.push('ttm');
      dPeriodTitles.push(`TTM (${t.lbl[ti]})`);
    }
    if (hasAnnDiv) {
      dLabels.push('Ann.');
      dDps.push(divFwd.dps);
      dDy.push(_frIsNum(divFwd.dy) ? divFwd.dy : null);
      dPay.push(null);
      dStyles.push('announced');
      dPeriodTitles.push('Announced forward rate');
    }
  } else if (isTtm) {
    dLabels = [...(t.lbl || [])];
    dDps = [...(t.dps || [])];
    dDy = [...(t.dy || [])];
    dPay = [...(t.pay || [])];
    dStyles = dLabels.map(() => null);
    dPeriodTitles = dLabels.map(l => `TTM (${l})`);
    if (hasAnnDiv) {
      dLabels.push('Ann.');
      dDps.push(divFwd.dps);
      dDy.push(_frIsNum(divFwd.dy) ? divFwd.dy : null);
      dPay.push(null);
      dStyles.push('announced');
      dPeriodTitles.push('Announced forward rate');
    }
  } else {
    dLabels = [...(q.lbl || [])];
    dDps = [...(q.dps || [])];
    dDy = [...(q.dy || [])];
    dPay = [...(q.pay || [])];
    dStyles = dLabels.map(() => null);
    dPeriodTitles = [...dLabels];
  }

  const legDivTtm = document.getElementById('fr-div-leg-ttm');
  const legDivAnn = document.getElementById('fr-div-leg-ann');
  if (legDivTtm) legDivTtm.style.display = (isAnnual && hasTtmDiv) ? 'inline-flex' : 'none';
  if (legDivAnn) legDivAnn.style.display = (!isQtr && hasAnnDiv) ? 'inline-flex' : 'none';

  const hasDivs = dDps.some(v => _frIsNum(v) && v > 0.0005);
  const divMeta = document.getElementById('fr-div-meta');
  if (divMeta) {
    if (!hasDivs) divMeta.textContent = 'No regular dividend history';
    else if (isAnnual) divMeta.textContent = `Per share (${ccy}) and yield`;
    else if (isTtm) divMeta.textContent = `TTM per share (${ccy}) and yield`;
    else divMeta.textContent = `Quarterly per share (${ccy}) and annualized yield`;
  }
  const divLeg = document.getElementById('fr-div-legend');
  const divWrap = document.getElementById('fr-div-wrap');

  if (!hasDivs) {
    if (divWrap && divWrap.classList) divWrap.classList.add('is-empty');
    if (divLeg) divLeg.style.display = 'none';
    const dEl = document.getElementById('fr-div-chart');
    if (dEl) dEl.innerHTML = '<div class="fr-empty">No regular dividends paid over this window.</div>';
  } else {
    if (divLeg) divLeg.style.display = 'flex';
    _frRenderComboChart('fr-div-chart', 'fr-div-tooltip', {
      labels: dLabels,
      bar1: dDps,
      bar2: null,
      line: dDy,
      bar1Color: '#10b981',
      barStyles: dStyles,
      lineColor: '#f59e0b',
      lineZeroFloor: true,
      barScaleFmt: (v) => _frFmtPerShare(v, ''),
      lineScaleFmt: (v) => _frFmtPct(v, 1),
      tooltipHtml: (i) => {
        const isAnnBar = dStyles[i] === 'announced';
        const dyLbl = isAnnBar ? 'Forward yield' : (isQtr ? 'Dividend yield (annualized)' : 'Dividend yield');
        let html = `<div class="fr-tooltip-hdr"><span>${escHtml(dPeriodTitles[i])}</span></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#10b981;"></span>Dividend per share</span><b>${_frFmtPerShare(dDps[i], ccy)}</b></div>`
          + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#f59e0b;"></span>${dyLbl}</span><b>${_frFmtPct(dDy[i], 2)}</b></div>`;
        if (isAnnBar && divFwd) {
          if (divFwd.ex) html += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Ex-dividend date</span><b>${escHtml(divFwd.ex)}</b></div>`;
          if (divFwd.pay) html += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Payment date</span><b>${escHtml(divFwd.pay)}</b></div>`;
        } else if (_frIsNum(dPay[i])) {
          html += `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">Payout ratio</span><b>${_frFmtPct(dPay[i], 1)}</b></div>`;
        }
        return html;
      },
    });
  }

  // --- Buybacks & Diluted Share Count Combo Chart (Annual + Current-Year YTD, TTM, or Quarterly) ---
  const bbYtd = fr.bb_ytd || null;
  const hasYtdBb = Boolean(bbYtd && (_frIsNum(bbYtd.bb) || _frIsNum(bbYtd.sh)));
  let bLabels = [], bBb = [], bBby = [], bSh = [], bStyles = [], bPeriodTitles = [];
  if (isAnnual) {
    bLabels = fys.map(String);
    bBb = [...(a.bb || [])];
    bBby = [...(a.bby || [])];
    bSh = [...(a.sh || [])];
    bStyles = fys.map(() => null);
    bPeriodTitles = fys.map(fy => `FY${fy}`);
    if (hasYtdBb) {
      bLabels.push(`${bbYtd.fy}*`);
      bBb.push(bbYtd.bb);
      bBby.push(bbYtd.bby);
      bSh.push(bbYtd.sh);
      bStyles.push('ytd');
      bPeriodTitles.push(`FY${bbYtd.fy} YTD (${bbYtd.q}Q)`);
    }
  } else if (isTtm) {
    bLabels = [...(t.lbl || [])];
    bBb = [...(t.bb || [])];
    bBby = [...(t.bby || [])];
    bSh = [...(t.sh || [])];
    bStyles = bLabels.map(() => null);
    bPeriodTitles = bLabels.map(l => `TTM (${l})`);
  } else {
    bLabels = [...(q.lbl || [])];
    bBb = [...(q.bb || [])];
    bBby = [...(q.bby || [])];
    bSh = [...(q.sh || [])];
    bStyles = bLabels.map(() => null);
    bPeriodTitles = [...bLabels];
  }

  const legBbYtd = document.getElementById('fr-bb-leg-ytd');
  const legBbYtdLbl = document.getElementById('fr-bb-leg-ytd-lbl');
  if (legBbYtd) legBbYtd.style.display = (isAnnual && hasYtdBb) ? 'inline-flex' : 'none';
  if (legBbYtdLbl && hasYtdBb) legBbYtdLbl.textContent = `FY${bbYtd.fy} YTD (${bbYtd.q}Q in progress)`;

  const bbMeta = document.getElementById('fr-bb-meta');
  if (bbMeta) {
    bbMeta.textContent = isAnnual
      ? `Net buybacks (${ccy})${hasYtdBb ? ` plus FY${bbYtd.fy} YTD (${bbYtd.q}Q)` : ''} and diluted shares`
      : (isTtm ? `Rolling 4-quarter net buybacks (${ccy}) and diluted shares` : `Quarterly net buybacks (${ccy}) and diluted shares`);
  }

  const bbHasNegYield = bBby.some(v => _frIsNum(v) && v < 0);
  const hasBb = _frRenderComboChart('fr-bb-chart', 'fr-bb-tooltip', {
    labels: bLabels,
    bar1: bBb,
    bar2: null,
    line: bBby,
    line2: bSh,
    bar1Color: '#10b981',
    barStyles: bStyles,
    signedBar1: true,
    lineColor: '#f59e0b',
    lineZeroFloor: !bbHasNegYield,
    line2Color: '#38bdf8',
    line2Dashed: true,
    barScaleFmt: (v) => _frFmtMoneyM(v, ''),
    lineScaleFmt: (v) => _frFmtPct(v, 1),
    height: 205,
    emptyText: 'No buyback or share count history available.',
    tooltipHtml: (i) => {
      const isYtdBar = bStyles[i] === 'ytd';
      const shPrev = (i > 0 && _frIsNum(bSh[i - 1]) && bSh[i - 1] > 0) ? bSh[i - 1] : null;
      const shDelta = (_frIsNum(bSh[i]) && shPrev) ? ((bSh[i] - shPrev) / shPrev) : null;
      const bbVal = bBb[i];
      const baseBbLbl = (_frIsNum(bbVal) && bbVal < 0) ? 'Net issuance' : 'Net buybacks';
      const bbLbl = isYtdBar ? `${baseBbLbl} (YTD)` : baseBbLbl;
      const bbDot = (_frIsNum(bbVal) && bbVal < 0) ? '#f43f5e' : '#10b981';
      const bbyLbl = isYtdBar ? 'Buyback yield (YTD)' : (isQtr ? 'Buyback yield (annualized)' : 'Buyback yield');
      const chgLbl = 'Share change vs prior';
      return `<div class="fr-tooltip-hdr"><span>${escHtml(bPeriodTitles[i])}</span></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:${bbDot};"></span>${bbLbl}</span><b>${_frFmtMoneyM(_frIsNum(bbVal) ? Math.abs(bbVal) : null, ccy)}</b></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#f59e0b;"></span>${bbyLbl}</span><b>${_frFmtPct(bBby[i], 2)}</b></div>`
        + `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl"><span class="fr-dot" style="background:#38bdf8;"></span>Diluted shares</span><b>${_frFmtShares(bSh[i])}</b></div>`
        + (_frIsNum(shDelta) ? `<div class="fr-tooltip-row"><span class="fr-tooltip-lbl">${chgLbl}</span><b>${shDelta > 0 ? '+' : ''}${(shDelta * 100).toFixed(1)}%</b></div>` : '');
    },
  });
  const bbLeg = document.getElementById('fr-bb-legend');
  if (bbLeg) bbLeg.style.display = hasBb ? 'flex' : 'none';
}

function renderFinancialRatios(c) {
  if (_frActiveDismiss) {
    const fn = _frActiveDismiss;
    _frActiveDismiss = null;
    fn();
  }
  const nextId = c ? (c.id || c.ticker || null) : null;
  if (nextId !== frLastCompanyId) {
    frLastCompanyId = nextId;
    frPayoutYear = null;
  }
  frCurrentCompany = c;
  const ccyLbl = document.getElementById('fr-ccy-label');
  const fr = c && c.fr;
  if (!fr) {
    if (ccyLbl) ccyLbl.textContent = 'No data';
    const emptyHtml = '<div class="fr-empty">No historical financial data available for this company.</div>';
    ['fr-is-chart', 'fr-bs-chart', 'fr-ratio-grid', 'fr-ue-grid', 'fr-payout-body', 'fr-div-chart', 'fr-bb-chart'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = emptyHtml;
    });
    ['fr-is-wrap', 'fr-bs-wrap', 'fr-div-wrap', 'fr-bb-wrap'].forEach(id => {
      const w = document.getElementById(id);
      if (w && w.classList) w.classList.add('is-empty');
    });
    ['fr-is-legend', 'fr-bs-legend', 'fr-ue-legend', 'fr-div-legend', 'fr-bb-legend'].forEach(id => {
      const l = document.getElementById(id);
      if (l) l.style.display = 'none';
    });
    ['fr-kpi-dy', 'fr-kpi-bby', 'fr-kpi-tsy', 'fr-kpi-shchg', 'fr-ue-emp', 'fr-ue-rev-emp', 'fr-ue-prof-emp', 'fr-ue-sbc-emp'].forEach(id => {
      const k = document.getElementById(id);
      if (k) { k.textContent = '-'; k.style.color = 'var(--text-main)'; }
    });
    const bsCagrLbl = document.getElementById('fr-bs-cagr-lbl');
    if (bsCagrLbl) bsCagrLbl.textContent = '5Y asset CAGR';
    const bsLegOtherLbl = document.getElementById('fr-bs-leg-other-lbl');
    if (bsLegOtherLbl) bsLegOtherLbl.textContent = 'Other assets';
    const bbBtn = document.getElementById('fr-bs-bb-toggle');
    if (bbBtn) {
      bbBtn.disabled = true;
      bbBtn.classList.remove('active');
      bbBtn.setAttribute('aria-checked', 'false');
    }
    _frSetCagrBadge('fr-is-cagr', 'fr-is-cagr-val', null, 'revenue', true);
    _frSetCagrBadge('fr-bs-cagr', 'fr-bs-cagr-val', null, 'total assets', false);
    const annB = document.getElementById('fr-div-announced-meta');
    if (annB) { annB.style.display = 'none'; annB.innerHTML = ''; }
    const sel = document.getElementById('fr-payout-year');
    if (sel) sel.innerHTML = '';
    return;
  }
  if (ccyLbl) ccyLbl.textContent = fr.ccy || c.quote_currency || 'USD';
  renderFrStatements(fr);
  renderFrKeyRatios(fr);
  renderFrUnitEconomics(fr);
  renderFrCapitalReturns(fr);
}
