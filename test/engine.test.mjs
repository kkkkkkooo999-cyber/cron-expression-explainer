// Zero-dependency test runner for the cron engine. Run: node test/engine.test.mjs
import { parseCron, nextRuns, explain, exportFormats, CronError } from '../js/cron-engine.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) { pass++; }
  else { fail++; console.error(`FAIL ${name}\n  got:  ${g}\n  want: ${w}`); }
};
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.error(`FAIL ${name}`); } };
const throws = (name, fn) => {
  try { fn(); fail++; console.error(`FAIL ${name} (expected throw)`); }
  catch (e) { if (e instanceof CronError) pass++; else { fail++; console.error(`FAIL ${name} (wrong error: ${e})`); } }
};

const iso = (d) => d.toISOString().slice(0, 16) + 'Z';

// --- parsing ---
eq('shorthand @daily', parseCron('@daily').normalized, '0 0 * * *');
eq('shorthand @hourly', parseCron('@hourly').normalized, '0 * * * *');
eq('star fields count', parseCron('* * * * *').fields.length, 5);
ok('step */15 minutes', [...parseCron('*/15 * * * *').fields[0]].join(',') === '0,15,30,45');
ok('range+list 1-3,5', [...parseCron('1-3,5 * * * *').fields[0]].join(',') === '1,2,3,5');
ok('named month JAN', parseCron('0 0 1 JAN *').fields[3].has(1));
ok('named dow MON', parseCron('0 0 * * MON').fields[4].has(1));
ok('dow 7 == sunday', parseCron('0 0 * * 7').fields[4].has(0));

throws('too few fields', () => parseCron('* * *'));
throws('minute out of range', () => parseCron('60 * * * *'));
throws('bad step', () => parseCron('*/0 * * * *'));
throws('reversed range', () => parseCron('5-2 * * * *'));

// --- nextRuns ---
const base = new Date('2026-07-14T10:30:00Z'); // Tuesday

const daily = nextRuns(parseCron('0 0 * * *'), base, 2, 0);
eq('daily next 2 (UTC)', daily.map(iso), ['2026-07-15T00:00Z', '2026-07-16T00:00Z']);

const everyMin = nextRuns(parseCron('* * * * *'), base, 1, 0);
eq('every minute next', iso(everyMin[0]), '2026-07-14T10:31Z');

const step5 = nextRuns(parseCron('*/5 * * * *'), base, 1, 0);
eq('*/5 next after 10:30', iso(step5[0]), '2026-07-14T10:35Z');

// Sundays only — 2026-07-14 is Tue, next Sunday is 2026-07-19
const sun = nextRuns(parseCron('0 12 * * SUN'), base, 1, 0);
eq('next Sunday noon', iso(sun[0]), '2026-07-19T12:00Z');

// Vixie OR-rule: DOM=13 OR DOW=Fri(5). From Tue 07-14, next is Fri 07-17.
const orRule = nextRuns(parseCron('0 0 13 * 5'), base, 1, 0);
eq('DOM/DOW OR-rule', iso(orRule[0]), '2026-07-17T00:00Z');

// Timezone offset: at UTC+8 (offsetMinutes = +480), "0 0 * * *" local midnight
// == 16:00 previous day UTC.
const tz = nextRuns(parseCron('0 0 * * *'), base, 1, 480);
eq('tz UTC+8 midnight', iso(tz[0]), '2026-07-14T16:00Z');

// Feb 29 leap handling — next 2029 is not leap, so from 2027 it should find 2028.
const leap = nextRuns(parseCron('0 0 29 2 *'), new Date('2027-01-01T00:00:00Z'), 1, 0);
eq('leap Feb 29', iso(leap[0]), '2028-02-29T00:00Z');

// --- explain ---
eq('explain @daily', explain(parseCron('0 0 * * *')), 'Runs at 00:00.');
eq('explain every minute', explain(parseCron('* * * * *')), 'Runs every minute.');
ok('explain step mentions hour', explain(parseCron('30 9 * * MON')).includes('09:30'));

// --- exportFormats ---
const ex = exportFormats(parseCron('*/5 * * * *'), { command: 'node job.js', name: 'My Job' });
ok('export crontab', ex.crontab === '*/5 * * * * node job.js');
ok('export gha has cron', ex['github-actions'].includes("cron: '*/5 * * * *'"));
ok('export k8s schedule', ex['k8s-cronjob'].includes('schedule: "*/5 * * * *"'));
ok('export systemd OnCalendar', ex['systemd-timer'].includes('OnCalendar='));
ok('export name sanitized', ex['k8s-cronjob'].includes('name: my-job'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
