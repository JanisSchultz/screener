let sp500VlScale = 'log';
let sp500HistIdx = null;
let sp500HistMode = 'rates';
let sp500ShowDam = false;
let sp500YoyRange = '5y';

function renderSp500View() {
  const root = document.getElementById('sp500-root');
  if (!root) return;
  const ov = SCREENER_DATA.sp500_overview;
  if (!ov || !ov.index) {
    root.innerHTML = '<div class="sp500-card"><div class="sp500-card-title">S&amp;P 500 overview unavailable</div><div class="sp500-card-sub">Rebuild the dashboard with US companies included to populate S&amp;P 500 analytics.</div></div>';
    return;
  }
  if (sp500Rendered) return;
  sp500Rendered = true;

  const idx = ov.index;
  const br = idx.breadth || {};
  const hStats = ov.history_stats || {};
  const yoyData = ov.yoy_return || { benchmark_pct: 7.5, pts: [] };
  const yoyBench = yoyData.benchmark_pct != null ? yoyData.benchmark_pct : 7.5;
  const fmtInt = (v) => v != null ? Math.round(v).toLocaleString('en-US') : '—';
  const fmtSign = (n, d = 1) => n != null ? `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(d)}` : '—';
  const fmtCap = (b) => b >= 1000 ? `$${(b / 1000).toFixed(2)}T` : `$${Math.round(b)}B`;

  const curLvl = idx.current_level || 0;
  const fvLvl = idx.fair_value_level || 0;
  const fvTtmLvl = idx.fair_value_ttm_level || 0;
  const fvTtmTip = fvTtmLvl > 0
    ? `Trailing 12-month (TTM) fair value using latest quarterly Owner EPS: ${fmtInt(fvTtmLvl)} (${fmtSign(idx.to_fv_ttm_pct, 1)}% from current; market ${fmtSign(idx.vs_fv_ttm_pct, 1)}% vs TTM fair value)`
    : '';
  const fvTtmHtml = fvTtmLvl > 0
    ? ` <span style="font-size:16px; font-weight:600; color:var(--text-muted);" title="${escHtml(fvTtmTip)}">(TTM ${fmtInt(fvTtmLvl)})</span>`
    : '';
  const g0Lvl = idx.g0_value_level || 0;
  const maxLvl = Math.max(curLvl, fvLvl, g0Lvl, 1);

  // Single-axis Valuation Ruler segments
  const g0Pct = Math.min(100, (g0Lvl / maxLvl) * 100);
  const fvExtraPct = Math.max(0, Math.min(100 - g0Pct, ((fvLvl - g0Lvl) / maxLvl) * 100));
  const curAboveFv = curLvl >= fvLvl;
  const gapPct = curAboveFv
    ? Math.max(0, Math.min(100 - g0Pct - fvExtraPct, ((curLvl - fvLvl) / maxLvl) * 100))
    : 0;
  const toFvColor = (idx.to_fv_pct || 0) >= 0 ? 'var(--green)' : 'var(--red)';
  const to0gColor = (idx.to_0g_pct || 0) >= 0 ? 'var(--green)' : 'var(--amber)';
  const spreadColor = (idx.spread_pct != null && idx.spread_pct < 2.0) ? 'var(--red)' : 'var(--green)';
  const idxSrcLabel = idx.index_source === 'SPX'
    ? `S&amp;P 500 Index (SPX)`
    : `Index proxy SPY $${idx.spy_price != null ? idx.spy_price.toFixed(2) : '—'} &times; 10`;

  const leFv = br.le_fv || { n: 0, cap_pct: 0 };
  const mod = br.modest || { n: 0, cap_pct: 0 };
  const rich = br.rich || { n: 0, cap_pct: 0 };
  const ext = br.extreme || { n: 0, cap_pct: 0 };
  const hyp = br.hyper || { n: 0, cap_pct: 0 };

  // Cap-weighted Equity Protection Rating (v9.2 19-notch scale, compact meta-strip slot)
  const rtg = idx.rating || {};
  const rBk = rtg.buckets || {};
  const rAaaAa = rBk.aaa_aa || { n: 0, cap_pct: 0 };
  const rA = rBk.a || { n: 0, cap_pct: 0 };
  const rBbb = rBk.bbb || { n: 0, cap_pct: 0 };
  const rBb = rBk.bb || { n: 0, cap_pct: 0 };
  const rBCcc = rBk.b_ccc || { n: 0, cap_pct: 0 };
  const rtgBandColor = {
    AAA: '#34d399',
    AA: 'var(--green)',
    A: 'var(--accent)',
    BBB: 'var(--amber)',
    BB: '#fb923c',
    B: '#fb7185',
    CCC: 'var(--red)',
    NR: 'var(--text-dim)',
  };
  const cwColor = rtgBandColor[rtg.cw_band] || 'var(--text-main)';
  const rtgBandTag = {
    AAA: 'Highest grade',
    AA: 'High grade',
    A: 'Upper medium',
    BBB: 'Lower investment grade',
    BB: 'Below investment grade',
    B: 'Speculative',
    CCC: 'Distressed',
    NR: 'Unrated',
  };
  const cwStatusTag = rtgBandTag[rtg.cw_band] || '';
  const igPct = rtg.ig_cap_pct != null ? rtg.ig_cap_pct : 0;
  const subIgPct = rtg.sub_ig_cap_pct != null ? rtg.sub_ig_cap_pct : Math.max(0, 100 - igPct);
  const watchDrivers = Array.isArray(rtg.watch_drivers) ? rtg.watch_drivers : [];
  const watchTip = watchDrivers.length
    ? `Negative Watch (${rtg.watch_n || 0} companies, ${rtg.watch_cap_pct != null ? rtg.watch_cap_pct.toFixed(1) : '0.0'}% of rated cap) - Top drivers: ${watchDrivers.map(d => `${d.id} (${d.notch}, ${d.cap_pct.toFixed(1)}%)`).join(', ')}`
    : `Negative Watch: ${rtg.watch_n || 0} companies (${rtg.watch_cap_pct != null ? rtg.watch_cap_pct.toFixed(1) : '0.0'}% of rated cap)`;
  const cwRtgTip = rtg.cw_notch
    ? `Cap-weighted equity rating: ${rtg.cw_notch} (${cwStatusTag || rtg.cw_band}, average notch ${rtg.cw_avg_rank != null ? rtg.cw_avg_rank.toFixed(2) : '—'}/18) - Equal-weighted ${rtg.eq_notch || '—'} - Top 10 (${rtg.top10_share_pct != null ? rtg.top10_share_pct.toFixed(1) : '—'}% cap): ${rtg.top10_notch || '—'} vs Rest ${rtg.rest_n || 0}: ${rtg.rest_notch || '—'} - Investment grade ${igPct.toFixed(1)}% (AAA–AA ${rAaaAa.cap_pct.toFixed(1)}%, A ${rA.cap_pct.toFixed(1)}%, BBB ${rBbb.cap_pct.toFixed(1)}%) vs Below investment grade ${subIgPct.toFixed(1)}% (BB ${rBb.cap_pct.toFixed(1)}%, B–CCC ${rBCcc.cap_pct.toFixed(1)}%) - Multiple defense ${rtg.cw_rrp != null ? rtg.cw_rrp.toFixed(2) : '—'} × Coupon tier ${rtg.cw_ppp != null ? rtg.cw_ppp.toFixed(2) : '—'} - ${rtg.rated_n || 0}/${idx.all_n} rated (${rtg.rated_cap_pct != null ? rtg.rated_cap_pct.toFixed(1) : '—'}% cap)`
    : 'Equity rating unavailable';

  root.innerHTML = `
    <!-- 1. Current Index Level vs Fair Value vs 0g Value -->
    <section class="sp500-card" id="sp500-sec-levels">
      <div class="sp500-card-hdr">
        <div>
          <div class="sp500-card-title">1. S&amp;P 500 index level: current, fair value, and 0g floor</div>
          <div class="sp500-card-sub">
            Live share prices as of <strong>${idx.price_as_of || '—'}</strong> - ${idxSrcLabel} - ${idx.val_n}/${idx.all_n} valued companies (${idx.coverage_pct != null ? idx.coverage_pct.toFixed(1) : '—'}% of market cap)
          </div>
        </div>
      </div>

      <div class="sp500-hero-grid">
        <div class="sp500-hero-box">
          <div class="sp500-hero-lbl">Current index level</div>
          <div class="sp500-hero-val">${fmtInt(curLvl)}</div>
          <div class="sp500-hero-sub">Aggregate P/E <strong style="color:var(--text-main);">${idx.agg_oe_pe != null ? idx.agg_oe_pe.toFixed(1) + '×' : '—'}</strong> - $${idx.cur_val_t.toFixed(1)}T valued cap</div>
        </div>
        <div class="sp500-hero-box" style="border-color: rgba(56, 189, 248, 0.35);">
          <div class="sp500-hero-lbl" style="color:var(--accent);">Fair value (${idx.hurdle_op_pct.toFixed(1)}% / ${idx.hurdle_fin_pct.toFixed(2)}% hurdle)</div>
          <div class="sp500-hero-val" style="color:var(--accent);">${fmtInt(fvLvl)}${fvTtmHtml}</div>
          <div class="sp500-hero-sub">
            <strong style="color:${toFvColor};">${fmtSign(idx.to_fv_pct, 1)}%</strong> from current (market ${fmtSign(idx.vs_fv_pct, 1)}% vs fair) - Fair P/E ${idx.agg_fair_pe != null ? idx.agg_fair_pe.toFixed(1) + '×' : '—'}
          </div>
        </div>
        <div class="sp500-hero-box" style="border-color: rgba(16, 185, 129, 0.35);">
          <div class="sp500-hero-lbl" style="color:var(--green);">0g floor (3% inflation only)</div>
          <div class="sp500-hero-val" style="color:var(--green);">${fmtInt(g0Lvl)}</div>
          <div class="sp500-hero-sub">
            <strong style="color:${to0gColor};">${fmtSign(idx.to_0g_pct, 1)}%</strong> from current (market ${fmtSign(idx.vs_0g_pct, 1)}% vs 0g) - 0g P/E ${idx.agg_0g_pe != null ? idx.agg_0g_pe.toFixed(1) + '×' : '—'}
          </div>
        </div>
      </div>

      <!-- Single-Axis Valuation Ruler -->
      <div class="sp500-ruler">
        <div class="sp500-ruler-track">
          <div class="sp500-ruler-seg" style="width:${g0Pct.toFixed(1)}%; background:var(--green);" title="0g inflation floor: ${fmtInt(g0Lvl)}"></div>
          <div class="sp500-ruler-seg" style="width:${fvExtraPct.toFixed(1)}%; background:var(--accent);" title="Modeled growth value: ${fmtInt(g0Lvl)} to ${fmtInt(fvLvl)}"></div>
          ${curAboveFv ? `<div class="sp500-ruler-seg" style="width:${gapPct.toFixed(1)}%; background:rgba(244, 63, 94, 0.65);" title="Market premium above fair value: ${fmtSign(idx.vs_fv_pct, 1)}%"></div>` : ''}
        </div>
        <div class="sp500-ruler-ticks">
          <span><span style="display:inline-block; width:9px; height:9px; border-radius:2px; background:var(--green); margin-right:5px;"></span><strong style="color:var(--green);">0g floor</strong> ${fmtInt(g0Lvl)} (${fmtSign(idx.to_0g_pct, 1)}%)</span>
          <span><span style="display:inline-block; width:9px; height:9px; border-radius:2px; background:var(--accent); margin-right:5px;"></span><strong style="color:var(--accent);">+ Growth value &rarr; Fair value</strong> ${fmtInt(fvLvl)} (${fmtSign(idx.to_fv_pct, 1)}%)</span>
          <span><span style="display:inline-block; width:9px; height:9px; border-radius:2px; background:${curAboveFv ? 'rgba(244,63,94,0.75)' : 'var(--green)'}; margin-right:5px;"></span><strong style="color:var(--text-main);">Current</strong> ${fmtInt(curLvl)} (${curAboveFv ? 'market ' + fmtSign(idx.vs_fv_pct, 1) + '% vs fair' : 'discount'})</span>
        </div>
      </div>

      <!-- Valuation Breadth & Concentration Strip -->
      <div class="sp500-breadth-wrap">
        <div class="sp500-breadth-hdr">
          <span style="font-weight:600; color:var(--text-main);">Valuation breadth (% of valued cap)</span>
          <span style="color:var(--text-muted); font-variant-numeric:tabular-nums;">
            Top 10 (${br.top10_share_pct != null ? br.top10_share_pct.toFixed(1) : '—'}% cap): <strong style="color:var(--text-main);">${fmtSign(br.top10_vs_fv_pct, 1)}%</strong> vs fair
            &nbsp;-&nbsp;
            Rest ${br.rest_n || 0}: <strong style="color:var(--text-main);">${fmtSign(br.rest_vs_fv_pct, 1)}%</strong> vs fair
          </span>
        </div>
        <div class="sp500-breadth-bar">
          <div style="width:${leFv.cap_pct}%; background:var(--green);" title="&le; fair value: ${leFv.cap_pct}% cap (${leFv.n} companies)"></div>
          <div style="width:${mod.cap_pct}%; background:var(--accent);" title="0% to +30% vs fair value: ${mod.cap_pct}% cap (${mod.n} companies)"></div>
          <div style="width:${rich.cap_pct}%; background:var(--amber);" title="+30% to +100% vs fair value: ${rich.cap_pct}% cap (${rich.n} companies)"></div>
          <div style="width:${ext.cap_pct}%; background:var(--red);" title="&gt;2× fair value: ${ext.cap_pct}% cap (${ext.n} companies, including ${hyp.cap_pct}% &gt;4×)"></div>
        </div>
        <div class="sp500-breadth-leg">
          <span><strong style="color:var(--green);">&le; fair value:</strong> ${leFv.cap_pct.toFixed(1)}% (${leFv.n})</span>
          <span><strong style="color:var(--accent);">0–30% premium:</strong> ${mod.cap_pct.toFixed(1)}% (${mod.n})</span>
          <span><strong style="color:var(--amber);">+30–100% rich:</strong> ${rich.cap_pct.toFixed(1)}% (${rich.n})</span>
          <span><strong style="color:var(--red);">&gt;2&times; fair value:</strong> ${ext.cap_pct.toFixed(1)}% (${ext.n}, including ${hyp.cap_pct.toFixed(1)}% &gt;4&times;)</span>
        </div>
      </div>

      <div class="sp500-meta-strip">
        <div>
          <div class="sp500-meta-lbl">Implied discount rate</div>
          <div class="sp500-meta-val" style="color:var(--blue);">${idx.implied_r_pct != null ? idx.implied_r_pct.toFixed(2) + '%' : '—'}</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Spread vs 10Y Treasury</div>
          <div class="sp500-meta-val" style="color:${spreadColor};">${idx.spread_pct != null ? fmtSign(idx.spread_pct, 2) + '%' : '—'}</div>
          <div class="sp500-meta-sub">10Y Treasury: ${idx.ust10_pct.toFixed(2)}%</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Perpetual IRR (cap-weighted)</div>
          <div class="sp500-meta-val">${idx.cw_implied_ret_pct != null ? idx.cw_implied_ret_pct.toFixed(2) + '%' : '—'}</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Audited CAP coverage</div>
          <div class="sp500-meta-val">${br.audited_cap_pct != null ? br.audited_cap_pct.toFixed(1) + '%' : '—'} <span style="font-size:12px; color:var(--text-muted); font-weight:500;">(${br.audited_n || 0}/${idx.val_n})</span></div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Aggregate value shift</div>
          <div class="sp500-meta-val">$${idx.cur_val_t.toFixed(1)}T &rarr; $${idx.fv_val_t.toFixed(1)}T</div>
        </div>
        <div id="sp500-meta-rating" title="${escHtml(cwRtgTip)}">
          <div class="sp500-meta-lbl">Index rating (cap-weighted)</div>
          <div class="sp500-meta-val" style="color:${cwColor};">${rtg.cw_notch || '—'}</div>
          <div class="sp500-meta-sub">${Math.round(igPct)}% investment grade - <span class="sp500-watch-chip" title="${escHtml(watchTip)}">&#9888; ${rtg.watch_cap_pct != null ? Math.round(rtg.watch_cap_pct) + '%' : '—'} Watch</span></div>
        </div>
      </div>
      <div class="sp500-footnote">
        Matches Full universe and company dossiers 1:1. Unaudited companies (${idx.val_n - (br.audited_n || 0)}, ${(100 - (br.audited_cap_pct || 0)).toFixed(1)}% of valued cap) use the model’s 20Y default CAP. Cap-weighted equity rating averages the 19-step scale (AAA to CCC-) across ${rtg.rated_n || 0}/${idx.all_n} rated companies (${rtg.rated_cap_pct != null ? rtg.rated_cap_pct.toFixed(1) : '—'}% of cap) by USD market cap (unrated excluded).
      </div>
    </section>

    <!-- 2. Industry Distribution: Current vs Fair Value -->
    <section class="sp500-card" id="sp500-sec-sectors">
      <div class="sp500-card-hdr">
        <div>
          <div class="sp500-card-title">2. S&amp;P 500 industry distribution: current vs fair value</div>
          <div class="sp500-card-sub" id="sp500-sec-sub"></div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <button type="button" class="sp500-reset-btn" id="sp500-btn-reset" style="display:none;" title="Clear selected industry and return to full S&amp;P 500 overview">
            &times; Reset overview
          </button>
          <div class="sp500-toggle-group">
            <button type="button" class="sp500-toggle-btn" id="sp500-btn-valued">Valued (${idx.val_n})</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-btn-all">All ${idx.all_n}</button>
          </div>
        </div>
      </div>

      <div class="sp500-donuts-wrap">
        <div class="sp500-donut-col">
          <div class="sp500-donut-lbl">Current market cap</div>
          <div class="sp500-donut-box">
            <svg id="sp500-donut-cur" viewBox="0 0 160 160" class="sp500-donut-svg"></svg>
            <div class="sp500-donut-center" id="sp500-cur-center">
              <div id="sp500-cur-main" class="sp500-donut-main"></div>
              <div id="sp500-cur-sub" class="sp500-donut-sub"></div>
            </div>
          </div>
        </div>

        <div class="sp500-bridge">
          <span id="sp500-br-lbl" style="font-size:12px; color:var(--text-muted);">Index repricing</span>
          <span id="sp500-br-main" class="sp500-bridge-pill"></span>
          <svg class="sp500-bridge-arrow" width="26" height="16" viewBox="0 0 24 16" fill="none" stroke="var(--text-muted)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="2" y1="8" x2="20" y2="8"></line>
            <polyline points="14 3 20 8 14 13"></polyline>
          </svg>
          <span id="sp500-br-sub" style="font-size:12px; color:var(--text-muted); font-variant-numeric:tabular-nums; margin-top:4px;"></span>
        </div>

        <div class="sp500-donut-col">
          <div class="sp500-donut-lbl">At fair value</div>
          <div class="sp500-donut-box">
            <svg id="sp500-donut-fv" viewBox="0 0 160 160" class="sp500-donut-svg"></svg>
            <div class="sp500-donut-center" id="sp500-fv-center">
              <div id="sp500-fv-main" class="sp500-donut-main"></div>
              <div id="sp500-fv-sub" class="sp500-donut-sub"></div>
            </div>
          </div>
        </div>
      </div>

      <div id="sp500-sector-grid" class="sp500-sector-grid"></div>

      <div class="sp500-driver-bar" id="sp500-driver-bar">
        <div id="sp500-driver-text" style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; min-width:0;">
          Hover or click any sector to pin it and open constituent dossiers.
        </div>
        <div id="sp500-driver-actions" style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
          <span id="sp500-driver-right" style="font-weight:700; color:var(--text-main); font-variant-numeric:tabular-nums;"></span>
        </div>
      </div>
    </section>

    <!-- 3. S&P 500 Value Line (History & +3Y Model Projection) -->
    <section class="sp500-card" id="sp500-sec-valueline">
      <div class="sp500-card-hdr">
        <div>
          <div class="sp500-card-title">3. S&amp;P 500 value line: history and 3Y model projection</div>
          <div class="sp500-card-sub" id="sp500-vl-sub">
            S&amp;P 500 index level vs aggregate DCF fair value, 0g inflation floor, and constituent-summed 3Y fade
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <div class="sp500-toggle-group">
            <button type="button" class="sp500-toggle-btn" id="sp500-vl-5y">5Y</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-vl-10y">10Y</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-vl-all">All (2006+)</button>
          </div>
          <div class="sp500-toggle-group">
            <button type="button" class="sp500-toggle-btn" id="sp500-vl-log">Log</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-vl-lin">Linear</button>
          </div>
        </div>
      </div>

      <div class="sp500-legend-row">
        <span class="sp500-legend-item"><span class="vl-swatch" style="background:#f8fafc;"></span>S&amp;P 500 level</span>
        <span class="sp500-legend-item"><span class="vl-swatch" style="background:#38bdf8;"></span>Fair value</span>
        <span class="sp500-legend-item"><span class="vl-swatch-ttm"></span>TTM fair value</span>
        <span class="sp500-legend-item"><span class="vl-swatch" style="background:#10b981; border-top:1px dashed #10b981;"></span>0g floor</span>
        <span class="sp500-legend-item"><span class="vl-swatch-band"></span>0g to fair value band</span>
        <span class="sp500-legend-item"><span class="vl-swatch-proj"></span>Projected (+3Y)</span>
        <span class="sp500-legend-item"><span class="vl-swatch-px-ref"></span>Today&rsquo;s level</span>
      </div>

      <div style="width:100%;">
        <svg id="sp500-vl-svg" viewBox="0 0 880 286" style="width:100%; height:auto; display:block; user-select:none;"></svg>
      </div>

      <div class="sp500-readout-grid">
        <div>
          <div class="sp500-meta-lbl">Period</div>
          <div id="sp500-vl-rd-d" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div id="sp500-vl-rd-px-lbl" class="sp500-meta-lbl">S&amp;P 500 level</div>
          <div id="sp500-vl-rd-px" class="sp500-meta-val" style="color:#f8fafc;">—</div>
        </div>
        <div>
          <div id="sp500-vl-rd-fv-lbl" class="sp500-meta-lbl">Fair value (vs fair)</div>
          <div id="sp500-vl-rd-fv" class="sp500-meta-val" style="color:#38bdf8;">—</div>
        </div>
        <div>
          <div id="sp500-vl-rd-g0-lbl" class="sp500-meta-lbl">0g floor (vs 0g)</div>
          <div id="sp500-vl-rd-g0" class="sp500-meta-val" style="color:#10b981;">—</div>
        </div>
        <div>
          <div id="sp500-vl-rd-c5-lbl" class="sp500-meta-lbl">Aggregate P/E</div>
          <div id="sp500-vl-rd-c5" class="sp500-meta-val">—</div>
        </div>
      </div>

      <div class="sp500-footnote">
        Monthly S&amp;P 500 closes from 2014 to latest (annual closes 2006 to 2013) plotted against historical fair value, intra-year quarterly TTM fair value, and 0g floor values. The +3Y projection sums each valued company’s baseline linear growth fade and cumulative Free Cash Flow distributed.
      </div>
    </section>

    <!-- 4. Historical Implied Discount Rate vs 10-Year Treasury -->
    <section class="sp500-card" id="sp500-sec-history">
      <div class="sp500-card-hdr">
        <div>
          <div class="sp500-card-title">4. Historical implied discount rate vs 10-year Treasury (2006 to latest)</div>
          <div class="sp500-card-sub" id="sp500-hist-sub">
            Discount rate that sets S&amp;P 500 DCF fair value equal to market cap (with financials +1.75% higher)
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <div class="sp500-toggle-group">
            <button type="button" class="sp500-toggle-btn" id="sp500-btn-rates">Rates vs 10Y</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-btn-spread">Spread vs 10Y</button>
          </div>
          <button type="button" class="sp500-toggle-btn" id="sp500-btn-dam" style="border:1px solid var(--border); background:var(--bg-base);">
            + Damodaran overlay
          </button>
        </div>
      </div>

      <div class="sp500-legend-row" id="sp500-hist-legend"></div>

      <div style="width:100%;">
        <svg id="sp500-hist-svg" viewBox="0 0 880 262" style="width:100%; height:auto; display:block; user-select:none;"></svg>
      </div>

      <div class="sp500-readout-grid">
        <div>
          <div class="sp500-meta-lbl">Period</div>
          <div id="sp500-rd-yr" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Implied discount rate</div>
          <div id="sp500-rd-r" class="sp500-meta-val" style="color:#3b82f6;">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">10Y Treasury</div>
          <div id="sp500-rd-ust" class="sp500-meta-val" style="color:#f59e0b;">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Equity spread</div>
          <div id="sp500-rd-spd" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div id="sp500-rd-c5-lbl" class="sp500-meta-lbl">vs fair at ${idx.hurdle_op_pct.toFixed(1)}%</div>
          <div id="sp500-rd-c5-val" class="sp500-meta-val">—</div>
        </div>
      </div>

      <div class="sp500-footnote">
        2014 to latest points use exact company prices and filing-date fundamentals; 2006 to 2013 (*) uses historical company fundamentals scaled by S&amp;P 500 year-end closes. 21-year median equity spread: <strong>${hStats.median_spread_pct != null ? '+' + hStats.median_spread_pct.toFixed(2) + '%' : '—'}</strong>. Damodaran overlay uses NYU Stern annual year-end data (2006 to 2025) plus the dated ${idx.damodaran_live_label || 'Nov 2026'} anchor.
      </div>
    </section>

    <!-- 5. S&P 500 1-Year Return Divided by 7.5% Long-Term Average -->
    <section class="sp500-card" id="sp500-sec-yoy">
      <div class="sp500-card-hdr">
        <div>
          <div class="sp500-card-title">5. S&amp;P 500 1-year return divided by ${yoyBench.toFixed(1)}% long-term average</div>
          <div class="sp500-card-sub">
            Rolling 12-month S&amp;P 500 price change divided by ${yoyBench.toFixed(1)}% (years of average annual return earned over the past 12 months)
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <div class="sp500-toggle-group">
            <button type="button" class="sp500-toggle-btn" id="sp500-yoy-5y">5Y</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-yoy-10y">10Y</button>
            <button type="button" class="sp500-toggle-btn" id="sp500-yoy-all">All (2007+)</button>
          </div>
        </div>
      </div>

      <div class="sp500-legend-row">
        <span class="sp500-legend-item"><span style="width:14px; height:2px; background:#38bdf8; display:inline-block;"></span>S&amp;P 500 1-year change / ${yoyBench.toFixed(1)}%</span>
      </div>

      <div style="width:100%;">
        <svg id="sp500-yoy-svg" viewBox="0 0 880 262" style="width:100%; height:auto; display:block; user-select:none;"></svg>
      </div>

      <div class="sp500-readout-grid">
        <div>
          <div class="sp500-meta-lbl">Period</div>
          <div id="sp500-yoy-rd-d" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">Return / ${yoyBench.toFixed(1)}%</div>
          <div id="sp500-yoy-rd-ratio" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">1-year change</div>
          <div id="sp500-yoy-rd-pct" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">S&amp;P 500 level</div>
          <div id="sp500-yoy-rd-lvl" class="sp500-meta-val">—</div>
        </div>
        <div>
          <div class="sp500-meta-lbl">1 year earlier</div>
          <div id="sp500-yoy-rd-prev" class="sp500-meta-val">—</div>
        </div>
      </div>

      <div class="sp500-footnote">
        Monthly rolling 12-month S&amp;P 500 price returns from 2015 to latest (annual year-end returns from 2007 to 2014), divided by ${yoyBench.toFixed(1)}% (about the long-term annual price return, excluding dividends). A reading of 1.0&times; equals one average year of price return. Historical median: <strong>${yoyData.median_ratio != null ? fmtSign(yoyData.median_ratio, 2) + '×' : '—'}</strong> (${yoyData.median_pct != null ? fmtSign(yoyData.median_pct, 1) + '%' : '—'}).
      </div>
    </section>
  `;

  // Wire Section 2 (Industry Distribution + Persistent DOM for reliable hover/leave + Reset + Drill-Down)
  const R = 62, CX = 80, CY = 80, CIRC = 2 * Math.PI * R;
  const getSecM = (s) => sp500SectorMode === 'valued'
    ? { curPct: s.cur_val_pct, fvPct: s.fv_val_pct, curB: s.cur_val_b, fvB: s.fv_val_b, countStr: `${s.n_val}/${s.n} valued` }
    : { curPct: s.cur_all_pct, fvPct: s.fv_all_pct, curB: s.cur_all_b, fvB: s.fv_all_b, countStr: `${s.n} companies (${s.n_val} valued)` };

  let donutSegs = { cur: [], fv: [] };
  let sectorRows = [];
  let sectorLabelEls = [];
  let noteRow = null;
  let currentTopShift = { short: '—', diff: 0 };

  function resetSp500Sector() {
    sp500PinIdx = null;
    sp500HoverIdx = null;
    syncSectorHighlight();
  }

  function clearSp500Hover() {
    if (sp500HoverIdx !== null) {
      sp500HoverIdx = null;
      syncSectorHighlight();
    }
  }

  function buildSectorDom() {
    document.getElementById('sp500-btn-valued').classList.toggle('active', sp500SectorMode === 'valued');
    document.getElementById('sp500-btn-all').classList.toggle('active', sp500SectorMode === 'all');
    document.getElementById('sp500-sec-sub').textContent = sp500SectorMode === 'valued'
      ? `Like-for-like across ${idx.val_n} valued constituents (${idx.coverage_pct.toFixed(1)}% of S&P 500 cap) - as of ${idx.price_as_of || '—'}`
      : `All ${idx.all_n} constituents (${idx.all_n - idx.val_n} unvalued held at current market cap) - as of ${idx.price_as_of || '—'}`;

    donutSegs = { cur: [], fv: [] };
    ['cur', 'fv'].forEach((kind) => {
      const svg = document.getElementById(kind === 'cur' ? 'sp500-donut-cur' : 'sp500-donut-fv');
      svg.innerHTML = '';
      let offset = 0;
      ov.sectors.forEach((s, i) => {
        const m = getSecM(s);
        const pct = kind === 'cur' ? m.curPct : m.fvPct;
        const len = (pct / 100) * CIRC;
        const gap = pct > 1.2 ? 1.4 : 0.4;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', CX);
        c.setAttribute('cy', CY);
        c.setAttribute('r', R);
        c.setAttribute('fill', 'none');
        c.setAttribute('stroke', s.color);
        c.setAttribute('stroke-width', '22');
        c.setAttribute('stroke-dasharray', `${Math.max(0.5, len - gap)} ${CIRC}`);
        c.setAttribute('stroke-dashoffset', `${-offset}`);
        c.setAttribute('class', 'sp500-donut-seg');
        c.addEventListener('mouseenter', () => { sp500HoverIdx = i; syncSectorHighlight(); });
        c.addEventListener('mouseleave', () => { if (sp500HoverIdx === i) { sp500HoverIdx = null; syncSectorHighlight(); } });
        c.addEventListener('click', () => { sp500PinIdx = sp500PinIdx === i ? null : i; syncSectorHighlight(); });
        svg.appendChild(c);
        donutSegs[kind].push(c);
        offset += len;
      });
    });

    const grid = document.getElementById('sp500-sector-grid');
    grid.innerHTML = '';
    sectorRows = [];
    sectorLabelEls = [];
    currentTopShift = { short: '—', diff: 0 };

    ov.sectors.forEach((s, i) => {
      const m = getSecM(s);
      const diff = m.fvPct - m.curPct;
      if (Math.abs(diff) > Math.abs(currentTopShift.diff)) currentTopShift = { short: s.short, diff };
      const dCol = diff >= 0.05 ? 'var(--green)' : diff <= -0.05 ? 'var(--red)' : 'var(--text-muted)';
      const row = document.createElement('div');
      row.className = 'sp500-sector-row';

      const leftWrap = document.createElement('div');
      leftWrap.style.display = 'flex';
      leftWrap.style.alignItems = 'center';
      leftWrap.style.gap = '8px';
      leftWrap.style.minWidth = '0';

      const dot = document.createElement('span');
      dot.style.width = '10px';
      dot.style.height = '10px';
      dot.style.borderRadius = '9999px';
      dot.style.flexShrink = '0';
      dot.style.background = s.color;

      const lbl = document.createElement('span');
      lbl.style.color = 'var(--text-main)';
      lbl.style.fontWeight = '600';
      lbl.style.overflow = 'hidden';
      lbl.style.textOverflow = 'ellipsis';
      lbl.style.whiteSpace = 'nowrap';
      lbl.textContent = s.short;
      leftWrap.appendChild(dot);
      leftWrap.appendChild(lbl);

      const rightWrap = document.createElement('div');
      rightWrap.style.display = 'flex';
      rightWrap.style.alignItems = 'center';
      rightWrap.style.gap = '7px';
      rightWrap.style.flexShrink = '0';
      rightWrap.style.fontVariantNumeric = 'tabular-nums';
      rightWrap.innerHTML = `
        <span style="color:var(--text-muted);">${m.curPct.toFixed(1)}%</span>
        <span style="color:var(--text-dim);">&rarr;</span>
        <span style="color:var(--text-main); font-weight:700;">${m.fvPct.toFixed(1)}%</span>
        <span style="width:52px; text-align:right; font-weight:700; color:${dCol};">${fmtSign(diff, 1)}pp</span>
      `;

      row.appendChild(leftWrap);
      row.appendChild(rightWrap);
      row.addEventListener('mouseenter', () => { sp500HoverIdx = i; syncSectorHighlight(); });
      row.addEventListener('mouseleave', () => { if (sp500HoverIdx === i) { sp500HoverIdx = null; syncSectorHighlight(); } });
      row.addEventListener('click', () => { sp500PinIdx = sp500PinIdx === i ? null : i; syncSectorHighlight(); });
      grid.appendChild(row);
      sectorRows.push(row);
      sectorLabelEls.push(lbl);
    });

    noteRow = document.createElement('div');
    noteRow.className = 'sp500-sector-row';
    noteRow.style.background = 'rgba(9, 13, 22, 0.45)';
    noteRow.addEventListener('click', () => { if (sp500PinIdx !== null) resetSp500Sector(); });
    grid.appendChild(noteRow);

    syncSectorHighlight();
  }

  function syncSectorHighlight() {
    const btnReset = document.getElementById('sp500-btn-reset');
    if (btnReset) btnReset.style.display = sp500PinIdx !== null ? 'inline-flex' : 'none';

    const curCenter = document.getElementById('sp500-cur-center');
    const fvCenter = document.getElementById('sp500-fv-center');
    [curCenter, fvCenter].forEach((el) => {
      if (!el) return;
      el.classList.toggle('clickable', sp500PinIdx !== null);
      el.title = sp500PinIdx !== null ? 'Click to reset back to S&P 500 overview' : '';
    });

    const activeIdx = sp500HoverIdx !== null ? sp500HoverIdx : sp500PinIdx;

    ['cur', 'fv'].forEach((kind) => {
      donutSegs[kind].forEach((c, i) => {
        c.setAttribute('stroke-width', activeIdx === i ? '26' : '22');
        c.style.opacity = activeIdx === null || activeIdx === i ? '1' : '0.22';
      });
    });

    sectorRows.forEach((row, i) => {
      const isAct = activeIdx === i;
      const isPinned = sp500PinIdx === i;
      row.classList.toggle('active', isAct);
      row.style.opacity = activeIdx !== null && !isAct ? '0.45' : '1';
      if (sectorLabelEls[i]) {
        sectorLabelEls[i].textContent = ov.sectors[i].short + (isPinned ? ' ●' : '');
      }
    });

    if (noteRow) {
      noteRow.style.cursor = sp500PinIdx !== null ? 'pointer' : 'default';
      const unvalT = Math.max(0, idx.cur_all_t - idx.cur_val_t);
      if (sp500PinIdx !== null) {
        noteRow.innerHTML = `<span style="color:var(--accent); font-weight:600;">&times; Clear selection</span><span style="color:var(--text-muted); font-size:12px;">Return to full index</span>`;
      } else {
        noteRow.innerHTML = sp500SectorMode === 'valued'
          ? `<span style="color:var(--text-muted);">Largest share shift</span><span style="font-weight:700; color:${currentTopShift.diff >= 0 ? 'var(--green)' : 'var(--red)'}; font-variant-numeric:tabular-nums;">${currentTopShift.short} ${fmtSign(currentTopShift.diff, 1)}pp</span>`
          : `<span style="color:var(--text-muted);">Unvalued (${idx.all_n - idx.val_n})</span><span style="font-weight:700; color:var(--text-main); font-variant-numeric:tabular-nums;">$${unvalT.toFixed(2)}T at market</span>`;
      }
    }

    // Update centers, bridge, & interactive driver strip
    const curMain = document.getElementById('sp500-cur-main');
    const curSub = document.getElementById('sp500-cur-sub');
    const fvMain = document.getElementById('sp500-fv-main');
    const fvSub = document.getElementById('sp500-fv-sub');
    const brLbl = document.getElementById('sp500-br-lbl');
    const brMain = document.getElementById('sp500-br-main');
    const brSub = document.getElementById('sp500-br-sub');
    const dText = document.getElementById('sp500-driver-text');
    const dActions = document.getElementById('sp500-driver-actions');

    if (activeIdx === null) {
      const cT = sp500SectorMode === 'valued' ? idx.cur_val_t : idx.cur_all_t;
      const fT = sp500SectorMode === 'valued' ? idx.fv_val_t : idx.fv_all_t;
      const rep = sp500SectorMode === 'valued' ? idx.to_fv_pct : idx.all_reprice_pct;
      const vsF = sp500SectorMode === 'valued' ? idx.vs_fv_pct : idx.all_vs_fv_pct;
      curMain.textContent = `$${cT.toFixed(1)}T`;
      curSub.textContent = 'Market';
      fvMain.textContent = `$${fT.toFixed(1)}T`;
      fvSub.textContent = 'Fair value';
      brLbl.textContent = 'Index repricing';
      brMain.textContent = `${fmtSign(rep, 1)}%`;
      brMain.style.background = (rep || 0) >= 0 ? 'var(--green-bg)' : 'var(--red-bg)';
      brMain.style.color = (rep || 0) >= 0 ? 'var(--green)' : 'var(--red)';
      brSub.textContent = `Market ${fmtSign(vsF, 0)}% vs fair`;
      dText.innerHTML = 'Hover or click any sector to pin it and open constituent dossiers.';
      dActions.innerHTML = '';
    } else {
      const s = ov.sectors[activeIdx];
      const m = getSecM(s);
      const diff = m.fvPct - m.curPct;
      curMain.textContent = `${m.curPct.toFixed(1)}%`;
      curSub.textContent = fmtCap(m.curB);
      fvMain.textContent = `${m.fvPct.toFixed(1)}%`;
      fvSub.textContent = fmtCap(m.fvB);
      brLbl.textContent = s.short;
      brMain.textContent = `${fmtSign(diff, 1)} pp`;
      brMain.style.background = diff >= 0 ? 'var(--green-bg)' : 'var(--red-bg)';
      brMain.style.color = diff >= 0 ? 'var(--green)' : 'var(--red)';
      brSub.textContent = `Market ${fmtSign(s.vs_fv_pct, 0)}% vs fair`;

      dText.innerHTML = '';
      const titleSpan = document.createElement('span');
      titleSpan.innerHTML = `<strong style="color:var(--text-main);">${s.name}</strong> (${m.countStr}):`;
      dText.appendChild(titleSpan);

      (s.driver_items || []).forEach((it) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sp500-driver-chip';
        const col = it.vs_par_pct <= 0 ? 'var(--green)' : it.vs_par_pct > 100 ? 'var(--red)' : 'var(--text-muted)';
        chip.innerHTML = `<span>${it.id}</span><span style="color:${col};">${fmtSign(it.vs_par_pct, 0)}%</span>`;
        chip.title = `Open ${it.id} dossier (market cap $${it.cur_b.toFixed(0)}B)`;
        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof openDrawer === 'function') openDrawer(it.id);
        });
        dText.appendChild(chip);
      });
      if (s.unval_note) {
        const uSpan = document.createElement('span');
        uSpan.style.fontSize = '11.5px';
        uSpan.style.color = 'var(--text-dim)';
        uSpan.textContent = `- ${s.unval_note}`;
        dText.appendChild(uSpan);
      }

      dActions.innerHTML = '';
      const capSpan = document.createElement('span');
      capSpan.style.fontWeight = '700';
      capSpan.style.color = 'var(--text-main)';
      capSpan.style.fontVariantNumeric = 'tabular-nums';
      capSpan.textContent = `${fmtCap(m.curB)} → ${fmtCap(m.fvB)}`;
      dActions.appendChild(capSpan);
    }
  }

  document.getElementById('sp500-btn-valued').addEventListener('click', () => { sp500SectorMode = 'valued'; buildSectorDom(); });
  document.getElementById('sp500-btn-all').addEventListener('click', () => { sp500SectorMode = 'all'; buildSectorDom(); });
  document.getElementById('sp500-btn-reset').addEventListener('click', resetSp500Sector);
  document.getElementById('sp500-cur-center').addEventListener('click', () => { if (sp500PinIdx !== null) resetSp500Sector(); });
  document.getElementById('sp500-fv-center').addEventListener('click', () => { if (sp500PinIdx !== null) resetSp500Sector(); });
  ['sp500-donut-cur', 'sp500-donut-fv', 'sp500-sector-grid', 'sp500-sec-sectors'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('mouseleave', clearSp500Hover);
  });
  buildSectorDom();

  // Wire Section 3 (S&P 500 Value Line — History & +3Y Model Projection)
  const spVl = ov.value_line || { px: [], steps: [], proj: [] };

  function updateSp500ValueLine() {
    const svg = document.getElementById('sp500-vl-svg');
    if (!svg || !spVl.px || !spVl.px.length) return;
    svg.innerHTML = '';

    document.getElementById('sp500-vl-5y').classList.toggle('active', sp500VlRange === '5y');
    document.getElementById('sp500-vl-10y').classList.toggle('active', sp500VlRange === '10y');
    document.getElementById('sp500-vl-all').classList.toggle('active', sp500VlRange === 'all');
    document.getElementById('sp500-vl-log').classList.toggle('active', sp500VlScale === 'log');
    document.getElementById('sp500-vl-lin').classList.toggle('active', sp500VlScale === 'linear');

    const parseMs = (iso) => Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z');
    const allPx = spVl.px.map(([d, v]) => ({ d, ms: parseMs(d), v })).filter(p => isFinite(p.ms) && p.v > 0);
    const allSteps = (spVl.steps || []).map(st => ({ ...st, ms: parseMs(st.d) })).filter(st => isFinite(st.ms) && st.fv > 0);
    const allTtmSteps = (spVl.ttm_steps || []).map(st => ({ ...st, ms: parseMs(st.d) })).filter(st => isFinite(st.ms) && st.fv > 0);
    const projPts = (spVl.proj || []).map(pt => ({ ...pt, ms: parseMs(pt.d) })).filter(pt => isFinite(pt.ms) && pt.fv > 0);
    if (!allPx.length) return;

    const lastPxPt = allPx[allPx.length - 1];
    const tNow = lastPxPt.ms;
    const yrMs = 365.25 * 86400000;
    let tMin = allPx[0].ms;
    if (sp500VlRange === '5y') tMin = Math.max(tMin, tNow - 5 * yrMs);
    else if (sp500VlRange === '10y') tMin = Math.max(tMin, tNow - 10 * yrMs);
    const tMax = projPts.length ? Math.max(tNow, projPts[projPts.length - 1].ms) : tNow;

    // Filter visible price & step series (keep 1 prior step at tMin boundary for clean left-edge interpolation)
    const pxVis = allPx.filter(p => p.ms >= tMin && p.ms <= tNow);
    const interpVal = (arr, key, t) => {
      const valid = arr.filter(s => s[key] > 0);
      if (!valid.length) return null;
      if (t <= valid[0].ms) return valid[0][key];
      if (t >= valid[valid.length - 1].ms) return valid[valid.length - 1][key];
      for (let i = 1; i < valid.length; i++) {
        if (valid[i].ms >= t) {
          const a = valid[i - 1], b = valid[i];
          const f = (t - a.ms) / Math.max(1, b.ms - a.ms);
          return a[key] + f * (b[key] - a[key]);
        }
      }
      return valid[valid.length - 1][key];
    };

    let stepVis = allSteps.filter(s => s.ms >= tMin && s.ms <= tNow);
    if (stepVis.length && stepVis[0].ms > tMin && allSteps.length && allSteps[0].ms < tMin) {
      const fvEdge = interpVal(allSteps, 'fv', tMin);
      const g0Edge = interpVal(allSteps, 'g0', tMin);
      stepVis = [{ d: new Date(tMin).toISOString().slice(0, 10), ms: tMin, fv: fvEdge, g0: g0Edge, pe: stepVis[0].pe, full: '' }, ...stepVis];
    }
    const lastStep = allSteps.length ? allSteps[allSteps.length - 1] : null;

    let ttmVis = allTtmSteps.filter(s => s.ms >= tMin && s.ms <= tNow);
    if (ttmVis.length && ttmVis[0].ms > tMin && allTtmSteps.length && allTtmSteps[0].ms < tMin) {
      const ttmEdge = interpVal(allTtmSteps, 'fv', tMin);
      ttmVis = [{ d: new Date(tMin).toISOString().slice(0, 10), ms: tMin, fv: ttmEdge, p: '' }, ...ttmVis];
    }
    const lastTtm = allTtmSteps.length ? allTtmSteps[allTtmSteps.length - 1] : null;
    const ttmStartMs = allTtmSteps.length ? allTtmSteps[0].ms : Infinity;

    const allVals = [];
    pxVis.forEach(p => allVals.push(p.v));
    stepVis.forEach(s => { if (s.fv > 0) allVals.push(s.fv); if (s.g0 > 0) allVals.push(s.g0); });
    ttmVis.forEach(s => { if (s.fv > 0) allVals.push(s.fv); });
    projPts.forEach(pt => {
      if (pt.fv > 0) allVals.push(pt.fv);
      if (pt.fv_ttm > 0) allVals.push(pt.fv_ttm);
      if (pt.g0 > 0) allVals.push(pt.g0);
    });
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);

    const rawW = (svg.parentElement && svg.parentElement.clientWidth) || svg.clientWidth || 880;
    const W = Math.max(300, Math.min(880, Math.round(rawW)));
    const isNarrow = W < 560;
    const H = isNarrow ? 236 : 286;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pad = { l: isNarrow ? 46 : 54, r: isNarrow ? 10 : 22, t: 46, b: 28 };
    const plotW = W - pad.l - pad.r;
    const plotH = H - pad.t - pad.b;
    const xOf = (ms) => pad.l + ((ms - tMin) / Math.max(1, tMax - tMin)) * plotW;

    const isLog = sp500VlScale === 'log' && rawMin > 0;
    let yMin, yMax, yTicks, yOf;
    if (isLog) {
      yMin = Math.max(1, rawMin * 0.90);
      yMax = rawMax * 1.10;
      yTicks = _vlNiceLogTicks(yMin, yMax);
      const lMin = Math.log(yMin), lMax = Math.log(Math.max(yMin * 1.05, yMax));
      yOf = (v) => pad.t + plotH - ((Math.log(Math.max(1, v)) - lMin) / (lMax - lMin)) * plotH;
    } else {
      const span = Math.max(1, rawMax - rawMin);
      yMin = Math.max(0, rawMin - span * 0.08);
      yMax = rawMax + span * 0.10;
      yTicks = _vlNiceLinearTicks(yMin, yMax, 5);
      yMin = Math.min(yMin, yTicks[0]);
      yMax = Math.max(yMax, yTicks[yTicks.length - 1]);
      yOf = (v) => pad.t + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;
    }

    const ns = (tag, attrs = {}) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };
    const toPath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const xNow = xOf(tNow);
    const xRight = W - pad.r;

    // +3Y Model shaded projection zone & header labels (strictly above pad.t so lines never overlap)
    if (projPts.length) {
      const zoneW = Math.max(0, xRight - xNow);
      svg.appendChild(ns('rect', {
        x: xNow.toFixed(1), y: pad.t, width: zoneW.toFixed(1), height: plotH,
        fill: 'rgba(56, 189, 248, 0.045)'
      }));
      svg.appendChild(ns('line', {
        x1: xNow.toFixed(1), y1: pad.t, x2: xNow.toFixed(1), y2: pad.t + plotH,
        stroke: 'rgba(148, 163, 184, 0.45)', 'stroke-width': '1', 'stroke-dasharray': '3 3'
      }));
      if (zoneW >= 150) {
        const tToday = ns('text', { x: (xNow + 4).toFixed(1), y: '15', fill: '#94a3b8', 'font-size': '11', 'font-weight': '600' });
        tToday.textContent = 'Today';
        svg.appendChild(tToday);

        const tMod = ns('text', { x: (xRight - 2).toFixed(1), y: '15', 'text-anchor': 'end', fill: '#7dd3fc', 'font-size': '11', 'font-weight': '600' });
        tMod.textContent = '+3Y model';
        svg.appendChild(tMod);
      } else {
        const tCombo = ns('text', { x: (xRight - 2).toFixed(1), y: '15', 'text-anchor': 'end', fill: '#7dd3fc', 'font-size': '11', 'font-weight': '600' });
        tCombo.textContent = 'Today → +3Y model';
        svg.appendChild(tCombo);
      }

      const rateBits = [];
      if (spVl.fv_cagr_3y_pct != null) rateBits.push(`Fair ${fmtSign(spVl.fv_cagr_3y_pct, 1)}%/yr`);
      if (spVl.g0_cagr_3y_pct != null) rateBits.push(`Earnings ${fmtSign(spVl.g0_cagr_3y_pct, 1)}%/yr`);
      if (rateBits.length) {
        const tRate = ns('text', { x: (xRight - 2).toFixed(1), y: '32', 'text-anchor': 'end', fill: '#cbd5e1', 'font-size': '11', opacity: '0.92' });
        tRate.textContent = rateBits.join(' - ');
        svg.appendChild(tRate);
      }
    }

    // Horizontal Y gridlines & labels
    yTicks.forEach((tv) => {
      const y = yOf(tv);
      if (y < pad.t - 2 || y > pad.t + plotH + 2) return;
      svg.appendChild(ns('line', { x1: pad.l, y1: y.toFixed(1), x2: xRight, y2: y.toFixed(1), stroke: '#26354a', 'stroke-width': '1', opacity: '0.65' }));
      const lbl = ns('text', { x: pad.l - 6, y: (y + 4).toFixed(1), 'text-anchor': 'end', 'font-size': '11.5', fill: '#94a3b8' });
      lbl.textContent = Math.round(tv).toLocaleString('en-US');
      svg.appendChild(lbl);
    });

    // Vertical X year ticks (adapt step to container width so labels never collide)
    const startYr = new Date(tMin).getUTCFullYear();
    const endYr = new Date(tMax).getUTCFullYear();
    const totalYrs = Math.max(1, endYr - startYr + 1);
    const maxXLabels = Math.max(4, Math.floor(plotW / 44));
    const yrStep = Math.max(sp500VlRange === 'all' ? 2 : 1, Math.ceil(totalYrs / maxXLabels));
    let lastTickX = -999;
    for (let yr = startYr; yr <= endYr; yr++) {
      const ms = Date.UTC(yr, 0, 1);
      if (ms < tMin || ms > tMax) continue;
      if (yrStep > 1 && ((yr - startYr) % yrStep !== 0) && yr !== endYr) continue;
      const x = xOf(ms);
      const isFut = ms > tNow;
      svg.appendChild(ns('line', { x1: x.toFixed(1), y1: pad.t, x2: x.toFixed(1), y2: pad.t + plotH, stroke: '#26354a', 'stroke-width': '1', opacity: '0.35' }));
      if (x - lastTickX < 34 && yr !== endYr) continue;
      if (yr === endYr && x - lastTickX < 28) continue;
      lastTickX = x;
      const xl = ns('text', { x: Math.min(xRight - 10, Math.max(pad.l + 10, x)).toFixed(1), y: H - 8, 'text-anchor': 'middle', 'font-size': '11.5', fill: isFut ? '#7dd3fc' : '#94a3b8' });
      const yrTxt = (sp500VlRange === 'all' || isNarrow) ? `'${String(yr).slice(2)}` : String(yr);
      xl.textContent = isFut ? `${yrTxt}E` : yrTxt;
      svg.appendChild(xl);
    }

    // Historical 0g-to-Fair-Value shaded band
    const bandSteps = stepVis.filter(s => s.fv > 0 && s.g0 > 0);
    if (bandSteps.length >= 2) {
      const topE = bandSteps.map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.ms).toFixed(1)} ${yOf(s.fv).toFixed(1)}`).join(' ');
      const botE = bandSteps.slice().reverse().map(s => `L ${xOf(s.ms).toFixed(1)} ${yOf(s.g0).toFixed(1)}`).join(' ');
      svg.appendChild(ns('path', { d: `${topE} ${botE} Z`, fill: 'rgba(56, 189, 248, 0.11)' }));
    }

    // Projected shaded band, reference line, & dotted curves
    const projCoords = projPts.map(pt => ({
      x: xOf(pt.ms),
      yFv: yOf(pt.fv),
      yFvTtm: pt.fv_ttm > 0 ? yOf(pt.fv_ttm) : null,
      yG0: pt.g0 > 0 ? yOf(pt.g0) : null,
      pt
    }));
    if (projCoords.length && lastStep) {
      const pNodes = [{ x: xNow, yFv: yOf(lastStep.fv), yG0: lastStep.g0 > 0 ? yOf(lastStep.g0) : null }, ...projCoords].filter(n => n.yG0 !== null);
      if (pNodes.length >= 2) {
        const ptTop = pNodes.map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.yFv.toFixed(1)}`).join(' ');
        const ptBot = pNodes.slice().reverse().map(n => `L ${n.x.toFixed(1)} ${n.yG0.toFixed(1)}`).join(' ');
        svg.appendChild(ns('path', { d: `${ptTop} ${ptBot} Z`, fill: 'rgba(56, 189, 248, 0.06)' }));
      }
      // Today's S&P 500 level horizontal reference across +3Y zone
      const yLastPx = yOf(lastPxPt.v);
      svg.appendChild(ns('line', {
        x1: xNow.toFixed(1), y1: yLastPx.toFixed(1), x2: xRight.toFixed(1), y2: yLastPx.toFixed(1),
        stroke: 'rgba(248, 250, 252, 0.45)', 'stroke-width': '1.2', 'stroke-dasharray': '4 4'
      }));

      const pFvChain = [{ x: xNow, y: yOf(lastStep.fv) }, ...projCoords.map(c => ({ x: c.x, y: c.yFv }))];
      svg.appendChild(ns('path', { d: toPath(pFvChain), fill: 'none', stroke: 'rgba(56, 189, 248, 0.85)', 'stroke-width': '2', 'stroke-dasharray': '4 3', 'stroke-linejoin': 'round' }));

      if (lastTtm && lastTtm.fv > 0) {
        const pTtmChain = [{ x: xNow, y: yOf(lastTtm.fv) }, ...projCoords.filter(c => c.yFvTtm !== null).map(c => ({ x: c.x, y: c.yFvTtm }))];
        if (pTtmChain.length >= 2) {
          svg.appendChild(ns('path', { d: toPath(pTtmChain), fill: 'none', stroke: 'rgba(148, 163, 184, 0.85)', 'stroke-width': '2.1', 'stroke-dasharray': '1.6 4.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
        }
      }

      const pG0Chain = lastStep.g0 > 0 ? [{ x: xNow, y: yOf(lastStep.g0) }, ...projCoords.filter(c => c.yG0 !== null).map(c => ({ x: c.x, y: c.yG0 }))] : [];
      if (pG0Chain.length >= 2) {
        svg.appendChild(ns('path', { d: toPath(pG0Chain), fill: 'none', stroke: 'rgba(16, 185, 129, 0.80)', 'stroke-width': '1.8', 'stroke-dasharray': '2 3', 'stroke-linejoin': 'round' }));
      }
    }

    // Historical 0g Floor (dashed emerald), Fair Value (solid cyan), & Intra-Year TTM Fair Value (dotted grey)
    const g0Coords = stepVis.filter(s => s.g0 > 0).map(s => ({ x: xOf(s.ms), y: yOf(s.g0) }));
    if (g0Coords.length >= 2) {
      svg.appendChild(ns('path', { d: toPath(g0Coords), fill: 'none', stroke: '#10b981', 'stroke-width': '2', 'stroke-dasharray': '6 3', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }
    const fvCoords = stepVis.filter(s => s.fv > 0).map(s => ({ x: xOf(s.ms), y: yOf(s.fv) }));
    if (fvCoords.length >= 2) {
      svg.appendChild(ns('path', { d: toPath(fvCoords), fill: 'none', stroke: '#38bdf8', 'stroke-width': '2.3', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }
    const ttmCoords = ttmVis.filter(s => s.fv > 0).map(s => ({ x: xOf(s.ms), y: yOf(s.fv) }));
    if (ttmCoords.length >= 2) {
      svg.appendChild(ns('path', { d: toPath(ttmCoords), fill: 'none', stroke: '#94a3b8', 'stroke-width': '2.3', 'stroke-dasharray': '1.6 4.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }

    // Historical S&P 500 Level (solid white/slate-50)
    const pxCoords = pxVis.map(p => ({ x: xOf(p.ms), y: yOf(p.v), p }));
    if (pxCoords.length >= 2) {
      svg.appendChild(ns('path', { d: toPath(pxCoords), fill: 'none', stroke: '#f8fafc', 'stroke-width': '2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }

    // Projected milestone dots (+1Y, +2Y, +3Y) & Today terminal dots
    projCoords.forEach((pc, i) => {
      const rD = i === projCoords.length - 1 ? 3.4 : 2.5;
      svg.appendChild(ns('circle', { cx: pc.x.toFixed(1), cy: pc.yFv.toFixed(1), r: rD, fill: '#0f172a', stroke: '#38bdf8', 'stroke-width': '1.6' }));
      if (pc.yFvTtm !== null) {
        svg.appendChild(ns('circle', { cx: pc.x.toFixed(1), cy: pc.yFvTtm.toFixed(1), r: rD, fill: '#0f172a', stroke: '#94a3b8', 'stroke-width': '1.6' }));
      }
      if (pc.yG0 !== null) {
        svg.appendChild(ns('circle', { cx: pc.x.toFixed(1), cy: pc.yG0.toFixed(1), r: rD, fill: '#0f172a', stroke: '#10b981', 'stroke-width': '1.6' }));
      }
    });
    if (lastStep) {
      svg.appendChild(ns('circle', { cx: xNow.toFixed(1), cy: yOf(lastStep.fv).toFixed(1), r: 3.2, fill: '#38bdf8' }));
      if (lastStep.g0 > 0) svg.appendChild(ns('circle', { cx: xNow.toFixed(1), cy: yOf(lastStep.g0).toFixed(1), r: 3.2, fill: '#10b981' }));
    }
    if (lastTtm && lastTtm.fv > 0) {
      svg.appendChild(ns('circle', { cx: xNow.toFixed(1), cy: yOf(lastTtm.fv).toFixed(1), r: 3.2, fill: '#94a3b8' }));
    }
    svg.appendChild(ns('circle', { cx: xNow.toFixed(1), cy: yOf(lastPxPt.v).toFixed(1), r: 4, fill: '#f8fafc', stroke: '#0f172a', 'stroke-width': '1.5' }));

    // Persistent hover crosshair & dots (updated in-place without rebuilding DOM)
    const xHair = ns('line', { id: 'sp500-vl-xhair', x1: 0, y1: pad.t, x2: 0, y2: pad.t + plotH, stroke: 'rgba(148,163,184,0.6)', 'stroke-width': '1', 'stroke-dasharray': '3 3', style: 'display:none;' });
    const dotPx = ns('circle', { id: 'sp500-vl-dpx', r: 4.2, fill: '#f8fafc', stroke: '#0f172a', 'stroke-width': '1.5', style: 'display:none;' });
    const dotFv = ns('circle', { id: 'sp500-vl-dfv', r: 4.2, fill: '#38bdf8', stroke: '#0f172a', 'stroke-width': '1.5', style: 'display:none;' });
    const dotTtm = ns('circle', { id: 'sp500-vl-dttm', r: 4.2, fill: '#94a3b8', stroke: '#0f172a', 'stroke-width': '1.5', style: 'display:none;' });
    const dotG0 = ns('circle', { id: 'sp500-vl-dg0', r: 4.2, fill: '#10b981', stroke: '#0f172a', 'stroke-width': '1.5', style: 'display:none;' });
    svg.appendChild(xHair);
    svg.appendChild(dotPx);
    svg.appendChild(dotFv);
    svg.appendChild(dotTtm);
    svg.appendChild(dotG0);

    const setReadout = (info) => {
      document.getElementById('sp500-vl-rd-d').textContent = info.period;
      document.getElementById('sp500-vl-rd-px-lbl').textContent = info.pxLbl;
      document.getElementById('sp500-vl-rd-px').textContent = info.pxTxt;
      document.getElementById('sp500-vl-rd-fv-lbl').textContent = info.fvLbl;
      const fvEl = document.getElementById('sp500-vl-rd-fv');
      fvEl.textContent = info.fvTxt;
      if (info.fvTtmTxt) {
        const ttmSpan = document.createElement('span');
        ttmSpan.style.color = 'var(--text-muted)';
        ttmSpan.style.fontWeight = '600';
        ttmSpan.textContent = info.fvTtmTxt;
        fvEl.appendChild(ttmSpan);
      }
      document.getElementById('sp500-vl-rd-g0-lbl').textContent = info.g0Lbl;
      document.getElementById('sp500-vl-rd-g0').textContent = info.g0Txt;
      document.getElementById('sp500-vl-rd-c5-lbl').textContent = info.c5Lbl;
      document.getElementById('sp500-vl-rd-c5').textContent = info.c5Txt;
    };

    const showTodayReadout = () => {
      xHair.style.display = 'none';
      dotPx.style.display = 'none';
      dotFv.style.display = 'none';
      dotTtm.style.display = 'none';
      dotG0.style.display = 'none';
      const ttmBit = fvTtmLvl > 0 ? ` (TTM ${fmtInt(fvTtmLvl)})` : '';
      setReadout({
        period: `Today (${idx.price_as_of || '—'})`,
        pxLbl: 'S&P 500 level',
        pxTxt: fmtInt(curLvl),
        fvLbl: 'Fair value (vs fair)',
        fvTxt: `${fmtInt(fvLvl)} (${fmtSign(idx.vs_fv_pct, 1)}%)`,
        fvTtmTxt: ttmBit,
        g0Lbl: '0g floor (vs 0g)',
        g0Txt: `${fmtInt(g0Lvl)} (${fmtSign(idx.vs_0g_pct, 1)}%)`,
        c5Lbl: 'Aggregate P/E',
        c5Txt: idx.agg_oe_pe != null ? `${idx.agg_oe_pe.toFixed(1)}×` : '—'
      });
    };
    showTodayReadout();

    // Invisible hover overlay
    const hitRect = ns('rect', {
      id: 'sp500-vl-hit', x: pad.l, y: pad.t, width: plotW, height: plotH,
      fill: 'transparent', style: 'cursor:crosshair;'
    });
    const handleScrub = (clientX) => {
      const rect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { left: 0, width: W };
      const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
      const clampedX = Math.max(pad.l, Math.min(xRight, relX));
      const tHover = tMin + ((clampedX - pad.l) / Math.max(1, plotW)) * (tMax - tMin);

      if (projCoords.length && tHover > tNow) {
        // Snap to nearest +1Y/+2Y/+3Y projection milestone
        let best = projCoords[0], bestD = Math.abs(projCoords[0].pt.ms - tHover);
        for (const pc of projCoords) {
          const d = Math.abs(pc.pt.ms - tHover);
          if (d < bestD) { best = pc; bestD = d; }
        }
        xHair.setAttribute('x1', best.x.toFixed(1));
        xHair.setAttribute('x2', best.x.toFixed(1));
        xHair.style.display = '';
        dotPx.style.display = 'none';
        dotFv.setAttribute('cx', best.x.toFixed(1));
        dotFv.setAttribute('cy', best.yFv.toFixed(1));
        dotFv.style.display = '';
        if (best.yFvTtm !== null) {
          dotTtm.setAttribute('cx', best.x.toFixed(1));
          dotTtm.setAttribute('cy', best.yFvTtm.toFixed(1));
          dotTtm.style.display = '';
        } else {
          dotTtm.style.display = 'none';
        }
        if (best.yG0 !== null) {
          dotG0.setAttribute('cx', best.x.toFixed(1));
          dotG0.setAttribute('cy', best.yG0.toFixed(1));
          dotG0.style.display = '';
        } else {
          dotG0.style.display = 'none';
        }
        const pt = best.pt;
        const vsCur = curLvl > 0 ? ((pt.fv / curLvl) - 1) * 100 : null;
        const projTtmBit = pt.fv_ttm > 0 ? ` (TTM ${fmtInt(pt.fv_ttm)})` : '';
        setReadout({
          period: `${pt.p} model (${pt.d.slice(0, 7)})`,
          pxLbl: "Today's level",
          pxTxt: fmtInt(curLvl),
          fvLbl: 'Projected fair value (vs today)',
          fvTxt: `${fmtInt(pt.fv)} (${fmtSign(vsCur, 1)}%)`,
          fvTtmTxt: projTtmBit,
          g0Lbl: 'Projected 0g floor',
          g0Txt: pt.g0 ? fmtInt(pt.g0) : '—',
          c5Lbl: 'Cumulative FCF (+fair)',
          c5Txt: `+${fmtInt(pt.cum_fcf)} (${fmtInt(pt.fv + (pt.cum_fcf || 0))})`
        });
      } else {
        // Snap to nearest historical price point
        let best = pxCoords[0], bestD = Math.abs(pxCoords[0].p.ms - tHover);
        for (const pc of pxCoords) {
          const d = Math.abs(pc.p.ms - tHover);
          if (d < bestD) { best = pc; bestD = d; }
        }
        const fvV = interpVal(allSteps, 'fv', best.p.ms);
        const ttmV = (allTtmSteps.length >= 2 && best.p.ms > ttmStartMs) ? interpVal(allTtmSteps, 'fv', best.p.ms) : null;
        const g0V = interpVal(allSteps, 'g0', best.p.ms);
        // Nearest step for OE P/E
        let nearSt = allSteps[0], nearD = Infinity;
        for (const st of allSteps) {
          const d = Math.abs(st.ms - best.p.ms);
          if (d < nearD) { nearSt = st; nearD = d; }
        }
        xHair.setAttribute('x1', best.x.toFixed(1));
        xHair.setAttribute('x2', best.x.toFixed(1));
        xHair.style.display = '';
        dotPx.setAttribute('cx', best.x.toFixed(1));
        dotPx.setAttribute('cy', best.y.toFixed(1));
        dotPx.style.display = '';
        if (fvV > 0) {
          dotFv.setAttribute('cx', best.x.toFixed(1));
          dotFv.setAttribute('cy', yOf(fvV).toFixed(1));
          dotFv.style.display = '';
        } else {
          dotFv.style.display = 'none';
        }
        if (ttmV > 0) {
          dotTtm.setAttribute('cx', best.x.toFixed(1));
          dotTtm.setAttribute('cy', yOf(ttmV).toFixed(1));
          dotTtm.style.display = '';
        } else {
          dotTtm.style.display = 'none';
        }
        if (g0V > 0) {
          dotG0.setAttribute('cx', best.x.toFixed(1));
          dotG0.setAttribute('cy', yOf(g0V).toFixed(1));
          dotG0.style.display = '';
        } else {
          dotG0.style.display = 'none';
        }
        const vsFv = fvV > 0 ? ((best.p.v / fvV) - 1) * 100 : null;
        const vsG0 = g0V > 0 ? ((best.p.v / g0V) - 1) * 100 : null;
        const histTtmBit = ttmV > 0 ? ` (TTM ${fmtInt(ttmV)})` : '';
        setReadout({
          period: best.p.d.slice(0, 7),
          pxLbl: 'S&P 500 level',
          pxTxt: fmtInt(best.p.v),
          fvLbl: 'Fair value (vs fair)',
          fvTxt: fvV > 0 ? `${fmtInt(fvV)} (${fmtSign(vsFv, 1)}%)` : '—',
          fvTtmTxt: fvV > 0 ? histTtmBit : '',
          g0Lbl: '0g floor (vs 0g)',
          g0Txt: g0V > 0 ? `${fmtInt(g0V)} (${fmtSign(vsG0, 1)}%)` : '—',
          c5Lbl: 'Aggregate P/E (FY)',
          c5Txt: nearSt && nearSt.pe != null ? `${nearSt.pe.toFixed(1)}×` : '—'
        });
      }
    };
    hitRect.addEventListener('mousemove', (ev) => handleScrub(ev.clientX));
    hitRect.addEventListener('click', (ev) => handleScrub(ev.clientX));
    hitRect.addEventListener('touchstart', (ev) => {
      if (ev.touches && ev.touches[0]) handleScrub(ev.touches[0].clientX);
    }, { passive: true });
    hitRect.addEventListener('touchmove', (ev) => {
      if (ev.touches && ev.touches[0]) handleScrub(ev.touches[0].clientX);
    }, { passive: true });
    hitRect.addEventListener('mouseleave', showTodayReadout);
    svg.appendChild(hitRect);
  }

  document.getElementById('sp500-vl-5y').addEventListener('click', () => { sp500VlRange = '5y'; updateSp500ValueLine(); });
  document.getElementById('sp500-vl-10y').addEventListener('click', () => { sp500VlRange = '10y'; updateSp500ValueLine(); });
  document.getElementById('sp500-vl-all').addEventListener('click', () => { sp500VlRange = 'all'; updateSp500ValueLine(); });
  document.getElementById('sp500-vl-log').addEventListener('click', () => { sp500VlScale = 'log'; updateSp500ValueLine(); });
  document.getElementById('sp500-vl-lin').addEventListener('click', () => { sp500VlScale = 'linear'; updateSp500ValueLine(); });
  updateSp500ValueLine();

  // Wire Section 4 (Historical Implied Discount Rate & Spread)
  const hist = ov.history || [];
  sp500HistIdx = hist.length ? hist.length - 1 : null;

  function updateHistory() {
    const svg = document.getElementById('sp500-hist-svg');
    if (!svg || !hist.length) return;
    svg.innerHTML = '';

    const isSpread = sp500HistMode === 'spread';
    document.getElementById('sp500-btn-rates').classList.toggle('active', !isSpread);
    document.getElementById('sp500-btn-spread').classList.toggle('active', isSpread);
    document.getElementById('sp500-hist-sub').innerHTML = isSpread
      ? `Implied equity spread (<strong>implied discount rate &minus; 10Y Treasury</strong>) vs 21-year median (${hStats.median_spread_pct != null ? '+' + hStats.median_spread_pct.toFixed(2) + '%' : '—'})`
      : `Discount rate that sets S&amp;P 500 DCF fair value equal to market cap (with financials +1.75% higher)`;

    const btnDam = document.getElementById('sp500-btn-dam');
    btnDam.className = sp500ShowDam ? 'sp500-toggle-btn active-violet' : 'sp500-toggle-btn';
    if (!sp500ShowDam) {
      btnDam.style.border = '1px solid var(--border)';
      btnDam.style.background = 'var(--bg-base)';
    } else {
      btnDam.style.border = '';
      btnDam.style.background = '';
    }

    const leg = document.getElementById('sp500-hist-legend');
    if (isSpread) {
      leg.innerHTML = `
        <span class="sp500-legend-item"><span style="width:14px; height:2px; background:#38bdf8; display:inline-block;"></span>Equity spread (exact)</span>
        <span class="sp500-legend-item"><span style="width:14px; height:0; border-top:2px dashed #38bdf8; display:inline-block;"></span>2006 to 2013 est.</span>
        <span class="sp500-legend-item"><span style="width:14px; height:0; border-top:1.5px dashed #10b981; display:inline-block;"></span>21Y median (${hStats.median_spread_pct != null ? '+' + hStats.median_spread_pct.toFixed(1) + '%' : '—'})</span>
        ${sp500ShowDam ? '<span class="sp500-legend-item"><span style="width:14px; height:2px; background:#a855f7; display:inline-block;"></span>Damodaran risk premium</span>' : ''}
      `;
    } else {
      leg.innerHTML = `
        <span class="sp500-legend-item"><span style="width:14px; height:2px; background:#3b82f6; display:inline-block;"></span>Implied discount rate (exact)</span>
        <span class="sp500-legend-item"><span style="width:14px; height:0; border-top:2px dashed #3b82f6; display:inline-block;"></span>2006 to 2013 est.</span>
        <span class="sp500-legend-item"><span style="width:14px; height:2px; background:#f59e0b; display:inline-block;"></span>10Y Treasury</span>
        <span class="sp500-legend-item"><span style="width:14px; height:0; border-top:1.5px dashed #10b981; display:inline-block;"></span>${idx.hurdle_op_pct.toFixed(1)}% hurdle</span>
        ${sp500ShowDam ? '<span class="sp500-legend-item"><span style="width:14px; height:2px; background:#a855f7; display:inline-block;"></span>Damodaran discount rate</span>' : ''}
      `;
    }

    const rawW = (svg.parentElement && svg.parentElement.clientWidth) || svg.clientWidth || 880;
    const W = Math.max(300, Math.min(880, Math.round(rawW)));
    const isNarrow = W < 560;
    const H = isNarrow ? 230 : 262;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pad = { l: isNarrow ? 40 : 46, r: isNarrow ? 16 : 76, t: 24, b: 28 };
    const plotW = W - pad.l - pad.r;
    const plotH = H - pad.t - pad.b;
    const xOf = (i) => hist.length > 1 ? pad.l + (i / (hist.length - 1)) * plotW : pad.l + plotW / 2;
    svg._histMeta = { padL: pad.l, plotW, W, len: hist.length };
    if (!svg.dataset.histTouchBound) {
      svg.dataset.histTouchBound = '1';
      const scrubHistTouch = (ev) => {
        if (!ev.touches || !ev.touches[0] || !svg._histMeta) return;
        const m = svg._histMeta;
        const rect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { left: 0, width: m.W };
        const relX = ((ev.touches[0].clientX - rect.left) / Math.max(1, rect.width)) * m.W;
        const idxHit = m.len > 1
          ? Math.max(0, Math.min(m.len - 1, Math.round(((relX - m.padL) / Math.max(1, m.plotW)) * (m.len - 1))))
          : 0;
        if (idxHit !== sp500HistIdx) {
          sp500HistIdx = idxHit;
          updateHistory();
        }
      };
      svg.addEventListener('touchstart', scrubHistTouch, { passive: true });
      svg.addEventListener('touchmove', scrubHistTouch, { passive: true });
    }
    const ns = (tag, attrs = {}) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };

    // Subtle regime dividers & headers (when 2006..2026 series present)
    const findIdx = (yr2) => hist.findIndex(d => d.yr === yr2 && !d.live);
    const i08 = findIdx('08'), i14 = findIdx('14'), i22 = findIdx('22');
    const regimes = [];
    if (i08 > 0 && i14 > i08 && i22 > i14) {
      [i08 - 0.5, i14 - 0.5, i22 - 0.5].forEach((b) => {
        const bx = pad.l + (b / (hist.length - 1)) * plotW;
        svg.appendChild(ns('line', {
          x1: bx, y1: pad.t, x2: bx, y2: H - pad.b,
          stroke: '#26354a', 'stroke-width': '1', 'stroke-dasharray': '2 4', opacity: '0.85'
        }));
      });
      regimes.push(
        { label: isNarrow ? 'Pre-08' : 'Pre-2008', mid: (i08 - 1) / 2 },
        { label: isNarrow ? '08–13' : '2008 to 2013', mid: (i08 + i14 - 1) / 2 },
        { label: isNarrow ? '14–21' : 'Low-rate era', mid: (i14 + i22 - 1) / 2 },
        { label: isNarrow ? '22+' : 'Higher rates', mid: (i22 + hist.length - 1) / 2 }
      );
      regimes.forEach((rg) => {
        const rx = pad.l + (rg.mid / (hist.length - 1)) * plotW;
        const rt = ns('text', {
          x: rx, y: 14, 'text-anchor': 'middle', 'font-size': '11', fill: '#64748b', 'font-weight': '600'
        });
        rt.textContent = rg.label;
        svg.appendChild(rt);
      });
    }

    const firstExact = hist.findIndex(d => !d.est);
    const startEx = firstExact >= 0 ? firstExact : 0;
    const cur = hist[sp500HistIdx];
    const ax = xOf(sp500HistIdx);
    const spd = (cur.r != null && cur.ust != null) ? (cur.r - cur.ust) : null;
    const histStep = isNarrow ? Math.max(4, Math.ceil(hist.length / Math.max(4, Math.floor(plotW / 44)))) : 2;

    if (isSpread) {
      const sVals = hist.map(d => (d.r != null && d.ust != null) ? (d.r - d.ust) : null);
      const dErps = hist.map(d => (d.dam != null && d.ust != null) ? (d.dam - d.ust) : null);
      const maxS = Math.max(8.5, ...sVals.filter(v => v != null), ...(sp500ShowDam ? dErps.filter(v => v != null) : [])) + 0.6;
      const yMin = 0, yMax = Math.ceil(maxS);
      const yOf = (v) => pad.t + plotH * (1 - (v - yMin) / (yMax - yMin));

      const defs = ns('defs');
      const grad = ns('linearGradient', { id: 'sp500SpreadArea', x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.appendChild(ns('stop', { offset: '0%', 'stop-color': '#38bdf8', 'stop-opacity': '0.28' }));
      grad.appendChild(ns('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0.02' }));
      defs.appendChild(grad);
      svg.appendChild(defs);

      for (let yv = 0; yv <= yMax; yv += 2) {
        const y = yOf(yv);
        svg.appendChild(ns('line', { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: '#26354a', 'stroke-width': '1', opacity: '0.65' }));
        const lbl = ns('text', { x: pad.l - 6, y: y + 4, 'text-anchor': 'end', 'font-size': '11.5', fill: '#94a3b8' });
        lbl.textContent = `+${yv}%`;
        svg.appendChild(lbl);
      }

      if (hStats.median_spread_pct != null) {
        const my = yOf(hStats.median_spread_pct);
        svg.appendChild(ns('line', {
          x1: pad.l, y1: my, x2: W - pad.r, y2: my,
          stroke: '#10b981', 'stroke-width': '1.4', 'stroke-dasharray': '6 4', opacity: '0.85'
        }));
      }

      // Shaded spread area down to 0
      const valid = sVals.map((v, i) => ({ v, i })).filter(x => x.v != null);
      if (valid.length >= 2) {
        const topPts = valid.map(x => `${xOf(x.i)},${yOf(x.v)}`).join(' ');
        const poly = `${topPts} ${xOf(valid[valid.length - 1].i)},${yOf(0)} ${xOf(valid[0].i)},${yOf(0)}`;
        svg.appendChild(ns('polygon', { points: poly, fill: 'url(#sp500SpreadArea)' }));
      }

      if (firstExact > 0) {
        const estPts = hist.slice(0, firstExact + 1).map((d, i) => sVals[i] != null ? `${xOf(i)},${yOf(sVals[i])}` : null).filter(Boolean).join(' ');
        svg.appendChild(ns('polyline', { points: estPts, fill: 'none', stroke: '#38bdf8', 'stroke-width': '2.3', 'stroke-dasharray': '5 4', 'stroke-linejoin': 'round' }));
      }
      const exPts = hist.slice(startEx).map((d, i) => sVals[i + startEx] != null ? `${xOf(i + startEx)},${yOf(sVals[i + startEx])}` : null).filter(Boolean).join(' ');
      svg.appendChild(ns('polyline', { points: exPts, fill: 'none', stroke: '#38bdf8', 'stroke-width': '2.6', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));

      if (sp500ShowDam) {
        const damPts = dErps.map((v, i) => v != null ? `${xOf(i)},${yOf(v)}` : null).filter(Boolean).join(' ');
        if (damPts) svg.appendChild(ns('polyline', { points: damPts, fill: 'none', stroke: '#a855f7', 'stroke-width': '2.1', 'stroke-linejoin': 'round', opacity: '0.92' }));
      }

      svg.appendChild(ns('line', { x1: ax, y1: pad.t, x2: ax, y2: H - pad.b, stroke: '#94a3b8', 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0.45' }));
      if (spd != null) {
        const sCol = spd < 2.0 ? '#f43f5e' : '#38bdf8';
        const rawPillX = (sp500HistIdx === hist.length - 1 && !isNarrow) ? ax + 10 : (ax + 66 > W - 4 ? ax - 66 : ax + 10);
        const pillX = Math.max(pad.l + 2, Math.min(W - 58, rawPillX));
        const py = Math.max(pad.t + 12, Math.min(H - pad.b - 14, yOf(spd) - 18));
        svg.appendChild(ns('rect', { x: pillX, y: py - 11, width: 56, height: 22, rx: 6, fill: '#111827', stroke: sCol, 'stroke-width': '1.2' }));
        const pTxt = ns('text', { x: pillX + 28, y: py + 4, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', fill: sCol });
        pTxt.textContent = `+${spd.toFixed(1)}%`;
        svg.appendChild(pTxt);
      }

      const stepW = hist.length > 1 ? plotW / (hist.length - 1) : plotW;
      let lastHistX = -999;
      hist.forEach((d, i) => {
        const x = xOf(i);
        const isAct = i === sp500HistIdx;
        if (sVals[i] != null) {
          const dCol = sVals[i] < 2.0 ? '#f43f5e' : '#38bdf8';
          svg.appendChild(ns('circle', { cx: x, cy: yOf(sVals[i]), r: isAct ? '5.4' : '3.1', fill: d.est ? '#111827' : dCol, stroke: dCol, 'stroke-width': '1.8' }));
        }
        if (sp500ShowDam && dErps[i] != null) {
          svg.appendChild(ns('circle', { cx: x, cy: yOf(dErps[i]), r: isAct ? '4.8' : '2.8', fill: '#a855f7', stroke: '#111827', 'stroke-width': '1.2' }));
        }
        if ((i % histStep === 0 || i === hist.length - 1 || (isAct && !isNarrow)) && (x - lastHistX >= (isNarrow ? 34 : 22) || i === hist.length - 1)) {
          if (!(i === hist.length - 1 && x - lastHistX < 28)) {
            lastHistX = x;
            const xl = ns('text', { x: Math.min(W - pad.r - 8, Math.max(pad.l + 10, x)), y: H - 8, 'text-anchor': 'middle', 'font-size': '11.5', 'font-weight': isAct ? '700' : '400', fill: isAct ? '#f1f5f9' : '#94a3b8' });
            xl.textContent = d.live ? d.full.replace('20', "'") : `'${d.yr}`;
            svg.appendChild(xl);
          }
        }
        const hit = ns('rect', { x: x - stepW / 2, y: pad.t, width: stepW, height: plotH + pad.b, fill: 'transparent', style: 'cursor:pointer;' });
        hit.addEventListener('mouseenter', () => { sp500HistIdx = i; updateHistory(); });
        hit.addEventListener('click', () => { sp500HistIdx = i; updateHistory(); });
        svg.appendChild(hit);
      });
    } else {
      const maxVal = Math.max(10.5, ...hist.map(d => Math.max(d.r || 0, d.ust || 0, sp500ShowDam ? (d.dam || 0) : 0))) + 0.8;
      const yMin = 0, yMax = Math.ceil(maxVal);
      const yOf = (v) => pad.t + plotH * (1 - (v - yMin) / (yMax - yMin));

      const defs = ns('defs');
      const grad = ns('linearGradient', { id: 'sp500SpdGrad', x1: '0', y1: '0', x2: '1', y2: '0' });
      grad.appendChild(ns('stop', { offset: '0%', 'stop-color': '#f59e0b', 'stop-opacity': '0.14' }));
      grad.appendChild(ns('stop', { offset: '18%', 'stop-color': '#10b981', 'stop-opacity': '0.20' }));
      grad.appendChild(ns('stop', { offset: '55%', 'stop-color': '#3b82f6', 'stop-opacity': '0.16' }));
      grad.appendChild(ns('stop', { offset: '85%', 'stop-color': '#f59e0b', 'stop-opacity': '0.18' }));
      grad.appendChild(ns('stop', { offset: '100%', 'stop-color': '#f43f5e', 'stop-opacity': '0.28' }));
      defs.appendChild(grad);
      svg.appendChild(defs);

      for (let yv = 0; yv <= yMax; yv += 2) {
        const y = yOf(yv);
        svg.appendChild(ns('line', {
          x1: pad.l, y1: y, x2: W - pad.r, y2: y,
          stroke: '#26354a',
          'stroke-width': '1',
          opacity: '0.65'
        }));
        const lbl = ns('text', { x: pad.l - 6, y: y + 4, 'text-anchor': 'end', 'font-size': '11.5', fill: '#94a3b8' });
        lbl.textContent = `${yv}%`;
        svg.appendChild(lbl);
      }

      if (idx.hurdle_op_pct != null) {
        const yH = yOf(idx.hurdle_op_pct);
        svg.appendChild(ns('line', {
          x1: pad.l, y1: yH, x2: W - pad.r, y2: yH,
          stroke: '#10b981',
          'stroke-width': '1.5',
          'stroke-dasharray': '6 4',
          opacity: '0.88'
        }));
        const hLbl = ns('text', {
          x: W - pad.r - 4, y: yH - 5,
          'text-anchor': 'end', 'font-size': '11', 'font-weight': '700', fill: '#10b981'
        });
        hLbl.textContent = `${idx.hurdle_op_pct.toFixed(1)}% hurdle`;
        svg.appendChild(hLbl);
      }

      const validSpd = hist.map((d, i) => ({ d, i })).filter(x => x.d.r != null && x.d.ust != null);
      if (validSpd.length >= 2) {
        const topPts = validSpd.map(x => `${xOf(x.i)},${yOf(x.d.r)}`).join(' ');
        const botPts = [...validSpd].reverse().map(x => `${xOf(x.i)},${yOf(x.d.ust)}`).join(' ');
        svg.appendChild(ns('polygon', { points: `${topPts} ${botPts}`, fill: 'url(#sp500SpdGrad)' }));
      }

      if (firstExact > 0) {
        const estPts = hist.slice(0, firstExact + 1).map((d, i) => `${xOf(i)},${yOf(d.r)}`).join(' ');
        svg.appendChild(ns('polyline', { points: estPts, fill: 'none', stroke: '#3b82f6', 'stroke-width': '2.3', 'stroke-dasharray': '5 4', 'stroke-linejoin': 'round' }));
      }
      const exPts = hist.slice(startEx).map((d, i) => `${xOf(i + startEx)},${yOf(d.r)}`).join(' ');
      svg.appendChild(ns('polyline', { points: exPts, fill: 'none', stroke: '#3b82f6', 'stroke-width': '2.6', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));

      const ustPts = hist.map((d, i) => d.ust != null ? `${xOf(i)},${yOf(d.ust)}` : null).filter(Boolean).join(' ');
      svg.appendChild(ns('polyline', { points: ustPts, fill: 'none', stroke: '#f59e0b', 'stroke-width': '2.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));

      if (sp500ShowDam) {
        const damPts = hist.map((d, i) => d.dam != null ? `${xOf(i)},${yOf(d.dam)}` : null).filter(Boolean).join(' ');
        if (damPts) svg.appendChild(ns('polyline', { points: damPts, fill: 'none', stroke: '#a855f7', 'stroke-width': '2.1', 'stroke-linejoin': 'round', opacity: '0.92' }));
      }

      svg.appendChild(ns('line', { x1: ax, y1: pad.t, x2: ax, y2: H - pad.b, stroke: '#94a3b8', 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0.45' }));
      if (spd != null) {
        const sCol = spd < 2.0 ? '#f43f5e' : '#3b82f6';
        svg.appendChild(ns('line', { x1: ax, y1: yOf(cur.r), x2: ax, y2: yOf(cur.ust), stroke: sCol, 'stroke-width': '2.6' }));
        const midY = (yOf(cur.r) + yOf(cur.ust)) / 2;
        const rawPillX = (sp500HistIdx === hist.length - 1 && !isNarrow) ? ax + 10 : (ax + 66 > W - 4 ? ax - 66 : ax + 10);
        const pillX = Math.max(pad.l + 2, Math.min(W - 58, rawPillX));
        svg.appendChild(ns('rect', { x: pillX, y: midY - 11, width: 56, height: 22, rx: 6, fill: '#111827', stroke: sCol, 'stroke-width': '1.2' }));
        const pTxt = ns('text', { x: pillX + 28, y: midY + 4, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', fill: sCol });
        pTxt.textContent = `+${spd.toFixed(1)}%`;
        svg.appendChild(pTxt);
      }

      const stepW = hist.length > 1 ? plotW / (hist.length - 1) : plotW;
      let lastHistX = -999;
      hist.forEach((d, i) => {
        const x = xOf(i);
        const isAct = i === sp500HistIdx;
        svg.appendChild(ns('circle', { cx: x, cy: yOf(d.r), r: isAct ? '5.2' : '3', fill: d.est ? '#111827' : '#3b82f6', stroke: '#3b82f6', 'stroke-width': '1.8' }));
        if (d.ust != null) {
          svg.appendChild(ns('circle', { cx: x, cy: yOf(d.ust), r: isAct ? '5.2' : '3', fill: '#f59e0b', stroke: '#111827', 'stroke-width': '1.4' }));
        }
        if (sp500ShowDam && d.dam != null) {
          svg.appendChild(ns('circle', { cx: x, cy: yOf(d.dam), r: isAct ? '4.8' : '2.8', fill: '#a855f7', stroke: '#111827', 'stroke-width': '1.2' }));
        }
        if ((i % histStep === 0 || i === hist.length - 1 || (isAct && !isNarrow)) && (x - lastHistX >= (isNarrow ? 34 : 22) || i === hist.length - 1)) {
          if (!(i === hist.length - 1 && x - lastHistX < 28)) {
            lastHistX = x;
            const xl = ns('text', { x: Math.min(W - pad.r - 8, Math.max(pad.l + 10, x)), y: H - 8, 'text-anchor': 'middle', 'font-size': '11.5', 'font-weight': isAct ? '700' : '400', fill: isAct ? '#f1f5f9' : '#94a3b8' });
            xl.textContent = d.live ? d.full.replace('20', "'") : `'${d.yr}`;
            svg.appendChild(xl);
          }
        }
        const hit = ns('rect', { x: x - stepW / 2, y: pad.t, width: stepW, height: plotH + pad.b, fill: 'transparent', style: 'cursor:pointer;' });
        hit.addEventListener('mouseenter', () => { sp500HistIdx = i; updateHistory(); });
        hit.addEventListener('click', () => { sp500HistIdx = i; updateHistory(); });
        svg.appendChild(hit);
      });
    }

    // Readout values
    document.getElementById('sp500-rd-yr').textContent = `${cur.full} (${cur.n})`;
    document.getElementById('sp500-rd-r').textContent = cur.r != null ? `${cur.r.toFixed(2)}%` : '—';
    document.getElementById('sp500-rd-ust').textContent = cur.ust != null ? `${cur.ust.toFixed(2)}%` : '—';
    const spdEl = document.getElementById('sp500-rd-spd');
    spdEl.textContent = spd != null ? `+${spd.toFixed(2)}%` : '—';
    spdEl.style.color = spd == null ? 'var(--text-muted)' : spd < 2.0 ? 'var(--red)' : spd >= 5.0 ? 'var(--green)' : 'var(--blue)';

    const c5Lbl = document.getElementById('sp500-rd-c5-lbl');
    const c5Val = document.getElementById('sp500-rd-c5-val');
    if (sp500ShowDam) {
      if (isSpread) {
        const dErp = (cur.dam != null && cur.ust != null) ? (cur.dam - cur.ust) : null;
        c5Lbl.textContent = 'Damodaran risk premium';
        c5Val.textContent = dErp != null ? `+${dErp.toFixed(2)}%` : '—';
      } else {
        c5Lbl.textContent = 'Damodaran discount rate';
        c5Val.textContent = cur.dam != null ? `${cur.dam.toFixed(2)}%` : '—';
      }
      c5Val.style.color = '#a855f7';
    } else {
      c5Lbl.textContent = `vs fair at ${idx.hurdle_op_pct.toFixed(1)}% (P/E)`;
      c5Val.textContent = cur.vs_fv != null ? `${fmtSign(cur.vs_fv, 1)}% (${cur.pe != null ? cur.pe.toFixed(1) + '×' : '—'})` : '—';
      c5Val.style.color = cur.vs_fv != null && cur.vs_fv <= 0 ? 'var(--green)' : 'var(--text-main)';
    }
  }

  document.getElementById('sp500-btn-rates').addEventListener('click', () => { sp500HistMode = 'rates'; updateHistory(); });
  document.getElementById('sp500-btn-spread').addEventListener('click', () => { sp500HistMode = 'spread'; updateHistory(); });
  document.getElementById('sp500-btn-dam').addEventListener('click', () => { sp500ShowDam = !sp500ShowDam; updateHistory(); });
  updateHistory();

  // Wire Section 5 (S&P 500 1-Year Return Divided by 7.5% Long-Term Average)
  function updateSp500YoyChart() {
    const svg = document.getElementById('sp500-yoy-svg');
    const rawPts = (yoyData && Array.isArray(yoyData.pts)) ? yoyData.pts : [];
    if (!svg || !rawPts.length) return;
    svg.innerHTML = '';

    document.getElementById('sp500-yoy-5y').classList.toggle('active', sp500YoyRange === '5y');
    document.getElementById('sp500-yoy-10y').classList.toggle('active', sp500YoyRange === '10y');
    document.getElementById('sp500-yoy-all').classList.toggle('active', sp500YoyRange === 'all');

    const parseMs = (iso) => Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z');
    const allPts = rawPts
      .map(([d, yoy, lvl, prev, ratio]) => ({
        d,
        ms: parseMs(d),
        yoy,
        lvl,
        prev,
        ratio: ratio != null ? ratio : (yoy != null ? yoy / yoyBench : null)
      }))
      .filter(p => isFinite(p.ms) && p.ratio != null && isFinite(p.ratio));
    if (!allPts.length) return;

    const lastPt = allPts[allPts.length - 1];
    const tNow = lastPt.ms;
    const yrMs = 365.25 * 86400000;
    let tMin = allPts[0].ms;
    if (sp500YoyRange === '5y') tMin = Math.max(tMin, tNow - 5 * yrMs);
    else if (sp500YoyRange === '10y') tMin = Math.max(tMin, tNow - 10 * yrMs);

    const visPts = allPts.filter(p => p.ms >= tMin && p.ms <= tNow);
    if (!visPts.length) return;
    const tStart = visPts[0].ms;

    const vals = visPts.map(p => p.ratio);
    const rawMin = Math.min(0, ...vals);
    const rawMax = Math.max(1, ...vals);
    const span = Math.max(2, rawMax - rawMin);
    const step = span > 8 ? 2 : 1;
    const yMin = Math.floor((rawMin - step * 0.25) / step) * step;
    const yMax = Math.ceil((rawMax + step * 0.25) / step) * step;

    const rawW = (svg.parentElement && svg.parentElement.clientWidth) || svg.clientWidth || 880;
    const W = Math.max(300, Math.min(880, Math.round(rawW)));
    const isNarrow = W < 560;
    const H = isNarrow ? 226 : 262;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pad = { l: isNarrow ? 40 : 50, r: isNarrow ? 12 : 22, t: 22, b: 28 };
    const plotW = W - pad.l - pad.r;
    const plotH = H - pad.t - pad.b;
    const xRight = W - pad.r;
    const xOf = (ms) => pad.l + ((ms - tStart) / Math.max(1, tNow - tStart)) * plotW;
    const yOf = (v) => pad.t + plotH * (1 - (v - yMin) / Math.max(1, yMax - yMin));
    const ns = (tag, attrs = {}) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };
    const toPath = (arr) => arr.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const yZero = yOf(0);

    // Clip paths for clean positive (cyan) and negative (rose) area fills around 0x
    const defs = ns('defs');
    const clipPos = ns('clipPath', { id: 'sp500YoyClipPos' });
    clipPos.appendChild(ns('rect', { x: pad.l, y: pad.t, width: plotW, height: Math.max(0, yZero - pad.t) }));
    const clipNeg = ns('clipPath', { id: 'sp500YoyClipNeg' });
    clipNeg.appendChild(ns('rect', { x: pad.l, y: yZero, width: plotW, height: Math.max(0, pad.t + plotH - yZero) }));
    defs.appendChild(clipPos);
    defs.appendChild(clipNeg);
    svg.appendChild(defs);

    // Standard horizontal Y gridlines & labels
    for (let yv = yMin; yv <= yMax; yv += step) {
      const y = yOf(yv);
      svg.appendChild(ns('line', {
        x1: pad.l, y1: y.toFixed(1), x2: xRight, y2: y.toFixed(1),
        stroke: '#26354a', 'stroke-width': '1', opacity: '0.65'
      }));
      const lbl = ns('text', { x: pad.l - 6, y: (y + 4).toFixed(1), 'text-anchor': 'end', 'font-size': '11.5', fill: '#94a3b8' });
      lbl.textContent = yv > 0 ? `+${yv}×` : `${yv}×`;
      svg.appendChild(lbl);
    }

    // Vertical X year ticks (adapt step to container width)
    const startYr = new Date(tStart).getUTCFullYear();
    const endYr = new Date(tNow).getUTCFullYear();
    const totalYrs = Math.max(1, endYr - startYr + 1);
    const maxXLabels = Math.max(4, Math.floor(plotW / 44));
    const yrStep = Math.max(sp500YoyRange === 'all' ? 2 : 1, Math.ceil(totalYrs / maxXLabels));
    let lastYoyTickX = -999;
    for (let yr = startYr; yr <= endYr; yr++) {
      const ms = Date.UTC(yr, 0, 1);
      if (ms < tStart || ms > tNow) continue;
      if (yrStep > 1 && ((yr - startYr) % yrStep !== 0) && yr !== endYr) continue;
      const x = xOf(ms);
      svg.appendChild(ns('line', { x1: x.toFixed(1), y1: pad.t, x2: x.toFixed(1), y2: pad.t + plotH, stroke: '#26354a', 'stroke-width': '1', opacity: '0.35' }));
      if (x - lastYoyTickX < 34 && yr !== endYr) continue;
      if (yr === endYr && x - lastYoyTickX < 28) continue;
      lastYoyTickX = x;
      const xl = ns('text', { x: Math.min(xRight - 10, Math.max(pad.l + 10, x)).toFixed(1), y: H - 8, 'text-anchor': 'middle', 'font-size': '11.5', fill: '#94a3b8' });
      xl.textContent = (sp500YoyRange === 'all' || isNarrow) ? `'${String(yr).slice(2)}` : String(yr);
      svg.appendChild(xl);
    }

    // Dual-tone area fill relative to 0x
    const coords = visPts.map(p => ({ x: xOf(p.ms), y: yOf(p.ratio), p }));
    if (coords.length >= 2) {
      const areaD = `${toPath(coords)} L ${coords[coords.length - 1].x.toFixed(1)} ${yZero.toFixed(1)} L ${coords[0].x.toFixed(1)} ${yZero.toFixed(1)} Z`;
      svg.appendChild(ns('path', { d: areaD, fill: 'rgba(56, 189, 248, 0.16)', 'clip-path': 'url(#sp500YoyClipPos)' }));
      svg.appendChild(ns('path', { d: areaD, fill: 'rgba(244, 63, 94, 0.18)', 'clip-path': 'url(#sp500YoyClipNeg)' }));
    }

    // Main ratio curve
    if (coords.length >= 2) {
      svg.appendChild(ns('path', {
        d: toPath(coords), fill: 'none', stroke: '#38bdf8',
        'stroke-width': '2.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
      }));
    }

    // Terminal dot at latest observation
    const lastC = coords[coords.length - 1];
    svg.appendChild(ns('circle', {
      cx: lastC.x.toFixed(1), cy: lastC.y.toFixed(1), r: 4,
      fill: lastC.p.ratio >= 1 ? '#10b981' : lastC.p.ratio < 0 ? '#f43f5e' : '#38bdf8',
      stroke: '#0f172a', 'stroke-width': '1.5'
    }));

    // Interactive hover crosshair & dot
    const xHair = ns('line', { id: 'sp500-yoy-xhair', x1: 0, y1: pad.t, x2: 0, y2: pad.t + plotH, stroke: 'rgba(148,163,184,0.6)', 'stroke-width': '1', 'stroke-dasharray': '3 3', style: 'display:none;' });
    const hDot = ns('circle', { id: 'sp500-yoy-hdot', r: 4.5, fill: '#38bdf8', stroke: '#0f172a', 'stroke-width': '1.5', style: 'display:none;' });
    svg.appendChild(xHair);
    svg.appendChild(hDot);

    const setYoyReadout = (pt, isLive) => {
      const ratioEl = document.getElementById('sp500-yoy-rd-ratio');
      const pctEl = document.getElementById('sp500-yoy-rd-pct');
      document.getElementById('sp500-yoy-rd-d').textContent = isLive ? `Today (${pt.d})` : pt.d.slice(0, 7);
      ratioEl.textContent = `${fmtSign(pt.ratio, 2)}×`;
      ratioEl.style.color = pt.ratio >= 1 ? 'var(--green)' : pt.ratio < 0 ? 'var(--red)' : 'var(--accent)';
      pctEl.textContent = `${fmtSign(pt.yoy, 1)}%`;
      pctEl.style.color = pt.yoy >= yoyBench ? 'var(--green)' : pt.yoy < 0 ? 'var(--red)' : 'var(--text-main)';
      document.getElementById('sp500-yoy-rd-lvl').textContent = fmtInt(pt.lvl);
      document.getElementById('sp500-yoy-rd-prev').textContent = fmtInt(pt.prev);
    };

    const showLatestYoy = () => {
      xHair.style.display = 'none';
      hDot.style.display = 'none';
      setYoyReadout(lastPt, true);
    };
    showLatestYoy();

    const hitRect = ns('rect', {
      id: 'sp500-yoy-hit', x: pad.l, y: pad.t, width: plotW, height: plotH,
      fill: 'transparent', style: 'cursor:crosshair;'
    });
    const handleYoyScrub = (clientX) => {
      const rect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { left: 0, width: W };
      const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
      const clampedX = Math.max(pad.l, Math.min(xRight, relX));
      const tHover = tStart + ((clampedX - pad.l) / Math.max(1, plotW)) * (tNow - tStart);
      let best = coords[0], bestD = Math.abs(coords[0].p.ms - tHover);
      for (const c of coords) {
        const d = Math.abs(c.p.ms - tHover);
        if (d < bestD) { best = c; bestD = d; }
      }
      xHair.setAttribute('x1', best.x.toFixed(1));
      xHair.setAttribute('x2', best.x.toFixed(1));
      xHair.style.display = '';
      hDot.setAttribute('cx', best.x.toFixed(1));
      hDot.setAttribute('cy', best.y.toFixed(1));
      hDot.setAttribute('fill', best.p.ratio >= 1 ? '#10b981' : best.p.ratio < 0 ? '#f43f5e' : '#38bdf8');
      hDot.style.display = '';
      setYoyReadout(best.p, best.p === lastPt);
    };
    hitRect.addEventListener('mousemove', (ev) => handleYoyScrub(ev.clientX));
    hitRect.addEventListener('click', (ev) => handleYoyScrub(ev.clientX));
    hitRect.addEventListener('touchstart', (ev) => {
      if (ev.touches && ev.touches[0]) handleYoyScrub(ev.touches[0].clientX);
    }, { passive: true });
    hitRect.addEventListener('touchmove', (ev) => {
      if (ev.touches && ev.touches[0]) handleYoyScrub(ev.touches[0].clientX);
    }, { passive: true });
    hitRect.addEventListener('mouseleave', showLatestYoy);
    svg.appendChild(hitRect);
  }

  document.getElementById('sp500-yoy-5y').addEventListener('click', () => { sp500YoyRange = '5y'; updateSp500YoyChart(); });
  document.getElementById('sp500-yoy-10y').addEventListener('click', () => { sp500YoyRange = '10y'; updateSp500YoyChart(); });
  document.getElementById('sp500-yoy-all').addEventListener('click', () => { sp500YoyRange = 'all'; updateSp500YoyChart(); });
  updateSp500YoyChart();
  _sp500RefreshCharts = () => {
    updateSp500ValueLine();
    updateHistory();
    updateSp500YoyChart();
  };
}
