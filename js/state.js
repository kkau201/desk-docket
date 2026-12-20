// Storage keys, defaults, and the app state (tasks, tags, settings, pinboard, archive), loaded from localStorage on start. saveAll() writes it all back and triggers the phone sync.

const KEYS = {
  tasks: 'desk_docket_tasks_v1',
  tags: 'desk_docket_tags_v1',
  settings: 'desk_docket_settings_v1',
  pinboard: 'desk_docket_pinboard_v1',
  archive: 'desk_docket_archive_v1',
  extras: 'desk_docket_pinextras_v1'
};

const DEFAULT_TAGS = ['WORK', 'ERRAND', 'HOME', 'IDEA'];

function makeId() {
  return (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now();
}

function formatShortDate(date) {
  const d = date instanceof Date ? date : new Date();
  return d.toLocaleDateString('en-NZ', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
}

function formatStampDate(date) {
  const d = date instanceof Date ? date : new Date();
  return d.toLocaleDateString('en-NZ', { day: '2-digit', month: 'short' }).toUpperCase();
}

function createDefaultTasks() {
  return [
    {
      id: makeId(),
      text: 'Pick up milk and coffee beans',
      tag: 'ERRAND',
      pinned: true,
      today: true,
      done: false,
      subtasks: [
        { id: makeId(), text: 'Check whole beans jar', done: true },
        { id: makeId(), text: 'Grab oat milk carton', done: false }
      ]
    },
    {
      id: makeId(),
      text: 'Send updated portfolio link',
      tag: 'WORK',
      pinned: true,
      today: true,
      done: false,
      subtasks: [
        { id: makeId(), text: 'Test live demo links', done: false },
        { id: makeId(), text: 'Write short cover email', done: false }
      ]
    },
    {
      id: makeId(),
      text: 'Water outdoor zinnia seedlings',
      tag: 'HOME',
      pinned: false,
      today: false,
      done: false,
      subtasks: []
    },
    {
      id: makeId(),
      text: 'Sketch receipt photobooth layout',
      tag: 'IDEA',
      pinned: true,
      today: true,
      done: false,
      subtasks: []
    }
  ];
}

const DEFAULT_SETTINGS = {
  sound: true,
  defaultScope: 'today',
  tabPosition: 'left',
  footerNote: 'THANK YOU FOR STAYING ON TRACK.'
};

let tags = [...DEFAULT_TAGS];

let tasks = createDefaultTasks();

let settings = { ...DEFAULT_SETTINGS };

let pinboard = [];

let pinExtras = []; // free-standing stickers and sticky notes on the pinboard

let archivedSlips = [];

let expandedTaskIds = new Set();

let archiveExpanded = false;

try {
  const savedTags = JSON.parse(localStorage.getItem(KEYS.tags));
  if (Array.isArray(savedTags) && savedTags.length > 0) tags = savedTags;
  const savedTasks = JSON.parse(localStorage.getItem(KEYS.tasks));
  if (Array.isArray(savedTasks)) tasks = savedTasks;
  const savedSettings = JSON.parse(localStorage.getItem(KEYS.settings));
  if (savedSettings && typeof savedSettings === 'object') {
    settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings);
  }
  const savedPinboard = JSON.parse(localStorage.getItem(KEYS.pinboard));
  if (Array.isArray(savedPinboard)) pinboard = savedPinboard;
  const savedArchive = JSON.parse(localStorage.getItem(KEYS.archive));
  if (Array.isArray(savedArchive)) archivedSlips = savedArchive;
  const savedExtras = JSON.parse(localStorage.getItem(KEYS.extras));
  if (Array.isArray(savedExtras)) pinExtras = savedExtras;
} catch (e) {}

// Slips saved before the 'slip' to 'receipt' rename keep working: relabel the old today label
[pinboard, archivedSlips].forEach(arr => arr.forEach(x => { if (x && x.scopeLabel === "TODAY'S SLIP") x.scopeLabel = "TODAY'S RECEIPT"; }));

// Ensure every task has a subtasks array
tasks.forEach(t => { if (!Array.isArray(t.subtasks)) t.subtasks = []; });

let currentScope = settings.defaultScope || 'today';

let currentPrintTag = tags[0] || '';

let currentReceiptData = null;

let highestZ = pinboard.reduce((m, s) => Math.max(m, s.z || 1), 10);

let feedTimer = null;

let isFeeding = false;

function saveAll() {
  try {
    localStorage.setItem(KEYS.tags, JSON.stringify(tags));
    localStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
    localStorage.setItem(KEYS.pinboard, JSON.stringify(pinboard));
    localStorage.setItem(KEYS.archive, JSON.stringify(archivedSlips));
    localStorage.setItem(KEYS.extras, JSON.stringify(pinExtras));
  } catch (e) {}
  scheduleSync();
}
