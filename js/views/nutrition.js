/* Nutrition: daily or weekly totals as bars against editable targets, with upper-limit notices. */
(() => {
  const AP = window.AP;
  const { esc, fmtNum } = AP;
  const DISCLAIMER = 'All numbers are estimates from typical food values, not medical advice. Check with a health professional about your own needs and limits.';

  function render() {
    const { state, ui } = AP;
    const days = AP.weekDays(ui.week);
    if (ui.nutDay !== 'week' && !days.includes(ui.nutDay)) ui.nutDay = 'week';
    const isWeek = ui.nutDay === 'week';
    const week = AP.weekTotals(state, ui.week);
    const t = isWeek ? week.nut : week.days.find((d) => d.date === ui.nutDay).nut;
    const mult = isWeek ? 7 : 1;
    const { targets, limits } = state.settings;

    const chips = [`<button class="chip ${isWeek ? 'is-active' : ''}" data-action="nut-day" data-day="week" aria-pressed="${isWeek}">Whole week</button>`,
      ...days.map((d) => `<button class="chip ${ui.nutDay === d ? 'is-active' : ''}" data-action="nut-day" data-day="${d}" aria-pressed="${ui.nutDay === d}">${AP.weekdayShort(d)} ${AP.parseISO(d).getDate()}</button>`)].join('');

    const warnings = AP.limitWarnings(state, isWeek ? days : [ui.nutDay]);
    const warnHtml = warnings.length ? `
      <section class="card notice-card">
        <h3>⚠️ Upper-limit notices</h3>
        <ul class="warn-list">${warnings.map((w) => {
          const n = AP.NUT_BY_KEY[w.key];
          return `<li><b>${AP.weekdayShort(w.date)} ${AP.dayMonth(w.date)}:</b> planned ${esc(n.label)} is about ${fmtNum(w.value)} ${n.unit},
            above the typical daily upper limit of ${fmtNum(w.limit)} ${n.unit}${w.source ? ` — mostly from ${esc(w.source)}` : ''}.</li>`;
        }).join('')}</ul>
        <p class="muted small">Oysters (zinc) and liver (vitamin A, copper) are very rich — spreading them over the week keeps each day lower. ${DISCLAIMER}</p>
      </section>` : '';

    const bar = (key, extra = {}) => {
      const n = AP.NUT_BY_KEY[key];
      // weekly view compares the week's total with 7 × the daily target; upper limits are daily so are checked per day above
      return AP.nutrientBar({ label: n.label, unit: n.unit, value: t[key], target: (targets[key] || 0) * mult, limit: isWeek ? 0 : limits[key], ...extra });
    };
    const avg = (key) => isWeek ? `Average ${fmtNum(t[key] / 7)} ${AP.NUT_BY_KEY[key].unit} a day` : '';

    const macros = ['protein', 'fat'].map((k) => bar(k, { sub: avg(k) })).join('') +
      bar('carbs', { sub: `of which sugar <b>${fmtNum(t.sugar)} g</b>${isWeek ? ` · ${avg('carbs')}` : ''}` });
    const micros = AP.NUTRIENTS.filter((n) => n.group === 'micro').map((n) => bar(n.key, { sub: avg(n.key) })).join('');
    const empty = !week.days.some((d) => d.count);

    return `
      <div class="chips chips--scroll" role="group" aria-label="Choose day">${chips}</div>
      ${empty ? AP.emptyState('📋', 'Nothing planned this week', 'Add meals in the Planner and your nutrients will show up here.', '<button class="btn btn--primary" data-action="go" data-view="planner">Open planner</button>') : ''}
      ${warnHtml}
      <div class="cols">
        <section class="card">
          <header class="card-head">
            <h3>${isWeek ? 'Week totals' : AP.weekdayLong(ui.nutDay)}</h3>
            <span class="kcal">≈ ${fmtNum(t.kcal, 0)} kcal</span>
          </header>
          ${macros}
        </section>
        <section class="card">
          <header class="card-head"><h3>Key nutrients</h3></header>
          ${micros}
        </section>
      </div>
      <div class="toolbar">
        <button class="btn btn--ghost btn--grow" data-action="open-settings" data-section="targets">Edit targets &amp; limits</button>
      </div>
      <p class="muted small disclaimer">${isWeek ? 'Week bars compare your total with 7 × the daily target. ' : ''}${DISCLAIMER}</p>`;
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'nut-day': (el) => { AP.ui.nutDay = el.dataset.day; AP.commit(); },
  });
  (AP.views = AP.views || {}).nutrition = { title: 'Nutrition', weekNav: true, render };
})();
