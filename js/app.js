/* App shell: navigation, header with week switcher, rendering and offline support. */
(() => {
  const AP = window.AP;
  const ORDER = ['planner', 'foods', 'nutrition', 'budget', 'shopping'];

  const viewEl = document.getElementById('view');
  const titleEl = document.getElementById('view-title');
  const weekNavEl = document.getElementById('week-nav');

  function weekLabel(monday) {
    const thisWeek = AP.mondayOf(AP.todayISO());
    const range = `${AP.dayMonth(monday)} – ${AP.dayMonth(AP.addDays(monday, 6))}`;
    if (monday === thisWeek) return { main: 'This week', sub: range };
    if (monday === AP.addDays(thisWeek, 7)) return { main: 'Next week', sub: range };
    if (monday === AP.addDays(thisWeek, -7)) return { main: 'Last week', sub: range };
    return { main: range, sub: AP.parseISO(monday).getFullYear() };
  }

  function render() {
    const { ui } = AP;
    if (!ORDER.includes(ui.view)) ui.view = 'planner';
    const view = AP.views[ui.view];
    titleEl.textContent = view.title;
    document.title = `${view.title} · Meal Planner`;

    if (view.weekNav) {
      const w = weekLabel(ui.week);
      weekNavEl.hidden = false;
      weekNavEl.innerHTML = `
        <button class="icon-btn" data-action="week" data-dir="-1" aria-label="Previous week">‹</button>
        <button class="week-label" data-action="week" data-dir="0" title="Go to this week"><b>${w.main}</b><span>${w.sub}</span></button>
        <button class="icon-btn" data-action="week" data-dir="1" aria-label="Next week">›</button>`;
    } else {
      weekNavEl.hidden = true;
      weekNavEl.innerHTML = '';
    }

    const scroll = window.scrollY;
    const sameView = viewEl.dataset.view === ui.view;
    viewEl.dataset.view = ui.view;
    viewEl.innerHTML = view.render();
    view.mount && view.mount(viewEl);
    window.scrollTo(0, sameView ? scroll : 0);
    // keep the selected day chip visible on phones
    const active = viewEl.querySelector('.day-strip .is-active');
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
    week: (el) => {
      const dir = Number(el.dataset.dir);
      const { ui } = AP;
      if (dir === 0) {
        ui.week = AP.mondayOf(AP.todayISO());
        ui.day = AP.todayISO();
      } else {
        const offset = AP.weekDays(ui.week).indexOf(ui.day);
        ui.week = AP.addDays(ui.week, dir * 7);
        ui.day = AP.addDays(ui.week, Math.max(0, offset));
      }
      AP.commit();
    },
  });

  // One delegated click handler for every [data-action] button.
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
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
