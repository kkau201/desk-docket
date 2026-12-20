// The to-do list page: header date, rendering, and every task / step action.

function initDates() {
  const now = new Date();
  const monthEl = document.getElementById('month-heading');
  const yearEl = document.getElementById('header-year');
  const dateEl = document.getElementById('meta-date');
  if (monthEl) monthEl.textContent = now.toLocaleDateString('en-NZ', { month: 'long' });
  if (yearEl) yearEl.textContent = now.toLocaleDateString('en-NZ', { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (dateEl) dateEl.textContent = formatShortDate(now);
}

function renderTagDropdown() {
  const taskSelect = document.getElementById('task-tag');
  if (taskSelect) {
    taskSelect.innerHTML = tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  }
  const printTagSelect = document.getElementById('print-tag-select');
  if (printTagSelect) {
    if (!tags.includes(currentPrintTag)) currentPrintTag = tags[0] || '';
    printTagSelect.innerHTML = tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    printTagSelect.value = currentPrintTag;
  }
}

function renderTasks() {
  const list = document.getElementById('task-list');
  const empty = document.getElementById('empty-list');
  const todayCount = tasks.filter(t => t.today).length;
  const activeCount = tasks.filter(t => !t.done).length;
  const pinnedCount = tasks.filter(t => t.pinned && !t.done).length;

  const listBadge = document.getElementById('badge-list');
  const pinnedBadge = document.getElementById('badge-pinned');
  const pinboardBadge = document.getElementById('badge-pinboard');
  const summary = document.getElementById('list-summary');

  if (listBadge) listBadge.textContent = String(activeCount);
  if (pinnedBadge) pinnedBadge.textContent = String(pinnedCount);
  if (pinboardBadge) pinboardBadge.textContent = String(pinboard.length);
  if (summary) summary.textContent = `${todayCount} TODAY · ${activeCount} ACTIVE · ${pinnedCount} PINNED`;

  if (!list || !empty) return;
  if (tasks.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    updatePrintMeta();
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = tasks.map(t => {
    const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
    const subsDone = subs.filter(s => s.done).length;
    const isExpanded = expandedTaskIds.has(t.id);

    const subPanelHTML = isExpanded ? `
      <div class="pl-7 pr-1 pb-3 pt-1 space-y-1.5 border-l border-dashed border-[#B2AC98] ml-2 mb-1 bg-[#E3DEC9]/35">
        ${subs.map(s => `
          <div class="flex items-center justify-between gap-2 min-h-[26px]">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onclick="toggleSubtaskDone('${t.id}', '${s.id}')"
                aria-label="Toggle step"
                class="w-3.5 h-3.5 flex-shrink-0 border border-[#555046] flex items-center justify-center cursor-pointer ${s.done ? 'bg-[#26231F] text-[#E9E4D3] border-[#26231F]' : 'bg-transparent'}"
              >
                ${s.done ? '<span class="text-[9px] leading-none">✓</span>' : ''}
              </button>
              <span ondblclick="startEditText('${t.id}', '${s.id}')" title="Double-click to rename" class="font-mono-arch text-[11px] truncate cursor-text ${s.done ? 'line-through text-[#8A8374]' : 'text-[#26231F]'}">${escapeHtml(s.text)}</span>
            </div>
            <button
              type="button"
              onclick="deleteSubtask('${t.id}', '${s.id}')"
              title="Remove step"
              class="w-5 h-5 flex items-center justify-center text-[#9B9585] hover:text-[#9A3229] font-mono-arch text-[13px] cursor-pointer"
            >
              ×
            </button>
          </div>
        `).join('')}
        <form onsubmit="addSubtask(event, '${t.id}')" class="flex gap-1.5 pt-1">
          <input
            id="subtask-input-${t.id}"
            type="text"
            placeholder="Add tiny step..."
            autocomplete="off"
            class="h-7 flex-1 px-2 bg-[#F6F3E8] border border-[#B2AC98] font-mono-arch text-[11px] text-[#26231F] placeholder-[#8A8374] focus:outline-none focus:border-[#26231F]"
          />
          <button
            type="submit"
            class="h-7 px-2.5 bg-[#26231F] text-[#E9E4D3] font-mono-arch text-[11px] cursor-pointer hover:bg-[#3F3A33]"
            title="Add step"
          >
            +
          </button>
        </form>
      </div>
    ` : '';

    return `
    <li class="flex flex-col">
      <div class="h-[40px] flex items-center justify-between gap-2">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onclick="toggleDone('${t.id}')"
            aria-label="Toggle done"
            class="w-4 h-4 flex-shrink-0 border border-[#26231F] flex items-center justify-center cursor-pointer ${t.done ? 'bg-[#26231F] text-[#E9E4D3]' : 'bg-transparent'}"
          >
            ${t.done ? '<span class="text-[10px] leading-none">✓</span>' : ''}
          </button>
          <span ondblclick="startEditText('${t.id}')" title="Double-click to rename" class="font-mono-arch text-[12px] truncate cursor-text ${t.done ? 'line-through text-[#8A8374]' : 'text-[#26231F]'}">${escapeHtml(t.text)}</span>
          <button type="button" onclick="startEditText('${t.id}')" aria-label="Rename task" title="Rename" class="flex-shrink-0 text-[#9B9585] hover:text-[#26231F] cursor-pointer">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onclick="toggleSubtasksExpand('${t.id}')"
            title="Break down into micro-steps"
            class="px-1.5 py-0.5 font-mono-arch text-[9px] uppercase tracking-wider cursor-pointer transition-colors ${isExpanded || subs.length ? 'text-[#26231F] underline underline-offset-2' : 'text-[#8A8374] hover:text-[#26231F]'}"
          >
            ${subs.length ? `${subsDone}/${subs.length}` : '+ STEP'}
          </button>
          <button
            type="button"
            onclick="toggleToday('${t.id}')"
            title="${t.today ? 'Remove from Today receipt' : 'Add to Today receipt'}"
            class="px-1.5 py-0.5 border font-mono-arch text-[9px] uppercase tracking-wider cursor-pointer transition-colors ${t.today ? 'bg-[#26231F] text-[#E9E4D3] border-[#26231F]' : 'border-[#C4BEAB] text-[#8A8374] hover:border-[#26231F] hover:text-[#26231F]'}"
          >
            TODAY
          </button>
          <button
            type="button"
            onclick="cycleTag('${t.id}')"
            title="Click to cycle tag"
            class="px-2 py-0.5 border border-[#B2AC98] font-mono-arch text-[9px] uppercase tracking-wider text-[#555046] hover:border-[#26231F] hover:text-[#26231F] cursor-pointer"
          >
            ${escapeHtml(t.tag)}
          </button>
          <button
            type="button"
            onclick="togglePin('${t.id}')"
            title="${t.pinned ? 'Unpin' : 'Pin for receipt'}"
            class="w-6 h-6 flex items-center justify-center cursor-pointer ${t.pinned ? 'text-[#9A3229]' : 'text-[#9B9585] hover:text-[#26231F]'}"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="${t.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M12 17v5M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/>
            </svg>
          </button>
          <button
            type="button"
            onclick="togglePrivate('${t.id}')"
            title="${t.private ? 'Private: never uploaded to phone sync (click to allow)' : 'Click to keep private from phone sync'}"
            aria-label="${t.private ? 'Private task, not synced' : 'Mark task private'}"
            aria-pressed="${t.private ? 'true' : 'false'}"
            class="w-6 h-6 flex items-center justify-center cursor-pointer ${t.private ? 'text-[#9A3229]' : 'text-[#9B9585] hover:text-[#26231F]'}"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="${t.private ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2"/>
              <path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none"/>
            </svg>
          </button>
          <button
            type="button"
            onclick="deleteTask('${t.id}')"
            title="Delete task"
            class="w-6 h-6 flex items-center justify-center text-[#9B9585] hover:text-[#9A3229] font-mono-arch text-[15px] cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>
      ${subPanelHTML}
    </li>
    `;
  }).join('');

  updatePrintMeta();
}

/**
 * Synchronize a task's completion status across the master list,
 * the live receipt in 02 · PRINT SLIP, and EVERY torn-off slip in 03 · PINBOARD.
 */

function syncTaskDoneAcrossAllSlips(taskId, taskText, isDone) {
  const stampDate = formatStampDate(new Date());
  let newlyClearedIds = [];
  let liveJustCleared = false;

  function updateSlip(slip) {
    if (!slip || !Array.isArray(slip.items)) return false;
    let touched = false;
    slip.items.forEach(item => {
      const matches = (taskId && item.taskId === taskId) || (!item.taskId && item.text === taskText);
      if (matches && item.done !== isDone) {
        item.done = isDone;
        touched = true;
      }
    });
    if (!touched) return false;

    const wasCleared = Boolean(slip.clearedAt);
    const allDone = slip.items.length > 0 && slip.items.every(i => i.done);
    if (allDone && !wasCleared) {
      slip.clearedAt = stampDate;
      slip.stamp = randomStampId();
      return 'justCleared';
    } else if (!allDone && wasCleared) {
      slip.clearedAt = null;
      delete slip.stamp;
    }
    return true;
  }

  if (currentReceiptData) {
    const res = updateSlip(currentReceiptData);
    if (res === 'justCleared') liveJustCleared = true;
  }

  pinboard.forEach(slip => {
    const res = updateSlip(slip);
    if (res === 'justCleared') newlyClearedIds.push(slip.id);
  });

  saveAll();
  renderTasks();

  if (currentReceiptData) {
    const html = buildReceiptHTML(currentReceiptData, 'live', currentReceiptData.id, liveJustCleared);
    const wrapEl = document.getElementById('live-receipt-wrap');
    if (wrapEl) {
      const inner = wrapEl.querySelector('.thermal-receipt');
      if (inner) inner.innerHTML = html;
    }
    const printTarget = document.getElementById('print-only-slip');
    if (printTarget) printTarget.innerHTML = html;
  }

  const pinboardView = document.getElementById('view-pinboard');
  if (pinboardView && !pinboardView.classList.contains('hidden')) {
    renderPinboard(newlyClearedIds);
  }

  if (liveJustCleared || newlyClearedIds.length > 0) {
    showToast('RECEIPT CLEARED!');
  }
}

function syncSubtaskDoneAcrossAllSlips(taskId, subtaskId, subtaskText, isDone) {
  function updateSlip(slip) {
    if (!slip || !Array.isArray(slip.items)) return false;
    let touched = false;
    slip.items.forEach(item => {
      if (item.taskId === taskId && Array.isArray(item.subtasks)) {
        item.subtasks.forEach(s => {
          if ((subtaskId && s.id === subtaskId) || s.text === subtaskText) {
            if (s.done !== isDone) {
              s.done = isDone;
              touched = true;
            }
          }
        });
      }
    });
    return touched;
  }

  if (currentReceiptData) updateSlip(currentReceiptData);
  pinboard.forEach(slip => updateSlip(slip));

  saveAll();
  renderTasks();

  if (currentReceiptData) {
    const html = buildReceiptHTML(currentReceiptData, 'live', currentReceiptData.id, false);
    const wrapEl = document.getElementById('live-receipt-wrap');
    if (wrapEl) {
      const inner = wrapEl.querySelector('.thermal-receipt');
      if (inner) inner.innerHTML = html;
    }
    const printTarget = document.getElementById('print-only-slip');
    if (printTarget) printTarget.innerHTML = html;
  }

  const pinboardView = document.getElementById('view-pinboard');
  if (pinboardView && !pinboardView.classList.contains('hidden')) {
    renderPinboard();
  }
}

function toggleToday(id) {
  const t = tasks.find(x => x.id === id);
  if (t) t.today = !t.today;
  saveAll();
  renderTasks();
}

// Rename a task (or one of its steps) in place: Enter or leaving the field saves, Escape cancels.
function startEditText(taskId, subId) {
  const t = tasks.find(x => x.id === taskId);
  const target = subId ? (t && (t.subtasks || []).find(x => x.id === subId)) : t;
  if (!target) return;
  const spans = [...document.querySelectorAll(`[ondblclick^="startEditText('${taskId}'"]`)];
  const span = spans.find(sp => sp.getAttribute('ondblclick').includes(subId ? `'${subId}'` : `')`)) || null;
  if (!span) return;
  const input = document.createElement('input');
  input.type = 'text'; input.value = target.text; input.maxLength = 140;
  input.className = 'min-w-0 flex-1 h-7 px-2 bg-[#F6F3E8] border border-[#26231F] font-mono-arch text-[12px] text-[#26231F] focus:outline-none';
  let done = false;
  const finish = save => {
    if (done) return; done = true;
    const v = input.value.trim();
    if (save && v && v !== target.text) { target.text = v; saveAll(); }
    renderTasks();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
  input.addEventListener('blur', () => finish(true));
  span.replaceWith(input);
  input.focus(); input.select();
}

function toggleDone(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  syncTaskDoneAcrossAllSlips(t.id, t.text, t.done);
}

function togglePin(id) {
  const t = tasks.find(x => x.id === id);
  if (t) t.pinned = !t.pinned;
  saveAll();
  renderTasks();
}

// A private task never leaves this browser: it is left out of the phone-widget sync payload.
function togglePrivate(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.private = !t.private;
  saveAll();
  renderTasks();
  showToast(t.private ? 'PRIVATE: NOT SYNCED' : 'WILL SYNC TO WIDGET');
}

function cycleTag(id) {
  const t = tasks.find(x => x.id === id);
  if (!t || tags.length === 0) return;
  const idx = tags.indexOf(t.tag);
  t.tag = tags[(idx + 1) % tags.length];
  saveAll();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(x => x.id !== id);
  expandedTaskIds.delete(id);
  saveAll();
  renderTasks();
}

function toggleSubtasksExpand(id) {
  if (expandedTaskIds.has(id)) {
    expandedTaskIds.delete(id);
  } else {
    expandedTaskIds.add(id);
  }
  renderTasks();
  if (expandedTaskIds.has(id)) {
    const input = document.getElementById(`subtask-input-${id}`);
    if (input) input.focus();
  }
}

function addSubtask(e, taskId) {
  e.preventDefault();
  const input = document.getElementById(`subtask-input-${taskId}`);
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  const t = tasks.find(x => x.id === taskId);
  if (!t) return;
  if (!Array.isArray(t.subtasks)) t.subtasks = [];
  t.subtasks.push({ id: makeId(), text, done: false });
  saveAll();
  renderTasks();
  const nextInput = document.getElementById(`subtask-input-${taskId}`);
  if (nextInput) nextInput.focus();
}

function toggleSubtaskDone(taskId, subtaskId) {
  const t = tasks.find(x => x.id === taskId);
  if (!t || !Array.isArray(t.subtasks)) return;
  const sub = t.subtasks.find(s => s.id === subtaskId);
  if (!sub) return;
  sub.done = !sub.done;
  syncSubtaskDoneAcrossAllSlips(taskId, subtaskId, sub.text, sub.done);
}

function deleteSubtask(taskId, subtaskId) {
  const t = tasks.find(x => x.id === taskId);
  if (!t || !Array.isArray(t.subtasks)) return;
  t.subtasks = t.subtasks.filter(s => s.id !== subtaskId);
  saveAll();
  renderTasks();
}
