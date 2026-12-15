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
    const plannedDays = week.days.filter((d) => d.count).length;

    const strip = week.days.map((d) => `
      <button class="day-chip ${d.date === ui.day ? 'is-active' : ''} ${d.date === today ? 'is-today' : ''}"
        data-action="select-day" data-date="${d.date}" aria-pressed="${d.date === ui.day}">
        <span class="day-chip-name">${AP.weekdayShort(d.date)}</span>
        <span class="day-chip-num">${AP.parseISO(d.date).getDate()}</span>
        <span class="day-chip-cost">${d.count ? fmtMoney(d.cost) : '–'}</span>
        ${warnings.some((w) => w.date === d.date) ? '<i class="day-chip-dot" aria-label="Upper-limit notice"></i>' : ''}
      </button>`).join('');

    const cards = week.days.map((d) => dayCard(d, pmap, used, warnings.filter((w) => w.date === d.date), d.date === ui.day, d.date === today)).join('');

    return `
      <section class="summary card">
        <div class="stat">
          <span class="stat-label">Food planned this week</span>
          <span class="stat-value">${fmtMoney(week.cost)}</span>
        </div>
        <button class="stat stat--wide stat--btn" data-action="go" data-view="budget">
          <span class="stat-label">Spent ${fmtMoney(spent)} of ${fmtMoney(budget)} budget</span>
          ${AP.budgetBar(spent, budget)}
        </button>
        <div class="stat">
          <span class="stat-label">Protein / planned day</span>
          <span class="stat-value">${fmtNum(week.nut.protein / Math.max(1, plannedDays), 0)} g</span>
        </div>
        ${warnings.length ? `<button class="notice notice--warn notice--btn" data-action="go" data-view="nutrition">
          ⚠️ ${warnings.length} upper-limit ${warnings.length === 1 ? 'notice' : 'notices'} this week — see Nutrition</button>` : ''}
      </section>
      <nav class="day-strip" aria-label="Days of the week">${strip}</nav>
      <div class="days" data-swipe-days>${cards}</div>
      <p class="swipe-hint muted small">Swipe left or right to change day</p>
      <div class="toolbar toolbar--wrap">
        <button class="btn btn--ghost btn--grow" data-action="copy-week">Copy this week to next week</button>
        ${plannedDays ? '<button class="btn btn--ghost btn--grow" data-action="clear-week">Clear this week</button>' : ''}
      </div>`;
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
          ${AP.iconTile(p)}
          <span class="item-main"><span class="item-name">${esc(p.name)}</span>
            <span class="item-sub">${AP.fmtAmount(e.amt, AP.baseOf(p))}${flag ? ` · <b>${flag}</b>` : ''}</span></span>
          <span class="item-cost">${fmtMoney(AP.itemCost(p, e.amt))}</span>
        </button></li>`;
      }).join('');
      return `
        <section class="meal">
          <header class="meal-head">
            <h4>${m.label}</h4>
            ${entries.length ? `<span class="meal-meta">${fmtNum(mt.nut.protein, 0)} g protein · <b>${fmtMoney(mt.cost)}</b></span>
              <button class="meal-more" data-action="meal-menu" data-date="${d.date}" data-meal="${m.key}" aria-label="${m.label} options">•••</button>` : ''}
          </header>
          ${items ? `<ul class="items">${items}</ul>` : ''}
          <button class="add-btn" data-action="add-entry" data-date="${d.date}" data-meal="${m.key}">＋ Add to ${m.label.toLowerCase()}</button>
        </section>`;
    }).join('');

    const low = d.count ? AP.lowNutrients(AP.state, d.nut) : [];
    const lowHtml = d.count
      ? `<div class="day-low ${low.length ? '' : 'is-good'}">${low.length
        ? `Below target: ${low.map((k) => esc(shortLabel(k))).join(', ')}`
        : '✓ All key nutrients on target'}</div>` : '';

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
        ${d.count ? (() => {
          const t = AP.state.settings.targets.protein || 0;
          const pct = t ? (d.nut.protein / t) * 100 : 0;
          return `<div class="day-protein" title="Protein vs your ${fmtNum(t)} g target">
            <div class="bar bar--thin ${pct >= 100 ? 'bar--good' : ''}"><span style="width:${Math.min(100, pct)}%"></span></div>
            <span>${fmtNum(pct, 0)}% of protein target</span></div>`;
        })() : ''}
        ${lowHtml}
        ${warns.map((w) => `<div class="notice notice--warn small">⚠️ ${esc(AP.NUT_BY_KEY[w.key].label)} ${fmtNum(w.value)} ${AP.NUT_BY_KEY[w.key].unit} is above your ${fmtNum(w.limit)} ${AP.NUT_BY_KEY[w.key].unit} limit</div>`).join('')}
        ${meals}
        <footer class="day-foot">
          <button class="btn btn--ghost btn--sm" data-action="copy-day" data-date="${d.date}">Copy day…</button>
          ${d.count ? `<button class="btn btn--ghost btn--sm" data-action="clear-day" data-date="${d.date}">Clear day</button>` : ''}
        </footer>
      </article>`;
  }
  const shortLabel = (k) => ({ omega3: 'omega-3', b12: 'B12', vitA: 'vitamin A' }[k] || AP.NUT_BY_KEY[k].label.toLowerCase());

  /* ---------- Plan helpers ---------- */
  function ensureDay(date) {
    const plan = AP.state.plan;
    if (!plan[date]) plan[date] = Object.fromEntries(AP.MEALS.map((m) => [m.key, []]));
    return plan[date];
  }
  function pruneDay(date) {
    const day = AP.state.plan[date];
    if (day && AP.MEALS.every((m) => !(day[m.key] || []).length)) delete AP.state.plan[date];
  }
  function lastAmount(pid) {
    let last = null;
    for (const { entry } of AP.allEntries(AP.state)) if (entry.pid === pid) last = entry.amt;
    return last;
  }
  const defaultAmount = (p, left) => {
    const base = AP.baseOf(p);
    return lastAmount(p.id) ?? (base === 'pc' ? Math.min(DEFAULT_AMT.pc, Math.max(1, left)) : DEFAULT_AMT[base]);
  };

  /**
   * Copy one day's items to another day. Each food is matched by name to a purchase you have on
   * that day (the one with most left), so repeats draw from newer stock where there is some.
   */
  function copyEntries(from, to, onlyMeal) {
    const { state } = AP;
    const src = state.plan[from] || {};
    const pmap = AP.purchaseMap(state);
    const used = AP.usage(state);
    let copied = 0;
    const skipped = [];
    const dest = ensureDay(to);
    for (const m of AP.MEALS) {
      if (onlyMeal && m.key !== onlyMeal) continue;
      for (const e of [...(src[m.key] || [])]) {
        const orig = pmap.get(e.pid);
        if (!orig) continue;
        const p = AP.resolveByName(state, orig.name, to, used) || (AP.isTooEarly(orig, to) ? null : orig);
        if (!p) { skipped.push(orig.name); continue; }
        dest[m.key].push({ id: AP.uid(), pid: p.id, amt: e.amt });
        used.set(p.id, (used.get(p.id) || 0) + e.amt);
        copied++;
      }
    }
    pruneDay(to);
    return { copied, skipped };
  }

  function addSavedMeal(saved, date, meal) {
    const { state } = AP;
    const used = AP.usage(state);
    const day = ensureDay(date);
    const skipped = [];
    let added = 0;
    for (const item of saved.items) {
      const p = AP.resolveByName(state, item.name, date, used);
      if (!p) { skipped.push(item.name); continue; }
      day[meal].push({ id: AP.uid(), pid: p.id, amt: item.amt });
      used.set(p.id, (used.get(p.id) || 0) + item.amt);
      added++;
    }
    pruneDay(date);
    return { added, skipped };
  }

  const skippedNote = (skipped) => skipped.length ? ` · not bought yet: ${[...new Set(skipped)].join(', ')}` : '';

  /* ---------- Add item ---------- */
  function openAddEntry(date, meal) {
    const { state } = AP;
    const used = AP.usage(state);
    const mealLabel = AP.MEALS.find((m) => m.key === meal).label;
    const catOrder = AP.CATEGORIES.map((c) => c.key);
    const avail = state.purchases.filter((p) => p.date <= date);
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

    // Foods planned recently come first, then the rest by category.
    const recency = new Map();
    Object.keys(state.plan).sort().forEach((d, i) => {
      for (const m of AP.MEALS) for (const e of state.plan[d][m.key] || []) recency.set(e.pid, i);
    });
    const sorted = [...avail].sort((a, b) =>
      (recency.get(b.id) ?? -1) - (recency.get(a.id) ?? -1) ||
      catOrder.indexOf(a.category) - catOrder.indexOf(b.category) || a.name.localeCompare(b.name));

    const row = (p) => {
      const base = AP.baseOf(p);
      const left = AP.baseQty(p) - (used.get(p.id) || 0);
      const quick = defaultAmount(p, left);
      return `<li class="pick-row" data-search="${esc(p.name.toLowerCase())} ${esc(p.category.toLowerCase())}">
        <button class="pick" data-pid="${p.id}">
          ${AP.iconTile(p)}
          <span class="item-main"><span class="item-name">${esc(p.name)}</span>
            <span class="item-sub ${left < -1e-9 ? 'text-bad' : ''}">${left < -1e-9 ? 'Over by ' + AP.fmtAmount(-left, base) : AP.fmtAmount(Math.max(0, left), base) + ' left'} · ${AP.unitPriceLabel(p)}</span></span>
        </button>
        <button class="quick-add" data-quick="${p.id}" data-amt="${quick}" aria-label="Add ${AP.fmtAmount(quick, base)} of ${esc(p.name)}">＋ ${esc(shortAmount(quick, base))}</button>
      </li>`;
    };

    const savedMeals = state.meals.map((m) => {
      const ok = m.items.every((i) => AP.resolveByName(state, i.name, date, used));
      return `<button class="chip chip--lg ${ok ? '' : 'chip--dim'}" data-saved="${m.id}">⭐ ${esc(m.name)}</button>`;
    }).join('');

    AP.openSheet({
      title,
      body: `
        ${savedMeals ? `<h3 class="field-label field-label--first">Saved meals</h3><div class="chips">${savedMeals}</div>
          <h3 class="field-label">Foods</h3>` : ''}
        ${avail.length > 4 ? `<input class="search" type="search" placeholder="Search your foods" aria-label="Search your foods">` : ''}
        <ul class="pick-list">${sorted.map(row).join('')}</ul>
        <p class="muted small">Tap ＋ to add the usual amount, or tap a food to choose how much.${later ? ` ${later} purchase${later > 1 ? 's' : ''} bought after this day ${later > 1 ? 'are' : 'is'} hidden.` : ''}</p>`,
      onMount(el) {
        const search = el.querySelector('.search');
        search && search.addEventListener('input', () => {
          const q = search.value.trim().toLowerCase();
          el.querySelectorAll('.pick-row').forEach((r) => { r.hidden = q && !r.dataset.search.includes(q); });
        });
        el.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => {
          const p = state.purchases.find((x) => x.id === b.dataset.pid);
          showAmountStep(el, p, date, meal, used);
        }));
        el.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => {
          const p = state.purchases.find((x) => x.id === b.dataset.quick);
          const amt = Number(b.dataset.amt);
          ensureDay(date)[meal].push({ id: AP.uid(), pid: p.id, amt });
          AP.closeSheet();
          AP.commit();
          undoToast(`Added ${AP.fmtAmount(amt, AP.baseOf(p))} ${p.name}`, date, meal);
        }));
        el.querySelectorAll('[data-saved]').forEach((b) => b.addEventListener('click', () => {
          const saved = state.meals.find((m) => m.id === b.dataset.saved);
          const { added, skipped } = addSavedMeal(saved, date, meal);
          AP.closeSheet();
          AP.commit();
          AP.toast(added ? `Added ${saved.name}${skippedNote(skipped)}` : `Nothing added${skippedNote(skipped)}`);
        }));
      },
    });
  }
  const shortAmount = (amt, base) => (base === 'pc' ? AP.fmtNum(amt) : AP.fmtAmount(amt, base));

  /** Toast with Undo that removes the item just added. */
  function undoToast(msg, date, meal) {
    const day = AP.state.plan[date];
    const added = day && day[meal].at(-1);
    AP.toast(msg, {
      action: 'Undo',
      onAction: () => {
        const d = AP.state.plan[date];
        if (!d) return;
        d[meal] = d[meal].filter((e) => e !== added && e.id !== added.id);
        pruneDay(date);
        AP.commit();
      },
    });
  }

  function showAmountStep(el, p, date, meal, used) {
    const left = AP.baseQty(p) - (used.get(p.id) || 0);
    const base = AP.baseOf(p);
    const body = el.querySelector('.sheet-body');
    body.innerHTML = `
      <div class="picked">
        ${AP.iconTile(p)}
        <div><div class="item-name">${esc(p.name)}</div>
        <div class="item-sub">${AP.fmtAmount(Math.max(0, left), base)} left · ${AP.unitPriceLabel(p)}</div></div>
      </div>
      <h3 class="field-label">How much?</h3>
      ${AP.amountPicker(p, defaultAmount(p, left), left)}
      <div class="btn-row">
        <button class="btn btn--ghost" data-back>Back</button>
        <button class="btn btn--primary" data-add>Add</button>
      </div>`;
    body.scrollTop = 0;
    const getAmt = AP.bindAmountPicker(body, p, { left });
    body.querySelector('[data-back]').addEventListener('click', () => openAddEntry(date, meal));
    body.querySelector('[data-add]').addEventListener('click', () => {
      const amt = getAmt();
      if (!(amt > 0)) return AP.toast('Enter an amount above zero.');
      ensureDay(date)[meal].push({ id: AP.uid(), pid: p.id, amt });
      AP.closeSheet();
      AP.commit();
      undoToast(`Added ${AP.fmtAmount(amt, base)} ${p.name}`, date, meal);
    });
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
    const next = AP.addDays(date, 1);
    const mealOptions = AP.MEALS.map((m) => `<option value="${m.key}" ${m.key === meal ? 'selected' : ''}>${m.label}</option>`).join('');
    AP.openSheet({
      title: `${p.name} · ${AP.weekdayShort(date)} ${AP.dayMonth(date)}`,
      body: `
        ${AP.isTooEarly(p, date) ? `<div class="notice notice--bad">This was bought on ${AP.fmtDate(p.date)}, after this day. Move it to a later day or change the purchase date.</div>` : ''}
        <h3 class="field-label field-label--first">How much?</h3>
        ${AP.amountPicker(p, entry.amt, left)}
        <label class="field field--spaced"><span>Meal</span><select name="meal">${mealOptions}</select></label>
        <div class="btn-row">
          <button class="btn btn--danger-ghost" data-remove>Remove</button>
          <button class="btn btn--ghost" data-copy>Copy to ${AP.weekdayShort(next)}</button>
          <button class="btn btn--primary" data-save>Save</button>
        </div>`,
      onMount(el) {
        const getAmt = AP.bindAmountPicker(el, p, { left });
        el.querySelector('[data-remove]').addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(`Removed ${p.name}`, () => {
            day[meal] = day[meal].filter((e) => e.id !== id);
            pruneDay(date);
          });
        });
        el.querySelector('[data-copy]').addEventListener('click', () => {
          const amt = getAmt();
          const target = AP.resolveByName(state, p.name, next, AP.usage(state)) || (AP.isTooEarly(p, next) ? null : p);
          if (!target || !(amt > 0)) return AP.toast('Nothing to copy');
          ensureDay(next)[meal].push({ id: AP.uid(), pid: target.id, amt });
          AP.closeSheet();
          AP.commit();
          undoToast(`Copied ${p.name} to ${AP.weekdayShort(next)}`, next, meal);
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

  /* ---------- Meal options: save as saved meal, copy, clear ---------- */
  function openMealMenu(date, meal) {
    const { state } = AP;
    const entries = (state.plan[date] || {})[meal] || [];
    const pmap = AP.purchaseMap(state);
    const mealLabel = AP.MEALS.find((m) => m.key === meal).label;
    const summary = entries.map((e) => pmap.get(e.pid)).filter(Boolean).map((p) => p.name).join(', ');
    AP.openSheet({
      title: `${mealLabel} · ${AP.weekdayShort(date)} ${AP.dayMonth(date)}`,
      body: `
        <p class="muted">${esc(summary)}</p>
        <form class="form" data-save-meal>
          <label class="field"><span>Save as a meal you can add in one tap</span>
            <input name="name" required maxlength="60" placeholder="e.g. Steak & eggs" value="${esc(defaultMealName(entries, pmap))}"></label>
          <button class="btn btn--primary" type="submit">⭐ Save meal</button>
        </form>
        <h3 class="field-label">Copy this ${mealLabel.toLowerCase()} to</h3>
        <div class="chips">${[1, 2, 3, 4, 5, 6, 7].map((n) => AP.addDays(date, n))
          .map((d) => `<button class="chip chip--lg" data-to="${d}">${AP.weekdayShort(d)} ${AP.parseISO(d).getDate()}</button>`).join('')}</div>
        <div class="btn-row"><button class="btn btn--danger-ghost" data-clear>Clear ${mealLabel.toLowerCase()}</button></div>`,
      onMount(el) {
        el.querySelector('[data-save-meal]').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = e.target.elements.name.value.trim() || mealLabel;
          const items = entries.map((x) => ({ name: pmap.get(x.pid)?.name, amt: x.amt })).filter((x) => x.name);
          state.meals.push({ id: AP.uid(), name, items });
          AP.closeSheet();
          AP.commit();
          AP.toast(`Saved “${name}” — find it under ＋ Add`);
        });
        el.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => {
          const to = b.dataset.to;
          AP.closeSheet();
          AP.withUndo((r) => `Copied to ${AP.weekdayShort(to)}${skippedNote(r.skipped)}`, () => copyEntries(date, to, meal));
        }));
        el.querySelector('[data-clear]').addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(`Cleared ${mealLabel.toLowerCase()}`, () => {
            state.plan[date][meal] = [];
            pruneDay(date);
          });
        });
      },
    });
  }
  function defaultMealName(entries, pmap) {
    const names = entries.map((e) => pmap.get(e.pid)?.name).filter(Boolean).map((n) => n.replace(/\s*\(.*?\)\s*/g, '').trim());
    return [...new Set(names)].slice(0, 3).join(' & ');
  }

  /* ---------- Copy / clear day and week ---------- */
  function openCopyDay(date) {
    const targets = [...AP.weekDays(AP.ui.week), ...AP.weekDays(AP.addDays(AP.ui.week, 7))].filter((d) => d !== date);
    const buttons = targets.map((d) => `<button class="chip chip--lg" data-to="${d}">${AP.weekdayShort(d)} ${AP.dayMonth(d)}</button>`).join('');
    AP.openSheet({
      title: `Copy ${AP.weekdayLong(date)} to…`,
      body: `<p class="muted">Adds this day's meals to the day you pick, using food you've bought by then.</p><div class="chips">${buttons}</div>`,
      onMount(el) {
        el.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => {
          const to = b.dataset.to;
          AP.closeSheet();
          AP.withUndo((r) => `Copied ${r.copied} item${r.copied === 1 ? '' : 's'} to ${AP.weekdayShort(to)}${skippedNote(r.skipped)}`,
            () => copyEntries(date, to));
        }));
      },
    });
  }

  function copyWeek() {
    const from = AP.ui.week;
    const before = JSON.stringify(AP.state);
    let copied = 0;
    const skipped = [];
    for (const d of AP.weekDays(from)) {
      const r = copyEntries(d, AP.addDays(d, 7));
      copied += r.copied;
      skipped.push(...r.skipped);
    }
    if (!copied && !skipped.length) return AP.toast('Nothing planned this week to copy');
    AP.ui.week = AP.addDays(from, 7);
    AP.ui.day = AP.addDays(AP.ui.day, 7);
    AP.commit();
    AP.toast(`Copied ${copied} item${copied === 1 ? '' : 's'} to next week · shortfalls go on your Shopping list`,
      { action: 'Undo', onAction: () => { AP.replaceState(JSON.parse(before)); AP.ui.week = from; AP.commit(); } });
  }

  /* ---------- Swipe between days (phone) ---------- */
  function shiftDay(dir) {
    const { ui } = AP;
    const next = AP.addDays(ui.day, dir);
    ui.day = next;
    ui.week = AP.mondayOf(next);
    AP.commit();
  }
  let touch = null;
  document.addEventListener('touchstart', (e) => {
    if (!e.target.closest('[data-swipe-days]') || innerWidth >= 900) return;
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.6) shiftDay(dx < 0 ? 1 : -1);
  });

  Object.assign((AP.actions = AP.actions || {}), {
    'select-day': (el) => { AP.ui.day = el.dataset.date; AP.commit(); },
    'add-entry': (el) => openAddEntry(el.dataset.date, el.dataset.meal),
    'edit-entry': (el) => openEditEntry(el.dataset.date, el.dataset.meal, el.dataset.id),
    'meal-menu': (el) => openMealMenu(el.dataset.date, el.dataset.meal),
    'copy-day': (el) => openCopyDay(el.dataset.date),
    'copy-week': copyWeek,
    'clear-day': (el) => AP.withUndo(`Cleared ${AP.weekdayLong(el.dataset.date)}`, () => { delete AP.state.plan[el.dataset.date]; }),
    'clear-week': () => AP.withUndo('Cleared this week', () => {
      for (const d of AP.weekDays(AP.ui.week)) delete AP.state.plan[d];
    }),
  });

  (AP.views = AP.views || {}).planner = { title: 'Planner', weekNav: true, render };
})();
