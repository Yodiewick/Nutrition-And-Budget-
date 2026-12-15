/* Pure calculations: costs, nutrition, leftovers, warnings and shopping list. */
(() => {
  const AP = window.AP;

  const unitInfo = (unit) => AP.UNITS.find((u) => u.key === unit) || AP.UNITS[0];
  const baseOf = (p) => unitInfo(p.unit).base;
  const baseQty = (p) => p.qty * unitInfo(p.unit).mult;
  const costPerBase = (p) => (baseQty(p) > 0 ? p.price / baseQty(p) : 0);
  const itemCost = (p, amt) => costPerBase(p) * amt;

  function emptyNut() {
    return Object.fromEntries(AP.NUT_KEYS.map((k) => [k, 0]));
  }
  function itemNut(p, amt) {
    const f = amt / AP.BASIS[baseOf(p)];
    const out = {};
    for (const k of AP.NUT_KEYS) out[k] = (p.nutrition[k] || 0) * f;
    return out;
  }
  function addNut(into, n) {
    for (const k of AP.NUT_KEYS) into[k] += n[k] || 0;
    return into;
  }

  /** Price label in the most natural unit: each, per kg, per litre. */
  function unitPriceLabel(p) {
    const c = costPerBase(p);
    const base = baseOf(p);
    if (base === 'pc') return `${AP.fmtMoney(c)} each`;
    return `${AP.fmtMoney(c * 1000)} per ${base === 'g' ? 'kg' : 'litre'}`;
  }

  /** Amount in base units shown nicely: 6 pieces, 250 g, 1.5 kg, 500 ml, 1.25 L. */
  function fmtAmount(amt, base) {
    if (base === 'pc') return `${AP.fmtNum(amt)} ${amt === 1 ? 'piece' : 'pieces'}`;
    if (amt >= 1000) return `${AP.fmtNum(amt / 1000, 2)} ${base === 'g' ? 'kg' : 'L'}`;
    return `${AP.fmtNum(amt, 1)} ${base}`;
  }
  const fmtPurchaseQty = (p) => fmtAmount(baseQty(p), baseOf(p));

  const purchaseMap = (state) => new Map(state.purchases.map((p) => [p.id, p]));

  /** Every planned item as {date, meal, entry}. */
  function* allEntries(state) {
    for (const [date, day] of Object.entries(state.plan)) {
      for (const m of AP.MEALS) for (const entry of day[m.key] || []) yield { date, meal: m.key, entry };
    }
  }

  /** purchaseId -> total planned amount (base units). */
  function usage(state) {
    const used = new Map();
    for (const { entry } of allEntries(state)) used.set(entry.pid, (used.get(entry.pid) || 0) + entry.amt);
    return used;
  }

  function dayTotals(state, date, pmap = purchaseMap(state)) {
    const day = state.plan[date] || {};
    const total = { cost: 0, nut: emptyNut(), meals: {}, count: 0 };
    for (const m of AP.MEALS) {
      const meal = { cost: 0, nut: emptyNut() };
      for (const e of day[m.key] || []) {
        const p = pmap.get(e.pid);
        if (!p) continue;
        meal.cost += itemCost(p, e.amt);
        addNut(meal.nut, itemNut(p, e.amt));
        total.count++;
      }
      total.meals[m.key] = meal;
      total.cost += meal.cost;
      addNut(total.nut, meal.nut);
    }
    return total;
  }

  function weekTotals(state, monday) {
    const pmap = purchaseMap(state);
    const days = AP.weekDays(monday).map((d) => ({ date: d, ...dayTotals(state, d, pmap) }));
    const total = { cost: 0, nut: emptyNut(), days };
    for (const d of days) { total.cost += d.cost; addNut(total.nut, d.nut); }
    return total;
  }

  /** Which food contributes most of a nutrient on a day. */
  function topSource(state, date, key) {
    const pmap = purchaseMap(state);
    const by = new Map();
    const day = state.plan[date] || {};
    for (const m of AP.MEALS) for (const e of day[m.key] || []) {
      const p = pmap.get(e.pid);
      if (p) by.set(p.name, (by.get(p.name) || 0) + itemNut(p, e.amt)[key]);
    }
    let best = null;
    for (const [name, v] of by) if (!best || v > best.v) best = { name, v };
    return best && best.v > 0 ? best.name : null;
  }

  /** Days in the given list where a nutrient goes over its upper limit. */
  function limitWarnings(state, dates) {
    const pmap = purchaseMap(state);
    const out = [];
    for (const date of dates) {
      const t = dayTotals(state, date, pmap).nut;
      for (const [key, limit] of Object.entries(state.settings.limits)) {
        if (limit > 0 && t[key] > limit) {
          out.push({ date, key, value: t[key], limit, source: topSource(state, date, key) });
        }
      }
    }
    return out;
  }

  /** Purchases where planned use exceeds what was bought. */
  function shortfalls(state) {
    const used = usage(state);
    return state.purchases
      .map((p) => ({ p, used: used.get(p.id) || 0, have: baseQty(p) }))
      .filter((x) => x.used > x.have + 1e-9)
      .map((x) => {
        const need = x.used - x.have;
        return { ...x, need, base: baseOf(x.p), estCost: itemCost(x.p, need) };
      });
  }

  /** Planned items dated before their purchase was bought. */
  const isTooEarly = (p, date) => p && date < p.date;

  /** Money spent on purchases bought within a week. */
  function weekSpend(state, monday) {
    const end = AP.addDays(monday, 6);
    return state.purchases.filter((p) => p.date >= monday && p.date <= end);
  }

  Object.assign(AP, {
    unitInfo, baseOf, baseQty, costPerBase, itemCost, emptyNut, itemNut, addNut, unitPriceLabel,
    fmtAmount, fmtPurchaseQty, purchaseMap, allEntries, usage, dayTotals, weekTotals, topSource,
    limitWarnings, shortfalls, isTooEarly, weekSpend,
  });
})();
