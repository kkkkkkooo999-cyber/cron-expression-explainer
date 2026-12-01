// cronscope cron engine — zero dependencies, no network.
// Parses standard 5-field cron (min hour dom month dow), with support for
// ranges, steps, lists, names (JAN, MON), and the shorthands @hourly/@daily/etc.
// Computes the next N fire times in a chosen timezone offset, and renders a
// plain-English explanation. Works as an ES module in the browser and under Node.
//
// Field ranges: minute 0-59, hour 0-23, day-of-month 1-31, month 1-12, dow 0-6
// (0 = Sunday; 7 also accepted as Sunday). This mirrors Vixie cron semantics,
// including the classic DOM/DOW OR-rule when both are restricted.

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DOWS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const SHORTHANDS = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const FIELDS = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day-of-month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: MONTHS, nameOffset: 1 },
  { name: 'day-of-week', min: 0, max: 6, names: DOWS, nameOffset: 0 },
];

export class CronError extends Error {}

function resolveName(token, field) {
  if (!field.names) return token;
  const idx = field.names.indexOf(token.toUpperCase());
  if (idx === -1) return token;
  return String(idx + field.nameOffset);
}

// Parse a single field into a sorted Set of allowed integer values.
function parseField(raw, field) {
  const values = new Set();
  const addRange = (lo, hi, step) => {
    if (lo > hi) throw new CronError(`${field.name}: range start ${lo} > end ${hi}`);
    for (let v = lo; v <= hi; v += step) values.add(v);
  };

  for (const part of raw.split(',')) {
    let piece = part.trim();
    if (piece === '') throw new CronError(`${field.name}: empty list element`);
    let step = 1;
    const slash = piece.indexOf('/');
    if (slash !== -1) {
      step = parseInt(piece.slice(slash + 1), 10);
      if (!Number.isInteger(step) || step < 1) throw new CronError(`${field.name}: bad step "${piece}"`);
      piece = piece.slice(0, slash);
    }

    if (piece === '*') {
      addRange(field.min, field.max, step);
      continue;
    }

    const dash = piece.indexOf('-');
    if (dash > 0) {
      const lo = Number(resolveName(piece.slice(0, dash), field));
      let hi = Number(resolveName(piece.slice(dash + 1), field));
      if (field.name === 'day-of-week' && hi === 7) hi = 0; // rare, but normalize
      validate(lo, field);
      validate(hi, field);
      addRange(lo, hi, step);
    } else {
      let v = Number(resolveName(piece, field));
      if (field.name === 'day-of-week' && v === 7) v = 0;
      validate(v, field);
      if (step > 1) addRange(v, field.max, step);
      else values.add(v);
    }
  }
  return values;
}

function validate(v, field) {
  if (!Number.isInteger(v) || v < field.min || v > field.max) {
    throw new CronError(`${field.name}: value ${v} out of range ${field.min}-${field.max}`);
  }
}

// Returns { fields: [Set,...], restrictedDom, restrictedDow, normalized }
export function parseCron(expr) {
  if (typeof expr !== 'string') throw new CronError('expression must be a string');
  let s = expr.trim().toLowerCase();
  if (s in SHORTHANDS) s = SHORTHANDS[s];
  const parts = s.split(/\s+/);
  if (parts.length !== 5) {
    throw new CronError(`expected 5 fields, got ${parts.length} — try @daily or "*/5 * * * *"`);
  }
  const fields = parts.map((p, i) => parseField(p, FIELDS[i]));
  return {
    fields,
    raw: parts,
    restrictedDom: parts[2] !== '*',
    restrictedDow: parts[4] !== '*',
    normalized: parts.join(' '),
  };
}

// Compute the next N fire times as Date objects, evaluated in a fixed UTC-offset
// timezone. `offsetMinutes` is the number of minutes to ADD to UTC to reach the
// target local time (e.g. +480 for UTC+8, -300 for UTC-5). `from` is a Date —
// the engine never calls Date.now itself so it stays deterministic/testable.
export function nextRuns(parsed, from, count = 5, offsetMinutes = 0) {
  const [mins, hours, doms, months, dows] = parsed.fields;
  const results = [];
  // Work in "shifted" epoch ms so that local wall-clock == UTC getters.
  const shift = offsetMinutes * 60 * 1000;
  let t = new Date(from.getTime() + shift);
  // advance to next whole minute
  t.setUTCSeconds(0, 0);
  t = new Date(t.getTime() + 60 * 1000);

  const maxIterations = 366 * 24 * 60 * 8; // ~8 years, hard cap (covers Feb 29 / rare schedules)
  let iter = 0;
  while (results.length < count && iter < maxIterations) {
    iter++;
    const min = t.getUTCMinutes();
    const hour = t.getUTCHours();
    const dom = t.getUTCDate();
    const month = t.getUTCMonth() + 1;
    const dow = t.getUTCDay();

    const domOk = doms.has(dom);
    const dowOk = dows.has(dow);
    // Vixie OR-rule: if both DOM and DOW are restricted, match either.
    let dayMatch;
    if (parsed.restrictedDom && parsed.restrictedDow) dayMatch = domOk || dowOk;
    else dayMatch = domOk && dowOk;

    if (mins.has(min) && hours.has(hour) && dayMatch && months.has(month)) {
      results.push(new Date(t.getTime() - shift));
    }
    t = new Date(t.getTime() + 60 * 1000);
  }
  return results;
}

// Human-readable explanation of a cron expression.
export function explain(parsed) {
  const [mins, hours, doms, months, dows] = parsed.fields.map((s) => [...s].sort((a, b) => a - b));
  const isEvery = (arr, field) => arr.length === field.max - field.min + 1;

  const partMinHour = () => {
    if (isEvery(mins, FIELDS[0]) && isEvery(hours, FIELDS[1])) return 'every minute';
    if (mins.length === 1 && hours.length === 1) {
      return `at ${pad(hours[0])}:${pad(mins[0])}`;
    }
    if (isEvery(hours, FIELDS[1]) && mins.length === 1) return `at minute ${mins[0]} of every hour`;
    if (isEvery(mins, FIELDS[0]) && hours.length <= 3) return `every minute during hour ${hours.join(', ')}`;
    return `at minutes [${mins.join(', ')}] of hours [${hours.join(', ')}]`;
  };

  const partDom = () => (isEvery(doms, FIELDS[2]) ? '' : ` on day-of-month ${doms.join(', ')}`);
  const partMonth = () => (isEvery(months, FIELDS[3]) ? '' : ` in ${months.map((m) => MONTHS[m - 1]).join(', ')}`);
  const partDow = () => (isEvery(dows, FIELDS[4]) ? '' : ` on ${dows.map((d) => DOWS[d]).join(', ')}`);

  return `Runs ${partMinHour()}${partDom()}${partMonth()}${partDow()}.`.replace(/\s+/g, ' ');
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// Export the schedule to other scheduler formats. `opts` may include command,
// name, and image for k8s. Returns an object keyed by format.
export function exportFormats(parsed, opts = {}) {
  const cron = parsed.normalized;
  const command = opts.command || 'echo hello';
  const name = (opts.name || 'my-job').replace(/[^a-z0-9-]/gi, '-').toLowerCase();

  // systemd OnCalendar for the common single-time cases; else fall back to a note.
  const oncal = toSystemdCalendar(parsed);

  return {
    crontab: `${cron} ${command}`,
    'github-actions': [
      'on:',
      '  schedule:',
      `    - cron: '${cron}'`,
      'jobs:',
      `  ${name}:`,
      '    runs-on: ubuntu-latest',
      '    steps:',
      '      - uses: actions/checkout@v4',
      `      - run: ${command}`,
    ].join('\n'),
    'systemd-timer': [
      `# ${name}.timer`,
      '[Unit]',
      `Description=${name}`,
      '',
      '[Timer]',
      `OnCalendar=${oncal}`,
      'Persistent=true',
      '',
      '[Install]',
      'WantedBy=timers.target',
    ].join('\n'),
    'k8s-cronjob': [
      'apiVersion: batch/v1',
      'kind: CronJob',
      'metadata:',
      `  name: ${name}`,
      'spec:',
      `  schedule: "${cron}"`,
      '  jobTemplate:',
      '    spec:',
      '      template:',
      '        spec:',
      '          containers:',
      `            - name: ${name}`,
      `              image: ${opts.image || 'busybox:latest'}`,
      `              command: ["/bin/sh", "-c", "${command.replace(/"/g, '\\"')}"]`,
      '          restartPolicy: OnFailure',
    ].join('\n'),
    'hermes-cron': JSON.stringify({ schedule: cron, command, name }, null, 2),
  };
}

// Best-effort systemd OnCalendar for single-value min/hour schedules.
function toSystemdCalendar(parsed) {
  const [min, hour] = parsed.raw;
  const dow = parsed.raw[4];
  const dowMap = { '0': 'Sun', '1': 'Mon', '2': 'Tue', '3': 'Wed', '4': 'Thu', '5': 'Fri', '6': 'Sat' };
  const dowPart = dow !== '*' && dow in dowMap ? `${dowMap[dow]} ` : '';
  const h = hour === '*' ? '*' : hour.padStart ? hour.padStart(2, '0') : hour;
  const m = min === '*' ? '*' : min.padStart ? min.padStart(2, '0') : min;
  return `${dowPart}*-*-* ${h}:${m}:00`;
}
