/* Navegação interna da suíte; cada aplicativo continua dono dos seus dados. */
(() => {
  'use strict';

  function mount(list, { onChange = () => {} } = {}) {
    const entries = [...list.querySelectorAll('[role="tab"]')].map(tab => ({
      tab,
      panel: document.getElementById(tab.getAttribute('aria-controls'))
    }));
    if (!entries.length || entries.some(({ panel }) => !panel)) {
      throw new Error('Cada aba precisa apontar para um painel existente.');
    }

    function select(id, { focus = false, reveal = false } = {}) {
      const target = entries.find(({ tab }) => tab.dataset.tab === String(id));
      if (!target) return false;
      for (const entry of entries) {
        const active = entry === target;
        entry.tab.tabIndex = active ? 0 : -1;
        entry.tab.classList.toggle('active', active);
        entry.tab.setAttribute('aria-selected', String(active));
        entry.panel.hidden = !active;
        entry.panel.classList.toggle('active', active);
      }
      onChange(target.tab.dataset.tab);
      if (focus) target.tab.focus({ preventScroll: true });
      if (reveal) list.scrollIntoView({ block: 'nearest' });
      return true;
    }

    list.addEventListener('click', event => {
      const tab = event.target.closest('[role="tab"]');
      if (tab && list.contains(tab)) select(tab.dataset.tab, { focus: true });
    });

    list.addEventListener('keydown', event => {
      const index = entries.findIndex(({ tab }) => tab === event.target);
      if (index < 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const last = entries.length - 1;
      const next = {
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0,
        End: last
      }[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      select(entries[next].tab.dataset.tab, { focus: true, reveal: true });
    });

    select((entries.find(({ tab }) => tab.getAttribute('aria-selected') === 'true') || entries[0]).tab.dataset.tab);
    return { select };
  }

  window.ToolsTabs = { mount };
})();
