/* Foods: the food library (built-in foods + My foods), food details and the reusable food picker. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;
  const norm = (s) => String(s || '').trim().toLowerCase();

  /* ================= Food data ================= */
  /** Every food you can pick: My foods (your versions) plus the built-in library. */
  function allFoods() {
    const mine = Object.values(AP.state.foods);
    const mineKeys = new Set(Object.keys(AP.state.foods));
    const lib = AP.LIBRARY.filter((f) => !mineKeys.has(norm(f.name)));
    return [...mine.map((f) => ({ ...f, mine: true })), ...lib];
  }
  const findAny = (name) => allFoods().find((f) => norm(f.name) === norm(name)) || AP.lookupFood(name);
  const purchasesOf = (name) => AP.state.purchases.filter((p) => norm(p.name) === norm(name)).sort((a, b) => b.date.localeCompare(a.date));
  const lastPurchase = (name, exceptId) => purchasesOf(name).find((p) => p.id !== exceptId);

  function foodTile(f, action) {
    const base = AP.unitInfo(f.unit).base;
    return `<button class="ftile" data-action="${action}" data-food="${esc(f.name)}" data-cat="${esc(f.category)}" data-mine="${f.mine ? 1 : 0}" data-search="${esc(norm(f.name))} ${esc(norm(f.category))}">
      <span class="ftile-pic" style="--tint:${AP.catTint(f.category)}">${AP.foodIcon(f)}</span>
      <span class="ftile-name">${esc(f.name)}</span>
      <span class="ftile-sub">${fmtNum(f.nutrition.protein, 1)} g protein ${base === 'pc' ? 'each' : '/100' + base}${f.mine ? ' · ★' : ''}</span>
    </button>`;
  }

  /** Search + category chips + tile grid, shared by the library tab and the picker sheet. */
  function foodBrowser(action, { withCustom, customText = 'Something not in the list — any name you like', top = '' } = {}) {
    const foods = allFoods();
    const catOrder = AP.CATEGORIES.map((c) => c.key);
    foods.sort((a, b) => catOrder.indexOf(a.category) - catOrder.indexOf(b.category) || a.name.localeCompare(b.name));
    const recent = [];
    const seen = new Set();
    // most recently logged foods first, then recent pantry purchases
    const recentNames = [];
    for (const d of Object.keys(AP.state.plan).sort().reverse()) {
      for (const m of AP.MEALS) for (const e of AP.state.plan[d][m.key] || []) recentNames.push(e.name);
      if (recentNames.length > 60) break;
    }
    recentNames.push(...[...AP.state.purchases].sort((a, b) => b.date.localeCompare(a.date)).map((p) => p.name));
    for (const name of recentNames) {
      if (seen.has(norm(name))) continue;
      seen.add(norm(name));
      const f = foods.find((x) => norm(x.name) === norm(name));
      if (f) recent.push(f);
      if (recent.length >= 12) break;
    }
    const chips = ['All', ...(recent.length ? ['Recent'] : []), ...(Object.keys(AP.state.foods).length ? ['My foods'] : []), ...catOrder]
      .map((c, i) => `<button type="button" class="chip ${i === 0 ? 'is-active' : ''}" data-cat-filter="${esc(c)}">${AP.CATEGORIES.some((x) => x.key === c) ? AP.catIcon(c) + ' ' : ''}${esc(c)}</button>`).join('');
    const sections = catOrder.map((c) => {
      const items = foods.filter((f) => f.category === c);
      return items.length ? `<section class="fsection" data-section="${esc(c)}">
        <h3 class="fsection-title">${AP.catIcon(c)} ${esc(c)} <span>${items.length}</span></h3>
        <div class="fgrid">${items.map((f) => foodTile(f, action)).join('')}</div></section>` : '';
    }).join('');
    return `
      <div class="browser" data-browser>
        <input class="search" type="search" placeholder="Search ${foods.length} foods" aria-label="Search foods" data-browser-search>
        <div class="chips chips--scroll" role="group" aria-label="Category">${chips}</div>
        ${top}
        ${recent.length ? `<section class="fsection" data-section="Recent"><h3 class="fsection-title">🕘 Recent</h3>
          <div class="fgrid">${recent.map((f) => foodTile(f, action)).join('')}</div></section>` : ''}
        ${sections}
        <div class="empty-search" hidden><p class="muted">No food called “<b data-q></b>” yet.</p></div>
        ${withCustom ? `<button type="button" class="custom-btn" data-action="custom-food">
          <span class="ftile-pic" style="--tint:#ffb14e">＋</span>
          <span><b data-custom-title>Custom food</b><span class="muted small">${customText}</span></span></button>` : ''}
      </div>`;
  }

  /** Make search and category chips filter the tiles without redrawing. */
  function bindBrowser(root) {
    const box = root.querySelector('[data-browser]');
    if (!box) return;
    const search = box.querySelector('[data-browser-search]');
    let cat = 'All';
    const apply = () => {
      const q = norm(search.value);
      let any = false;
      box.querySelectorAll('.fsection').forEach((sec) => {
        const isRecent = sec.dataset.section === 'Recent';
        let shown = 0;
        sec.querySelectorAll('.ftile').forEach((t) => {
          const okCat = cat === 'All' ? !(q && isRecent) : cat === 'Recent' ? isRecent : cat === 'My foods' ? t.dataset.mine === '1' && !isRecent : t.dataset.cat === cat && !isRecent;
          const ok = okCat && (!q || t.dataset.search.includes(q));
          t.hidden = !ok;
          if (ok) shown++;
        });
        sec.hidden = !shown;
        any = any || shown > 0;
      });
      box.querySelector('.empty-search').hidden = any;
      box.querySelector('[data-q]').textContent = search.value.trim();
      // the custom button follows the search: "Add “Wagyu brisket”"
      const ct = box.querySelector('[data-custom-title]');
      if (ct) ct.textContent = search.value.trim() ? `Add “${search.value.trim()}” as a custom food` : 'Custom food';
      // with no matches, lift the custom button to the top
      const cb = box.querySelector('.custom-btn');
      if (cb) cb.classList.toggle('is-first', !any);
    };
    search.addEventListener('input', apply);
    box.querySelectorAll('[data-cat-filter]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.catFilter;
      box.querySelectorAll('[data-cat-filter]').forEach((x) => x.classList.toggle('is-active', x === b));
      apply();
    }));
  }

  /* ================= Library screen ================= */
  function render() {
    return `${foodBrowser('open-food', { withCustom: true, customText: 'Add a food that isn’t in the list — any name you like' })}`;
  }

  /* ================= Picker sheet (used by Diary and Pantry) ================= */
  /** opts: {title, onPick(food), onCustom(), top: extra HTML above the grid, onMount(el)} */
  function openFoodPicker(opts) {
    AP.openSheet({
      title: opts.title || 'Choose a food',
      body: foodBrowser('pick-food', { withCustom: true, customText: opts.customText, top: opts.top || '' }),
      onMount(el) {
        bindBrowser(el);
        el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-action=pick-food]');
          if (t) { e.stopPropagation(); opts.onPick(findAny(t.dataset.food)); return; }
          if (e.target.closest('[data-action=custom-food]')) {
            e.stopPropagation();
            const q = el.querySelector('[data-browser-search]').value.trim();
            opts.onCustom ? opts.onCustom(q) : openFoodEditor(null, opts.onPick, q);
          }
        });
        opts.onMount && opts.onMount(el);
      },
    });
  }

  /* ================= Food details ================= */
  function openFoodDetails(name) {
    const f = findAny(name);
    if (!f) return;
    const base = AP.unitInfo(f.unit).base;
    const bought = purchasesOf(f.name);
    const n = f.nutrition;
    const keyNut = ['protein', 'fat', 'carbs', 'sugar', 'kcal'];
    const micro = AP.NUTRIENTS.filter((x) => x.group === 'micro');
    const t = AP.state.settings.targets;
    let eaten = 0, times = 0;
    for (const { entry } of AP.allEntries(AP.state)) if (norm(entry.name) === norm(f.name) && entry.base === base) { eaten += entry.amt; times++; }
    AP.openSheet({
      title: f.name,
      body: `
        <div class="food-hero">
          ${AP.iconTile(f, 'xl')}
          <div><div class="muted">${esc(f.category)}${f.custom ? ' · ★ My food' : f.mine ? ' · ★ your values' : ''}</div>
            <div class="food-hero-big">${times ? `Logged ${times}×` : 'Not logged yet'}</div>
            ${times ? `<div class="muted small">${AP.fmtAmount(eaten, base)} in total</div>` : ''}</div>
        </div>
        <h3 class="field-label">Nutrition ${AP.basisLabel(base)}</h3>
        <div class="macro-pills">${keyNut.map((k) => `<div class="macro-pill"><b>${fmtNum(n[k])}</b><span>${k === 'kcal' ? 'kcal' : AP.NUT_BY_KEY[k].unit + ' ' + AP.NUT_BY_KEY[k].label.toLowerCase()}</span></div>`).join('')}</div>
        <ul class="micro-list">${micro.map((m) => {
          const pct = t[m.key] ? (n[m.key] / t[m.key]) * 100 : 0;
          return `<li><span>${esc(m.label)}</span><span class="bar bar--thin ${pct >= 100 ? 'bar--good' : ''}"><span style="width:${Math.min(100, pct)}%"></span></span><span>${fmtNum(n[m.key])} ${m.unit}</span></li>`;
        }).join('')}</ul>
        <p class="muted small">Bars show how much of your daily target ${AP.basisLabel(base).replace('per ', 'one ')} gives. Estimates only.</p>
        ${bought.length ? `<h3 class="field-label">Prices you've paid</h3><ul class="rows">${bought.slice(0, 6).map((p) => `
          <li class="row row--static">
            <span class="item-main"><span class="item-name">${fmtMoney(p.price)} for ${AP.fmtPurchaseQty(p)}</span>
            <span class="item-sub">${AP.fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
            <span class="item-cost">${AP.unitPriceLabel(p)}</span></li>`).join('')}</ul>` : ''}
        <div class="btn-row btn-row--wrap btn-row--sticky">
          <button class="btn btn--ghost" data-edit-food>Edit</button>
          ${f.mine ? `<button class="btn btn--danger-ghost" data-forget>${f.custom ? 'Remove' : 'Reset'}</button>` : ''}
          <button class="btn btn--ghost" data-buy>Add to pantry</button>
          <button class="btn btn--primary" data-log>Log it</button>
        </div>`,
      onMount(el) {
        el.querySelector('[data-log]').addEventListener('click', () => AP.openLogFood(f, { date: AP.ui.day }));
        el.querySelector('[data-buy]').addEventListener('click', () => AP.openPurchaseForm({ food: f }));
        el.querySelector('[data-edit-food]').addEventListener('click', () => openFoodEditor(f));
        const forget = el.querySelector('[data-forget]');
        forget && forget.addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(f.custom ? `Removed ${f.name} from My foods` : `${f.name} reset to default values`, () => { delete AP.state.foods[norm(f.name)]; });
        });
      },
    });
  }

  /** Edit a food's picture, category, unit and nutrition (saved to My foods). */
  /** onSaved(food): called after saving a new food (e.g. to log it straight away). */
  function openFoodEditor(food, onSaved, name = '') {
    const f0 = food || { name, category: 'Beef', unit: 'g', icon: '', pack: 0, nutrition: AP.emptyNut(), custom: true };
    const isNew = !food;
    const catOpts = AP.CATEGORIES.map((c) => `<option value="${esc(c.key)}" ${c.key === f0.category ? 'selected' : ''}>${c.icon} ${esc(c.key)}</option>`).join('');
    const unitOpts = AP.UNITS.map((u) => `<label class="seg"><input type="radio" name="unit" value="${u.key}" ${u.key === f0.unit ? 'checked' : ''}><span>${u.label}</span></label>`).join('');
    const nutFields = AP.NUTRIENTS.map((n) => `
      <label class="field field--nut"><span>${esc(n.label)} <em>${n.unit}</em></span>
        <input type="number" inputmode="decimal" min="0" step="any" name="n_${n.key}" value="${+(+f0.nutrition[n.key] || 0).toFixed(3)}"></label>`).join('');
    const nBought = food ? purchasesOf(food.name).length : 0;
    AP.openSheet({
      title: isNew ? 'New custom food' : `Edit ${f0.name}`,
      body: `
        <form class="form" novalidate>
          <div class="form-hero">
            <span class="tile tile--xl" data-hero-tile></span>
            <div class="form-hero-text"><label class="field"><span>Name</span>
              <input name="name" required maxlength="80" value="${esc(f0.name)}" ${food && !food.custom ? 'readonly' : ''} placeholder="e.g. Beef brisket"></label></div>
          </div>
          <label class="field"><span>Category</span><select name="category">${catOpts}</select></label>
          <fieldset class="field"><legend>Picture</legend><div class="icon-pick" data-icons></div></fieldset>
          <fieldset class="field"><legend>Usual unit</legend><div class="segs">${unitOpts}</div></fieldset>
          <h3 class="field-label">Nutrition <span class="basis muted"></span></h3>
          <div class="nut-grid">${nutFields}</div>
          ${nBought ? `<label class="check"><input type="checkbox" name="applyAll" checked> Also update my ${nBought} pantry item${nBought === 1 ? '' : 's'} of this food</label>` : ''}
          <div class="btn-row btn-row--sticky"><button type="submit" class="btn btn--primary">${onSaved ? 'Save & continue' : 'Save food'}</button></div>
        </form>`,
      onMount(el) {
        const form = el.querySelector('form');
        const f = form.elements;
        let icon = AP.foodIcon(f0);
        const heroTile = el.querySelector('[data-hero-tile]');
        const iconsBox = el.querySelector('[data-icons]');
        const unit = () => form.querySelector('input[name=unit]:checked').value;
        const draw = () => {
          const cat = AP.catOf(f.category.value);
          iconsBox.innerHTML = [...new Set([icon, ...cat.icons])].map((ic) => `<button type="button" class="icon-opt ${ic === icon ? 'is-active' : ''}" data-icon="${ic}">${ic}</button>`).join('');
          heroTile.style.setProperty('--tint', cat.tint);
          heroTile.textContent = icon;
          el.querySelector('.basis').textContent = AP.basisLabel(AP.unitInfo(unit()).base);
        };
        iconsBox.addEventListener('click', (e) => { const b = e.target.closest('[data-icon]'); if (b) { icon = b.dataset.icon; draw(); } });
        form.addEventListener('change', draw);
        draw();
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = f.name.value.trim();
          if (!name) return AP.toast('Give the food a name.');
          const nutrition = Object.fromEntries(AP.NUT_KEYS.map((k) => [k, Math.max(0, AP.num(f['n_' + k].value))]));
          const entry = { name, category: f.category.value, unit: unit(), icon, nutrition, pack: f0.pack || 0, custom: !AP.findLibrary(name) };
          AP.withUndo(`Saved ${name}`, () => {
            if (food && norm(food.name) !== norm(name)) delete AP.state.foods[norm(food.name)];
            AP.state.foods[norm(name)] = entry;
            if (f.applyAll && f.applyAll.checked) {
              for (const p of purchasesOf(food.name)) Object.assign(p, { name, category: entry.category, icon, nutrition: { ...nutrition } });
            }
          });
          AP.closeSheet();
          if (onSaved) onSaved({ ...entry, mine: true });
        });
      },
    });
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'open-food': (el) => openFoodDetails(el.dataset.food),
    'custom-food': (el) => {
      const s = el.closest('[data-browser]')?.querySelector('[data-browser-search]');
      openFoodEditor(null, null, s ? s.value.trim() : '');
    },
  });

  AP.foodLib = { allFoods, findAny, purchasesOf, lastPurchase, openFoodPicker, openFoodEditor, bindBrowser };
  const topbar = () => `<span class="slot-title" aria-hidden="true">Foods</span>
    <button class="btn btn--ghost btn--sm slot-btn" data-action="custom-food">＋ New food</button>`;
  (AP.views = AP.views || {}).foods = { title: 'Foods', render, mount: bindBrowser, topbar };
})();
