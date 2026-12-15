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

  const CATEGORIES = [
    { key: 'Beef', icon: '🥩' },
    { key: 'Pork', icon: '🥓' },
    { key: 'Lamb', icon: '🍖' },
    { key: 'Chicken', icon: '🍗' },
    { key: 'Seafood', icon: '🦪' },
    { key: 'Organ meats', icon: '🫀' },
    { key: 'Eggs', icon: '🥚' },
    { key: 'Dairy', icon: '🥛' },
    { key: 'Fruit', icon: '🍉' },
    { key: 'Sweeteners', icon: '🍯' },
    { key: 'Other', icon: '🍽️' },
  ];
  const catIcon = (key) => (CATEGORIES.find((c) => c.key === key) || CATEGORIES.at(-1)).icon;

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

  /* Food library. Nutrition order: protein, fat, carbs, sugar, kcal, iron, zinc, copper, b12, vitA, choline, selenium, omega3.
     Values are per 1 piece for pieces, per 100 g or per 100 ml otherwise. Estimates only. */
  const L = (name, category, unit, arr) => ({
    name, category, unit, nutrition: Object.fromEntries(NUT_KEYS.map((k, i) => [k, arr[i] || 0])),
  });
  const LIBRARY = [
    L('Eggs', 'Eggs', 'pieces', [6.3, 5, 0.4, 0.2, 72, 0.9, 0.65, 0.04, 0.45, 80, 147, 15.4, 30]),
    L('Duck eggs', 'Eggs', 'pieces', [9, 9.6, 1, 0.6, 130, 2.7, 1, 0.04, 3.8, 136, 184, 25.5, 50]),
    L('Oysters', 'Seafood', 'pieces', [2.4, 0.6, 1.2, 0, 20, 1.3, 8, 0.4, 4, 20, 16, 19, 170]),
    L('Salmon', 'Seafood', 'g', [20, 13, 0, 0, 208, 0.3, 0.4, 0.05, 3.2, 50, 78, 24, 2200]),
    L('Sardines (tinned)', 'Seafood', 'g', [24.6, 11.5, 0, 0, 208, 2.9, 1.3, 0.19, 8.9, 32, 75, 52.7, 980]),
    L('Prawns', 'Seafood', 'g', [20, 0.5, 0, 0, 85, 0.5, 1.3, 0.25, 1.1, 0, 81, 38, 300]),
    L('Mussels', 'Seafood', 'g', [12, 2.2, 3.7, 0, 86, 4, 1.6, 0.1, 12, 48, 65, 45, 480]),
    L('Beef liver', 'Organ meats', 'g', [20.4, 3.6, 3.9, 0, 135, 4.9, 4, 9.8, 59, 4970, 333, 39.7, 20]),
    L('Lamb liver', 'Organ meats', 'g', [20.4, 5, 1.8, 0, 139, 7.4, 4.7, 7, 90, 7400, 330, 82, 50]),
    L('Chicken liver', 'Organ meats', 'g', [16.9, 4.8, 0.7, 0, 119, 9, 2.7, 0.5, 16.6, 3300, 194, 54.6, 30]),
    L('Beef heart', 'Organ meats', 'g', [17.7, 3.9, 0.1, 0, 112, 4.3, 1.7, 0.4, 8.6, 0, 180, 22, 15]),
    L('Beef kidney', 'Organ meats', 'g', [17.4, 3.1, 0.3, 0, 99, 4.6, 1.9, 0.4, 27.5, 419, 350, 141, 30]),
    L('Beef mince', 'Beef', 'g', [17.2, 20, 0, 0, 254, 1.9, 4.2, 0.07, 2.1, 0, 60, 15, 20]),
    L('Scotch fillet (ribeye)', 'Beef', 'g', [19, 18, 0, 0, 240, 1.9, 4.6, 0.07, 2.6, 0, 65, 20, 20]),
    L('Rump steak', 'Beef', 'g', [21, 8, 0, 0, 160, 2.2, 4.5, 0.08, 2.5, 0, 70, 25, 15]),
    L('Beef tallow', 'Beef', 'g', [0, 100, 0, 0, 902, 0, 0, 0, 0, 0, 0, 0, 0]),
    L('Bone broth', 'Beef', 'ml', [4, 0.5, 0, 0, 20, 0.1, 0.1, 0, 0.1, 0, 2, 1, 0]),
    L('Lamb chops', 'Lamb', 'g', [17, 22, 0, 0, 270, 1.6, 2.8, 0.1, 2.3, 0, 70, 20, 60]),
    L('Lamb shoulder', 'Lamb', 'g', [18, 17, 0, 0, 230, 1.7, 4, 0.1, 2.5, 0, 75, 22, 50]),
    L('Pork belly', 'Pork', 'g', [9.3, 53, 0, 0, 518, 0.5, 1, 0.05, 0.8, 0, 50, 10, 30]),
    L('Pork shoulder', 'Pork', 'g', [17, 14, 0, 0, 200, 1, 3, 0.08, 0.7, 0, 70, 30, 20]),
    L('Bacon', 'Pork', 'g', [13, 37, 0, 0, 400, 0.4, 1.2, 0.05, 0.6, 0, 60, 20, 20]),
    L('Chicken thighs', 'Chicken', 'g', [17, 15, 0, 0, 210, 0.8, 1.5, 0.06, 0.4, 30, 60, 15, 40]),
    L('Full-fat milk', 'Dairy', 'l', [3.3, 3.4, 4.8, 4.8, 64, 0.03, 0.4, 0.01, 0.45, 46, 14, 2, 0]),
    L('Raw milk', 'Dairy', 'l', [3.3, 3.9, 4.8, 4.8, 68, 0.03, 0.4, 0.01, 0.45, 50, 14, 2, 0]),
    L('Pure cream', 'Dairy', 'ml', [2.1, 36, 2.9, 2.9, 340, 0.03, 0.2, 0, 0.2, 410, 17, 0.5, 0]),
    L('Butter', 'Dairy', 'g', [0.9, 81, 0.1, 0.1, 717, 0, 0.1, 0, 0.2, 684, 19, 1, 0]),
    L('Cheddar cheese', 'Dairy', 'g', [25, 33, 1.3, 0.5, 403, 0.7, 3.1, 0.03, 0.8, 265, 16.5, 14, 0]),
    L('Greek yoghurt (full-fat)', 'Dairy', 'g', [9, 5, 4, 4, 97, 0.1, 0.5, 0.02, 0.75, 30, 15, 10, 0]),
    L('Kefir', 'Dairy', 'ml', [3.4, 3.5, 4.5, 4.5, 63, 0.05, 0.4, 0.01, 0.4, 40, 15, 2, 0]),
    L('Watermelon', 'Fruit', 'kg', [0.6, 0.2, 7.6, 6.2, 30, 0.24, 0.1, 0.04, 0, 28, 4.1, 0.4, 0]),
    L('Banana', 'Fruit', 'pieces', [1.3, 0.4, 27, 14.4, 105, 0.3, 0.18, 0.09, 0, 4, 11.6, 1.2, 0]),
    L('Orange', 'Fruit', 'pieces', [1.2, 0.2, 15.4, 12.2, 62, 0.13, 0.09, 0.06, 0, 14, 11, 0.7, 0]),
    L('Mango', 'Fruit', 'pieces', [1.6, 0.8, 30, 27, 120, 0.3, 0.18, 0.22, 0, 108, 15, 1.2, 0]),
    L('Blueberries', 'Fruit', 'g', [0.7, 0.3, 14.5, 10, 57, 0.3, 0.16, 0.06, 0, 3, 6, 0.1, 0]),
    L('Medjool dates', 'Fruit', 'g', [1.8, 0.15, 75, 66, 277, 0.9, 0.44, 0.36, 0, 7, 9.9, 0, 0]),
    L('Orange juice', 'Fruit', 'ml', [0.7, 0.2, 10.4, 8.4, 45, 0.2, 0.05, 0.04, 0, 10, 6, 0.1, 0]),
    L('Raw honey', 'Sweeteners', 'g', [0.3, 0, 82, 82, 304, 0.4, 0.2, 0.04, 0, 0, 2.2, 0.8, 0]),
    L('White sugar', 'Sweeteners', 'g', [0, 0, 100, 100, 387, 0, 0, 0, 0, 0, 0, 0, 0]),
    L('Maple syrup', 'Sweeteners', 'ml', [0, 0, 67, 60, 260, 0.1, 1.5, 0, 0, 0, 1.6, 0.6, 0]),
  ];
  const findLibrary = (name) => {
    const n = String(name || '').trim().toLowerCase();
    return n ? LIBRARY.find((f) => f.name.toLowerCase() === n) : undefined;
  };

  /* Starter data so the app shows how it works on first open. */
  function seedData(monday) {
    const { uid, addDays } = AP;
    const mk = (libName, price, qty, unit, date, name) => {
      const lib = findLibrary(libName);
      return {
        id: uid(), name: name || lib.name, category: lib.category, price, qty, unit, date,
        nutrition: { ...lib.nutrition },
      };
    };
    const eggs = mk('Eggs', 12, 12, 'pieces', monday, 'Eggs (carton of 12)');
    const oysters = mk('Oysters', 24, 12, 'pieces', monday, 'Oysters (dozen)');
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
      meals: [{ id: uid(), name: 'Eggs & milk', items: [{ name: eggs.name, amt: 3 }, { name: milk.name, amt: 250 }] }],
    };
  }

  Object.assign(AP, {
    NUTRIENTS, NUT_KEYS, NUT_BY_KEY, DEFAULT_TARGETS, DEFAULT_LIMITS, MEALS, CATEGORIES, catIcon,
    UNITS, BASIS, basisLabel, LIBRARY, findLibrary, seedData,
  });
})();
