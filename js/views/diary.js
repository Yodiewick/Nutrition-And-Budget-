/* Diary: what you eat each day — daily totals, four meals, quick logging. */
(() => {
  const AP = window.AP;
  const { esc, fmtNum } = AP;
  const norm = (s) => String(s || '').trim().toLowerCase();
  const DEFAULT_AMT = { pc: 2, g: 200, ml: 250 };
  const MACRO_COLOR = { protein: 'var(--c-protein)', fat: 'var(--c-fat)', carbs: 'var(--c-carbs)' };
  const SHORT = { omega3: 'Omega-3', b12: 'B12', vitA: 'Vitamin A' };
  const shortLabel = (k) => SHORT[k] || AP.NUT_BY_KEY[k].label;

  /* ================= Helpers ================= */
  function ensureDay(date) {
    const plan = AP.state.plan;
    if (!plan[date]) plan[date] = Object.fromEntries(AP.MEALS.map((m) => [m.key, []]));
    return plan[date];
  }
  function pruneDay(date) {
    const day = AP.state.plan[date];
    if (day && AP.MEALS.every((m) => !(day[m.key] || []).length)) delete AP.state.plan[date];
  }
  /** Meal that fits the current time of day (used when you log from somewhere else). */
  function mealNow() {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h < 10.5 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks';
  }
  const mealLabel = (k) => AP.MEALS.find((m) => m.key === k).label;
  function lastAmount(name, base) {
    let last = null, lastDate = '';
    for (const { date, entry } of AP.allEntries(AP.state)) {
      if (norm(entry.name) === norm(name) && entry.base === base && date >= lastDate) { last = entry.amt; lastDate = date; }
    }
    return last;
  }
  /** Pantry item to draw from: only when it still has some left on that day. */
  function pantryFor(name, date, base, used = AP.usage(AP.state), extra = 0) {
    const p = AP.resolveByName(AP.state, name, date, used, base);
    if (!p) return null;
    const left = AP.baseQty(p) - (used.get(p.id) || 0) + extra;
    return left > 1e-9 ? { p, left } : null;
  }
  function dayLabel(date) {
    const today = AP.todayISO();
    if (date === today) return 'Today';
    if (date === AP.addDays(today, -1)) return 'Yesterday';
    if (date === AP.addDays(today, 1)) return 'Tomorrow';
    return AP.weekdayLong(date);
  }
  /** Foods you log most in the last 30 days — shown as one-tap chips. */
  function frequentFoods(limit = 8) {
    const since = AP.addDays(AP.todayISO(), -30);
    const by = new Map();
    for (const { date, entry } of AP.allEntries(AP.state)) {
      if (date < since) continue;
      const k = norm(entry.name);
      const cur = by.get(k) || { entry, times: 0, last: '' };
      cur.times++;
      if (date >= cur.last) { cur.last = date; cur.entry = entry; }
      by.set(k, cur);
    }
    return [...by.values()].sort((a, b) => b.times - a.times || b.last.localeCompare(a.last)).slice(0, limit).map((x) => x.entry);
  }

  /* ================= Render ================= */
  function render() {
    const { state, ui } = AP;
    const date = ui.day;
    const today = AP.todayISO();
    const t = AP.dayTotals(state, date);
    const targets = state.settings.targets;
    const future = date > today;
    const warns = AP.limitWarnings(state, [date]);

    // week strip around the selected day
    const monday = AP.mondayOf(date);
    const strip = AP.weekDays(monday).map((d) => {
      const dt = state.plan[d] ? AP.dayTotals(state, d) : null;
      const pct = dt && targets.protein ? Math.min(1, dt.nut.protein / targets.protein) : 0;
      return `<button class="dchip ${d === date ? 'is-active' : ''} ${d === today ? 'is-today' : ''} ${d > today ? 'is-future' : ''}"
          data-action="select-day" data-date="${d}" aria-pressed="${d === date}" aria-label="${AP.weekdayLong(d)} ${AP.dayMonth(d)}">
        <span class="dchip-name">${AP.weekdayShort(d).slice(0, 3)}</span>
        <span class="dchip-ring">${AP.ring(pct, { size: 34, stroke: 3.5, cls: pct >= 1 ? 'ring--good' : '' })}<b>${AP.parseISO(d).getDate()}</b></span>
      </button>`;
    }).join('');

    const header = `<nav class="dstrip" aria-label="Days this week">${strip}</nav>`;

    return `
      ${header}
      <div class="diary" data-swipe-days>
        <div class="diary-side">
          ${summaryCard(t, targets, future)}
          ${warns.map((w) => `<div class="notice notice--warn small">⚠️ ${esc(AP.NUT_BY_KEY[w.key].label)} is ${fmtNum(w.value)} ${AP.NUT_BY_KEY[w.key].unit} — above your ${fmtNum(w.limit)} ${AP.NUT_BY_KEY[w.key].unit} upper limit${w.source ? ` (mostly from ${esc(w.source)})` : ''}.</div>`).join('')}
          ${weightCard(date, t)}
          ${quickAdd(date)}
        </div>
        <div class="diary-main">
          ${future ? '<div class="notice small">📅 This day is in the future — anything here counts as a plan, not in your stats yet.</div>' : ''}
          ${!t.count ? emptyDay(date) : ''}
          ${AP.MEALS.map((m) => mealCard(date, m, t.meals[m.key])).join('')}
          <div class="toolbar toolbar--wrap diary-foot">
            ${t.count ? `<button class="btn btn--ghost btn--grow" data-action="copy-day" data-date="${date}">Copy this day…</button>
            <button class="btn btn--ghost btn--grow" data-action="clear-day" data-date="${date}">Clear day</button>` : ''}
          </div>
        </div>
      </div>`;
  }

  /** Date switcher shown in the top bar. */
  function topbar() {
    const date = AP.ui.day;
    const today = AP.todayISO();
    const near = Math.abs(AP.parseISO(date) - AP.parseISO(today)) <= 864e5;
    const sub = AP.fmtDate(date, {
      weekday: near ? 'long' : undefined, day: 'numeric', month: 'long',
      year: AP.parseISO(date).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
    return `<div class="date-nav">
      <button class="icon-btn icon-btn--sm" data-action="shift-day" data-dir="-1" aria-label="Previous day">‹</button>
      <button class="date-label" data-action="pick-date" aria-label="Pick a date"><b>${dayLabel(date)}</b><span>${sub}</span></button>
      <button class="icon-btn icon-btn--sm" data-action="shift-day" data-dir="1" aria-label="Next day">›</button>
      ${date !== today ? '<button class="today-btn" data-action="shift-day" data-dir="0">Today</button>' : ''}
    </div>`;
  }

  /** 85% · 240% · 16× — big multiples read better than four-digit percentages. */
  const fmtPct = (p) => (p >= 1000 ? `${fmtNum(p / 100, 0)}×` : `${fmtNum(p, 0)}%`);

  function summaryCard(t, targets, future) {
    const n = t.nut;
    const pt = targets.protein || 0;
    const pct = pt ? n.protein / pt : 0;
    const macro = (k) => {
      const tg = targets[k] || 0;
      const p = tg ? Math.min(100, (n[k] / tg) * 100) : 0;
      return `<div class="mac">
        <div class="mac-top"><span><i class="dot" style="background:${MACRO_COLOR[k]}"></i>${AP.NUT_BY_KEY[k].label}</span><b>${fmtNum(n[k], 0)}<small>${tg ? ' / ' + fmtNum(tg) : ''} g</small></b></div>
        <div class="bar bar--thin"><span style="width:${p}%;background:${MACRO_COLOR[k]}"></span></div>
      </div>`;
    };
    const micro = AP.NUTRIENTS.filter((x) => x.group === 'micro' && targets[x.key] > 0).map((x) => {
      const p = (n[x.key] / targets[x.key]) * 100;
      const lim = AP.state.settings.limits[x.key];
      const cls = lim > 0 && n[x.key] > lim ? 'is-bad' : p >= 100 ? 'is-good' : p >= 50 ? 'is-mid' : '';
      return `<span class="mchip ${cls}" title="${esc(x.label)}: ${fmtNum(n[x.key])} of ${fmtNum(targets[x.key])} ${x.unit}">
        <span class="mchip-fill" style="right:${100 - Math.min(100, p)}%"></span><span class="mchip-text"><span>${esc(shortLabel(x.key))}</span><b>${fmtPct(p)}</b></span></span>`;
    }).join('');
    const low = t.count ? AP.lowNutrients(AP.state, n) : [];
    return `
      <section class="card sum-card" data-action="day-details" role="button" tabindex="0" aria-label="See all nutrients for this day">
        <div class="sum-top">
          <div class="sum-ring">
            ${AP.ring(pct, { size: 128, stroke: 12, cls: pct >= 1 ? 'ring--good' : '' })}
            <div class="sum-ring-text"><b>${fmtNum(n.protein, 0)}</b><span>of ${fmtNum(pt)} g</span><small>protein</small></div>
          </div>
          <div class="sum-macros">
            <div class="sum-kcal"><b>${fmtNum(n.kcal, 0)}</b> kcal${future ? ' planned' : ''}</div>
            ${macro('fat')}${macro('carbs')}
            <div class="sum-status ${t.count && !low.length ? 'is-good' : ''}">${!t.count ? 'Nothing logged yet' : pct >= 1 ? '✓ Protein target reached' : `${fmtNum(Math.max(0, pt - n.protein), 0)} g protein to go`}</div>
          </div>
        </div>
        <div class="mchips">${micro}</div>
        <div class="sum-foot"><span>${t.count ? (low.length ? `Below target: ${low.map((k) => esc(shortLabel(k))).join(', ')}` : '✓ Every vitamin & mineral target met') : 'Targets can be changed in Settings'}</span><span class="sum-more">All nutrients ›</span></div>
      </section>`;
  }

  /** Body weight for the day, change since the last weigh-in and protein per kg. */
  function weightCard(date, t) {
    const { state } = AP;
    const w = state.body[date];
    const prev = AP.weightOn(state, AP.addDays(date, -1));
    const known = w ?? (prev && prev.kg);
    let line;
    if (w) {
      const d = prev ? w - prev.kg : 0;
      line = `<b class="w-val">${fmtNum(w, 1)} kg</b>${prev ? `<span class="delta ${d < -0.05 ? 'is-down-good' : d > 0.05 ? 'is-up-neutral' : ''}">${d > 0.05 ? '▲' : d < -0.05 ? '▼' : '='} ${fmtNum(Math.abs(d), 1)} kg since ${AP.fmtDate(prev.date, { day: 'numeric', month: 'short' })}</span>` : ''}`;
    } else {
      line = prev ? `<span class="muted">Last: <b>${fmtNum(prev.kg, 1)} kg</b> on ${AP.fmtDate(prev.date, { day: 'numeric', month: 'short' })}</span>` : '<span class="muted">Track your weight to see trends in Stats</span>';
    }
    const perKg = known && t.count ? t.nut.protein / known : null;
    return `<section class="card weight-card">
      <span class="w-icon" aria-hidden="true">⚖️</span>
      <div class="item-main"><span class="item-sub">Body weight${perKg ? ` · ${fmtNum(perKg, 1)} g protein per kg` : ''}</span><span class="w-line">${line}</span></div>
      <button class="btn btn--ghost btn--sm" data-action="log-weight" data-date="${date}">${w ? 'Edit' : '＋ Log'}</button>
    </section>`;
  }

  function openWeight(date) {
    const { state } = AP;
    const cur = state.body[date];
    const last = AP.weightOn(state, date);
    AP.openSheet({
      title: `Body weight · ${dayLabel(date)}`,
      body: `
        <div class="stepper weight-stepper">
          <button type="button" class="step-btn" data-w="-0.1" aria-label="Less">−</button>
          <label class="stepper-field"><input type="number" inputmode="decimal" step="0.1" min="20" max="400" name="kg" value="${cur ?? (last ? last.kg : '')}" placeholder="e.g. 80" aria-label="Weight in kg"><span>kg</span></label>
          <button type="button" class="step-btn" data-w="0.1" aria-label="More">+</button>
        </div>
        <p class="muted small">Weigh yourself at the same time of day (e.g. first thing in the morning) for the clearest trend.</p>
        <div class="btn-row btn-row--sticky">
          ${cur ? '<button class="btn btn--danger-ghost" data-del>Remove</button>' : ''}
          <button class="btn btn--primary btn--grow" data-save>Save</button>
        </div>`,
      onMount(el) {
        const input = el.querySelector('input[name=kg]');
        el.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => {
          input.value = (Math.max(0, AP.num(input.value) + Number(b.dataset.w))).toFixed(1);
        }));
        el.querySelector('[data-save]').addEventListener('click', () => {
          const kg = Math.round(AP.num(input.value) * 10) / 10;
          if (!(kg >= 20 && kg <= 400)) return AP.toast('Enter your weight in kg.');
          state.body[date] = kg;
          AP.closeSheet();
          AP.commit();
          AP.toast(`Saved ${fmtNum(kg, 1)} kg`);
        });
        const del = el.querySelector('[data-del]');
        del && del.addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo('Weight removed', () => { delete state.body[date]; });
        });
        if (!matchMedia('(pointer: coarse)').matches) input.select();
      },
    });
  }

  function quickAdd(date) {
    const foods = frequentFoods();
    if (!foods.length) return '';
    return `<section class="card quick-card">
      <h3 class="card-title">Quick add <span class="muted small">your usual foods</span></h3>
      <div class="qchips">${foods.map((e) => `<button class="qchip" data-action="quick-log" data-date="${date}" data-name="${esc(e.name)}">
        ${AP.iconTile(e, 'sm')}<span>${esc(e.name)}</span></button>`).join('')}</div>
    </section>`;
  }

  function emptyDay(date) {
    const prev = AP.addDays(date, -1);
    const hasPrev = AP.state.plan[prev];
    return `<div class="empty-day card">
      <div class="empty-icon">🍽️</div>
      <h3>${date > AP.todayISO() ? 'Plan this day' : 'What did you eat?'}</h3>
      <p class="muted">Tap <b>＋ Add food</b> under a meal. Pick from 160+ foods or make your own.</p>
      ${hasPrev ? `<button class="btn btn--ghost" data-action="repeat-day" data-from="${prev}" data-date="${date}">↻ Same as ${dayLabel(prev).toLowerCase() === 'yesterday' ? 'yesterday' : AP.weekdayShort(prev)}</button>` : ''}
    </div>`;
  }

  function mealCard(date, m, mt) {
    const entries = (AP.state.plan[date] || {})[m.key] || [];
    const items = entries.map((e) => {
      const nut = AP.entryNut(e);
      return `<li><button class="entry" data-action="edit-entry" data-date="${date}" data-meal="${m.key}" data-id="${e.id}">
        ${AP.iconTile(e)}
        <span class="item-main"><span class="item-name">${esc(e.name)}</span>
          <span class="item-sub">${AP.fmtAmount(e.amt, e.base)} · ${fmtNum(nut.kcal, 0)} kcal${e.pid ? ' · <span class="from-pantry" title="Taken from your pantry">🧺</span>' : ''}</span></span>
        <span class="entry-pro"><b>${fmtNum(nut.protein, 0)}</b><small>g protein</small></span>
      </button></li>`;
    }).join('');
    return `
      <section class="card meal-card" aria-label="${m.label}">
        <header class="meal-head">
          <h3>${m.label}</h3>
          ${entries.length ? `<span class="meal-meta"><b>${fmtNum(mt.nut.protein, 0)} g</b> protein · ${fmtNum(mt.nut.kcal, 0)} kcal</span>
            <button class="meal-more" data-action="meal-menu" data-date="${date}" data-meal="${m.key}" aria-label="${m.label} options">•••</button>` : ''}
        </header>
        ${items ? `<ul class="entries">${items}</ul>` : ''}
        <button class="add-btn" data-action="add-entry" data-date="${date}" data-meal="${m.key}">＋ Add food</button>
      </section>`;
  }

  /* ================= Logging ================= */
  function addEntries(date, meal, list) {
    const day = ensureDay(date);
    const used = AP.usage(AP.state);
    const added = [];
    for (const { spec, amt } of list) {
      const hit = pantryFor(spec.name, date, spec.base, used);
      const e = AP.makeEntry(spec, amt, hit && hit.p.id);
      day[meal].push(e);
      if (hit) used.set(hit.p.id, (used.get(hit.p.id) || 0) + amt);
      added.push(e);
    }
    return added;
  }

  /** Add with an Undo toast. */
  function logWithUndo(date, meal, list, msg) {
    const added = addEntries(date, meal, list);
    AP.commit();
    AP.toast(msg, {
      action: 'Undo',
      onAction: () => {
        const day = AP.state.plan[date];
        if (!day) return;
        const ids = new Set(added.map((e) => e.id));
        for (const m of AP.MEALS) day[m.key] = (day[m.key] || []).filter((e) => !ids.has(e.id));
        pruneDay(date);
        AP.commit();
      },
    });
  }

  function mealSegs(selected) {
    return `<div class="segmented segmented--4" role="radiogroup" aria-label="Meal">${AP.MEALS.map((m) => `
      <label class="seg"><input type="radio" name="meal" value="${m.key}" ${m.key === selected ? 'checked' : ''}><span>${m.label}</span></label>`).join('')}</div>`;
  }

  /** Choose amount + meal for a food, then add it. food: library food, My food or diary entry. */
  function openLogFood(food, opts = {}) {
    const spec = AP.foodSpec(food);
    const date = opts.date || AP.ui.day;
    const meal = opts.meal || (date === AP.todayISO() ? mealNow() : 'breakfast');
    const amt0 = lastAmount(spec.name, spec.base) ?? DEFAULT_AMT[spec.base];
    const used = AP.usage(AP.state);
    const stock = pantryFor(spec.name, date, spec.base, used);
    AP.openSheet({
      title: `Add food · ${dayLabel(date)}`,
      body: `
        <div class="log-hero">${AP.iconTile(spec, 'lg')}
          <div><div class="item-name">${esc(spec.name)}</div>
            <div class="muted small">${fmtNum(spec.n.protein, 1)} g protein ${AP.basisLabel(spec.base)} · ${AP.fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</div></div></div>
        ${mealSegs(meal)}
        ${AP.amountPicker(spec, amt0)}
        <div class="btn-row btn-row--sticky">
          ${opts.back ? '<button class="btn btn--ghost" data-back>Back</button>' : ''}
          <button class="btn btn--primary btn--grow" data-add>Add</button>
        </div>`,
      onMount(el) {
        const getAmt = AP.bindAmountPicker(el, spec, {
          note: (amt) => stock ? `<div class="pantry-note">🧺 From your pantry · ${AP.fmtAmount(Math.max(0, stock.left - amt), spec.base)} left after this</div>` : '',
        });
        const addBtn = el.querySelector('[data-add]');
        const selMeal = () => el.querySelector('input[name=meal]:checked').value;
        const label = () => { addBtn.textContent = `Add to ${mealLabel(selMeal()).toLowerCase()}`; };
        el.querySelectorAll('input[name=meal]').forEach((r) => r.addEventListener('change', label));
        label();
        const back = el.querySelector('[data-back]');
        back && back.addEventListener('click', opts.back);
        addBtn.addEventListener('click', () => {
          const amt = getAmt();
          if (!(amt > 0)) return AP.toast('Enter an amount above zero.');
          const m = selMeal();
          AP.closeSheet();
          if (opts.goDiary && AP.ui.view !== 'diary') { AP.ui.view = 'diary'; AP.ui.day = date; }
          logWithUndo(date, m, [{ spec, amt }], `Added ${AP.fmtAmount(amt, spec.base)} ${spec.name} to ${mealLabel(m).toLowerCase()}`);
        });
      },
    });
  }

  function savedMealSpecs(saved) {
    const out = [];
    const missing = [];
    for (const i of saved.items) {
      const src = i.n ? { name: i.name, cat: i.cat, icon: i.icon, base: i.base, n: i.n } : AP.foodLib.findAny(i.name);
      if (src && i.amt > 0) out.push({ spec: AP.foodSpec(src), amt: i.amt });
      else missing.push(i.name);
    }
    return { list: out, missing };
  }

  function openAddEntry(date, meal) {
    const saved = AP.state.meals;
    const top = saved.length ? `<section class="fsection saved-meals"><h3 class="fsection-title">⭐ Saved meals</h3>
      <div class="chips">${saved.map((m) => `<button type="button" class="chip chip--lg" data-saved="${m.id}">⭐ ${esc(m.name)}</button>`).join('')}</div></section>` : '';
    const reopen = () => openAddEntry(date, meal);
    AP.foodLib.openFoodPicker({
      title: `Add to ${mealLabel(meal).toLowerCase()} · ${dayLabel(date)}`,
      top,
      customText: 'Something not in the list — any name you like',
      onPick: (food) => openLogFood(food, { date, meal, back: reopen }),
      onCustom: (q) => AP.foodLib.openFoodEditor(null, (food) => openLogFood(food, { date, meal }), q),
      onMount(el) {
        el.querySelectorAll('[data-saved]').forEach((b) => b.addEventListener('click', (e) => {
          e.stopPropagation();
          const sm = AP.state.meals.find((m) => m.id === b.dataset.saved);
          const { list, missing } = savedMealSpecs(sm);
          AP.closeSheet();
          if (!list.length) return AP.toast('Nothing to add');
          logWithUndo(date, meal, list, `Added ${sm.name}${missing.length ? ` · skipped ${missing.join(', ')}` : ''}`);
        }));
      },
    });
  }

  /** One-tap: same amount as last time, into the meal that fits the time of day. */
  function quickLog(date, name) {
    let src = null, lastD = '';
    for (const { date: d, entry } of AP.allEntries(AP.state)) if (norm(entry.name) === norm(name) && d >= lastD) { src = entry; lastD = d; }
    if (!src) return;
    openLogFood(src, { date, meal: date === AP.todayISO() ? mealNow() : undefined });
  }

  /* ================= Edit ================= */
  function openEditEntry(date, meal, id) {
    const day = AP.state.plan[date];
    const entry = day && day[meal].find((e) => e.id === id);
    if (!entry) return;
    const next = AP.addDays(date, 1);
    AP.openSheet({
      title: entry.name,
      body: `
        <div class="log-hero">${AP.iconTile(entry, 'lg')}
          <div><div class="item-name">${esc(entry.name)}</div>
            <div class="muted small">${dayLabel(date)}, ${AP.fmtDate(date, { day: 'numeric', month: 'short' })}${entry.pid ? ' · 🧺 from your pantry' : ''}</div></div></div>
        ${mealSegs(meal)}
        ${AP.amountPicker(entry, entry.amt)}
        <button class="link-btn" data-copy>↻ Also add this to ${dayLabel(next) === 'Tomorrow' ? 'tomorrow' : AP.weekdayLong(next)}</button>
        <div class="btn-row btn-row--sticky">
          <button class="btn btn--danger-ghost" data-remove>Remove</button>
          
          <button class="btn btn--primary btn--grow" data-save>Save</button>
        </div>`,
      onMount(el) {
        const getAmt = AP.bindAmountPicker(el, entry);
        const selMeal = () => el.querySelector('input[name=meal]:checked').value;
        el.querySelector('[data-remove]').addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(`Removed ${entry.name}`, () => {
            day[meal] = day[meal].filter((e) => e.id !== id);
            pruneDay(date);
          });
        });
        el.querySelector('[data-copy]').addEventListener('click', () => {
          const amt = getAmt();
          if (!(amt > 0)) return AP.toast('Enter an amount above zero.');
          AP.closeSheet();
          logWithUndo(next, selMeal(), [{ spec: AP.foodSpec(entry), amt }], `Copied ${entry.name} to ${dayLabel(next).toLowerCase()}`);
        });
        el.querySelector('[data-save]').addEventListener('click', () => {
          const amt = getAmt();
          if (!(amt > 0)) return AP.toast('Enter an amount above zero, or tap Remove.');
          entry.amt = amt;
          const m = selMeal();
          if (m !== meal) {
            day[meal] = day[meal].filter((e) => e.id !== id);
            day[m].push(entry);
          }
          AP.closeSheet();
          AP.commit();
          AP.toast('Saved');
        });
      },
    });
  }

  /* ================= Copy, save meal, clear ================= */
  function copyEntries(from, to, onlyMeal) {
    const src = AP.state.plan[from] || {};
    let copied = 0;
    for (const m of AP.MEALS) {
      if (onlyMeal && m.key !== onlyMeal) continue;
      const list = (src[m.key] || []).map((e) => ({ spec: AP.foodSpec(e), amt: e.amt }));
      copied += addEntries(to, m.key, list).length;
    }
    pruneDay(to);
    return copied;
  }

  function dayChoices(date) {
    const out = [];
    for (let i = -3; i <= 7; i++) if (i) out.push(AP.addDays(date, i));
    return out.map((d) => `<button class="chip chip--lg ${d === AP.todayISO() ? 'is-today' : ''}" data-to="${d}">${AP.weekdayShort(d)} ${AP.parseISO(d).getDate()}</button>`).join('');
  }

  function openCopyDay(date) {
    AP.openSheet({
      title: `Copy ${dayLabel(date).toLowerCase() === 'today' ? 'today' : AP.weekdayLong(date)} to…`,
      body: `<p class="muted">Adds everything from this day to the day you pick.</p><div class="chips">${dayChoices(date)}</div>
        <label class="field field--spaced"><span>Or pick a date</span><input type="date" name="other"></label>`,
      onMount(el) {
        const go = (to) => {
          AP.closeSheet();
          AP.withUndo((n) => `Copied ${n} item${n === 1 ? '' : 's'} to ${dayLabel(to)}`, () => copyEntries(date, to));
        };
        el.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => go(b.dataset.to)));
        el.querySelector('input[name=other]').addEventListener('change', (e) => { if (AP.isValidISO(e.target.value) && e.target.value !== date) go(e.target.value); });
      },
    });
  }

  function openMealMenu(date, meal) {
    const entries = (AP.state.plan[date] || {})[meal] || [];
    const label = mealLabel(meal);
    const names = [...new Set(entries.map((e) => e.name.replace(/\s*\(.*?\)\s*/g, '').trim()))];
    AP.openSheet({
      title: `${label} · ${dayLabel(date)}`,
      body: `
        <p class="muted">${esc(entries.map((e) => `${e.name} (${AP.fmtAmount(e.amt, e.base)})`).join(', '))}</p>
        <form class="form" data-save-meal>
          <label class="field"><span>Save as a meal you can add in one tap</span>
            <input name="name" required maxlength="60" placeholder="e.g. Steak & eggs" value="${esc(names.slice(0, 3).join(' & '))}"></label>
          <button class="btn btn--primary" type="submit">⭐ Save meal</button>
        </form>
        <h3 class="field-label">Copy this ${label.toLowerCase()} to</h3>
        <div class="chips">${dayChoices(date)}</div>
        <div class="btn-row"><button class="btn btn--danger-ghost" data-clear>Clear ${label.toLowerCase()}</button></div>`,
      onMount(el) {
        el.querySelector('[data-save-meal]').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = e.target.elements.name.value.trim() || label;
          AP.state.meals.push({ id: AP.uid(), name, items: entries.map((x) => ({ name: x.name, amt: x.amt, cat: x.cat, icon: x.icon, base: x.base, n: { ...x.n } })) });
          AP.closeSheet();
          AP.commit();
          AP.toast(`Saved “${name}” — find it under ＋ Add food`);
        });
        el.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => {
          const to = b.dataset.to;
          AP.closeSheet();
          AP.withUndo(`Copied ${label.toLowerCase()} to ${dayLabel(to)}`, () => copyEntries(date, to, meal));
        }));
        el.querySelector('[data-clear]').addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(`Cleared ${label.toLowerCase()}`, () => {
            AP.state.plan[date][meal] = [];
            pruneDay(date);
          });
        });
      },
    });
  }

  /* ================= Day details ================= */
  function openDayDetails(date) {
    const { state } = AP;
    const t = AP.dayTotals(state, date);
    const { targets, limits } = state.settings;
    const row = (x) => {
      const src = AP.nutrientSources(state, [date], x.key).slice(0, 3);
      const sub = src.length ? `Mostly from ${src.map((s) => `${esc(s.name)} <span class="muted">${fmtNum(s.value)} ${x.unit}</span>`).join(', ')}` : '';
      return targets[x.key] > 0
        ? AP.nutrientBar({ label: x.label, unit: x.unit, value: t.nut[x.key], target: targets[x.key], limit: limits[x.key], sub })
        : `<div class="nbar"><div class="nbar-top"><span class="nbar-label">${esc(x.label)}</span><span class="nbar-val"><strong>${fmtNum(t.nut[x.key])}</strong> ${x.unit}</span></div>${sub ? `<div class="nbar-sub">${sub}</div>` : ''}</div>`;
    };
    AP.openSheet({
      title: `${dayLabel(date)} · all nutrients`,
      body: t.count ? `
        <h3 class="field-label field-label--first">Macros & energy</h3>
        ${AP.NUTRIENTS.filter((x) => x.group !== 'micro').map(row).join('')}
        <h3 class="field-label">Vitamins & minerals</h3>
        ${AP.NUTRIENTS.filter((x) => x.group === 'micro').map(row).join('')}
        <p class="muted small">Estimates from typical values. Change your targets and upper limits in Settings ⚙️.</p>`
        : AP.emptyState('🍽️', 'Nothing logged', 'Add some food to see your nutrients for this day.'),
    });
  }

  function openDatePicker() {
    AP.openSheet({
      title: 'Go to a date',
      body: `<label class="field"><span>Date</span><input type="date" name="d" value="${AP.ui.day}"></label>
        <div class="btn-row"><button class="btn btn--ghost" data-today>Today</button><button class="btn btn--primary btn--grow" data-go>Go</button></div>`,
      onMount(el) {
        const input = el.querySelector('input');
        const go = (d) => { if (!AP.isValidISO(d)) return; AP.closeSheet(); AP.ui.day = d; AP.commit(); };
        el.querySelector('[data-go]').addEventListener('click', () => go(input.value));
        el.querySelector('[data-today]').addEventListener('click', () => go(AP.todayISO()));
      },
    });
  }

  /* ================= Swipe between days (phone) ================= */
  function shiftDay(dir) {
    AP.ui.day = dir === 0 ? AP.todayISO() : AP.addDays(AP.ui.day, dir);
    AP.commit();
  }
  let touch = null;
  document.addEventListener('touchstart', (e) => {
    if (!e.target.closest('[data-swipe-days]') || innerWidth >= 900 || document.body.classList.contains('sheet-open')) return;
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 80 && Math.abs(dy) < Math.abs(dx) * 0.5) shiftDay(dx < 0 ? 1 : -1);
  });

  Object.assign((AP.actions = AP.actions || {}), {
    'select-day': (el) => { AP.ui.day = el.dataset.date; AP.commit(); },
    'shift-day': (el) => shiftDay(Number(el.dataset.dir)),
    'pick-date': openDatePicker,
    'day-details': () => openDayDetails(AP.ui.day),
    'add-entry': (el) => openAddEntry(el.dataset.date, el.dataset.meal),
    'edit-entry': (el) => openEditEntry(el.dataset.date, el.dataset.meal, el.dataset.id),
    'meal-menu': (el) => openMealMenu(el.dataset.date, el.dataset.meal),
    'quick-log': (el) => quickLog(el.dataset.date, el.dataset.name),
    'log-weight': (el) => openWeight(el.dataset.date),
    'copy-day': (el) => openCopyDay(el.dataset.date),
    'repeat-day': (el) => AP.withUndo((n) => `Added ${n} item${n === 1 ? '' : 's'} from ${dayLabel(el.dataset.from).toLowerCase()}`, () => copyEntries(el.dataset.from, el.dataset.date)),
    'clear-day': (el) => AP.withUndo(`Cleared ${dayLabel(el.dataset.date).toLowerCase()}`, () => { delete AP.state.plan[el.dataset.date]; }),
  });
  // keyboard access for the summary card
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.sum-card')) { e.preventDefault(); openDayDetails(AP.ui.day); }
  });

  AP.openLogFood = (food, opts = {}) => openLogFood(food, { goDiary: true, ...opts });
  AP.mealNow = mealNow;
  (AP.views = AP.views || {}).diary = { title: 'Diary', render, topbar };
})();
