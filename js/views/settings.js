/* Settings sheet: budget, daily targets, upper limits, backup/restore and reset. */
(() => {
  const AP = window.AP;
  const { esc } = AP;
  const TARGET_KEYS = ['protein', 'fat', 'carbs', 'iron', 'zinc', 'copper', 'b12', 'vitA', 'choline', 'selenium', 'omega3'];

  function openSettings(section) {
    const { settings } = AP.state;
    const numField = (name, label, unit, value) => `
      <label class="field field--nut"><span>${esc(label)} <em>${unit}</em></span>
        <input type="number" inputmode="decimal" min="0" step="any" name="${name}" value="${+(+value).toFixed(3)}"></label>`;
    AP.openSheet({
      title: 'Settings',
      body: `
        <form class="form" data-settings novalidate>
          <section class="set-section">
            <h3>Weekly budget</h3>
            <label class="field"><span>Budget per week (AUD)</span>
              <div class="input-affix"><b>$</b><input type="number" inputmode="decimal" min="0" step="1" name="budget" value="${settings.budget}"></div></label>
          </section>
          <section class="set-section" id="set-targets">
            <h3>Daily targets</h3>
            <div class="nut-grid">${TARGET_KEYS.map((k) => numField('t_' + k, AP.NUT_BY_KEY[k].label, AP.NUT_BY_KEY[k].unit, settings.targets[k] || 0)).join('')}</div>
          </section>
          <section class="set-section">
            <h3>Daily upper limits</h3>
            <p class="muted small">You get a gentle notice when a planned day goes above these. Set to 0 to turn one off. Typical adult values are pre-filled; these are estimates, not medical advice.</p>
            <div class="nut-grid">${Object.keys(AP.DEFAULT_LIMITS).map((k) => numField('l_' + k, AP.NUT_BY_KEY[k].label, AP.NUT_BY_KEY[k].unit, settings.limits[k] || 0)).join('')}</div>
            <button type="button" class="btn btn--ghost btn--sm" data-defaults>Restore default targets &amp; limits</button>
          </section>
          <div class="btn-row"><button type="submit" class="btn btn--primary">Save settings</button></div>
        </form>
        <section class="set-section">
          <h3>Backup &amp; move between devices</h3>
          <p class="muted small">Your data is saved only on this device. Export a backup file, then import it on your phone or PC to move everything across.</p>
          <div class="btn-row btn-row--wrap">
            <button class="btn btn--ghost" data-export>⬇︎ Export data</button>
            <label class="btn btn--ghost">⬆︎ Import data<input type="file" accept="application/json,.json" hidden data-import></label>
          </div>
        </section>
        <section class="set-section">
          <h3>Start over</h3>
          <div class="btn-row btn-row--wrap">
            <button class="btn btn--ghost" data-examples>Load example foods</button>
            <button class="btn btn--danger-ghost" data-erase>Erase all data</button>
          </div>
        </section>`,
      onMount(el) {
        if (section === 'targets') setTimeout(() => el.querySelector('#set-targets').scrollIntoView({ block: 'start' }), 50);
        const form = el.querySelector('[data-settings]');
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const f = form.elements;
          settings.budget = Math.max(0, AP.num(f.budget.value));
          for (const k of TARGET_KEYS) settings.targets[k] = Math.max(0, AP.num(f['t_' + k].value));
          for (const k of Object.keys(AP.DEFAULT_LIMITS)) settings.limits[k] = Math.max(0, AP.num(f['l_' + k].value));
          AP.closeSheet();
          AP.commit();
          AP.toast('Settings saved');
        });
        el.querySelector('[data-defaults]').addEventListener('click', () => {
          const f = form.elements;
          for (const k of TARGET_KEYS) f['t_' + k].value = AP.DEFAULT_TARGETS[k];
          for (const k of Object.keys(AP.DEFAULT_LIMITS)) f['l_' + k].value = AP.DEFAULT_LIMITS[k];
          AP.toast('Defaults filled in — tap Save to keep them');
        });
        el.querySelector('[data-export]').addEventListener('click', exportData);
        el.querySelector('[data-import]').addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const text = await file.text();
            if (!confirm('Replace everything on this device with the backup?')) return;
            AP.importJSON(text);
            AP.closeSheet();
            AP.toast('Backup imported');
          } catch (err) {
            AP.toast(err.message && err.message.includes('backup') ? err.message : 'That file could not be read.');
          } finally {
            e.target.value = '';
          }
        });
        el.querySelector('[data-examples]').addEventListener('click', () => {
          if (!confirm('Replace all your data with the example foods and plan?')) return;
          AP.replaceState(AP.seedData(AP.mondayOf(AP.todayISO())));
          AP.closeSheet();
          AP.toast('Examples loaded');
        });
        el.querySelector('[data-erase]').addEventListener('click', () => {
          if (!confirm('Erase all purchases, plans and settings on this device? Export a backup first if you might want them.')) return;
          AP.replaceState({ purchases: [], plan: {}, settings: {} });
          AP.closeSheet();
          AP.toast('All data erased');
        });
      },
    });
  }

  async function exportData() {
    const name = `meal-planner-backup-${AP.todayISO()}.json`;
    const blob = new Blob([AP.exportJSON()], { type: 'application/json' });
    const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
    // On phones the share sheet ("Save to Files", AirDrop) is the most reliable way to save a file.
    if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Meal planner backup' });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    AP.toast('Backup downloaded');
  }

  Object.assign((AP.actions = AP.actions || {}), {
    'open-settings': (el) => openSettings(el.dataset.section),
  });
})();
