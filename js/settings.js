// Settings page: tags, appearance, print preferences, reset.

function renderSettings() {
  const tabSelect = document.getElementById('setting-tab-position');
  if (tabSelect) tabSelect.value = settings.tabPosition === 'top' ? 'top' : 'left';
  const soundInput = document.getElementById('setting-sound');
  const scopeSelect = document.getElementById('setting-default-scope');
  const footerInput = document.getElementById('setting-footer');
  const list = document.getElementById('settings-tags-list');

  if (soundInput) soundInput.checked = !!settings.sound;
  if (scopeSelect) scopeSelect.value = settings.defaultScope || 'today';
  if (footerInput) footerInput.value = settings.footerNote || '';
  renderSyncSettings();

  if (!list) return;
  list.innerHTML = tags.map((tag, idx) => `
    <div class="inline-flex items-center h-7 bg-[#F6F3E8] border border-[#B2AC98] focus-within:border-[#26231F]">
      <input
        type="text"
        value="${escapeHtml(tag)}"
        size="${Math.max(4, String(tag).length + 1)}"
        aria-label="Tag name"
        onchange="renameTag(${idx}, this.value)"
        class="h-full pl-2 bg-transparent font-mono-arch text-[10px] uppercase tracking-wider text-[#26231F] focus:outline-none"
      />
      <button
        type="button"
        onclick="removeTag(${idx})"
        title="Remove tag"
        aria-label="Remove tag"
        class="h-full px-1.5 text-[#9B9585] hover:text-[#9A3229] font-mono-arch text-[12px] leading-none cursor-pointer"
      >×</button>
    </div>
  `).join('');
}

function renameTag(idx, newName) {
  const clean = newName.trim().toUpperCase();
  if (!clean) return renderSettings();
  const old = tags[idx];
  tags[idx] = clean;
  tasks.forEach(t => { if (t.tag === old) t.tag = clean; });
  if (currentPrintTag === old) currentPrintTag = clean;
  saveAll();
  renderTagDropdown();
  renderTasks();
  renderSettings();
  showToast('TAG RENAMED');
}

function removeTag(idx) {
  if (tags.length <= 1) return showToast('KEEP AT LEAST 1 TAG');
  const removed = tags.splice(idx, 1)[0];
  tasks.forEach(t => { if (t.tag === removed) t.tag = tags[0]; });
  if (currentPrintTag === removed) currentPrintTag = tags[0];
  saveAll();
  renderTagDropdown();
  renderTasks();
  renderSettings();
}

function resetDemoData() {
  tags = [...DEFAULT_TAGS];
  tasks = createDefaultTasks();
  settings = { ...DEFAULT_SETTINGS };
  pinboard = [];
  pinExtras = [];
  archivedSlips = [];
  expandedTaskIds.clear();
  currentScope = settings.defaultScope;
  currentPrintTag = tags[0] || '';
  saveAll();
  renderTagDropdown();
  renderTasks();
  renderPinboard();
  renderSettings();
  showToast('RESET COMPLETE');
}
