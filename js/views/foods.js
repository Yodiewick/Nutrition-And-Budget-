/* Foods: your purchases (with leftovers) and the food library (built-in + My foods). */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;
  const norm = (s) => String(s || '').trim().toLowerCase();

  /* ================= View ================= */
  function render() {
    const { ui } = AP;
    if (!['purchases', 'library'].includes(ui.foodTab)) ui.foodTab = 'purchases';
    const tabs = `
      <div class="segmented" role="tablist">
        <button role="tab" class="${ui.foodTab === 'purchases' ? 'is-active' : ''}" aria-selected="${ui.foodTab === 'purchases'}" data-action="food-tab" data-tab="purchases">My purchases</button>
        <button role="tab" class="${ui.foodTab === 'library' ? 'is-active' : ''}" aria-selected="${ui.foodTab === 'library'}" data-action="food-tab" data-tab="library">Food library</button>
      </div>`;
    return tabs + (ui.foodTab === 'library' ? renderLibrary() : renderPurchases());
  }

  function renderPurchases() {
    const { state, ui } = AP;
    const used = AP.usage(state);
    const weekEnd = AP.addDays(ui.week, 6);
    const cats = AP.CATEGORIES.filter((c) => state.purchases.some((p) => p.category === c.key)).map((c) => c.key);
    const filters = ['All', 'In stock', 'This week', ...cats];
    if (!filters.includes(ui.foodFilter)) ui.foodFilter = 'All';

    const list = state.purchases
      .filter((p) => {
        const f = ui.foodFilter;
        if (f === 'All') return true;
        if (f === 'In stock') return AP.baseQty(p) - (used.get(p.id) || 0) > 1e-9;
        if (f === 'This week') return p.date >= ui.week && p.date <= weekEnd;
        return p.category === f;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));

    const chips = filters.map((f) => `<button class="chip ${f === ui.foodFilter ? 'is-active' : ''}" data-action="food-filter" data-filter="${esc(f)}" aria-pressed="${f === ui.foodFilter}">${['All', 'In stock', 'This week'].includes(f) ? '' : AP.catIcon(f) + ' '}${esc(f)}</button>`).join('');

    return `
      <div class="toolbar">
        <button class="btn btn--primary btn--grow" data-action="new-purchase">＋ Add purchase</button>
      </div>
      ${state.purchases.length ? `
        <input class="search" type="search" placeholder="Search purchases" aria-label="Search purchases" data-food-search>
        <div class="chips chips--scroll" role="group" aria-label="Filter">${chips}</div>` : ''}
      ${list.length ? `<div class="grid-cards" data-food-list>${list.map((p) => purchaseCard(p, used.get(p.id) || 0)).join('')}</div>` :
        AP.emptyState('🛒', state.purchases.length ? 'Nothing here' : 'No purchases yet', state.purchases.length ? 'Try another filter.' : 'Tap “Add purchase”, pick a food and enter what you paid.')}`;
  }

  function purchaseCard(p, used) {
    const have = AP.baseQty(p);
    const left = have - used;
    const base = AP.baseOf(p);
    const pct = have > 0 ? Math.min(100, (used / have) * 100) : 100;
    const over = left < -1e-9;
    return `
      <button class="pcard ${over ? 'is-bad' : ''}" data-action="edit-purchase" data-id="${p.id}" data-search="${esc(norm(p.name))}">
        <div class="pcard-top">
          ${AP.iconTile(p, 'md')}
          <span class="item-main">
            <span class="item-name">${esc(p.name)}</span>
            <span class="item-sub">${AP.weekdayShort(p.date)} ${AP.dayMonth(p.date)} · ${AP.fmtPurchaseQty(p)}</span>
          </span>
          <span class="pcard-price">${fmtMoney(p.price)}<small>${AP.unitPriceLabel(p)}</small></span>
        </div>
        <div class="bar ${over ? 'bar--bad' : ''}"><span style="width:${pct}%"></span></div>
        <div class="pcard-use">
          <span>Planned ${AP.fmtAmount(used, base)}</span>
          ${over ? `<b class="text-bad">Over by ${AP.fmtAmount(-left, base)}</b>` : `<b>${AP.fmtAmount(left, base)} left</b>`}
        </div>
      </button>`;
  }

  /* ================= Food library data ================= */
  /** Every food you can pick: My foods (your versions) plus the built-in library. */
  function allFoods() {
    const mine = Object.values(AP.state.foods);
    const mineKeys = new Set(Object.keys(AP.state.foods));
    const lib = AP.LIBRARY.filter((f) => !mineKeys.has(norm(f.name)));
    return [...mine.map((f) => ({ ...f, mine: true })), ...lib];
  }
  const purchasesOf = (name) => AP.state.purchases.filter((p) => norm(p.name) === norm(name)).sort((a, b) => b.date.localeCompare(a.date));
  const lastPurchase = (name, exceptId) => purchasesOf(name).find((p) => p.id !== exceptId);

  function foodTile(f, action) {
    const last = lastPurchase(f.name);
    return `<button class="ftile" data-action="${action}" data-food="${esc(f.name)}" data-cat="${esc(f.category)}" data-mine="${f.mine ? 1 : 0}" data-search="${esc(norm(f.name))} ${esc(norm(f.category))}">
      <span class="ftile-pic" style="--tint:${AP.catTint(f.category)}">${AP.foodIcon(f)}</span>
      <span class="ftile-name">${esc(f.name)}</span>
      <span class="ftile-sub">${last ? AP.unitPriceLabel(last) : `${fmtNum(f.nutrition.protein, 1)} g protein${AP.unitInfo(f.unit).base === 'pc' ? ' each' : ''}`}${f.custom ? ' · ★' : ''}</span>
    </button>`;
  }

  /** Search + category chips + tile grid, shared by the library tab and the picker sheet. */
  function foodBrowser(action, { withCustom }) {
    const foods = allFoods();
    const catOrder = AP.CATEGORIES.map((c) => c.key);
    foods.sort((a, b) => catOrder.indexOf(a.category) - catOrder.indexOf(b.category) || a.name.localeCompare(b.name));
    const recent = [];
    const seen = new Set();
    for (const p of [...AP.state.purchases].sort((a, b) => b.date.localeCompare(a.date))) {
      if (seen.has(norm(p.name))) continue;
      seen.add(norm(p.name));
      const f = foods.find((x) => norm(x.name) === norm(p.name));
      if (f) recent.push(f);
      if (recent.length >= 10) break;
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
        ${withCustom ? `<button type="button" class="custom-btn" data-action="custom-food">
          <span class="ftile-pic" style="--tint:#ffb14e">＋</span>
          <span><b>Custom item</b><span class="muted small">Something not in the list — any name you like</span></span></button>` : ''}
        ${recent.length ? `<section class="fsection" data-section="Recent"><h3 class="fsection-title">🕘 Bought recently</h3>
          <div class="fgrid">${recent.map((f) => foodTile(f, action)).join('')}</div></section>` : ''}
        ${sections}
        <p class="empty-search muted" hidden>No match. ${withCustom ? 'Add it as a custom item.' : ''}</p>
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
    };
    search.addEventListener('input', apply);
    box.querySelectorAll('[data-cat-filter]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.catFilter;
      box.querySelectorAll('[data-cat-filter]').forEach((x) => x.classList.toggle('is-active', x === b));
      apply();
    }));
  }

  function renderLibrary() {
    return `<p class="muted small lib-intro">Tap a food to see its nutrition and what you've paid. Your custom foods and corrections are marked ★.</p>
      ${foodBrowser('open-food', { withCustom: true })}`;
  }

  /* ================= Picker → purchase form ================= */
  function openFoodPicker(opts = {}) {
    AP.openSheet({
      title: 'What did you buy?',
      body: foodBrowser('pick-food', { withCustom: true }),
      onMount(el) {
        bindBrowser(el);
        el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-action=pick-food]');
          if (t) { e.stopPropagation(); openPurchaseForm({ food: AP.lookupFood(t.dataset.food) || findAny(t.dataset.food), date: opts.date }); }
          if (e.target.closest('[data-action=custom-food]')) { e.stopPropagation(); openPurchaseForm({ custom: true, date: opts.date }); }
        });
      },
    });
  }
  const findAny = (name) => allFoods().find((f) => norm(f.name) === norm(name));

  /**
   * Purchase form.
   * opts.purchase: edit it. opts.food: new purchase of a known food. opts.custom: blank custom item.
   * opts.template: prefilled new purchase (buy again / restock). opts.restockFrom: move overflow onto it.
   */
  function openPurchaseForm(opts = {}) {
    const editing = opts.purchase || null;
    let src;
    if (editing) src = editing;
    else if (opts.template) src = { ...opts.template };
    else if (opts.food) {
      const f = opts.food;
      const last = lastPurchase(f.name);
      src = {
        name: f.name, category: f.category, icon: f.icon || '', unit: last ? last.unit : f.unit,
        qty: last ? last.qty : f.pack || '', price: '', date: opts.date || AP.todayISO(), nutrition: { ...f.nutrition },
      };
    } else {
      src = { name: '', category: 'Beef', icon: '', price: '', qty: '', unit: 'g', date: opts.date || AP.todayISO(), nutrition: AP.emptyNut() };
    }
    const isCustom = Boolean(opts.custom);
    const usedAmt = editing ? AP.usage(AP.state).get(editing.id) || 0 : 0;
    let nutTouched = !isCustom;

    const catOpts = AP.CATEGORIES.map((c) => `<option value="${esc(c.key)}" ${c.key === src.category ? 'selected' : ''}>${c.icon} ${esc(c.key)}</option>`).join('');
    const unitOpts = AP.UNITS.map((u) => `
      <label class="seg"><input type="radio" name="unit" value="${u.key}" ${u.key === src.unit ? 'checked' : ''}><span>${u.label}</span></label>`).join('');
    const nutFields = AP.NUTRIENTS.map((n) => `
      <label class="field field--nut"><span>${esc(n.label)} <em>${n.unit}</em></span>
        <input type="number" inputmode="decimal" min="0" step="any" name="n_${n.key}" value="${+(+src.nutrition[n.key] || 0).toFixed(3)}"></label>`).join('');

    const title = editing ? 'Edit purchase' : opts.restockFrom ? 'Buy more' : isCustom ? 'Custom item' : 'Add purchase';
    AP.openSheet({
      title,
      body: `
        <form class="form" novalidate>
          <div class="form-hero">
            <span class="tile tile--xl" data-hero-tile></span>
            <div class="form-hero-text">
              <label class="field"><span>${isCustom ? 'Name your item' : 'Item name'}</span>
                <input name="name" autocomplete="off" required value="${esc(src.name)}" placeholder="e.g. Beef brisket" maxlength="80"></label>
            </div>
          </div>
          ${opts.restockFrom ? `<div class="notice">Planned items that go over your earlier purchase (from the date below onward) will move onto this one.</div>` : ''}
          <div class="field-row">
            <label class="field"><span>Category</span><select name="category">${catOpts}</select></label>
            <label class="field"><span>Day bought</span><input name="date" type="date" required value="${src.date}"></label>
          </div>
          <fieldset class="field"><legend>Picture</legend><div class="icon-pick" data-icons></div></fieldset>
          <div class="price-box">
            <div class="field-row">
              <label class="field"><span>Price paid on this day</span>
                <div class="input-affix"><b>$</b><input name="price" type="number" inputmode="decimal" min="0" step="0.01" required value="${src.price === '' ? '' : +(+src.price).toFixed(2)}" placeholder="0.00"></div></label>
              <label class="field"><span>Quantity</span>
                <input name="qty" type="number" inputmode="decimal" min="0" step="any" required value="${src.qty === '' ? '' : +src.qty}" placeholder="e.g. 12"></label>
            </div>
            <fieldset class="field"><legend>Unit</legend><div class="segs">${unitOpts}</div></fieldset>
            <div class="unit-price" aria-live="polite"></div>
            <div class="last-price" data-last-price></div>
          </div>
          <div class="notice notice--warn small" data-unit-warn hidden>Switching between pieces, weight and volume keeps planned amounts as plain numbers (6 pieces becomes 6 g). Check your planned items after saving.</div>
          ${editing && usedAmt ? `<p class="muted small">You've planned ${AP.fmtAmount(usedAmt, AP.baseOf(editing))} of this so far.</p>` : ''}
          ${editing ? priceHistory(editing) : ''}
          <details class="nut-details" ${isCustom ? 'open' : ''}>
            <summary>Nutrition <span class="basis"></span></summary>
            <p class="muted small">${isCustom ? 'Enter values from the label if you have them — or leave at 0.' : 'Pre-filled estimates — correct them from the label if you like. Your changes are remembered for next time.'}</p>
            <div class="nut-grid">${nutFields}</div>
          </details>
          <div class="btn-row">
            ${editing ? `<button type="button" class="btn btn--danger-ghost" data-delete>Delete</button>
              <button type="button" class="btn btn--ghost" data-again>Buy again</button>` : ''}
            <button type="submit" class="btn btn--primary">${editing ? 'Save' : 'Add purchase'}</button>
          </div>
        </form>`,
      onMount(el) {
        const form = el.querySelector('form');
        const f = form.elements;
        let icon = src.icon || AP.foodIcon(src);
        const currentUnit = () => form.querySelector('input[name=unit]:checked').value;
        const heroTile = el.querySelector('[data-hero-tile]');
        const iconsBox = el.querySelector('[data-icons]');

        const drawIcons = () => {
          const cat = AP.catOf(f.category.value);
          const options = [...new Set([icon, ...cat.icons])];
          iconsBox.innerHTML = options.map((ic) => `<button type="button" class="icon-opt ${ic === icon ? 'is-active' : ''}" data-icon="${ic}" aria-label="Use ${ic}">${ic}</button>`).join('');
          heroTile.style.setProperty('--tint', cat.tint);
          heroTile.textContent = icon;
        };
        iconsBox.addEventListener('click', (e) => {
          const b = e.target.closest('[data-icon]');
          if (!b) return;
          icon = b.dataset.icon;
          drawIcons();
        });
        f.category.addEventListener('change', () => {
          const cat = AP.catOf(f.category.value);
          if (isCustom && !cat.icons.includes(icon)) icon = cat.icon;
          drawIcons();
        });

        const refresh = () => {
          const p = { price: AP.num(f.price.value), qty: AP.num(f.qty.value), unit: currentUnit() };
          el.querySelector('.basis').textContent = `(${AP.basisLabel(AP.baseOf(p))})`;
          el.querySelector('.unit-price').innerHTML = p.qty > 0 && f.price.value !== ''
            ? `That's <strong>${AP.unitPriceLabel(p)}</strong>` : 'Enter the price you paid and how much you got.';
          el.querySelector('[data-unit-warn]').hidden = !(editing && usedAmt && AP.unitInfo(p.unit).base !== AP.baseOf(editing));
          // Last time you bought this — with a one-tap "same price" for the current quantity.
          const last = lastPurchase(f.name.value, editing && editing.id);
          const box = el.querySelector('[data-last-price]');
          if (last && AP.unitInfo(p.unit).base === AP.baseOf(last) && p.qty > 0) {
            const same = +(AP.costPerBase(last) * p.qty * AP.unitInfo(p.unit).mult).toFixed(2);
            box.innerHTML = `<span>Last paid ${fmtMoney(last.price)} for ${AP.fmtPurchaseQty(last)} on ${AP.weekdayShort(last.date)} ${AP.dayMonth(last.date)} (${AP.unitPriceLabel(last)})</span>
              ${Math.abs(same - p.price) > 0.004 ? `<button type="button" class="chip" data-same="${same}">Use ${fmtMoney(same)}</button>` : ''}`;
          } else if (last) {
            box.innerHTML = `<span>Last paid ${fmtMoney(last.price)} for ${AP.fmtPurchaseQty(last)} on ${AP.weekdayShort(last.date)} ${AP.dayMonth(last.date)}</span>`;
          } else box.innerHTML = '';
        };
        el.querySelector('[data-last-price]').addEventListener('click', (e) => {
          const b = e.target.closest('[data-same]');
          if (!b) return;
          f.price.value = b.dataset.same;
          refresh();
        });
        // For custom items: typing a known food's name fills in its details.
        f.name.addEventListener('input', () => {
          if (editing || nutTouched) return;
          const food = AP.lookupFood(f.name.value);
          if (!food) return;
          f.category.value = food.category;
          form.querySelector(`input[name=unit][value="${food.unit}"]`).checked = true;
          for (const k of AP.NUT_KEYS) f['n_' + k].value = +(+food.nutrition[k] || 0).toFixed(3);
          icon = AP.foodIcon(food);
          drawIcons();
        });
        form.querySelectorAll('.nut-grid input').forEach((i) => i.addEventListener('input', () => { nutTouched = true; }));
        form.addEventListener('input', refresh);
        form.addEventListener('change', refresh);
        drawIcons();
        refresh();
        if (!editing && !isCustom && matchMedia('(pointer: fine)').matches) setTimeout(() => f.price.focus(), 50);

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const data = {
            name: f.name.value.trim(), category: f.category.value, icon, price: AP.num(f.price.value, NaN),
            qty: AP.num(f.qty.value, NaN), unit: currentUnit(), date: f.date.value,
            nutrition: Object.fromEntries(AP.NUT_KEYS.map((k) => [k, Math.max(0, AP.num(f['n_' + k].value))])),
          };
          if (!data.name) return AP.toast('Give the item a name.');
          if (!(data.price >= 0) || f.price.value === '') return AP.toast('Enter the price you paid.');
          if (!(data.qty > 0)) return AP.toast('Enter how much you bought.');
          if (!AP.isValidISO(data.date)) return AP.toast('Pick the day you bought it.');

          if (editing) {
            Object.assign(editing, AP.normalizePurchase({ ...data, id: editing.id }));
            AP.rememberFood(editing);
            AP.closeSheet();
            AP.commit();
            AP.toast('Purchase saved');
          } else {
            const p = AP.normalizePurchase({ ...data, id: AP.uid() });
            AP.state.purchases.push(p);
            AP.rememberFood(p);
            const moved = opts.restockFrom ? moveOverflow(opts.restockFrom, p) : 0;
            AP.closeSheet();
            AP.commit();
            const msg = moved ? `Added ${p.name} — moved ${moved} planned item${moved === 1 ? '' : 's'} onto it` : `Added ${p.name} · ${fmtMoney(p.price)}`;
            AP.toast(msg, { action: 'Undo', onAction: () => { removePurchase(p.id); AP.commit(); } });
          }
        });

        const del = el.querySelector('[data-delete]');
        del && del.addEventListener('click', () => {
          const count = [...AP.allEntries(AP.state)].filter((x) => x.entry.pid === editing.id).length;
          AP.closeSheet();
          AP.withUndo(`Deleted ${editing.name}${count ? ` and ${count} planned item${count === 1 ? '' : 's'}` : ''}`, () => removePurchase(editing.id));
        });
        const again = el.querySelector('[data-again]');
        again && again.addEventListener('click', () => openPurchaseForm({ template: { ...editing, price: '', date: AP.todayISO() } }));
      },
    });
  }

  /** Earlier purchases of the same food, to compare what you paid. */
  function priceHistory(p) {
    const same = purchasesOf(p.name).filter((x) => x.id !== p.id && AP.baseOf(x) === AP.baseOf(p)).slice(0, 6);
    if (!same.length) return '';
    const now = AP.costPerBase(p);
    return `<div class="price-history">
      <span class="field-label field-label--first">Price history</span>
      <ul>${same.map((x) => {
        const diff = now && AP.costPerBase(x) ? ((now - AP.costPerBase(x)) / AP.costPerBase(x)) * 100 : 0;
        return `<li><span>${AP.fmtDate(x.date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
          <span>${AP.unitPriceLabel(x)}</span>
          <span class="${diff > 0.5 ? 'text-bad' : diff < -0.5 ? 'text-good' : 'muted'}">${Math.abs(diff) < 0.5 ? 'same' : `now ${diff > 0 ? '+' : '−'}${fmtNum(Math.abs(diff), 0)}%`}</span></li>`;
      }).join('')}</ul></div>`;
  }

  /* ================= Food details & My foods editor ================= */
  function openFoodDetails(name) {
    const f = findAny(name);
    if (!f) return;
    const base = AP.unitInfo(f.unit).base;
    const bought = purchasesOf(f.name);
    const n = f.nutrition;
    const keyNut = ['protein', 'fat', 'carbs', 'sugar', 'kcal'];
    const micro = AP.NUTRIENTS.filter((x) => x.group === 'micro');
    const t = AP.state.settings.targets;
    AP.openSheet({
      title: f.name,
      body: `
        <div class="food-hero">
          ${AP.iconTile(f, 'xl')}
          <div><div class="muted">${esc(f.category)}${f.custom ? ' · ★ My food' : f.mine ? ' · ★ your values' : ''}</div>
            <div class="food-hero-price">${bought.length ? `${AP.unitPriceLabel(bought[0])} <span class="muted small">last paid</span>` : '<span class="muted">Not bought yet</span>'}</div></div>
        </div>
        <h3 class="field-label">Nutrition ${AP.basisLabel(base)}</h3>
        <div class="macro-pills">${keyNut.map((k) => `<div class="macro-pill"><b>${fmtNum(n[k])}</b><span>${k === 'kcal' ? 'kcal' : AP.NUT_BY_KEY[k].unit + ' ' + AP.NUT_BY_KEY[k].label.toLowerCase()}</span></div>`).join('')}</div>
        <ul class="micro-list">${micro.map((m) => {
          const pct = t[m.key] ? (n[m.key] / t[m.key]) * 100 : 0;
          return `<li><span>${esc(m.label)}</span><span class="bar bar--thin"><span style="width:${Math.min(100, pct)}%"></span></span><span>${fmtNum(n[m.key])} ${m.unit}</span></li>`;
        }).join('')}</ul>
        <p class="muted small">Bars show how much of your daily target ${AP.basisLabel(base).replace('per ', 'one ')} gives.</p>
        ${bought.length ? `<h3 class="field-label">What you've paid</h3><ul class="rows">${bought.slice(0, 8).map((p) => `
          <li><button class="row" data-action="edit-purchase" data-id="${p.id}">
            <span class="item-main"><span class="item-name">${fmtMoney(p.price)} for ${AP.fmtPurchaseQty(p)}</span>
            <span class="item-sub">${AP.fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
            <span class="item-cost">${AP.unitPriceLabel(p)}</span></button></li>`).join('')}</ul>` : ''}
        <div class="btn-row btn-row--wrap">
          <button class="btn btn--ghost" data-edit-food>Edit food</button>
          ${f.mine ? `<button class="btn btn--danger-ghost" data-forget>${f.custom ? 'Remove' : 'Reset to default'}</button>` : ''}
          <button class="btn btn--primary" data-buy>Add purchase</button>
        </div>`,
      onMount(el) {
        el.querySelector('[data-buy]').addEventListener('click', () => openPurchaseForm({ food: f }));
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
  function openFoodEditor(food) {
    const f0 = food || { name: '', category: 'Beef', unit: 'g', icon: '', pack: 0, nutrition: AP.emptyNut(), custom: true };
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
          ${nBought ? `<label class="check"><input type="checkbox" name="applyAll" checked> Also update my ${nBought} purchase${nBought === 1 ? '' : 's'} of this food</label>` : ''}
          <div class="btn-row"><button type="submit" class="btn btn--primary">Save food</button></div>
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
        });
      },
    });
  }

  /* ================= Helpers ================= */
  function removePurchase(id) {
    const { state } = AP;
    state.purchases = state.purchases.filter((p) => p.id !== id);
    for (const [date, day] of Object.entries(state.plan)) {
      for (const m of AP.MEALS) day[m.key] = (day[m.key] || []).filter((e) => e.pid !== id);
      if (AP.MEALS.every((m) => !day[m.key].length)) delete state.plan[date];
    }
  }

  /**
   * Move planned use beyond the old purchase's quantity onto the new purchase. The earliest planned
   * days keep the old stock; only entries on/after the new purchase date move, and one entry may be split.
   */
  function moveOverflow(oldId, np) {
    const { state } = AP;
    const old = state.purchases.find((p) => p.id === oldId);
    if (!old || AP.baseOf(old) !== AP.baseOf(np)) return 0;
    const mealIdx = Object.fromEntries(AP.MEALS.map((m, i) => [m.key, i]));
    const list = [...AP.allEntries(state)].filter((x) => x.entry.pid === oldId)
      .sort((a, b) => a.date.localeCompare(b.date) || mealIdx[a.meal] - mealIdx[b.meal]);
    let capacity = AP.baseQty(old);
    let room = AP.baseQty(np);
    let moved = 0;
    for (const { date, meal, entry } of list) {
      if (capacity >= entry.amt - 1e-9) { capacity -= entry.amt; continue; }
      const overflow = entry.amt - capacity;
      capacity = 0;
      if (date < np.date || room <= 1e-9) continue;
      const take = Math.min(overflow, room);
      room -= take;
      moved++;
      if (take >= entry.amt - 1e-9) {
        entry.pid = np.id;
      } else {
        entry.amt -= take;
        state.plan[date][meal].push({ id: AP.uid(), pid: np.id, amt: take });
      }
    }
    return moved;
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'new-purchase': (el) => openFoodPicker({ date: el.dataset.date }),
    'edit-purchase': (el) => {
      const p = AP.state.purchases.find((x) => x.id === el.dataset.id);
      p && openPurchaseForm({ purchase: p });
    },
    'food-filter': (el) => { AP.ui.foodFilter = el.dataset.filter; AP.commit(); },
    'food-tab': (el) => { AP.ui.foodTab = el.dataset.tab; AP.commit(); },
    'open-food': (el) => openFoodDetails(el.dataset.food),
    'custom-food': () => openFoodEditor(null),
  });

  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-food-search]')) return;
    const q = norm(e.target.value);
    document.querySelectorAll('[data-food-list] .pcard').forEach((c) => { c.hidden = q && !c.dataset.search.includes(q); });
  });

  AP.openPurchaseForm = openPurchaseForm;
  AP.bindFoodBrowser = bindBrowser;
  (AP.views = AP.views || {}).foods = { title: 'Foods', weekNav: false, render, mount: bindBrowser };
})();
