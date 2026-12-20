// The archived roll panel under the pinboard.

function toggleArchivePanel() {
  archiveExpanded = !archiveExpanded;
  renderArchive();
}

function renderArchive() {
  const label = document.getElementById('archive-toggle-label');
  const caret = document.getElementById('archive-caret');
  const panel = document.getElementById('archive-panel');
  const list = document.getElementById('archive-list');
  const empty = document.getElementById('archive-empty');
  const clearBtn = document.getElementById('btn-clear-archive');

  if (label) label.textContent = `ARCHIVED ROLL (${archivedSlips.length})`;
  if (caret) caret.textContent = archiveExpanded ? '▾' : '▸';
  if (panel) panel.classList.toggle('hidden', !archiveExpanded);
  if (clearBtn) clearBtn.classList.toggle('hidden', !archiveExpanded || archivedSlips.length === 0);

  if (!list || !empty) return;
  if (archivedSlips.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = archivedSlips.map(slip => {
    const doneCount = Array.isArray(slip.items) ? slip.items.filter(i => i.done).length : 0;
    const totalCount = Array.isArray(slip.items) ? slip.items.length : 0;
    return `
      <div class="py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-arch text-[11px]">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-semibold text-[#26231F] uppercase">${escapeHtml(slip.scopeLabel || 'DOCKET')}</span>
            <span class="text-[10px] text-[#6C6659]">#${escapeHtml(slip.code || '')}</span>
            ${slip.clearedAt ? '<span class="px-1.5 py-0.5 text-[9px] bg-[#9A3229] text-[#F5F0E6] tracking-wider">★ CLEARED</span>' : ''}
          </div>
          <div class="text-[9.5px] text-[#6C6659] uppercase tracking-wider mt-0.5">
            PRINTED ${escapeHtml(slip.dateStr || '--')} · FILED ${escapeHtml(slip.archivedAt || '--')} · ${doneCount}/${totalCount} DONE
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onclick="restoreArchived('${slip.id}')"
            class="px-2.5 py-1 border border-[#8F8978] text-[9.5px] uppercase tracking-wider text-[#26231F] hover:bg-[#26231F] hover:text-[#E9E4D3] cursor-pointer"
          >
            RESTORE
          </button>
          <button
            type="button"
            onclick="deleteArchived('${slip.id}')"
            title="Delete permanently"
            class="w-6 h-6 flex items-center justify-center text-[#9A3229] hover:bg-[#9A3229]/10 text-[15px] cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function restoreArchived(id) {
  const idx = archivedSlips.findIndex(s => s.id === id);
  if (idx === -1) return;
  const [slip] = archivedSlips.splice(idx, 1);
  delete slip.archivedAt;
  const offset = (pinboard.length % 5) * 34;
  slip.x = 24 + offset;
  slip.y = 24 + offset;
  slip.z = ++highestZ;
  pinboard.push(slip);
  saveAll();
  renderTasks();
  renderPinboard();
  showToast('RECEIPT RESTORED');
}

function deleteArchived(id) {
  archivedSlips = archivedSlips.filter(s => s.id !== id);
  saveAll();
  renderArchive();
}

function clearArchive() {
  if (!archivedSlips.length) return;
  archivedSlips = [];
  saveAll();
  renderArchive();
  showToast('ARCHIVE CLEARED');
}
