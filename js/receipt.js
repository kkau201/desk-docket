// Receipts: scope and metadata, building a receipt, printing (feed animation), tear-off to the pinboard, stamps and copy.

// Interactive check-off directly on live receipt or any pinned slip
function toggleReceiptItem(slipSource, slipId, itemIndex) {
  const targetSlip = slipSource === 'live'
    ? currentReceiptData
    : pinboard.find(s => s.id === slipId);
  if (!targetSlip || !targetSlip.items[itemIndex]) return;

  const item = targetSlip.items[itemIndex];
  const nextDone = !item.done;

  const mainTask = tasks.find(t => (item.taskId && t.id === item.taskId) || t.text === item.text);
  if (mainTask) {
    mainTask.done = nextDone;
  }

  syncTaskDoneAcrossAllSlips(item.taskId || (mainTask && mainTask.id) || null, item.text, nextDone);
}

function toggleReceiptSubtask(slipSource, slipId, itemIndex, subIndex) {
  const targetSlip = slipSource === 'live'
    ? currentReceiptData
    : pinboard.find(s => s.id === slipId);
  if (!targetSlip || !targetSlip.items[itemIndex]) return;
  const item = targetSlip.items[itemIndex];
  if (!Array.isArray(item.subtasks) || !item.subtasks[subIndex]) return;
  const sub = item.subtasks[subIndex];
  const nextDone = !sub.done;

  const mainTask = tasks.find(t => (item.taskId && t.id === item.taskId) || t.text === item.text);
  if (mainTask && Array.isArray(mainTask.subtasks)) {
    const ms = mainTask.subtasks.find(s => (sub.id && s.id === sub.id) || s.text === sub.text);
    if (ms) ms.done = nextDone;
  }

  syncSubtaskDoneAcrossAllSlips(item.taskId || (mainTask && mainTask.id) || null, sub.id, sub.text, nextDone);
}

function getScopedItems(scope = currentScope) {
  if (scope === 'today') return tasks.filter(t => t.today);
  if (scope === 'pinned') return tasks.filter(t => t.pinned && !t.done);
  if (scope === 'active') return tasks.filter(t => !t.done);
  if (scope === 'tag') return tasks.filter(t => t.tag === currentPrintTag);
  return [...tasks];
}

function scopeLabel(scope) {
  if (scope === 'today') return "TODAY'S RECEIPT";
  if (scope === 'pinned') return 'PINNED QUEUE';
  if (scope === 'active') return 'ACTIVE LIST';
  if (scope === 'tag') return `TAG: ${currentPrintTag || 'NONE'}`;
  return 'FULL DOCKET';
}

function updatePrintMeta() {
  const items = getScopedItems();
  const tagWrapper = document.getElementById('print-tag-wrapper');
  if (tagWrapper) tagWrapper.classList.toggle('hidden', currentScope !== 'tag');

  const metaScope = document.getElementById('meta-scope');
  const metaCount = document.getElementById('meta-count');
  const printBtn = document.getElementById('btn-print-slip');
  const soundStatus = document.getElementById('printer-sound-status');

  if (metaScope) metaScope.textContent = scopeLabel(currentScope);
  if (metaCount) metaCount.textContent = String(items.length);
  if (printBtn) {
    printBtn.textContent = 'PRINT';
  }
  if (soundStatus) {
    soundStatus.textContent = `AUDIO: ${settings.sound ? 'ON' : 'OFF'}`;
  }

  document.querySelectorAll('.scope-btn').forEach(btn => {
    const active = btn.dataset.scope === currentScope;
    btn.style.backgroundColor = active ? '#E9E4D3' : 'transparent';
    btn.style.color = active ? '#26231F' : '#F5F0E6';
    btn.style.fontWeight = active ? '600' : '400';
  });
}

function isTodaySlip(slip) {
  return Boolean(slip && (slip.isToday || slip.scope === 'today' || /^TODAY'S (SLIP|RECEIPT)$/.test(slip.scopeLabel || '')));
}

function buildReceiptHTML(slip, source = 'live', slipId = '', animateStamp = false) {
  const pinnedTotal = slip.items.filter(i => i.pinned).length;
  const doneTotal = slip.items.filter(i => i.done).length;
  const barcodeNum = slip.barcodeNumber || `094${slip.code}8120`;
  const todayMode = isTodaySlip(slip);

  const stampDef = stampFor(slip);
  const stampHTML = stampDef
    ? `
      <div class="cleared-stamp ${animateStamp ? 'animate-stamp' : ''}" style="width:${stampDef.w}px" aria-label="${escapeHtml(stampDef.name)} stamp">
        <img src="${stampDef.src}" alt="" />
      </div>
    `
    : '';

  const rows = slip.items.length
    ? slip.items.map((item, idx) => {
        const subRows = Array.isArray(item.subtasks) && item.subtasks.length
          ? item.subtasks.map((s, sIdx) => `
              <div
                class="receipt-subrow"
                data-receipt-check="true"
                onclick="event.stopPropagation(); toggleReceiptSubtask('${source}', '${slipId}', ${idx}, ${sIdx})"
                title="Click to check off step"
              >
                <span class="rbox sm ${s.done ? 'on' : ''}" role="img" aria-label="${s.done ? 'done' : 'not done'}"></span>
                <span class="truncate ${s.done ? 'line-through opacity-55' : ''}">${escapeHtml(s.text)}</span>
              </div>
            `).join('')
          : '';
        return `
        <div
          class="receipt-row"
          data-receipt-check="true"
          onclick="toggleReceiptItem('${source}', '${slipId}', ${idx})"
          title="Click to check off task"
        >
          <span class="rbox ${item.done ? 'on' : ''}" role="img" aria-label="${item.done ? 'done' : 'not done'}"></span>
          <span class="truncate max-w-[138px] ${item.done ? 'line-through opacity-55' : ''}">
            ${escapeHtml(item.text)}
          </span>
          <span class="dot-leader"></span>
          <span class="text-[9px] uppercase tracking-wider opacity-75 flex-shrink-0">${escapeHtml(item.tag)}</span>
        </div>
        ${subRows}
      `;
      }).join('')
    : `<div class="py-4 text-center text-[10.5px] opacity-60 tracking-wider">*** NO TASKS IN SCOPE ***</div>`;

  return `
    <!-- Header (NO location line) -->
    <div class="text-center pb-2.5 mb-2.5 border-b border-dashed border-[#1C1B18]/45">
      <div class="text-[15px] font-semibold tracking-[0.22em]">DESK DOCKET</div>
      <div class="text-[9px] tracking-[0.1em] opacity-65 mt-1">
        RCPT #${escapeHtml(slip.code)} · ${escapeHtml(slip.dateStr)}
      </div>
      ${todayMode
        ? `<div class="today-ink-stamp" aria-label="Today"><b>TODAY</b><span>${escapeHtml(String(slip.dateStr).split(' ').slice(0, 2).join(' '))}</span></div>`
        : `<div class="inline-block border px-2 py-0.5 text-[9px] font-semibold tracking-[0.14em] mt-2 border-[#1C1B18]/45">${escapeHtml(slip.scopeLabel)}</div>`}
    </div>

    <!-- Column Headers -->
    <div class="flex justify-between text-[9px] tracking-[0.14em] opacity-60 pb-1 mb-1 border-b border-[#1C1B18]/20">
      <span>STS  TASK</span>
      <span>TAG</span>
    </div>

    <!-- Interactive Checkable Itemized Rows -->
    <div class="pb-2.5 mb-2.5 border-b border-dashed border-[#1C1B18]/45">
      ${rows}
    </div>

    <!-- Summary Block -->
    <div class="space-y-0.5 text-[10px] pb-2.5 mb-3 border-b border-dashed border-[#1C1B18]/45">
      <div class="flex justify-between">
        <span class="opacity-75">SUBTOTAL PINNED</span>
        <span>${pinnedTotal}</span>
      </div>
      <div class="flex justify-between">
        <span class="opacity-75">COMPLETED</span>
        <span>${doneTotal}</span>
      </div>
      <div class="flex justify-between text-[11px] font-semibold pt-1 mt-1 border-t border-[#1C1B18]/25">
        <span>TOTAL ITEMS</span>
        <span>${slip.items.length}</span>
      </div>
    </div>

    <!-- Crisp Variable-Width SVG Barcode -->
    <div class="px-1 mb-1.5">
      ${generateBarcodeSVG(barcodeNum)}
      <div class="text-center text-[9px] tracking-[0.26em] opacity-75 mt-1">
        ${escapeHtml(barcodeNum)}
      </div>
    </div>

    <div class="text-center text-[9px] tracking-[0.09em] opacity-70 uppercase mt-2">
      ${escapeHtml(slip.footerNote)}
    </div>
    ${stampHTML}
  `;
}

// Mechanical stepper-motor receipt feed
function printReceipt() {
  if (feedTimer) {
    clearTimeout(feedTimer);
    feedTimer = null;
  }

  const items = getScopedItems();
  const now = new Date();
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const allAlreadyDone = items.length > 0 && items.every(i => i.done);

  currentReceiptData = {
    id: makeId(),
    code,
    barcodeNumber: `094${code}${String(now.getSeconds()).padStart(2, '0')}20`,
    scope: currentScope,
    isToday: currentScope === 'today',
    dateStr: `${formatShortDate(now)} ${now.toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' })}`,
    scopeLabel: scopeLabel(currentScope),
    items: items.map(i => ({
      taskId: i.id,
      text: i.text,
      tag: i.tag,
      done: i.done,
      pinned: i.pinned,
      subtasks: Array.isArray(i.subtasks) ? i.subtasks.map(s => ({ id: s.id, text: s.text, done: s.done })) : []
    })),
    footerNote: settings.footerNote || DEFAULT_SETTINGS.footerNote,
    clearedAt: allAlreadyDone ? formatStampDate(now) : null,
    stamp: allAlreadyDone ? randomStampId() : undefined
  };
  syncAfterPrintButtons();

  const html = buildReceiptHTML(currentReceiptData, 'live', currentReceiptData.id);
  const placeholder = document.getElementById('receipt-placeholder');
  const container = document.getElementById('active-receipt');
  const clipStage = document.getElementById('receipt-clip-stage');
  const perfBar = document.getElementById('tear-perforation-bar');
  const progressFill = document.getElementById('tear-progress-fill');
  const hintText = document.getElementById('tear-hint-text');
  const printTarget = document.getElementById('print-only-slip');
  const statusText = document.getElementById('printer-status-text');
  const led = document.getElementById('printer-led');

  if (placeholder) placeholder.classList.add('hidden');
  if (perfBar) perfBar.classList.add('hidden', 'ready-to-tear');
  if (progressFill) progressFill.style.width = '0%';
  if (hintText) hintText.textContent = '← PULL LEFT OR RIGHT TO PIN →';
  if (printTarget) printTarget.innerHTML = html;

  if (clipStage) clipStage.classList.remove('overflow-free');
  if (container) {
    container.classList.remove('hidden');
    container.innerHTML = `
      <div id="live-receipt-wrap" class="receipt-shadow-wrap receipt-draggable">
        <div class="thermal-receipt ${currentReceiptData.isToday ? 'is-today' : ''}">${html}</div>
      </div>
    `;
  }

  const wrapEl = document.getElementById('live-receipt-wrap');
  if (!wrapEl) return;

  const totalHeight = wrapEl.offsetHeight || 360;
  const stepPx = 18;
  let currentOffset = totalHeight;
  isFeeding = true;
  wrapEl.style.transform = `translateY(-${currentOffset}px)`;

  if (statusText) statusText.textContent = 'PRINTING...';
  if (led) led.style.backgroundColor = '#F2C94C';

  function stepFeed() {
    if (!currentReceiptData) {
      isFeeding = false;
      return;
    }
    currentOffset = Math.max(0, currentOffset - stepPx);
    wrapEl.style.transform = `translateY(-${currentOffset}px)`;
    playThermalStepPulse(0.048);

    if (currentOffset > 0) {
      const pauseMs = Math.random() > 0.72 ? 82 : 52;
      feedTimer = setTimeout(stepFeed, pauseMs);
    } else {
      feedTimer = null;
      isFeeding = false;
      wrapEl.style.transform = 'translate(0px, 0px) rotate(0deg)';
      if (clipStage) clipStage.classList.add('overflow-free');
      if (perfBar) perfBar.classList.remove('hidden');
      if (statusText) statusText.textContent = 'READY';
      if (led) led.style.backgroundColor = '#D9E86B';
      attachTearDragHandlers(wrapEl);
    }
  }

  stepFeed();
}

// Horizontal (left or right) drag-to-tear-off physics (silent tear-off)
function attachTearDragHandlers(wrapEl) {
  if (!wrapEl) return;
  const TEAR_THRESHOLD = 90;
  const perfBar = document.getElementById('tear-perforation-bar');
  const progressFill = document.getElementById('tear-progress-fill');
  const hintText = document.getElementById('tear-hint-text');

  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let dy = 0;

  function resetHint() {
    if (progressFill) progressFill.style.width = '0%';
    if (perfBar) perfBar.classList.remove('ready-to-tear');
    if (hintText) hintText.textContent = '← PULL LEFT OR RIGHT TO PIN →';
  }

  function onMove(e) {
    if (!dragging) return;
    dx = e.clientX - startX;
    dy = (e.clientY - startY) * 0.16;
    if (Math.abs(dx) > 4) moved = true;
    const absX = Math.abs(dx);
    const angle = dx * 0.08;
    const progress = Math.min(1, absX / TEAR_THRESHOLD);

    wrapEl.style.transform = `translate(${dx}px, ${dy}px) rotate(${angle}deg)`;
    if (progressFill) progressFill.style.width = `${progress * 100}%`;

    if (absX >= TEAR_THRESHOLD) {
      if (perfBar) perfBar.classList.add('ready-to-tear');
      if (hintText) hintText.textContent = 'RELEASE TO MOVE TO PINBOARD';
    } else {
      if (perfBar) perfBar.classList.remove('ready-to-tear');
      if (hintText) hintText.textContent = '← PULL LEFT OR RIGHT TO PIN →';
    }
  }

  function cleanupDrag() {
    dragging = false;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
    wrapEl.classList.remove('is-dragging');
  }

  function endDrag() {
    if (!dragging) return;
    cleanupDrag();

    if (moved && Math.abs(dx) >= TEAR_THRESHOLD) {
      const dir = dx >= 0 ? 1 : -1;
      playPaperRipSound();
      wrapEl.classList.remove('is-returning');
      wrapEl.classList.add('is-torn');
      wrapEl.style.transform = `translate(${dir * 260}px, ${dy + 28}px) rotate(${dir * 16}deg)`;
      setTimeout(() => commitTearOffToPinboard('MOVED TO PINBOARD'), 340);
    } else {
      wrapEl.classList.add('is-returning');
      wrapEl.style.transform = 'translateX(0) rotate(0deg)';
      resetHint();
    }
  }

  wrapEl.addEventListener('dragstart', e => e.preventDefault());

  wrapEl.addEventListener('pointerdown', e => {
    if (!currentReceiptData || isFeeding) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('input, button, a, label, textarea, [data-receipt-check]')) return;

    cleanupDrag();
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    dy = 0;
    wrapEl.classList.remove('is-returning', 'is-torn');
    wrapEl.classList.add('is-dragging');
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  });
}

function commitTearOffToPinboard(toastMsg = 'MOVED TO PINBOARD') {
  if (!currentReceiptData) return;
  const offset = (pinboard.length % 5) * 34;
  pinboard.push({
    ...currentReceiptData,
    x: 24 + offset,
    y: 24 + offset,
    z: ++highestZ
  });
  currentReceiptData = null;
  syncAfterPrintButtons();

  const container = document.getElementById('active-receipt');
  const perfBar = document.getElementById('tear-perforation-bar');
  const placeholder = document.getElementById('receipt-placeholder');

  if (container) container.classList.add('hidden');
  if (perfBar) perfBar.classList.add('hidden');
  if (placeholder) placeholder.classList.remove('hidden');

  saveAll();
  renderTasks();
  showToast(toastMsg);
}

function formatSlipAsText(slip) {
  const titleLine = isTodaySlip(slip) ? "DESK DOCKET · ★ TODAY'S DOCKET ★" : 'DESK DOCKET';
  const header = `${titleLine}\n${slip.scopeLabel} · RCPT #${slip.code}\n${slip.dateStr}\n--------------------------------\n`;
  const body = slip.items.map(i => {
    const mainLine = `${i.done ? '[X]' : '[ ]'} ${i.text} [${i.tag}]`;
    const subLines = Array.isArray(i.subtasks) && i.subtasks.length
      ? '\n' + i.subtasks.map(s => `  - ${s.done ? '[X]' : '[ ]'} ${s.text}`).join('\n')
      : '';
    return mainLine + subLines;
  }).join('\n') || '(No items)';
  return `${header}${body}\n--------------------------------\nTOTAL ITEMS: ${slip.items.length}\n${slip.footerNote}`;
}

// The buttons under PRINT only make sense once a receipt is in the slot: dim and disable them until then
function syncAfterPrintButtons() {
  const box = document.getElementById('after-print-actions');
  if (!box) return;
  const on = Boolean(currentReceiptData);
  box.classList.toggle('opacity-40', !on);
  box.querySelectorAll('button').forEach(b => { b.disabled = !on; b.classList.toggle('cursor-pointer', on); b.classList.toggle('cursor-not-allowed', !on); });
}

function copyCurrentReceipt() {
  if (!currentReceiptData) return showToast('PRINT A RECEIPT FIRST');
  copyTextToClipboard(formatSlipAsText(currentReceiptData));
}

function tearOffToPinboard() {
  if (!currentReceiptData) return showToast('PRINT A RECEIPT FIRST');
  if (feedTimer) {
    clearTimeout(feedTimer);
    feedTimer = null;
    isFeeding = false;
  }
  playPaperRipSound();
  const wrapEl = document.getElementById('live-receipt-wrap');
  if (wrapEl) {
    wrapEl.classList.remove('is-returning', 'is-dragging');
    wrapEl.classList.add('is-torn');
    wrapEl.style.transform = 'translate(240px, 24px) rotate(14deg)';
    setTimeout(() => commitTearOffToPinboard('MOVED TO PINBOARD'), 340);
  } else {
    commitTearOffToPinboard('MOVED TO PINBOARD');
  }
}

function randomStampId() { return STAMPS[Math.floor(Math.random() * STAMPS.length)].id; }

// The stamp a finished receipt wears: its saved pick, or Good job for receipts finished before stamps varied
function stampFor(slip) {
  if (!slip || !slip.clearedAt) return null;
  return STAMPS.find(x => x.id === slip.stamp) || STAMPS[0];
}
