/* Stats: week / month / year / all-time averages, trends, target hit-rates, top foods and records. */
(() => {
  const AP = window.AP;
  const { esc, fmtNum } = AP;
  const RANGES = [['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All time']];
  const METRICS = ['protein', 'kcal', 'fat', 'carbs', 'iron', 'zinc', 'b12', 'vitA', 'choline', 'selenium', 'omega3', 'copper'];
  const SHORT = { kcal: 'Calories', b12: 'B12', vitA: 'Vit A', omega3: 'Omega-3' };
  const label = (k) => SHORT[k] || AP.NUT_BY_KEY[k].label;
  const unit = (k) => AP.NUT_BY_KEY[k].unit;
  const prevName = { week: 'last week', month: 'last month', year: 'last year' };

  function render() {
    const { state, ui } = AP;
    if (!RANGES.some(([k]) => k === ui.statsRange)) ui.statsRange = 'week';
    if (!METRICS.includes(ui.statsMetric)) ui.statsMetric = 'protein';
    if (ui.statsRange === 'all') ui.statsOffset = 0;
    const per = AP.period(ui.statsRange, ui.statsOffset);
    const st = AP.rangeStats(state, per.start, per.end);
    const targets = state.settings.targets;

    const head = `
      <div class="segmented segmented--4 range-segs" role="tablist" aria-label="Time range">
        ${RANGES.map(([k, l]) => `<button role="tab" class="seg-btn ${k === ui.statsRange ? 'is-active' : ''}" aria-selected="${k === ui.statsRange}" data-action="stats-range" data-range="${k}">${l}</button>`).join('')}
      </div>
      <div class="period-nav">
        ${ui.statsRange !== 'all' ? `<button class="icon-btn" data-action="stats-shift" data-dir="-1" aria-label="Previous">‹</button>` : '<span></span>'}
        <div class="period-label"><b>${esc(per.label)}</b><span>${esc(per.sub)}</span></div>
        ${ui.statsRange !== 'all' ? `<button class="icon-btn" data-action="stats-shift" data-dir="1" ${ui.statsOffset >= 0 ? 'disabled' : ''} aria-label="Next">›</button>` : '<span></span>'}
      </div>`;

    if (!st.logged) {
      return head + AP.emptyState('📊', per.start > AP.todayISO() ? 'This period hasn’t started' : 'Nothing logged in this period',
        'Log what you eat in the Diary and your averages, trends and records show up here.',
        '<button class="btn btn--primary" data-nav="diary">Open the Diary</button>');
    }

    // compare with the period before
    let cmp = null;
    if (ui.statsRange !== 'all') {
      const pp = AP.period(ui.statsRange, ui.statsOffset - 1);
      const ps = AP.rangeStats(state, pp.start, pp.end);
      if (ps.logged) cmp = ps;
    }
    const delta = (k) => {
      if (!cmp || !cmp.avg[k]) return '';
      const d = (st.avg[k] - cmp.avg[k]) / cmp.avg[k];
      if (Math.abs(d) < 0.005) return `<span class="delta">= ${prevName[ui.statsRange]}</span>`;
      return `<span class="delta ${d > 0 ? 'is-up' : 'is-down'}">${d > 0 ? '▲' : '▼'} ${fmtNum(Math.abs(d) * 100, 0)}% vs ${prevName[ui.statsRange]}</span>`;
    };
    const streak = AP.streak(state);
    const pHit = st.hit.protein || 0;

    const tiles = `
      <div class="stat-tiles">
        <div class="card tile-stat tile-stat--hero">
          <span class="stat-label">Avg protein / day</span>
          <span class="stat-value">${fmtNum(st.avg.protein, 0)}<small> g</small></span>
          <span class="stat-sub">${targets.protein ? `${fmtNum((st.avg.protein / targets.protein) * 100, 0)}% of your ${fmtNum(targets.protein)} g target` : ''}${(() => {
            const w = AP.weightOn(state, st.last);
            return w ? ` · ${fmtNum(st.avg.protein / w.kg, 1)} g per kg` : '';
          })()}</span>
          ${delta('protein')}
        </div>
        <div class="card tile-stat">
          <span class="stat-label">Avg calories / day</span>
          <span class="stat-value">${fmtNum(st.avg.kcal, 0)}<small> kcal</small></span>
          ${delta('kcal')}
        </div>
        <div class="card tile-stat">
          <span class="stat-label">Days logged</span>
          <span class="stat-value">${st.logged}<small> / ${st.span}</small></span>
          <span class="stat-sub">${fmtNum((st.logged / Math.max(1, st.span)) * 100, 0)}% of days</span>
        </div>
        <div class="card tile-stat">
          <span class="stat-label">Protein target hit</span>
          <span class="stat-value">${Math.round(pHit * st.logged)}<small> day${Math.round(pHit * st.logged) === 1 ? '' : 's'}</small></span>
          <span class="stat-sub">${fmtNum(pHit * 100, 0)}% of logged days · 🔥 ${streak}-day logging streak</span>
        </div>
      </div>`;

    return `${head}${tiles}
      <div class="stats-grid">
        ${chartCard(state, per, st)}
        ${weightCard(state, per, st)}
        ${splitCard(st)}
        ${catsCard(st)}
        ${targetsCard(st, targets)}
        ${foodsCard(st)}
        ${recordsCard(st)}
      </div>`;
  }

  /* ---------- Trend chart ---------- */
  function chartCard(state, per, st) {
    const key = AP.ui.statsMetric;
    const series = AP.chartSeries(state, per.start, per.end, per.unit, key);
    const target = AP.state.settings.targets[key] || 0;
    const vals = series.map((s) => s.value || 0);
    const max = Math.max(target * 1.15, ...vals, 1);
    const n = series.length;
    const every = n > 16 ? Math.ceil(n / 8) : 1;
    const fmtV = (v) => (v === null ? 'nothing logged' : `${fmtNum(v, v < 10 ? 1 : 0)} ${unit(key)}`);
    const bars = series.map((s, i) => {
      const h = s.value ? (s.value / max) * 100 : 0;
      const name = per.unit === 'day' ? AP.fmtDate(s.key, { weekday: 'short', day: 'numeric', month: 'short' }) : AP.fmtDate(s.key, { month: 'long', year: 'numeric' });
      return `<button class="ch-col ${s.key === AP.todayISO() ? 'is-today' : ''} ${s.future ? 'is-future' : ''}" data-ch="${i}" data-name="${esc(name)}" data-val="${esc(fmtV(s.value))}" ${per.unit === 'day' ? `data-date="${s.key}"` : ''}
          aria-label="${esc(name)}: ${esc(fmtV(s.value))}">
        <span class="ch-bar ${target && s.value >= target ? 'is-hit' : ''}" style="height:${h}%"></span>
      </button>`;
    }).join('');
    const labels = series.map((s, i) => `<span class="ch-label ${s.key === AP.todayISO() ? 'is-today' : ''}">${i % every === 0 || (i === n - 1 && (n - 1) % every >= every / 2) ? esc(per.unit === 'day' && n <= 7 ? s.short : s.label) : ''}</span>`).join('');
    const chips = METRICS.map((k) => `<button class="chip ${k === key ? 'is-active' : ''}" data-action="stats-metric" data-metric="${k}" aria-pressed="${k === key}">${esc(label(k))}</button>`).join('');
    return `
      <section class="card chart-card span-2">
        <header class="card-head"><h3>${per.unit === 'day' ? 'Day by day' : 'Month by month'}</h3>
          <span class="muted small">${per.unit === 'day' ? 'total per day' : 'daily average per month'}</span></header>
        <div class="chips chips--scroll">${chips}</div>
        <div class="ch-readout" aria-live="polite" data-ch-readout>
          <span class="ch-r-name">Average</span><b class="ch-r-val">${fmtV(st.avg[key])}</b><span class="ch-r-extra">${target ? `target ${fmtNum(target)} ${unit(key)}` : ''}</span>
        </div>
        <div class="chart" style="--cols:${n}">
          <div class="ch-plot">
            ${target ? `<i class="ch-target" style="bottom:${(target / max) * 100}%"><span>${fmtNum(target)} ${unit(key)}</span></i>` : ''}
            ${bars}
          </div>
          <div class="ch-labels">${labels}</div>
        </div>
        <p class="muted small chart-note">${target ? 'Dashed line is your daily target; brighter bars reached it. ' : ''}Tap a bar for its value${per.unit === 'day' ? ', tap again to open that day' : ''}.</p>
      </section>`;
  }

  function bindChart(root) {
    const activeChip = root.querySelector('.chart-card .chip.is-active');
    if (activeChip) { const row = activeChip.parentElement; row.scrollLeft = activeChip.offsetLeft - row.clientWidth / 2 + activeChip.clientWidth / 2; }
    const wr = root.querySelector('[data-w-readout]');
    root.querySelectorAll('.w-pt').forEach((g) => {
      const show = () => {
        root.querySelectorAll('.w-pt.is-picked').forEach((x) => x.classList.remove('is-picked'));
        g.classList.add('is-picked');
        wr.innerHTML = `<span class="ch-r-name">${g.dataset.wname}</span><b class="ch-r-val">${g.dataset.wval}</b>`;
      };
      g.addEventListener('click', show);
      g.addEventListener('mouseenter', show);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
    });
    const readout = root.querySelector('[data-ch-readout]');
    if (!readout) return;
    let picked = null;
    root.querySelectorAll('.ch-col').forEach((b) => b.addEventListener('click', () => {
      if (picked === b && b.dataset.date) {
        AP.ui.day = b.dataset.date;
        AP.ui.view = 'diary';
        AP.commit();
        return;
      }
      root.querySelectorAll('.ch-col.is-picked').forEach((x) => x.classList.remove('is-picked'));
      b.classList.add('is-picked');
      picked = b;
      readout.innerHTML = `<span class="ch-r-name">${b.dataset.name}</span><b class="ch-r-val">${b.dataset.val}</b>${b.dataset.date ? '<span class="ch-r-extra">tap again to open</span>' : ''}`;
    }));
  }

  /* ---------- Body weight ---------- */
  function weightCard(state, per, st) {
    const end = per.end < AP.todayISO() ? per.end : AP.todayISO();
    const list = AP.weights(state, per.start, end);
    if (!list.length) {
      const any = AP.weights(state).length;
      return `<section class="card span-2 weight-stats">
        <header class="card-head"><h3>Body weight</h3></header>
        <p class="muted">${any ? 'No weigh-ins in this period.' : 'Log your weight in the Diary (⚖️ under the day summary) to see your trend here.'}</p>
      </section>`;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const before = AP.weightOn(state, AP.addDays(first.date, -1));
    const startW = before || first;
    const change = last.kg - startW.kg;
    const kgs = list.map((x) => x.kg).concat(before ? [before.kg] : []);
    const lo = Math.min(...kgs), hi = Math.max(...kgs);

    // line chart over the period (dates spread evenly by day)
    const W = 600, H = 170, padL = 8, padR = 8, padT = 16, padB = 22;
    const pts = (before ? [before, ...list] : list);
    const x0 = AP.parseISO(before ? before.date : per.start < first.date ? per.start : first.date).getTime();
    const x1 = Math.max(AP.parseISO(end).getTime(), x0 + 864e5);
    const yLo = lo - Math.max(0.5, (hi - lo) * 0.25), yHi = hi + Math.max(0.5, (hi - lo) * 0.25);
    const X = (d) => padL + ((AP.parseISO(d).getTime() - x0) / (x1 - x0)) * (W - padL - padR);
    const Y = (kg) => padT + (1 - (kg - yLo) / (yHi - yLo)) * (H - padT - padB);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.date).toFixed(1)},${Y(p.kg).toFixed(1)}`).join(' ');
    const dots = pts.map((p) => `<g class="w-pt" data-wname="${esc(AP.fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'short' }))}" data-wval="${fmtNum(p.kg, 1)} kg" tabindex="0" role="button" aria-label="${esc(AP.fmtDate(p.date, { day: 'numeric', month: 'short' }))}: ${fmtNum(p.kg, 1)} kg">
        <circle cx="${X(p.date).toFixed(1)}" cy="${Y(p.kg).toFixed(1)}" r="14" class="w-hit"/>
        <circle cx="${X(p.date).toFixed(1)}" cy="${Y(p.kg).toFixed(1)}" r="5" class="w-dot"/></g>`).join('');
    const sign = change > 0.05 ? '+' : change < -0.05 ? '−' : '±';
    const avgW = list.reduce((s, x) => s + x.kg, 0) / list.length;
    return `
      <section class="card span-2 weight-stats">
        <header class="card-head"><h3>Body weight</h3><span class="muted small">${list.length} weigh-in${list.length === 1 ? '' : 's'}</span></header>
        <div class="w-stats">
          <div><span class="stat-label">Latest</span><b>${fmtNum(last.kg, 1)} kg</b><span class="stat-sub">${AP.fmtDate(last.date, { day: 'numeric', month: 'short' })}</span></div>
          <div><span class="stat-label">Change</span><b>${sign}${fmtNum(Math.abs(change), 1)} kg</b><span class="stat-sub">since ${AP.fmtDate(startW.date, { day: 'numeric', month: 'short' })}</span></div>
          <div><span class="stat-label">Range</span><b>${fmtNum(lo, 1)}–${fmtNum(hi, 1)}</b><span class="stat-sub">kg</span></div>
          <div><span class="stat-label">Protein per kg</span><b>${fmtNum(st.avg.protein / avgW, 1)} g</b><span class="stat-sub">per day, on average</span></div>
        </div>
        <div class="ch-readout" data-w-readout><span class="ch-r-name">Tap a point for its value</span></div>
        <svg class="w-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Body weight from ${fmtNum(startW.kg, 1)} to ${fmtNum(last.kg, 1)} kg">
          <line x1="${padL}" x2="${W - padR}" y1="${Y(hi).toFixed(1)}" y2="${Y(hi).toFixed(1)}" class="w-grid"/>
          <line x1="${padL}" x2="${W - padR}" y1="${Y(lo).toFixed(1)}" y2="${Y(lo).toFixed(1)}" class="w-grid"/>
          <text x="${W - padR}" y="${(Y(hi) - 5).toFixed(1)}" text-anchor="end" class="w-axis">${fmtNum(hi, 1)} kg</text>
          <text x="${W - padR}" y="${(Y(lo) + 14).toFixed(1)}" text-anchor="end" class="w-axis">${fmtNum(lo, 1)} kg</text>
          <path d="${path}" class="w-line-path"/>
          ${dots}
          <text x="${padL}" y="${H - 4}" class="w-axis">${esc(AP.fmtDate(AP.toISO(new Date(x0)), { day: 'numeric', month: 'short' }))}</text>
          <text x="${W - padR}" y="${H - 4}" text-anchor="end" class="w-axis">${esc(AP.fmtDate(end, { day: 'numeric', month: 'short' }))}</text>
        </svg>
      </section>`;
  }

  /* ---------- Where your calories come from ---------- */
  function splitCard(st) {
    if (!st.split) return '';
    const parts = [['protein', 'Protein'], ['fat', 'Fat'], ['carbs', 'Carbs']];
    return `
      <section class="card">
        <header class="card-head"><h3>Calories from</h3><span class="muted small">share of energy</span></header>
        <div class="split-bar">${parts.map(([k]) => `<span style="flex:${st.split[k]};background:var(--c-${k})" title="${k}"></span>`).join('')}</div>
        <ul class="split-legend">${parts.map(([k, l]) => `
          <li><i class="dot" style="background:var(--c-${k})"></i><span>${l}</span><b>${fmtNum(st.split[k] * 100, 0)}%</b>
            <span class="muted">${fmtNum(st.avg[k], 0)} g / day</span></li>`).join('')}</ul>
        <div class="kv-row"><span>Sugar</span><b>${fmtNum(st.avg.sugar, 0)} g / day</b></div>
      </section>`;
  }

  /* ---------- Averages vs targets ---------- */
  function targetsCard(st, targets) {
    const limits = AP.state.settings.limits;
    const rows = AP.NUTRIENTS.filter((x) => targets[x.key] > 0).map((x) => {
      const hitDays = Math.round((st.hit[x.key] || 0) * st.logged);
      return AP.nutrientBar({
        label: x.label, unit: x.unit, value: st.avg[x.key], target: targets[x.key], limit: limits[x.key],
        sub: `Target reached on ${hitDays} of ${st.logged} day${st.logged === 1 ? '' : 's'}`,
      });
    }).join('');
    return `
      <section class="card span-2">
        <header class="card-head"><h3>Daily averages vs targets</h3><span class="muted small">per logged day</span></header>
        <div class="nbars-2">${rows}</div>
        ${st.overLimitDays ? `<div class="notice notice--warn small">⚠️ ${st.overLimitDays} day${st.overLimitDays === 1 ? ' went' : 's went'} above an upper limit (zinc, vitamin A or copper). Organ meats and oysters are very rich — small portions are plenty.</div>` : ''}
      </section>`;
  }

  /* ---------- Top foods ---------- */
  function foodsCard(st) {
    const top = st.topFoods.slice(0, 8);
    const max = Math.max(1, ...top.map((f) => f.protein));
    return `
      <section class="card">
        <header class="card-head"><h3>Most eaten</h3><span class="muted small">${st.topFoods.length} different food${st.topFoods.length === 1 ? '' : 's'}</span></header>
        <ul class="top-foods">${top.map((f, i) => `
          <li><button class="top-food" data-action="open-food" data-food="${esc(f.name)}">
            <span class="rank">${i + 1}</span>${AP.iconTile(f)}
            <span class="item-main"><span class="item-name">${esc(f.name)}</span>
              <span class="item-sub">${f.times}× · ${AP.fmtAmount(f.amt, f.base)} in total</span>
              <span class="bar bar--thin"><span style="width:${(f.protein / max) * 100}%"></span></span></span>
            <span class="entry-pro"><b>${fmtNum(f.protein, 0)}</b><small>g protein</small></span>
          </button></li>`).join('')}</ul>
      </section>`;
  }

  /* ---------- Protein by category ---------- */
  function catsCard(st) {
    const total = st.cats.reduce((s, c) => s + c.protein, 0) || 1;
    const max = Math.max(1, ...st.cats.map((c) => c.protein));
    return `
      <section class="card">
        <header class="card-head"><h3>Protein by food type</h3></header>
        ${st.cats.filter((c) => c.protein > 0).map((c) => `
          <div class="hrow">
            <span class="hrow-label">${AP.catIcon(c.cat)} ${esc(c.cat)}</span>
            <div class="bar bar--thin"><span style="width:${(c.protein / max) * 100}%;background:${AP.catTint(c.cat)}"></span></div>
            <span class="hrow-val">${fmtNum((c.protein / total) * 100, 0)}%</span>
          </div>`).join('')}
      </section>`;
  }

  /* ---------- Records & habits ---------- */
  function recordsCard(st) {
    const b = st.best;
    const kcalBest = st.days.reduce((x, d) => (!x || d.nut.kcal > x.nut.kcal ? d : x), null);
    const pct = (n) => `${fmtNum((n / st.logged) * 100, 0)}%`;
    const item = (icon, title, value, sub, date) => `
      <li ${date ? `class="is-link" data-action="select-day-go" data-date="${date}" role="button" tabindex="0"` : ''}>
        <span class="rec-icon">${icon}</span><span class="item-main"><span class="item-sub">${title}</span><span class="item-name">${value}</span></span>
        <span class="muted small">${sub}</span></li>`;
    return `
      <section class="card">
        <header class="card-head"><h3>Records & habits</h3></header>
        <ul class="records">
          ${b ? item('🏆', 'Most protein in a day', `${fmtNum(b.nut.protein, 0)} g`, AP.fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' }), b.date) : ''}
          ${kcalBest ? item('⚡', 'Most calories in a day', `${fmtNum(kcalBest.nut.kcal, 0)} kcal`, AP.fmtDate(kcalBest.date, { weekday: 'short', day: 'numeric', month: 'short' }), kcalBest.date) : ''}
          ${item('🫀', 'Days with organ meats', `${st.organDays} day${st.organDays === 1 ? '' : 's'}`, pct(st.organDays))}
          ${item('🦪', 'Days with seafood', `${st.seafoodDays} day${st.seafoodDays === 1 ? '' : 's'}`, pct(st.seafoodDays))}
          ${item('🍽️', 'Foods logged', `${st.days.reduce((s, d) => s + d.count, 0)}`, `${fmtNum(st.days.reduce((s, d) => s + d.count, 0) / st.logged, 1)} per day`)}
          ${item('📈', 'Total protein', `${fmtNum(st.total.protein / 1000, st.total.protein >= 10000 ? 0 : 1)} kg`, `${fmtNum(st.total.kcal, 0)} kcal in total`)}
        </ul>
      </section>`;
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'stats-range': (el) => { AP.ui.statsRange = el.dataset.range; AP.ui.statsOffset = 0; AP.commit(); },
    'stats-shift': (el) => { AP.ui.statsOffset = Math.min(0, AP.ui.statsOffset + Number(el.dataset.dir)); AP.commit(); },
    'stats-metric': (el) => { AP.ui.statsMetric = el.dataset.metric; AP.commit(); },
    'select-day-go': (el) => { AP.ui.day = el.dataset.date; AP.ui.view = 'diary'; AP.commit(); },
  });

  (AP.views = AP.views || {}).stats = { title: 'Stats', render, mount: bindChart };
})();
