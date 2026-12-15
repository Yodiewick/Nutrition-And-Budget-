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

  /* Starter data so the app shows how it works on first open. */
  function seedData(monday) {
    const { uid, addDays, findLibrary } = AP;
    const mk = (libName, price, qty, unit, date, name) => {
      const lib = findLibrary(libName);
      return {
        id: uid(), name: name || lib.name, category: lib.category, icon: lib.icon, price, qty, unit, date,
        nutrition: { ...lib.nutrition },
      };
    };
    const eggs = mk('Eggs', 12, 12, 'pieces', monday);
    const oysters = mk('Oysters', 24, 12, 'pieces', monday);
    const liver = mk('Beef liver', 6, 500, 'g', monday);
    const milk = mk('Full-fat milk', 3.6, 2, 'l', monday);
    const honey = mk('Raw honey', 12, 500, 'g', monday);
    const melon = mk('Watermelon', 5, 2, 'kg', monday);
    const e = (p, amt) => ({ id: uid(), pid: p.id, amt });
    const blank = () => ({ breakfast: [], lunch: [], dinner: [], snacks: [] });
    const plan = {};
    const mon = blank();
    mon.breakfast.push(e(eggs, 6), e(milk, 250));
    mon.snacks.push(e(melon, 300), e(honey, 20));
    plan[monday] = mon;
    const tue = blank();
    tue.breakfast.push(e(eggs, 3), e(milk, 250));
    tue.dinner.push(e(oysters, 6));
    plan[addDays(monday, 1)] = tue;
    const thu = blank();
    thu.breakfast.push(e(eggs, 3));
    thu.dinner.push(e(liver, 50), e(milk, 250));
    plan[addDays(monday, 3)] = thu;
    return {
      version: 1,
      settings: { budget: 150, targets: { ...DEFAULT_TARGETS }, limits: { ...DEFAULT_LIMITS } },
      purchases: [eggs, oysters, liver, milk, honey, melon],
      plan,
      foods: {},
      meals: [{ id: uid(), name: 'Eggs & milk', items: [{ name: eggs.name, amt: 3 }, { name: milk.name, amt: 250 }] }],
    };
  }

  Object.assign(AP, {
    NUTRIENTS, NUT_KEYS, NUT_BY_KEY, DEFAULT_TARGETS, DEFAULT_LIMITS, MEALS, CATEGORIES, catOf, catIcon, catTint,
    UNITS, BASIS, basisLabel, seedData,
  });
})();
