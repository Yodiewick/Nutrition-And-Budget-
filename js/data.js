/* Static reference data: nutrients, categories, units, food library and the starter data. */
(() => {
  const AP = window.AP;

  const NUTRIENTS = [
    { key: 'protein', label: 'Protein', unit: 'g', group: 'macro' },
    { key: 'fat', label: 'Fat', unit: 'g', group: 'macro' },
    { key: 'carbs', label: 'Carbs', unit: 'g', group: 'macro' },
    { key: 'sugar', label: 'Sugar', unit: 'g', group: 'sub' },
    { key: 'kcal', label: 'Calories', unit: 'kcal', group: 'energy' },
    { key: 'iron', label: 'Iron', unit: 'mg', group: 'micro' },
    { key: 'zinc', label: 'Zinc', unit: 'mg', group: 'micro' },
    { key: 'copper', label: 'Copper', unit: 'mg', group: 'micro' },
    { key: 'b12', label: 'Vitamin B12', unit: 'µg', group: 'micro' },
    { key: 'vitA', label: 'Vitamin A', unit: 'µg', group: 'micro' },
    { key: 'choline', label: 'Choline', unit: 'mg', group: 'micro' },
    { key: 'selenium', label: 'Selenium', unit: 'µg', group: 'micro' },
    { key: 'omega3', label: 'Omega-3 (EPA+DHA)', unit: 'mg', group: 'micro' },
  ];
  const NUT_KEYS = NUTRIENTS.map((n) => n.key);
  const NUT_BY_KEY = Object.fromEntries(NUTRIENTS.map((n) => [n.key, n]));

  /* Daily targets: rough adult reference values; the user edits these in Settings. */
  const DEFAULT_TARGETS = {
    protein: 130, fat: 120, carbs: 150, iron: 8, zinc: 14, copper: 1.7, b12: 2.4,
    vitA: 900, choline: 550, selenium: 70, omega3: 610,
  };
  /* Typical adult daily upper limits (estimates, editable). */
  const DEFAULT_LIMITS = { zinc: 40, vitA: 3000, copper: 10 };

  const MEALS = [
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'dinner', label: 'Dinner' },
    { key: 'snacks', label: 'Snacks' },
  ];

  /* tint: the colour behind food pictures; icons: choices offered for custom items. */
  const CATEGORIES = [
    { key: 'Beef', icon: '🥩', tint: '#f0565b', icons: ['🥩', '🍖', '🍔', '🦴', '🌭', '🐄', '🍲', '🫙'] },
    { key: 'Pork', icon: '🥓', tint: '#f08bb0', icons: ['🥓', '🍖', '🌭', '🐖', '🥩', '🍔', '🫙'] },
    { key: 'Lamb', icon: '🍖', tint: '#e08a52', icons: ['🍖', '🐑', '🐐', '🍔', '🦴', '🥩'] },
    { key: 'Chicken', icon: '🍗', tint: '#f5b544', icons: ['🍗', '🐔', '🦃', '🦆', '🍔', '🍲'] },
    { key: 'Seafood', icon: '🦪', tint: '#4aa8ff', icons: ['🐟', '🍣', '🦪', '🦐', '🦀', '🦞', '🦑', '🐙', '🐚', '🥫'] },
    { key: 'Organ meats', icon: '🫀', tint: '#b07cff', icons: ['🫀', '❤️', '🫘', '👅', '🧠', '🍖'] },
    { key: 'Eggs', icon: '🥚', tint: '#f3d35b', icons: ['🥚', '🍳', '🪺'] },
    { key: 'Dairy', icon: '🥛', tint: '#cfd8e6', icons: ['🥛', '🧀', '🧈', '🥣', '🍦', '🫙'] },
    { key: 'Fruit', icon: '🍉', tint: '#4fd17a', icons: ['🍉', '🍌', '🍊', '🥭', '🍎', '🍐', '🍑', '🍒', '🍓', '🫐', '🍇', '🍍', '🥝', '🍈', '🥥', '🥑', '🍋', '🧃'] },
    { key: 'Sweeteners', icon: '🍯', tint: '#f2a93b', icons: ['🍯', '🍬', '🍁', '🫙', '🍫'] },
    { key: 'Other', icon: '🍽️', tint: '#9aa7ba', icons: ['🍽️', '🥤', '🍮', '🥄', '🍫', '🧂', '☕', '🫙'] },
  ];
  const catOf = (key) => CATEGORIES.find((c) => c.key === key) || CATEGORIES.at(-1);
  const catIcon = (key) => catOf(key).icon;
  const catTint = (key) => catOf(key).tint;

  /* base: unit planned amounts are entered in; mult: purchase unit -> base; basis: nutrition is per this many base units. */
  const UNITS = [
    { key: 'pieces', label: 'pieces', base: 'pc', mult: 1 },
    { key: 'g', label: 'grams', base: 'g', mult: 1 },
    { key: 'kg', label: 'kg', base: 'g', mult: 1000 },
    { key: 'ml', label: 'ml', base: 'ml', mult: 1 },
    { key: 'l', label: 'litres', base: 'ml', mult: 1000 },
  ];
  const BASIS = { pc: 1, g: 100, ml: 100 };
  const basisLabel = (base) => (base === 'pc' ? 'per 1 piece' : `per 100 ${base}`);

  /* Starter data so the app shows how it works on first open: a few days of meals and a small pantry. */
  function seedData(today) {
    const { uid, addDays, findLibrary } = AP;
    const start = addDays(today, -3);
    const buy = (name, price, qty, unit, date) => {
      const f = findLibrary(name);
      return { id: uid(), name: f.name, category: f.category, icon: f.icon, price, qty, unit, date, nutrition: { ...f.nutrition } };
    };
    const purchases = [
      buy('Eggs', 13, 30, 'pieces', start),
      buy('Oysters', 24, 12, 'pieces', start),
      buy('Beef liver', 6, 500, 'g', start),
      buy('Full-fat milk', 3.6, 2, 'l', start),
      buy('Raw honey', 12, 500, 'g', start),
      buy('Watermelon', 5, 2, 'kg', start),
    ];
    const byName = Object.fromEntries(purchases.map((p) => [p.name, p]));
    const e = (name, amt) => {
      const f = findLibrary(name);
      const p = byName[name];
      const base = AP.UNITS.find((u) => u.key === f.unit).base;
      return { id: uid(), name: f.name, cat: f.category, icon: f.icon, base, amt, n: { ...f.nutrition }, ...(p ? { pid: p.id } : {}) };
    };
    const day = (b, l, d, s) => ({ breakfast: b, lunch: l, dinner: d, snacks: s });
    const plan = {};
    const put = (offset, v) => { plan[addDays(today, offset)] = v; };
    put(-3, day([e('Eggs', 4), e('Full-fat milk', 250)], [e('Beef mince', 250)], [e('Scotch fillet (ribeye)', 300), e('Butter', 15)], [e('Banana', 1), e('Raw honey', 20)]));
    put(-2, day([e('Eggs', 3), e('Bacon', 60)], [e('Sardines (tinned)', 110)], [e('Lamb chops', 300)], [e('Greek yoghurt (full-fat)', 200), e('Raw honey', 20)]));
    put(-1, day([e('Eggs', 4), e('Full-fat milk', 250)], [e('Chicken thighs', 250)], [e('Oysters', 6), e('Rump steak', 250)], [e('Watermelon', 300)]));
    put(0, day([e('Eggs', 3), e('Full-fat milk', 250)], [], [e('Beef liver', 50), e('Beef mince', 250)], [e('Raw honey', 20)]));
    // a few earlier weeks so Stats has some history to show (not drawn from the pantry)
    const h = (name, amt) => { const x = e(name, amt); delete x.pid; return x; };
    const older = [
      () => day([h('Eggs', 4), h('Full-fat milk', 300)], [h('Beef mince', 250)], [h('Rump steak', 300), h('Butter', 10)], [h('Raw honey', 25), h('Banana', 1)]),
      () => day([h('Eggs', 3), h('Bacon', 80)], [h('Chicken thighs', 300)], [h('Lamb chops', 300)], [h('Greek yoghurt (full-fat)', 200)]),
      () => day([h('Eggs', 4)], [h('Sardines (tinned)', 110), h('Cheddar cheese', 40)], [h('Scotch fillet (ribeye)', 350)], [h('Full-fat milk', 400), h('Raw honey', 20)]),
      () => day([h('Eggs', 3), h('Full-fat milk', 250)], [h('Beef mince', 300)], [h('Salmon', 250), h('Beef liver', 40)], [h('Watermelon', 400)]),
      () => day([h('Eggs', 5)], [h('Pork belly', 200)], [h('Beef mince', 300), h('Butter', 15)], [h('Raw honey', 30), h('Full-fat milk', 300)]),
      () => day([h('Eggs', 3), h('Bacon', 60)], [h('Chicken thighs', 250)], [h('Oysters', 6), h('Rump steak', 250)], [h('Mango', 1)]),
      () => day([h('Eggs', 4), h('Full-fat milk', 250)], [], [h('Lamb chops', 350)], [h('Greek yoghurt (full-fat)', 150), h('Raw honey', 20)]),
    ];
    for (let i = 4; i <= 24; i++) if (i % 9 !== 5) put(-i, older[i % older.length]());
    return {
      version: 2,
      settings: { targets: { ...DEFAULT_TARGETS }, limits: { ...DEFAULT_LIMITS } },
      purchases,
      plan,
      foods: {},
      // example weigh-ins every few days, drifting slowly down
      body: Object.fromEntries([24, 21, 17, 14, 10, 7, 3, 0].map((d, i) => [addDays(today, -d), Math.round((84.6 - i * 0.35 + (i % 2) * 0.2) * 10) / 10])),
      meals: [
        { id: uid(), name: 'Eggs & milk', items: [{ name: 'Eggs', amt: 3 }, { name: 'Full-fat milk', amt: 250 }] },
        { id: uid(), name: 'Steak & butter', items: [{ name: 'Rump steak', amt: 300 }, { name: 'Butter', amt: 15 }] },
      ],
    };
  }

  Object.assign(AP, {
    NUTRIENTS, NUT_KEYS, NUT_BY_KEY, DEFAULT_TARGETS, DEFAULT_LIMITS, MEALS, CATEGORIES, catOf, catIcon, catTint,
    UNITS, BASIS, basisLabel, seedData,
  });
})();
