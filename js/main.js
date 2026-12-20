// Wires up event listeners and starts the app once the page has loaded.

document.addEventListener('DOMContentLoaded', () => syncAfterPrintButtons());

function bindEvents() {
  const importInput = document.getElementById('import-backup-input');
  if (importInput) {
    importInput.addEventListener('change', () => {
      importBackupFromFile(importInput.files && importInput.files[0]);
      importInput.value = '';
    });
  }
  const addTaskForm = document.getElementById('add-task-form');
  if (addTaskForm) {
    addTaskForm.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('task-input');
      if (!input) return;
      const text = input.value.trim();
      if (!text) return;
      const tagSelect = document.getElementById('task-tag');
      const tag = (tagSelect && tagSelect.value) ? tagSelect.value : tags[0];
      tasks.unshift({ id: makeId(), text, tag, pinned: false, today: false, done: false, subtasks: [] });
      input.value = '';
      saveAll();
      renderTasks();
    });
  }

  // Global quick-add shortcut: `/` (when not typing in a field) or `Cmd+K` / `Ctrl+K`
  document.addEventListener('keydown', e => {
    const tagName = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isTyping = tagName === 'input' || tagName === 'textarea' || tagName === 'select' || (e.target && e.target.isContentEditable);
    const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
    const isSlash = !isTyping && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey;

    if (isCmdK || isSlash) {
      e.preventDefault();
      switchTab('list');
      const input = document.getElementById('task-input');
      if (input) {
        input.focus();
        input.select();
      }
    }
  });

  document.querySelectorAll('.scope-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentScope = btn.dataset.scope;
      updatePrintMeta();
    });
  });

  const printTagSelect = document.getElementById('print-tag-select');
  if (printTagSelect) {
    printTagSelect.addEventListener('change', e => {
      currentPrintTag = e.target.value;
      updatePrintMeta();
    });
  }

  const addTagForm = document.getElementById('add-tag-form');
  if (addTagForm) {
    addTagForm.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('new-tag-input');
      if (!input) return;
      const val = input.value.trim().toUpperCase();
      if (!val || tags.includes(val)) return;
      tags.push(val);
      input.value = '';
      saveAll();
      renderTagDropdown();
      renderSettings();
      showToast('TAG ADDED');
    });
  }

  const soundToggle = document.getElementById('setting-sound');
  if (soundToggle) {
    soundToggle.addEventListener('change', e => {
      settings.sound = e.target.checked;
      saveAll();
      updatePrintMeta();
    });
  }

  const tabPositionSelect = document.getElementById('setting-tab-position');
  if (tabPositionSelect) {
    tabPositionSelect.addEventListener('change', e => {
      settings.tabPosition = e.target.value === 'top' ? 'top' : 'left';
      applyTabPosition();
      saveAll();
    });
  }
  applyTabPosition();

  const defaultScopeSelect = document.getElementById('setting-default-scope');
  if (defaultScopeSelect) {
    defaultScopeSelect.addEventListener('change', e => {
      settings.defaultScope = e.target.value;
      currentScope = e.target.value;
      saveAll();
      updatePrintMeta();
    });
  }

  const footerInput = document.getElementById('setting-footer');
  if (footerInput) {
    footerInput.addEventListener('input', e => {
      settings.footerNote = e.target.value;
      saveAll();
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initDates();
  renderTagDropdown();
  renderTasks();
  renderArchive();
  updatePrintMeta();
  bindEvents();
});
