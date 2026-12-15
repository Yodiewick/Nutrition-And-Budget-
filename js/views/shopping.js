/* Shopping list: whatever is planned beyond what has been bought. */
(() => {
  const AP = window.AP;
  const { esc, fmtMoney } = AP;

  /** Round the shortfall up to a sensible amount in the purchase's own unit. */
  function suggestQty(item) {
    const { p, need } = item;
    const mult = AP.unitInfo(p.unit).mult;
    if (item.base === 'pc') return Math.ceil(need - 1e-9);
    return +(need / mult).toFixed(mult > 1 ? 2 : 0);
  }

  function render() {
    const items = AP.shortfalls(AP.state);
    if (!items.length) {
      return AP.emptyState('✅', 'Nothing to buy', "Everything you've planned is covered by what you've bought. When you plan more than you have, the extra shows up here.",
        '<button class="btn btn--primary" data-action="go" data-view="planner">Open planner</button>');
    }
    const total = items.reduce((s, x) => s + x.estCost, 0);
    return `
      <section class="card summary-line">
        <div><span class="stat-label">${items.length} item${items.length === 1 ? '' : 's'} to buy</span>
          <span class="stat-value">≈ ${fmtMoney(total)}</span></div>
        <button class="btn btn--ghost" data-action="copy-list">Copy list</button>
      </section>
      <ul class="shop-list">${items.map((x) => {
        return `<li class="card shop-item">
          <span class="item-icon" aria-hidden="true">${AP.catIcon(x.p.category)}</span>
          <span class="item-main">
            <span class="item-name">${esc(x.p.name)}</span>
            <span class="item-sub">Need <b>${AP.fmtAmount(x.need, x.base)}</b> more · ≈ ${fmtMoney(x.estCost)}</span>
            <span class="item-sub">Planned ${AP.fmtAmount(x.used, x.base)} · bought ${AP.fmtAmount(x.have, x.base)}</span>
          </span>
          <button class="btn btn--primary btn--sm" data-action="restock" data-id="${x.p.id}">Bought</button>
        </li>`;
      }).join('')}</ul>
      <p class="muted small">Estimated costs use the price you paid last time. Tap <b>Bought</b> to record the new purchase.</p>`;
  }

  Object.assign((AP.actions = AP.actions || {}), {
    restock: (el) => {
      const item = AP.shortfalls(AP.state).find((x) => x.p.id === el.dataset.id);
      if (!item) return;
      const q = suggestQty(item);
      const p = item.p;
      AP.openPurchaseForm({
        restockFrom: p.id,
        template: { ...p, qty: q, price: +(AP.costPerBase(p) * q * AP.unitInfo(p.unit).mult).toFixed(2), date: AP.todayISO() },
      });
    },
    'copy-list': async () => {
      const text = AP.shortfalls(AP.state).map((x) => `• ${x.p.name}: ${AP.fmtAmount(x.need, x.base)} (≈ ${fmtMoney(x.estCost)})`).join('\n');
      try {
        await navigator.clipboard.writeText(`Shopping list\n${text}`);
        AP.toast('Shopping list copied');
      } catch {
        AP.toast('Could not copy on this device');
      }
    },
  });

  (AP.views = AP.views || {}).shopping = { title: 'Shopping', weekNav: false, render };
})();
