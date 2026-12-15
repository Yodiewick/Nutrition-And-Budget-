/* Foods & purchases: list, add/edit/delete, leftovers, and per-food nutrition values. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney, fmtNum } = AP;

  function render() {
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

    const cards = list.map((p) => purchaseCard(p, used.get(p.id) || 0)).join('');

    return `
      <div class="toolbar">
        <button class="btn btn--primary btn--grow" data-action="new-purchase">＋ Add purchase</button>
      </div>
      ${state.purchases.length ? `
        <input class="search" type="search" placeholder="Search purchases" aria-label="Search purchases" data-food-search>
        <div class="chips chips--scroll" role="group" aria-label="Filter">${chips}</div>` : ''}
      ${cards ? `<div class="grid-cards" data-food-list>${cards}</div>` :
        AP.emptyState('🥩', state.purchases.length ? 'Nothing here' : 'No purchases yet', state.purchases.length ? 'Try another filter.' : 'Add what you buy — eggs, steak, oysters, milk — and plan meals from it.')}`;
  }

  function purchaseCard(p, used) {
    const have = AP.baseQty(p);
    const left = have - used;
    const base = AP.baseOf(p);
    const pct = have > 0 ? Math.min(100, (used / have) * 100) : 100;
    const over = left < -1e-9;
    return `
      <button class="pcard ${over ? 'is-bad' : ''}" data-action="edit-purchase" data-id="${p.id}" data-search="${esc(p.name.toLowerCase())}">
        <div class="pcard-top">
          <span class="item-icon" aria-hidden="true">${AP.catIcon(p.category)}</span>
          <span class="item-main">
            <span class="item-name">${esc(p.name)}</span>
            <span class="item-sub">${esc(p.category)} · bought ${AP.weekdayShort(p.date)} ${AP.dayMonth(p.date)}</span>
          </span>
          <span class="pcard-price">${fmtMoney(p.price)}</span>
        </div>
        <div class="pcard-mid">
          <span>${AP.fmtPurchaseQty(p)}</span>
          <span class="pcard-unit">${AP.unitPriceLabel(p)}</span>
        </div>
        <div class="bar ${over ? 'bar--bad' : ''}"><span style="width:${pct}%"></span></div>
        <div class="pcard-use">
          <span>Planned ${AP.fmtAmount(used, base)}</span>
          ${over ? `<b class="text-bad">Over by ${AP.fmtAmount(-left, base)}</b>` : `<b>${AP.fmtAmount(left, base)} left</b>`}
        </div>
      </button>`;
  }

  /* ---------- Purchase form ---------- */
  /**
   * opts.purchase: edit this purchase. opts.template: prefill a new purchase.
   * opts.restockFrom: shortfall entry from the shopping list; overflowing plan items move onto the new purchase.
   */
  function openPurchaseForm(opts = {}) {
    const editing = opts.purchase || null;
    const src = editing || opts.template || {
      name: '', category: 'Beef', price: '', qty: '', unit: 'pieces', date: opts.date || AP.todayISO(), nutrition: AP.emptyNut(),
    };
    const usedAmt = editing ? AP.usage(AP.state).get(editing.id) || 0 : 0;
    let nutTouched = Boolean(editing || opts.template);

    const names = [...new Set([...AP.state.purchases.map((p) => p.name), ...AP.LIBRARY.map((f) => f.name)])];
    const catOpts = AP.CATEGORIES.map((c) => `<option value="${esc(c.key)}" ${c.key === src.category ? 'selected' : ''}>${c.icon} ${esc(c.key)}</option>`).join('');
    const unitOpts = AP.UNITS.map((u) => `
      <label class="seg"><input type="radio" name="unit" value="${u.key}" ${u.key === src.unit ? 'checked' : ''}><span>${u.label}</span></label>`).join('');
    const nutFields = AP.NUTRIENTS.map((n) => `
      <label class="field field--nut"><span>${esc(n.label)} <em>${n.unit}</em></span>
        <input type="number" inputmode="decimal" min="0" step="any" name="n_${n.key}" value="${+(+src.nutrition[n.key] || 0).toFixed(3)}"></label>`).join('');

    const title = editing ? 'Edit purchase' : opts.restockFrom ? 'Buy more' : 'Add purchase';
    const picks = editing || opts.template ? [] : quickPicks();
    const history = editing ? priceHistory(editing) : '';
    AP.openSheet({
      title,
      body: `
        <form class="form" novalidate>
          ${picks.length ? `<div class="quick-picks">
            <span class="field-label field-label--first">Quick add</span>
            <div class="chips chips--scroll">${picks.map((x, i) => `<button type="button" class="chip" data-pick="${i}">${AP.catIcon(x.category)} ${esc(x.label)}</button>`).join('')}</div>
          </div>` : ''}
          ${opts.restockFrom ? `<div class="notice">Planned items that go over your earlier purchase (from the date below onward) will move onto this one.</div>` : ''}
          <label class="field"><span>Item name</span>
            <input name="name" list="food-names" autocomplete="off" required value="${esc(src.name)}" placeholder="e.g. Scotch fillet">
            <datalist id="food-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          </label>
          <label class="field"><span>Category</span><select name="category">${catOpts}</select></label>
          <div class="field-row">
            <label class="field"><span>Price paid (AUD)</span>
              <div class="input-affix"><b>$</b><input name="price" type="number" inputmode="decimal" min="0" step="0.01" required value="${src.price === '' ? '' : +(+src.price).toFixed(2)}" placeholder="0.00"></div></label>
            <label class="field"><span>Quantity bought</span>
              <input name="qty" type="number" inputmode="decimal" min="0" step="any" required value="${src.qty === '' ? '' : +src.qty}" placeholder="12"></label>
          </div>
          <fieldset class="field"><legend>Unit</legend><div class="segs">${unitOpts}</div></fieldset>
          <label class="field"><span>Day bought</span><input name="date" type="date" required value="${src.date}"></label>
          <div class="unit-price" aria-live="polite"></div>
          <div class="notice notice--warn small" data-unit-warn hidden>Switching between pieces, weight and volume keeps planned amounts as plain numbers (6 pieces becomes 6 g). Check your planned items after saving.</div>
          ${editing && usedAmt ? `<p class="muted small">You've planned ${AP.fmtAmount(usedAmt, AP.baseOf(editing))} of this so far.</p>` : ''}
          ${history}
          <details class="nut-details">
            <summary>Nutrition <span class="basis"></span></summary>
            <p class="muted small">Pre-filled estimates — correct them from the label if you like.</p>
            <div class="nut-grid">${nutFields}</div>
          </details>
          <div class="btn-row">
            ${editing ? `<button type="button" class="btn btn--danger-ghost" data-delete>Delete</button>
              <button type="button" class="btn btn--ghost" data-again>Buy again</button>` : ''}
            <button type="submit" class="btn btn--primary">${editing ? 'Save' : 'Add'}</button>
          </div>
        </form>`,
      onMount(el) {
        const form = el.querySelector('form');
        const f = form.elements;
        const unitPrice = el.querySelector('.unit-price');
        const basis = el.querySelector('.basis');
        const currentUnit = () => form.querySelector('input[name=unit]:checked').value;

        const refresh = () => {
          const p = { price: AP.num(f.price.value), qty: AP.num(f.qty.value), unit: currentUnit() };
          basis.textContent = `(${AP.basisLabel(AP.baseOf(p))})`;
          const warn = el.querySelector('[data-unit-warn]');
          warn.hidden = !(editing && usedAmt && AP.unitInfo(p.unit).base !== AP.baseOf(editing));
          unitPrice.innerHTML = p.qty > 0 && f.price.value !== ''
            ? `Cost per unit: <strong>${AP.unitPriceLabel(p)}</strong>` : 'Cost per unit appears once you enter price and quantity.';
        };
        const fillFrom = (food) => {
          f.category.value = food.category;
          form.querySelector(`input[name=unit][value="${food.unit}"]`).checked = true;
          for (const k of AP.NUT_KEYS) f['n_' + k].value = +(+food.nutrition[k] || 0).toFixed(3);
          refresh();
        };
        el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
          const x = picks[Number(b.dataset.pick)];
          f.name.value = x.food.name;
          fillFrom(x.food);
          if (x.fromPurchase) {
            f.qty.value = +x.food.qty;
            f.price.value = +(+x.food.price).toFixed(2);
          } else {
            f.qty.value = '';
            f.price.value = '';
          }
          nutTouched = true;
          refresh();
          (x.fromPurchase ? f.price : f.qty).focus();
        }));
        f.name.addEventListener('input', () => {
          if (editing || nutTouched) return;
          const n = f.name.value.trim().toLowerCase();
          const prev = [...AP.state.purchases].reverse().find((p) => p.name.toLowerCase() === n);
          const lib = AP.findLibrary(n);
          if (prev || lib) fillFrom(prev || lib);
        });
        form.querySelectorAll('.nut-grid input').forEach((i) => i.addEventListener('input', () => { nutTouched = true; }));
        form.addEventListener('input', refresh);
        refresh();

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const data = {
            name: f.name.value.trim(), category: f.category.value, price: AP.num(f.price.value, NaN),
            qty: AP.num(f.qty.value, NaN), unit: currentUnit(), date: f.date.value,
            nutrition: Object.fromEntries(AP.NUT_KEYS.map((k) => [k, Math.max(0, AP.num(f['n_' + k].value))])),
          };
          if (!data.name) return AP.toast('Give the item a name.');
          if (!(data.price >= 0)) return AP.toast('Enter the price you paid.');
          if (!(data.qty > 0)) return AP.toast('Enter how much you bought.');
          if (!AP.isValidISO(data.date)) return AP.toast('Pick the day you bought it.');

          if (editing) {
            Object.assign(editing, AP.normalizePurchase({ ...data, id: editing.id }));
            AP.closeSheet();
            AP.commit();
            AP.toast('Purchase saved');
          } else {
            const p = AP.normalizePurchase({ ...data, id: AP.uid() });
            AP.state.purchases.push(p);
            let moved = 0;
            if (opts.restockFrom) moved = moveOverflow(opts.restockFrom, p);
            AP.closeSheet();
            AP.commit();
            AP.toast(moved ? `Added ${p.name} — moved ${moved} planned item${moved === 1 ? '' : 's'} onto it` : `Added ${p.name}`);
          }
        });

        const del = el.querySelector('[data-delete]');
        del && del.addEventListener('click', () => {
          const count = [...AP.allEntries(AP.state)].filter((x) => x.entry.pid === editing.id).length;
          AP.closeSheet();
          AP.withUndo(`Deleted ${editing.name}${count ? ` and ${count} planned item${count === 1 ? '' : 's'}` : ''}`, () => removePurchase(editing.id));
        });
        const again = el.querySelector('[data-again]');
        again && again.addEventListener('click', () => openPurchaseForm({ template: { ...editing, date: AP.todayISO() } }));
      },
    });
  }

  /** Things you've bought before (with last qty and price), then common foods. */
  function quickPicks() {
    const seen = new Set();
    const out = [];
    for (const p of [...AP.state.purchases].sort((a, b) => b.date.localeCompare(a.date))) {
      const k = p.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ label: p.name, category: p.category, food: p, fromPurchase: true });
      if (out.length >= 8) break;
    }
    const staples = ['Eggs', 'Beef mince', 'Scotch fillet (ribeye)', 'Rump steak', 'Lamb chops', 'Chicken thighs', 'Salmon',
      'Oysters', 'Beef liver', 'Full-fat milk', 'Butter', 'Cheddar cheese', 'Pure cream', 'Raw honey', 'Banana', 'Orange'];
    for (const name of staples) {
      const lib = AP.findLibrary(name);
      if (!lib || [...seen].some((s) => s.startsWith(name.toLowerCase()))) continue;
      out.push({ label: lib.name, category: lib.category, food: lib, fromPurchase: false });
    }
    return out;
  }

  /** Earlier purchases of the same food, to compare what you paid. */
  function priceHistory(p) {
    const same = AP.state.purchases
      .filter((x) => x.id !== p.id && x.name.trim().toLowerCase() === p.name.trim().toLowerCase() && AP.baseOf(x) === AP.baseOf(p))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
    if (!same.length) return '';
    const now = AP.costPerBase(p);
    return `<div class="price-history">
      <span class="field-label field-label--first">Price history</span>
      <ul>${same.map((x) => {
        const diff = now && AP.costPerBase(x) ? ((now - AP.costPerBase(x)) / AP.costPerBase(x)) * 100 : 0;
        return `<li><span>${AP.fmtDate(x.date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
          <span>${AP.unitPriceLabel(x)}</span>
          <span class="${diff > 0.5 ? 'text-bad' : diff < -0.5 ? 'text-good' : 'muted'}">${Math.abs(diff) < 0.5 ? 'same' : `now ${diff > 0 ? '+' : '−'}${AP.fmtNum(Math.abs(diff), 0)}%`}</span></li>`;
      }).join('')}</ul></div>`;
  }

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
    'new-purchase': (el) => openPurchaseForm({ date: el.dataset.date }),
    'edit-purchase': (el) => {
      const p = AP.state.purchases.find((x) => x.id === el.dataset.id);
      p && openPurchaseForm({ purchase: p });
    },
    'food-filter': (el) => { AP.ui.foodFilter = el.dataset.filter; AP.commit(); },
  });

  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-food-search]')) return;
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('[data-food-list] .pcard').forEach((c) => { c.hidden = q && !c.dataset.search.includes(q); });
  });

  AP.openPurchaseForm = openPurchaseForm;
  (AP.views = AP.views || {}).foods = { title: 'Foods', weekNav: false, render };
})();
