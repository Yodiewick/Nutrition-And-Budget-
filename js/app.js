/* App shell: navigation, rendering and offline support. */
(() => {
  const AP = window.AP;
  const ORDER = ['diary', 'stats', 'foods', 'pantry'];

  const viewEl = document.getElementById('view');
  const titleEl = document.getElementById('view-title');

  function render() {
    const { ui } = AP;
    if (!ORDER.includes(ui.view)) ui.view = 'diary';
    const view = AP.views[ui.view];
    titleEl.textContent = view.title;
    // a view can put its own controls (e.g. the Diary's date) in the top bar instead of the title
    const slot = document.getElementById('topbar-slot');
    slot.innerHTML = view.topbar ? view.topbar() : '';
    titleEl.classList.toggle('sr-only', Boolean(view.topbar));
    document.title = `${view.title} · Nutrition`;

    const scroll = window.scrollY;
    const sameView = viewEl.dataset.view === ui.view;
    viewEl.dataset.view = ui.view;
    viewEl.innerHTML = view.render();
    view.mount && view.mount(viewEl);
    window.scrollTo(0, sameView ? scroll : 0);
    // keep the selected day visible in the strip
    const active = viewEl.querySelector('.dstrip .is-active');
    active && active.scrollIntoView({ block: 'nearest', inline: 'center' });

    document.querySelectorAll('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === ui.view;
      a.classList.toggle('is-active', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
    const short = AP.shortfalls(AP.state).length;
    document.querySelectorAll('[data-shop-badge]').forEach((b) => {
      b.textContent = short;
      b.hidden = !short;
    });
  }

  Object.assign(AP.actions, {
    go: (el) => { AP.ui.view = el.dataset.view; AP.commit(); },
  });

  // One delegated click handler for every [data-action] button.
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      if (AP.ui.view === nav.dataset.nav && nav.dataset.nav === 'diary') AP.ui.day = AP.todayISO();
      AP.closeSheet(true);
      AP.ui.view = nav.dataset.nav;
      AP.commit();
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = AP.actions[el.dataset.action];
    if (fn) {
      e.preventDefault();
      fn(el, e);
    }
  });

  AP.onChange(render);
  render();

  // Offline support (needs http/https; skipped when opened straight from a file).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
