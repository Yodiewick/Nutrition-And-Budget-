/* Pantry (optional): what you've bought, what you paid, what's left, and a shopping list. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;
  const norm = (s) => String(s || '').trim().toLowerCase();

  function render() {
    const { state, ui } = AP;
    const used = AP.usage(state);
    const short = AP.shortfalls(state);
    const filters = ['All', 'In stock', 'Used up'];
    if (!filters.includes(ui.pantryFilter)) ui.pantryFilter = 'All';
    const list = state.purchases
      .filter((p) => {
        const left = AP.baseQty(p) - (used.get(p.id) || 0);
        return ui.pantryFilter === 'All' || (ui.pantryFilter === 'In stock' ? left > 1e-9 : left <= 1e-9);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));

    const shopping = short.length ? `
      <section class="card shop-card">
        <header class="card-head"><h3>🛒 Shopping list</h3><button class="btn btn--ghost btn--sm" data-action="copy-list">Copy</button></header>
        <p class="muted small">Your diary uses more of these than you've bought.</p>
        <ul class="rows">${short.map((x) => `
          <li class="shop-item">
            ${AP.iconTile(x.p)}
            <span class="item-main"><span class="item-name">${esc(x.p.name)}</span>
              <span class="item-sub">Need <b>${AP.fmtAmount(x.need, x.base)}</b> more</span></span>
            <button class="btn btn--primary btn--sm" data-action="restock" data-id="${x.p.id}">Bought</button>
          </li>`).join('')}</ul>
      </section>` : '';

    return `
      <p class="muted lib-intro">Optional: keep track of what you buy and what's left. When you log a food you have here, it's taken from your pantry automatically.</p>
      <div class="toolbar"><button class="btn btn--primary btn--grow" data-action="new-purchase">＋ Add to pantry</button></div>
      ${shopping}
      ${state.purchases.length ? `<div class="chips chips--scroll" role="group" aria-label="Filter">${filters.map((f) => `<button class="chip ${f === ui.pantryFilter ? 'is-active' : ''}" data-action="pantry-filter" data-filter="${f}" aria-pressed="${f === ui.pantryFilter}">${f}</button>`).join('')}</div>` : ''}
      ${list.length ? `<div class="grid-cards">${list.map((p) => purchaseCard(p, used.get(p.id) || 0)).join('')}</div>` :
        AP.emptyState('🧺', state.purchases.length ? 'Nothing here' : 'Your pantry is empty', state.purchases.length ? 'Try another filter.' : 'Add what you buy to see what’s left and what you paid.')}`;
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
          <span>Used ${AP.fmtAmount(used, base)}</span>
          ${over ? `<b class="text-bad">Over by ${AP.fmtAmount(-left, base)}</b>` : `<b>${AP.fmtAmount(left, base)} left</b>`}
        </div>
      </button>`;
  }

  function openPantryPicker(opts = {}) {
    AP.foodLib.openFoodPicker({
      title: 'What did you buy?',
      customText: 'Something not in the list — any name you like',
      onPick: (food) => openPurchaseForm({ food, date: opts.date }),
      onCustom: (q) => openPurchaseForm({ custom: true, date: opts.date, name: q }),
    });
  }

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
      const last = AP.foodLib.lastPurchase(f.name);
      src = {
        name: f.name, category: f.category, icon: f.icon || '', unit: last ? last.unit : f.unit,
        qty: last ? last.qty : f.pack || '', price: '', date: opts.date || AP.todayISO(), nutrition: { ...f.nutrition },
      };
    } else {
      src = { name: opts.name || '', category: 'Beef', icon: '', price: '', qty: '', unit: 'g', date: opts.date || AP.todayISO(), nutrition: AP.emptyNut() };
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

    const title = editing ? 'Pantry item' : opts.restockFrom ? 'Buy more' : isCustom ? 'Custom item' : 'Add to pantry';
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
          ${opts.restockFrom ? `<div class="notice">Diary entries that go over your earlier stock (from the date below onward) will draw from this one instead.</div>` : ''}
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
          ${editing && usedAmt ? `<p class="muted small">Your diary uses ${AP.fmtAmount(usedAmt, AP.baseOf(editing))} of this so far.</p>` : ''}
          ${editing ? priceHistory(editing) : ''}
          <details class="nut-details" ${isCustom ? 'open' : ''}>
            <summary>Nutrition <span class="basis"></span></summary>
            <p class="muted small">${isCustom ? 'Enter values from the label if you have them — or leave at 0.' : 'Pre-filled estimates — correct them from the label if you like. Your changes are remembered for next time.'}</p>
            <div class="nut-grid">${nutFields}</div>
          </details>
          <div class="btn-row btn-row--sticky">
            ${editing ? `<button type="button" class="btn btn--danger-ghost" data-delete>Delete</button>
              <button type="button" class="btn btn--ghost" data-again>Buy again</button>` : ''}
            <button type="submit" class="btn btn--primary">${editing ? 'Save' : 'Add to pantry'}</button>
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
          const last = AP.foodLib.lastPurchase(f.name.value, editing && editing.id);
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
            const moved = opts.restockFrom ? moveOverflow(opts.restockFrom, p) : linkDiary(p);
            AP.closeSheet();
            AP.commit();
            const msg = `Added ${p.name} to your pantry · ${fmtMoney(p.price)}${moved && !opts.restockFrom ? ` · ${moved} diary entr${moved === 1 ? 'y uses' : 'ies use'} it` : ''}`;
            AP.toast(msg, { action: 'Undo', onAction: () => { removePurchase(p.id); AP.commit(); } });
          }
        });

        const del = el.querySelector('[data-delete]');
        del && del.addEventListener('click', () => {
          AP.closeSheet();
          AP.withUndo(`Removed ${editing.name} from your pantry`, () => removePurchase(editing.id));
        });
        const again = el.querySelector('[data-again]');
        again && again.addEventListener('click', () => openPurchaseForm({ template: { ...editing, price: '', date: AP.todayISO() } }));
      },
    });
  }

  /** Earlier purchases of the same food, to compare what you paid. */
  function priceHistory(p) {
    const same = AP.foodLib.purchasesOf(p.name).filter((x) => x.id !== p.id && AP.baseOf(x) === AP.baseOf(p)).slice(0, 6);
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

  /** Diary entries of this food from the purchase day on that don't use any stock yet now use this one. */
  function linkDiary(p) {
    let room = AP.baseQty(p);
    let linked = 0;
    const list = [...AP.allEntries(AP.state)]
      .filter(({ date, entry }) => !entry.pid && date >= p.date && norm(entry.name) === norm(p.name) && entry.base === AP.baseOf(p))
      .sort((a, b) => a.date.localeCompare(b.date));
    for (const { entry } of list) {
      if (room <= 1e-9) break;
      entry.pid = p.id;
      room -= entry.amt;
      linked++;
    }
    return linked;
  }

  /** Remove from the pantry. Diary entries keep their nutrition — they just stop drawing from this stock. */
  function removePurchase(id) {
    const { state } = AP;
    state.purchases = state.purchases.filter((p) => p.id !== id);
    for (const { entry } of AP.allEntries(state)) if (entry.pid === id) delete entry.pid;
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
        state.plan[date][meal].push({ ...entry, n: { ...entry.n }, id: AP.uid(), pid: np.id, amt: take });
      }
    }
    return moved;
  }

  /** Shopping "Bought": record a new purchase sized to the shortfall. */
  function restock(id) {
    const item = AP.shortfalls(AP.state).find((x) => x.p.id === id);
    if (!item) return;
    const p = item.p;
    const mult = AP.unitInfo(p.unit).mult;
    const qty = item.base === 'pc' ? Math.ceil(item.need - 1e-9) : +(item.need / mult).toFixed(mult > 1 ? 2 : 0);
    openPurchaseForm({ restockFrom: p.id, template: { ...p, qty, price: '', date: AP.todayISO() } });
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'new-purchase': (el) => openPantryPicker({ date: el.dataset.date }),
    'edit-purchase': (el) => {
      const p = AP.state.purchases.find((x) => x.id === el.dataset.id);
      p && openPurchaseForm({ purchase: p });
    },
    'pantry-filter': (el) => { AP.ui.pantryFilter = el.dataset.filter; AP.commit(); },
    restock: (el) => restock(el.dataset.id),
    'copy-list': async () => {
      const text = AP.shortfalls(AP.state).map((x) => `• ${x.p.name}: ${AP.fmtAmount(x.need, x.base)}`).join('\n');
      try {
        await navigator.clipboard.writeText(`Shopping list\n${text}`);
        AP.toast('Shopping list copied');
      } catch {
        AP.toast('Could not copy on this device');
      }
    },
  });

  AP.openPurchaseForm = openPurchaseForm;
  (AP.views = AP.views || {}).pantry = { title: 'Pantry', render };
})();
