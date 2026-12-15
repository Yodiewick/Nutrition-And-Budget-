/* Calculations: diary entries, daily totals, pantry stock and long-term stats. */
(() => {
  const AP = window.AP;
  const norm = (s) => String(s || '').trim().toLowerCase();

  /* ---------- Units & purchases (pantry) ---------- */
  const unitInfo = (unit) => AP.UNITS.find((u) => u.key === unit) || AP.UNITS[0];
  const baseOf = (p) => unitInfo(p.unit).base;
  const baseQty = (p) => p.qty * unitInfo(p.unit).mult;
  const costPerBase = (p) => (baseQty(p) > 0 ? p.price / baseQty(p) : 0);

  function unitPriceLabel(p) {
    const c = costPerBase(p);
    const base = baseOf(p);
    if (base === 'pc') return `${AP.fmtMoney(c)} each`;
    return `${AP.fmtMoney(c * 1000)} per ${base === 'g' ? 'kg' : 'litre'}`;
  }

  /** 6 pieces, 250 g, 1.5 kg, 500 ml, 1.25 L */
  function fmtAmount(amt, base) {
    if (base === 'pc') return `${AP.fmtNum(amt)} ${amt === 1 ? 'piece' : 'pieces'}`;
    if (amt >= 1000) return `${AP.fmtNum(amt / 1000, 2)} ${base === 'g' ? 'kg' : 'L'}`;
    return `${AP.fmtNum(amt, 1)} ${base}`;
  }
  const fmtPurchaseQty = (p) => fmtAmount(baseQty(p), baseOf(p));

  /* ---------- Nutrition ---------- */
  const emptyNut = () => Object.fromEntries(AP.NUT_KEYS.map((k) => [k, 0]));
  function addNut(into, n) {
    for (const k of AP.NUT_KEYS) into[k] += n[k] || 0;
    return into;
  }
  function scaleNut(n, factor) {
    const out = {};
    for (const k of AP.NUT_KEYS) out[k] = (n[k] || 0) * factor;
    return out;
  }
  /** Nutrition of one diary entry (each entry keeps its own per-100 g / per-piece values). */
  const entryNut = (e) => scaleNut(e.n, e.amt / AP.BASIS[e.base]);

  /** A food or purchase as something you can log: name, picture, base unit and nutrition. */
  function foodSpec(x) {
    const base = x.base || unitInfo(x.unit).base;
    return { name: x.name, cat: x.category || x.cat, icon: AP.foodIcon({ ...x, category: x.category || x.cat }), base, n: { ...(x.nutrition || x.n) } };
  }
  function makeEntry(spec, amt, pid) {
    return { id: AP.uid(), name: spec.name, cat: spec.cat, icon: spec.icon, base: spec.base, amt, n: { ...spec.n }, ...(pid ? { pid } : {}) };
  }

  /** Every diary entry as {date, meal, entry}. */
  function* allEntries(state) {
    for (const [date, day] of Object.entries(state.plan)) {
      for (const m of AP.MEALS) for (const entry of day[m.key] || []) yield { date, meal: m.key, entry };
    }
  }

  function dayTotals(state, date) {
    const day = state.plan[date] || {};
    const total = { nut: emptyNut(), meals: {}, count: 0 };
    for (const m of AP.MEALS) {
      const meal = { nut: emptyNut(), count: 0 };
      for (const e of day[m.key] || []) {
        addNut(meal.nut, entryNut(e));
        meal.count++;
      }
      total.meals[m.key] = meal;
      total.count += meal.count;
      addNut(total.nut, meal.nut);
    }
    return total;
  }

  /** Nutrients under the daily target. */
  function lowNutrients(state, nut) {
    return AP.NUTRIENTS.filter((n) => n.group === 'micro')
      .filter((n) => (state.settings.targets[n.key] || 0) > 0 && nut[n.key] < state.settings.targets[n.key])
      .map((n) => n.key);
  }

  /** Which food gives most of a nutrient on a day. */
  function topSource(state, date, key) {
    const list = nutrientSources(state, [date], key);
    return list.length ? list[0].name : null;
  }

  /** Days where a nutrient goes over its upper limit. */
  function limitWarnings(state, dates) {
    const out = [];
    for (const date of dates) {
      if (!state.plan[date]) continue;
      const t = dayTotals(state, date).nut;
      for (const [key, limit] of Object.entries(state.settings.limits)) {
        if (limit > 0 && t[key] > limit) out.push({ date, key, value: t[key], limit, source: topSource(state, date, key) });
      }
    }
    return out;
  }

  /** How much each food gives of one nutrient across some dates, biggest first. */
  function nutrientSources(state, dates, key) {
    const by = new Map();
    for (const date of dates) {
      const day = state.plan[date] || {};
      for (const m of AP.MEALS) for (const e of day[m.key] || []) {
        const cur = by.get(norm(e.name)) || { name: e.name, cat: e.cat, icon: e.icon, base: e.base, amt: 0, value: 0 };
        cur.amt += e.amt;
        cur.value += entryNut(e)[key];
        by.set(norm(e.name), cur);
      }
    }
    return [...by.values()].filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  }

  /* ---------- Pantry stock ---------- */
  const purchaseMap = (state) => new Map(state.purchases.map((p) => [p.id, p]));

  /** purchaseId -> amount used by diary entries. */
  function usage(state) {
    const used = new Map();
    for (const { entry } of allEntries(state)) if (entry.pid) used.set(entry.pid, (used.get(entry.pid) || 0) + entry.amt);
    return used;
  }

  /** Pantry item of a food to draw from on a date: bought by then, same unit type, most left. */
  function resolveByName(state, name, date, used = usage(state), base) {
    const n = norm(name);
    let best = null, bestLeft = -Infinity;
    for (const p of state.purchases) {
      if (norm(p.name) !== n || p.date > date || (base && baseOf(p) !== base)) continue;
      const left = baseQty(p) - (used.get(p.id) || 0);
      if (left > bestLeft + 1e-9 || (best && Math.abs(left - bestLeft) < 1e-9 && p.date > best.date)) { best = p; bestLeft = left; }
    }
    return best;
  }

  /** Pantry items where logged/planned use is more than you bought. */
  function shortfalls(state) {
    const used = usage(state);
    return state.purchases
      .map((p) => ({ p, used: used.get(p.id) || 0, have: baseQty(p) }))
      .filter((x) => x.used > x.have + 1e-9)
      .map((x) => ({ ...x, need: x.used - x.have, base: baseOf(x.p), estCost: costPerBase(x.p) * (x.used - x.have) }));
  }

  /* ---------- Stats ---------- */
  /** Start/end dates and a label for a stats period. offset 0 = the current one, -1 = the one before, … */
  function period(range, offset = 0) {
    const today = AP.todayISO();
    const t = AP.parseISO(today);
    if (range === 'week') {
      const start = AP.addDays(AP.mondayOf(today), 7 * offset);
      const end = AP.addDays(start, 6);
      const label = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `${AP.dayMonth(start)} – ${AP.dayMonth(end)}`;
      return { start, end, label, sub: `${AP.dayMonth(start)} – ${AP.dayMonth(end)}`, unit: 'day' };
    }
    if (range === 'month') {
      const s = new Date(t.getFullYear(), t.getMonth() + offset, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
      const label = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric' }).format(s);
      return { start: AP.toISO(s), end: AP.toISO(e), label: offset === 0 ? 'This month' : label, sub: label, unit: 'day' };
    }
    if (range === 'year') {
      const y = t.getFullYear() + offset;
      return { start: `${y}-01-01`, end: `${y}-12-31`, label: offset === 0 ? 'This year' : String(y), sub: String(y), unit: 'month' };
    }
    const dates = Object.keys(AP.state.plan).sort();
    const start = dates[0] && dates[0] < today ? dates[0] : today;
    return { start, end: today, label: 'All time', sub: `Since ${AP.fmtDate(start, { day: 'numeric', month: 'short', year: 'numeric' })}`, unit: 'month' };
  }

  function datesBetween(start, end) {
    const out = [];
    for (let d = start; d <= end; d = AP.addDays(d, 1)) out.push(d);
    return out;
  }

  /**
   * Everything the Stats screen shows for a date range. Only days up to today count
   * (future days are plans, not what you ate) and averages are per logged day.
   */
  function rangeStats(state, start, end) {
    const today = AP.todayISO();
    const last = end < today ? end : today;
    const logged = Object.keys(state.plan).filter((d) => d >= start && d <= last).sort();
    const days = logged.map((date) => ({ date, ...dayTotals(state, date) })).filter((d) => d.count);
    const n = days.length;
    const total = emptyNut();
    days.forEach((d) => addNut(total, d.nut));
    const avg = scaleNut(total, n ? 1 / n : 0);
    const targets = state.settings.targets;
    const limits = state.settings.limits;

    const hit = {};
    for (const k of Object.keys(targets)) hit[k] = n ? days.filter((d) => targets[k] > 0 && d.nut[k] >= targets[k]).length / n : 0;
    const overLimitDays = days.filter((d) => Object.entries(limits).some(([k, l]) => l > 0 && d.nut[k] > l)).length;

    // foods & categories
    const foods = new Map();
    const cats = new Map();
    for (const d of days) {
      const day = state.plan[d.date];
      for (const m of AP.MEALS) for (const e of day[m.key] || []) {
        const key = norm(e.name);
        const f = foods.get(key) || { name: e.name, cat: e.cat, icon: e.icon, base: e.base, times: 0, amt: 0, protein: 0, kcal: 0, days: new Set() };
        const nut = entryNut(e);
        f.times++; f.amt += e.amt; f.protein += nut.protein; f.kcal += nut.kcal; f.days.add(d.date);
        foods.set(key, f);
        const c = cats.get(e.cat) || { cat: e.cat, protein: 0, kcal: 0, times: 0 };
        c.protein += nut.protein; c.kcal += nut.kcal; c.times++;
        cats.set(e.cat, c);
      }
    }
    const kcalFrom = { protein: total.protein * 4, fat: total.fat * 9, carbs: total.carbs * 4 };
    const kcalSum = kcalFrom.protein + kcalFrom.fat + kcalFrom.carbs;
    const best = days.reduce((b, d) => (!b || d.nut.protein > b.nut.protein ? d : b), null);

    return {
      start, end, last, days, logged: n,
      // count days from when you started logging, not from 1 January
      span: (() => {
        const first = Object.keys(state.plan).sort()[0];
        const from = first && first > start ? first : start;
        return last >= from ? datesBetween(from, last).length : 0;
      })(),
      total, avg, hit, overLimitDays,
      topFoods: [...foods.values()].map((f) => ({ ...f, days: f.days.size })).sort((a, b) => b.times - a.times || b.protein - a.protein),
      cats: [...cats.values()].sort((a, b) => b.protein - a.protein),
      split: kcalSum ? { protein: kcalFrom.protein / kcalSum, fat: kcalFrom.fat / kcalSum, carbs: kcalFrom.carbs / kcalSum } : null,
      best,
      organDays: days.filter((d) => AP.MEALS.some((m) => (state.plan[d.date][m.key] || []).some((e) => e.cat === 'Organ meats'))).length,
      seafoodDays: days.filter((d) => AP.MEALS.some((m) => (state.plan[d.date][m.key] || []).some((e) => e.cat === 'Seafood'))).length,
    };
  }

  /** Chart points: daily values for week/month, monthly averages (per logged day) for longer ranges. */
  function chartSeries(state, start, end, unit, key) {
    const today = AP.todayISO();
    if (unit === 'day') {
      return datesBetween(start, end).map((date) => {
        const has = state.plan[date] && date <= today;
        const t = has ? dayTotals(state, date) : null;
        return { key: date, label: String(AP.parseISO(date).getDate()), short: AP.weekdayShort(date).slice(0, 2), value: t && t.count ? t.nut[key] : null, future: date > today };
      });
    }
    const out = [];
    const s = AP.parseISO(start);
    const e = AP.parseISO(end);
    for (let d = new Date(s.getFullYear(), s.getMonth(), 1); d <= e; d.setMonth(d.getMonth() + 1)) {
      const ms = AP.toISO(d);
      const me = AP.toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const st = rangeStats(state, ms, me);
      out.push({
        key: ms, label: new Intl.DateTimeFormat('en-AU', { month: 'short' }).format(d).slice(0, 3),
        short: '', value: st.logged ? st.avg[key] : null, future: ms > today,
      });
    }
    return out;
  }

  /* ---------- Body weight ---------- */
  /** Weigh-ins between two dates, oldest first: [{date, kg}]. */
  function weights(state, start = '0000-01-01', end = '9999-12-31') {
    return Object.entries(state.body || {})
      .filter(([d]) => d >= start && d <= end)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, kg]) => ({ date, kg }));
  }
  /** Most recent weigh-in on or before a date. */
  function weightOn(state, date) {
    const list = weights(state, undefined, date);
    return list.length ? list[list.length - 1] : null;
  }

  /** Consecutive logged days ending today (or yesterday if today isn't logged yet). */
  function streak(state) {
    const has = (d) => state.plan[d] && AP.MEALS.some((m) => (state.plan[d][m.key] || []).length);
    let d = AP.todayISO();
    if (!has(d)) d = AP.addDays(d, -1);
    let n = 0;
    while (has(d)) { n++; d = AP.addDays(d, -1); }
    return n;
  }

  Object.assign(AP, {
    unitInfo, baseOf, baseQty, costPerBase, unitPriceLabel, fmtAmount, fmtPurchaseQty,
    emptyNut, addNut, scaleNut, entryNut, foodSpec, makeEntry, allEntries, dayTotals, lowNutrients,
    topSource, limitWarnings, nutrientSources, purchaseMap, usage, resolveByName, shortfalls,
    period, datesBetween, rangeStats, chartSeries, streak, weights, weightOn,
  });
})();
