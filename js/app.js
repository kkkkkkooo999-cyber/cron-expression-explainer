// Uo Automation Lab reskin of the cronscope UI (MIT). Engine logic is unchanged.
// cronscope UI — wires the engine to a dark-mode single-page app.
import { parseCron, nextRuns, explain, exportFormats, CronError } from './cron-engine.js';

const $ = (id) => document.getElementById(id);
const exprEl = $('expr');
const tzEl = $('tz');
const explanationEl = $('explanation');
const errorEl = $('error');
const timelineEl = $('timeline');
const exportOutEl = $('export-out');
const tabsEl = $('tabs');
const copyBtn = $('copy');
const presetsEl = $('presets');

const PRESETS = [
  ['Every 5 min', '*/5 * * * *'],
  ['Hourly', '@hourly'],
  ['Daily 9am', '0 9 * * *'],
  ['Weekdays 6pm', '0 18 * * 1-5'],
  ['Mondays', '0 0 * * MON'],
  ['1st of month', '0 0 1 * *'],
];

const EXPORT_TABS = ['crontab', 'github-actions', 'systemd-timer', 'k8s-cronjob', 'hermes-cron'];
let activeTab = 'crontab';

// A fixed reference "now" is impossible under the deterministic engine — the UI
// is the one place a live clock is appropriate, so read it here and pass it in.
function now() { return new Date(); }

function render() {
  const raw = exprEl.value.trim();
  const offset = Number(tzEl.value);
  let parsed;
  try {
    parsed = parseCron(raw);
  } catch (e) {
    if (e instanceof CronError) {
      errorEl.textContent = '⚠ ' + e.message;
      errorEl.hidden = false;
      explanationEl.textContent = '—';
      timelineEl.innerHTML = '';
      exportOutEl.textContent = '';
      return;
    }
    throw e;
  }
  errorEl.hidden = true;
  explanationEl.textContent = explain(parsed);

  // timeline
  const runs = nextRuns(parsed, now(), 8, offset);
  timelineEl.innerHTML = '';
  const nowMs = now().getTime();
  for (const d of runs) {
    const li = document.createElement('li');
    const rel = relTime(d.getTime() - nowMs);
    li.innerHTML = `<span class="dot"></span><span class="ts">${fmt(d, offset)}</span><span class="rel">${rel}</span>`;
    timelineEl.appendChild(li);
  }
  if (!runs.length) {
    timelineEl.innerHTML = '<li class="none">No runs within the next 8 years — expression may never fire.</li>';
  }

  // export
  const formats = exportFormats(parsed, { command: 'echo hello', name: 'my-job' });
  exportOutEl.textContent = formats[activeTab];

  // shareable URL
  const q = new URLSearchParams({ e: parsed.normalized, tz: String(offset) });
  history.replaceState(null, '', '#' + q.toString());
}

function fmt(d, offset) {
  // shift into the display timezone and format as UTC getters
  const s = new Date(d.getTime() + offset * 60000);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p = (n) => String(n).padStart(2, '0');
  return `${days[s.getUTCDay()]} ${s.getUTCFullYear()}-${p(s.getUTCMonth() + 1)}-${p(s.getUTCDate())} ${p(s.getUTCHours())}:${p(s.getUTCMinutes())}`;
}

function relTime(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `in ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `in ${h} h`;
  const dys = Math.round(h / 24);
  return `in ${dys} d`;
}

function buildTabs() {
  for (const t of EXPORT_TABS) {
    const b = document.createElement('button');
    b.className = 'tab' + (t === activeTab ? ' active' : '');
    b.textContent = t;
    b.setAttribute('role', 'tab');
    b.onclick = () => {
      activeTab = t;
      [...tabsEl.children].forEach((c) => c.classList.toggle('active', c.textContent === t));
      render();
    };
    tabsEl.appendChild(b);
  }
}

function buildPresets() {
  for (const [label, expr] of PRESETS) {
    const b = document.createElement('button');
    b.className = 'preset';
    b.textContent = label;
    b.onclick = () => { exprEl.value = expr; render(); };
    presetsEl.appendChild(b);
  }
}

copyBtn.onclick = async () => {
  try {
    await navigator.clipboard.writeText(exportOutEl.textContent);
    copyBtn.textContent = 'Copied ✓';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
  } catch { copyBtn.textContent = 'Copy failed'; }
};

exprEl.addEventListener('input', render);
tzEl.addEventListener('change', render);

// hydrate from URL if present
(function initFromHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  const q = new URLSearchParams(h);
  if (q.get('e')) exprEl.value = q.get('e');
  if (q.get('tz')) tzEl.value = q.get('tz');
})();

buildTabs();
buildPresets();
render();
