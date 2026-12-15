/* App state: loads and saves everything in localStorage, plus export/import helpers. */
(() => {
  const AP = window.AP;
  const KEY = 'animal-planner.data.v1';
  const UI_KEY = 'animal-planner.ui.v1';
  const listeners = [];

  function normalizePurchase(p) {
    const unit = AP.UNITS.some((u) => u.key === p.unit) ? p.unit : 'pieces';
    const nutrition = {};
    for (const k of AP.NUT_KEYS) nutrition[k] = Math.max(0, AP.num(p.nutrition?.[k]));
    return {
      id: String(p.id || AP.uid()),
      name: String(p.name || 'Unnamed').slice(0, 80),
      category: AP.CATEGORIES.some((c) => c.key === p.category) ? p.category : 'Other',
      icon: p.icon ? String(p.icon).slice(0, 8) : '',
      price: Math.max(0, AP.num(p.price)),
      qty: Math.max(0, AP.num(p.qty)),
      unit,
      date: AP.isValidISO(p.date) ? p.date : AP.todayISO(),
      nutrition,
    };
  }

  /** Make any loaded or imported object safe to use. */
  function normalize(data) {
    const d = data && typeof data === 'object' ? data : {};
    const s = d.settings || {};
    const purchases = Array.isArray(d.purchases) ? d.purchases.map(normalizePurchase) : [];
    const ids = new Set(purchases.map((p) => p.id));
    const plan = {};
    for (const [date, day] of Object.entries(d.plan || {})) {
      if (!AP.isValidISO(date) || !day) continue;
      const out = {};
      let any = false;
      for (const m of AP.MEALS) {
        out[m.key] = (Array.isArray(day[m.key]) ? day[m.key] : [])
          .filter((e) => e && ids.has(String(e.pid)))
          .map((e) => ({ id: String(e.id || AP.uid()), pid: String(e.pid), amt: Math.max(0, AP.num(e.amt)) }));
        any = any || out[m.key].length > 0;
      }
      if (any) plan[date] = out;
    }
    return {
      version: 1,
      settings: {
        budget: Math.max(0, AP.num(s.budget, 150)),
        targets: { ...AP.DEFAULT_TARGETS, ...cleanNums(s.targets) },
        limits: { ...AP.DEFAULT_LIMITS, ...cleanNums(s.limits) },
      },
      purchases,
      plan,
      foods: normalizeFoods(d.foods),
      meals: (Array.isArray(d.meals) ? d.meals : [])
        .filter((m) => m && Array.isArray(m.items) && m.items.length)
        .map((m) => ({
          id: String(m.id || AP.uid()),
          name: String(m.name || 'Saved meal').slice(0, 60),
          items: m.items
            .filter((i) => i && i.name)
            .map((i) => ({ name: String(i.name).slice(0, 80), amt: Math.max(0, AP.num(i.amt)) })),
        })),
    };
  }
  /** "My foods": custom foods and your own corrections, keyed by lower-case name. */
  function normalizeFoods(foods) {
    const out = {};
    for (const f of Object.values(foods || {})) {
      if (!f || !f.name) continue;
      const p = normalizePurchase({ ...f, price: 0, qty: 0, date: '2000-01-01' });
      out[p.name.trim().toLowerCase()] = {
        name: p.name.trim(), category: p.category, unit: p.unit, icon: p.icon, nutrition: p.nutrition,
        pack: Math.max(0, AP.num(f.pack)), custom: Boolean(f.custom),
      };
    }
    return out;
  }

  /** Remember a purchase's food details so they're pre-filled next time. */
  function rememberFood(p) {
    const k = p.name.trim().toLowerCase();
    const lib = AP.findLibrary(k) || AP.findLibrary(k.replace(/\s*\(.*?\)\s*/g, '').trim());
    const sameAsLibrary = lib && lib.category === p.category && (!p.icon || p.icon === lib.icon) &&
      AP.NUT_KEYS.every((n) => Math.abs((lib.nutrition[n] || 0) - (p.nutrition[n] || 0)) < 1e-6);
    if (sameAsLibrary) { delete state.foods[k]; return; }
    state.foods[k] = {
      name: p.name.trim(), category: p.category, unit: p.unit, icon: p.icon || (lib && lib.icon) || '',
      nutrition: { ...p.nutrition }, pack: p.qty, custom: !lib,
    };
  }

  function cleanNums(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) if (Number.isFinite(parseFloat(v))) out[k] = Math.max(0, parseFloat(v));
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (err) {
      console.warn('Could not read saved data', err);
    }
    return AP.seedData(AP.mondayOf(AP.todayISO()));
  }

  const state = load();

  function loadUI() {
    let ui = {};
    try { ui = JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { /* ignore */ }
    const today = AP.todayISO();
    return {
      view: ui.view || 'planner',
      week: AP.mondayOf(today), // always open on the current week
      day: today,
      nutDay: 'week',
      foodFilter: 'All',
    };
  }
  const ui = loadUI();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(UI_KEY, JSON.stringify({ view: ui.view }));
    } catch (err) {
      AP.toast && AP.toast('Could not save — storage may be full.');
    }
  }

  /** Save and redraw. Call after every change to state or ui. */
  function commit() {
    save();
    listeners.forEach((fn) => fn());
  }
  const onChange = (fn) => listeners.push(fn);

  function replaceState(data) {
    const next = normalize(data);
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, next);
    commit();
  }

  /** Make a change that can be undone from the toast (used instead of "are you sure?" pop-ups). */
  function withUndo(message, change) {
    const before = JSON.stringify(state);
    const result = change();
    commit();
    AP.toast(typeof message === 'function' ? message(result) : message, { action: 'Undo', onAction: () => { replaceState(JSON.parse(before)); AP.toast('Undone'); } });
  }

  function exportJSON() {
    return JSON.stringify({ app: 'animal-planner', exported: new Date().toISOString(), ...state }, null, 2);
  }

  function importJSON(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.purchases) || typeof data.plan !== 'object') {
      throw new Error('This file is not a backup from this app.');
    }
    replaceState(data);
  }

  Object.assign(AP, { rememberFood, state, ui, save, commit, onChange, replaceState, withUndo, exportJSON, importJSON, normalizePurchase });
})();
