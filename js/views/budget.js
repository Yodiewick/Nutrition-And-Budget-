/* Budget: weekly spend vs budget, planned food cost, and where the money went. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;

  function render() {
    const { state, ui } = AP;
    const budget = state.settings.budget;
    const bought = AP.weekSpend(state, ui.week).sort((a, b) => a.date.localeCompare(b.date));
    const spent = bought.reduce((s, p) => s + p.price, 0);
    const week = AP.weekTotals(state, ui.week);
    const cls = AP.budgetClass(spent, budget);
    const diff = budget - spent;
    const per100Protein = week.nut.protein > 0 ? (week.cost / week.nut.protein) * 100 : 0;

    const byCat = {};
    for (const p of bought) byCat[p.category] = (byCat[p.category] || 0) + p.price;
    const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const maxCat = Math.max(1, ...catRows.map((r) => r[1]));
    const maxDay = Math.max(1, ...week.days.map((d) => d.cost));
    const hist = AP.spendHistory(state, ui.week, 8);
    const histMax = Math.max(budget, ...hist.map((h) => h.spent), 1);
    const histWeeks = hist.filter((h) => h.spent > 0);
    const histAvg = histWeeks.length ? histWeeks.reduce((s, h) => s + h.spent, 0) / histWeeks.length : 0;
    const value = AP.proteinValue(state).slice(0, 8);
    const valueMax = value.length ? value[0].gramsPerDollar : 1;

    return `
      <section class="card budget-hero budget-hero--${cls}">
        <div class="budget-top">
          <div>
            <div class="stat-label">Spent this week</div>
            <div class="budget-big">${fmtMoney(spent)}</div>
          </div>
          <label class="budget-input">
            <span class="stat-label">Weekly budget</span>
            <div class="input-affix"><b>$</b><input type="number" inputmode="decimal" min="0" step="1" value="${+budget.toFixed(2)}" data-budget aria-label="Weekly budget"></div>
          </label>
        </div>
        ${AP.budgetBar(spent, budget)}
        <div class="budget-status">${diff >= 0 ? `<b>${fmtMoney(diff)}</b> left this week` : `<b>${fmtMoney(-diff)}</b> over budget`}
          <span class="muted">· ${budget > 0 ? fmtNum((spent / budget) * 100, 0) : '–'}% used</span></div>
      </section>

      <div class="stats-row">
        <div class="card stat-card"><span class="stat-label">Food planned to eat</span><span class="stat-value">${fmtMoney(week.cost)}</span><span class="muted small">value of this week's meals</span></div>
        <div class="card stat-card"><span class="stat-label">Average per day</span><span class="stat-value">${fmtMoney(week.cost / 7)}</span><span class="muted small">planned meals</span></div>
        <div class="card stat-card"><span class="stat-label">Cost of protein</span><span class="stat-value">${per100Protein ? fmtMoney(per100Protein) : '–'}</span><span class="muted small">per 100 g protein planned</span></div>
      </div>

      <div class="cols">
        <section class="card">
          <header class="card-head"><h3>Planned cost by day</h3></header>
          ${week.days.map((d) => `
            <div class="hrow">
              <span class="hrow-label">${AP.weekdayShort(d.date)}</span>
              <div class="bar bar--thin"><span style="width:${(d.cost / maxDay) * 100}%"></span></div>
              <span class="hrow-val">${fmtMoney(d.cost)}</span>
            </div>`).join('')}
        </section>
        <section class="card">
          <header class="card-head"><h3>Spending by category</h3></header>
          ${catRows.length ? catRows.map(([c, v]) => `
            <div class="hrow">
              <span class="hrow-label">${AP.catIcon(c)} ${esc(c)}</span>
              <div class="bar bar--thin"><span style="width:${(v / maxCat) * 100}%"></span></div>
              <span class="hrow-val">${fmtMoney(v)}</span>
            </div>`).join('') : '<p class="muted">No purchases dated this week.</p>'}
        </section>
      </div>

      <div class="cols">
        <section class="card">
          <header class="card-head"><h3>Last 8 weeks</h3>${histAvg ? `<span class="muted small">avg ${fmtMoney(histAvg)} / week</span>` : ''}</header>
          <div class="hist" role="img" aria-label="Spending per week for the last 8 weeks">
            ${hist.map((h) => `
              <button class="hist-col ${h.monday === ui.week ? 'is-current' : ''}" data-action="goto-week" data-week="${h.monday}" aria-label="Week of ${AP.dayMonth(h.monday)}: ${fmtMoney(h.spent)}">
                <span class="hist-track">
                  ${budget > 0 ? `<i class="hist-budget" style="bottom:${(budget / histMax) * 100}%"></i>` : ''}
                  <span class="hist-bar hist-bar--${AP.budgetClass(h.spent, budget)}" style="height:${(h.spent / histMax) * 100}%">
                    <span class="hist-val">${h.spent ? '$' + Math.round(h.spent) : ''}</span></span>
                </span>
                <span class="hist-label">${AP.parseISO(h.monday).getDate()}/${AP.parseISO(h.monday).getMonth() + 1}</span>
              </button>`).join('')}
          </div>
          <p class="muted small">Dashed line is your budget. Tap a week to open it.</p>
        </section>
        <section class="card">
          <header class="card-head"><h3>Best protein for your money</h3></header>
          ${value.length ? value.map((x) => `
            <div class="hrow hrow--wide">
              <span class="hrow-label">${AP.catIcon(x.p.category)} ${esc(x.p.name)}</span>
              <div class="bar bar--thin"><span style="width:${(x.gramsPerDollar / valueMax) * 100}%"></span></div>
              <span class="hrow-val">${fmtNum(x.gramsPerDollar, 1)} g/$</span>
            </div>`).join('') + '<p class="muted small">Grams of protein per dollar, from the last price you paid.</p>' : '<p class="muted">Add purchases to compare them.</p>'}
        </section>
      </div>

      <section class="card">
        <header class="card-head"><h3>Bought this week</h3><button class="btn btn--ghost btn--sm" data-action="new-purchase">＋ Add</button></header>
        ${bought.length ? `<ul class="rows">${bought.map((p) => `
          <li><button class="row" data-action="edit-purchase" data-id="${p.id}">
            <span class="item-icon" aria-hidden="true">${AP.catIcon(p.category)}</span>
            <span class="item-main"><span class="item-name">${esc(p.name)}</span><span class="item-sub">${AP.weekdayShort(p.date)} ${AP.dayMonth(p.date)} · ${AP.fmtPurchaseQty(p)}</span></span>
            <span class="item-cost">${fmtMoney(p.price)}</span>
          </button></li>`).join('')}</ul>` : '<p class="muted">Nothing bought this week yet.</p>'}
      </section>`;
  }

  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-budget]')) return;
    AP.state.settings.budget = Math.max(0, AP.num(e.target.value));
    AP.commit();
    AP.toast('Budget updated');
  });

  Object.assign((AP.actions = AP.actions || {}), {
    'goto-week': (el) => { AP.ui.week = el.dataset.week; AP.commit(); },
  });

  (AP.views = AP.views || {}).budget = { title: 'Budget', weekNav: true, render };
})();
