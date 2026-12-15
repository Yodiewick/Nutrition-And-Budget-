/* Weekly planner: Monday–Sunday, four meals a day, items drawn from purchases. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;
  const DEFAULT_AMT = { pc: 1, g: 200, ml: 250 };

  function render() {
    const { state, ui } = AP;
    const days = AP.weekDays(ui.week);
    if (!days.includes(ui.day)) ui.day = days.includes(AP.todayISO()) ? AP.todayISO() : days[0];
    const week = AP.weekTotals(state, ui.week);
    const pmap = AP.purchaseMap(state);
    const used = AP.usage(state);
    const warnings = AP.limitWarnings(state, days);
    const spent = AP.weekSpend(state, ui.week).reduce((s, p) => s + p.price, 0);
    const budget = state.settings.budget;
    const today = AP.todayISO();

    const strip = week.days.map((d) => `
      <button class="day-chip ${d.date === ui.day ? 'is-active' : ''} ${d.date === today ? 'is-today' : ''}"
        data-action="select-day" data-date="${d.date}" aria-pressed="${d.date === ui.day}">
        <span class="day-chip-name">${AP.weekdayShort(d.date)}</span>
        <span class="day-chip-num">${AP.parseISO(d.date).getDate()}</span>
        <span class="day-chip-cost">${d.count ? fmtMoney(d.cost) : '–'}</span>
      </button>`).join('');

    const cards = week.days.map((d) => dayCard(d, pmap, used, warnings.filter((w) => w.date === d.date), d.date === ui.day, d.date === today)).join('');

    return `
      <section class="summary card">
        <div class="stat">
          <span class="stat-label">Food planned this week</span>
          <span class="stat-value">${fmtMoney(week.cost)}</span>
        </div>
        <div class="stat stat--wide">
          <span class="stat-label">Spent ${fmtMoney(spent)} of ${fmtMoney(budget)} budget</span>
          ${AP.budgetBar(spent, budget)}
        </div>
        <div class="stat">
          <span class="stat-label">Protein / planned day</span>
          <span class="stat-value">${fmtNum(week.nut.protein / Math.max(1, week.days.filter((d) => d.count).length), 0)} g</span>
        </div>
        ${warnings.length ? `<button class="notice notice--warn notice--btn" data-action="go" data-view="nutrition">
          ⚠️ ${warnings.length} upper-limit ${warnings.length === 1 ? 'notice' : 'notices'} this week — see Nutrition</button>` : ''}
      </section>
      <nav class="day-strip" aria-label="Days of the week">${strip}</nav>
      <div class="days">${cards}</div>`;
  }

  function dayCard(d, pmap, used, warns, selected, isToday) {
    const meals = AP.MEALS.map((m) => {
      const entries = (AP.state.plan[d.date] || {})[m.key] || [];
      const mt = d.meals[m.key];
      const items = entries.map((e) => {
        const p = pmap.get(e.pid);
        if (!p) return '';
        const early = AP.isTooEarly(p, d.date);
        const over = (used.get(p.id) || 0) > AP.baseQty(p) + 1e-9;
        const flag = early ? 'Planned before bought' : over ? 'More than you bought' : '';
        return `<li><button class="item ${flag ? 'is-bad' : ''}" data-action="edit-entry" data-date="${d.date}" data-meal="${m.key}" data-id="${e.id}">
          <span class="item-icon" aria-hidden="true">${AP.catIcon(p.category)}</span>
          <span class="item-main"><span class="item-name">${esc(p.name)}</span>
            <span class="item-sub">${AP.fmtAmount(e.amt, AP.baseOf(p))}${flag ? ` · <b>${flag}</b>` : ''}</span></span>
          <span class="item-cost">${fmtMoney(AP.itemCost(p, e.amt))}</span>
        </button></li>`;
      }).join('');
      return `
        <section class="meal">
          <header class="meal-head">
            <h4>${m.label}</h4>
            ${entries.length ? `<span class="meal-meta">${fmtNum(mt.nut.protein, 0)} g protein · <b>${fmtMoney(mt.cost)}</b></span>` : ''}
          </header>
          ${items ? `<ul class="items">${items}</ul>` : ''}
          <button class="add-btn" data-action="add-entry" data-date="${d.date}" data-meal="${m.key}">＋ Add to ${m.label.toLowerCase()}</button>
        </section>`;
    }).join('');

    return `
      <article class="day card ${selected ? 'is-selected' : ''}" aria-label="${AP.weekdayLong(d.date)}">
        <header class="day-head">
          <div>
            <h3>${AP.weekdayLong(d.date)} ${isToday ? '<span class="pill">Today</span>' : ''}</h3>
            <span class="muted">${AP.dayMonth(d.date)}</span>
          </div>
          <div class="day-cost">${fmtMoney(d.cost)}</div>
        </header>
        <div class="day-macros">
          <span><b>${fmtNum(d.nut.protein, 0)}</b> g protein</span>
          <span><b>${fmtNum(d.nut.fat, 0)}</b> g fat</span>
          <span><b>${fmtNum(d.nut.carbs, 0)}</b> g carbs</span>
          <span class="kcal">${fmtNum(d.nut.kcal, 0)} kcal</span>
        </div>
        ${warns.map((w) => `<div class="notice notice--warn small">⚠️ ${esc(AP.NUT_BY_KEY[w.key].label)} ${fmtNum(w.value)} ${AP.NUT_BY_KEY[w.key].unit} is above your ${fmtNum(w.limit)} ${AP.NUT_BY_KEY[w.key].unit} limit</div>`).join('')}
        ${meals}
        <footer class="day-foot">
          <button class="btn btn--ghost btn--sm" data-action="copy-day" data-date="${d.date}">Copy day…</button>
          ${d.count ? `<button class="btn btn--ghost btn--sm" data-action="clear-day" data-date="${d.date}">Clear day</button>` : ''}
        </footer>
      </article>`;
  }

  /* ---------- Add item ---------- */
  function openAddEntry(date, meal) {
    const { state } = AP;
    const used = AP.usage(state);
    const mealLabel = AP.MEALS.find((m) => m.key === meal).label;
    const catOrder = AP.CATEGORIES.map((c) => c.key);
    const avail = state.purchases
      .filter((p) => p.date <= date)
      .sort((a, b) => catOrder.indexOf(a.category) - catOrder.indexOf(b.category) || a.name.localeCompare(b.name));
    const later = state.purchases.filter((p) => p.date > date).length;

    const title = `Add to ${mealLabel} · ${AP.weekdayShort(date)} ${AP.dayMonth(date)}`;
    if (!avail.length) {
      AP.openSheet({
        title,
        body: AP.emptyState('🛒', 'Nothing bought yet for this day',
          `Items can be planned from the day they were bought.${later ? ` ${later} purchase${later > 1 ? 's are' : ' is'} dated later.` : ''}`,
          `<button class="btn btn--primary" data-action="new-purchase" data-date="${date}">Add a purchase</button>`),
      });
      return;
    }
    const list = avail.map((p) => {
      const left = AP.baseQty(p) - (used.get(p.id) || 0);
      return `<li><button class="pick" data-pid="${p.id}" data-search="${esc(p.name.toLowerCase())} ${esc(p.category.toLowerCase())}">
        <span class="item-icon" aria-hidden="true">${AP.catIcon(p.category)}</span>
        <span class="item-main"><span class="item-name">${esc(p.name)}</span>
          <span class="item-sub">${AP.unitPriceLabel(p)} · bought ${AP.weekdayShort(p.date)} ${AP.dayMonth(p.date)}</span></span>
        <span class="pick-left ${left < -1e-9 ? 'text-bad' : left <= 1e-9 ? 'muted' : ''}">${left < -1e-9 ? 'Over ' + AP.fmtAmount(-left, AP.baseOf(p)) : AP.fmtAmount(Math.max(0, left), AP.baseOf(p)) + ' left'}</span>
      </button></li>`;
    }).join('');

    AP.openSheet({
      title,
      body: `
        ${avail.length > 6 ? `<input class="search" type="search" placeholder="Search your foods" aria-label="Search your foods">` : ''}
        <ul class="pick-list">${list}</ul>
        ${later ? `<p class="muted small">${later} purchase${later > 1 ? 's are' : ' is'} hidden because ${later > 1 ? 'they were' : 'it was'} bought after this day.</p>` : ''}`,
      onMount(el) {
        const search = el.querySelector('.search');
        search && search.addEventListener('input', () => {
          const q = search.value.trim().toLowerCase();
          el.querySelectorAll('.pick').forEach((b) => { b.parentElement.hidden = q && !b.dataset.search.includes(q); });
        });
        el.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => {
          const p = state.purchases.find((x) => x.id === b.dataset.pid);
          showAmountStep(el, p, date, meal, used);
        }));
      },
    });
  }

  function lastAmount(pid) {
    let last = null;
    for (const { entry } of AP.allEntries(AP.state)) if (entry.pid === pid) last = entry.amt;
    return last;
  }

  function showAmountStep(el, p, date, meal, used) {
    const left = AP.baseQty(p) - (used.get(p.id) || 0);
    const base = AP.baseOf(p);
    const start = lastAmount(p.id) ?? (base === 'pc' ? Math.min(DEFAULT_AMT.pc, Math.max(1, left)) : DEFAULT_AMT[base]);
    const body = el.querySelector('.sheet-body');
    body.innerHTML = `
      <div class="picked">
        <span class="item-icon" aria-hidden="true">${AP.catIcon(p.category)}</span>
        <div><div class="item-name">${esc(p.name)}</div>
        <div class="item-sub">${AP.fmtAmount(Math.max(0, left), base)} left · ${AP.unitPriceLabel(p)}</div></div>
      </div>
      <h3 class="field-label">How much?</h3>
      ${AP.amountPicker(p, start, left)}
      <div class="btn-row">
        <button class="btn btn--ghost" data-back>Back</button>
        <button class="btn btn--primary" data-add>Add</button>
      </div>`;
    const getAmt = AP.bindAmountPicker(body, p, { left });
    body.querySelector('[data-back]').addEventListener('click', () => openAddEntry(date, meal));
    body.querySelector('[data-add]').addEventListener('click', () => {
      const amt = getAmt();
      if (!(amt > 0)) return AP.toast('Enter an amount above zero.');
      const day = ensureDay(date);
      day[meal].push({ id: AP.uid(), pid: p.id, amt });
      AP.closeSheet();
      AP.commit();
      AP.toast(`Added ${AP.fmtAmount(amt, base)} ${p.name}`);
    });
  }

  function ensureDay(date) {
    const plan = AP.state.plan;
    if (!plan[date]) plan[date] = Object.fromEntries(AP.MEALS.map((m) => [m.key, []]));
    return plan[date];
  }
  function pruneDay(date) {
    const day = AP.state.plan[date];
    if (day && AP.MEALS.every((m) => !(day[m.key] || []).length)) delete AP.state.plan[date];
  }

  /* ---------- Edit item ---------- */
  function openEditEntry(date, meal, id) {
    const { state } = AP;
    const day = state.plan[date];
    const entry = day && day[meal].find((e) => e.id === id);
    if (!entry) return;
    const p = state.purchases.find((x) => x.id === entry.pid);
    const used = AP.usage(state);
    const left = AP.baseQty(p) - (used.get(p.id) || 0) + entry.amt;
    const mealOptions = AP.MEALS.map((m) => `<option value="${m.key}" ${m.key === meal ? 'selected' : ''}>${m.label}</option>`).join('');
    AP.openSheet({
      title: `${p.name} · ${AP.weekdayShort(date)} ${AP.dayMonth(date)}`,
      body: `
        ${AP.isTooEarly(p, date) ? `<div class="notice notice--bad">This was bought on ${AP.fmtDate(p.date)}, after this day. Move it to a later day or change the purchase date.</div>` : ''}
        <h3 class="field-label">How much?</h3>
        ${AP.amountPicker(p, entry.amt, left)}
        <label class="field"><span>Meal</span><select name="meal">${mealOptions}</select></label>
        <div class="btn-row">
          <button class="btn btn--danger-ghost" data-remove>Remove</button>
          <button class="btn btn--primary" data-save>Save</button>
        </div>`,
      onMount(el) {
        const getAmt = AP.bindAmountPicker(el, p, { left });
        el.querySelector('[data-remove]').addEventListener('click', () => {
          day[meal] = day[meal].filter((e) => e.id !== id);
          pruneDay(date);
          AP.closeSheet();
          AP.commit();
          AP.toast(`Removed ${p.name}`);
        });
        el.querySelector('[data-save]').addEventListener('click', () => {
          const amt = getAmt();
          if (!(amt > 0)) return AP.toast('Enter an amount above zero, or tap Remove.');
          entry.amt = amt;
          const newMeal = el.querySelector('select[name=meal]').value;
          if (newMeal !== meal) {
            day[meal] = day[meal].filter((e) => e.id !== id);
            day[newMeal].push(entry);
          }
          AP.closeSheet();
          AP.commit();
        });
      },
    });
  }

  /* ---------- Copy / clear day ---------- */
  function openCopyDay(date) {
    const targets = [...AP.weekDays(AP.ui.week), ...AP.weekDays(AP.addDays(AP.ui.week, 7))].filter((d) => d !== date);
    const buttons = targets.map((d) => `<button class="chip chip--lg" data-to="${d}">${AP.weekdayShort(d)} ${AP.dayMonth(d)}</button>`).join('');
    AP.openSheet({
      title: `Copy ${AP.weekdayLong(date)} to…`,
      body: `<p class="muted">Adds this day's meals to the day you pick. Items bought after that day are skipped.</p><div class="chips">${buttons}</div>`,
      onMount(el) {
        el.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => {
          const to = b.dataset.to;
          const src = AP.state.plan[date] || {};
          const pmap = AP.purchaseMap(AP.state);
          let copied = 0, skipped = 0;
          const dest = ensureDay(to);
          for (const m of AP.MEALS) for (const e of src[m.key] || []) {
            const p = pmap.get(e.pid);
            if (!p || AP.isTooEarly(p, to)) { skipped++; continue; }
            dest[m.key].push({ id: AP.uid(), pid: e.pid, amt: e.amt });
            copied++;
          }
          pruneDay(to);
          AP.closeSheet();
          AP.commit();
          AP.toast(`Copied ${copied} item${copied === 1 ? '' : 's'} to ${AP.weekdayShort(to)}${skipped ? ` (${skipped} skipped)` : ''}`);
        }));
      },
    });
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'select-day': (el) => { AP.ui.day = el.dataset.date; AP.commit(); },
    'add-entry': (el) => openAddEntry(el.dataset.date, el.dataset.meal),
    'edit-entry': (el) => openEditEntry(el.dataset.date, el.dataset.meal, el.dataset.id),
    'copy-day': (el) => openCopyDay(el.dataset.date),
    'clear-day': (el) => {
      if (!confirm(`Clear everything planned on ${AP.weekdayLong(el.dataset.date)}?`)) return;
      delete AP.state.plan[el.dataset.date];
      AP.commit();
    },
  });

  (AP.views = AP.views || {}).planner = { title: 'Planner', weekNav: true, render };
})();
