// UI and explanation strings for the cron explainer. Engine logic is unchanged.
import { parseCron, explain } from './cron-engine.js';

const RANGES = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12 },
  { min: 0, max: 6 }
];

const STRINGS = {
  en: {
    presets: [
      ['Every 5 min', '*/5 * * * *'],
      ['Hourly', '@hourly'],
      ['Daily 9am', '0 9 * * *'],
      ['Weekdays 6pm', '0 18 * * 1-5'],
      ['Mondays', '0 0 * * MON'],
      ['1st of month', '0 0 1 * *']
    ],
    copy: 'Copy',
    copied: 'Copied ✓',
    copyFailed: 'Copy failed',
    never: 'No runs within the next 8 years — expression may never fire.',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
    dows: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    relMin: (n) => `in ${n} min`,
    relHour: (n) => `in ${n} h`,
    relDay: (n) => `in ${n} d`,
    everyMinute: 'every minute',
    atTime: (h, m) => `at ${h}:${m}`,
    atMinuteEveryHour: (m) => `at minute ${m} of every hour`,
    everyMinuteDuring: (hours) => `every minute during hour ${hours}`,
    atMinutesOfHours: (mins, hours) => `at minutes [${mins}] of hours [${hours}]`,
    onDom: (d) => ` on day-of-month ${d}`,
    inMonth: (m) => ` in ${m}`,
    onDow: (d) => ` on ${d}`,
    runs: (body) => `Runs ${body}.`
  },
  ja: {
    presets: [
      ['5分ごと', '*/5 * * * *'],
      ['毎時', '@hourly'],
      ['毎日9時', '0 9 * * *'],
      ['平日18時', '0 18 * * 1-5'],
      ['毎週月曜', '0 0 * * MON'],
      ['毎月1日', '0 0 1 * *']
    ],
    copy: 'コピー',
    copied: 'コピーしました',
    copyFailed: 'コピーできませんでした',
    never: '今後8年以内に実行されません。この式は発火しない可能性があります。',
    days: ['日', '月', '火', '水', '木', '金', '土'],
    months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    dows: ['日曜', '月曜', '火曜', '水曜', '木曜', '金曜', '土曜'],
    relMin: (n) => `あと${n}分`,
    relHour: (n) => `あと${n}時間`,
    relDay: (n) => `あと${n}日`,
    everyMinute: '毎分',
    atTime: (h, m) => `${h}:${m}`,
    atMinuteEveryHour: (m) => `毎時${m}分`,
    everyMinuteDuring: (hours) => `${hours}時の毎分`,
    atMinutesOfHours: (mins, hours) => `${hours}時の${mins}分`,
    onDom: (d) => `、月${d}日`,
    inMonth: (m) => `、${m}`,
    onDow: (d) => `、${d}`,
    runs: (body) => `${body}に実行されます。`
  },
  de: {
    presets: [
      ['Alle 5 Min.', '*/5 * * * *'],
      ['Stündlich', '@hourly'],
      ['Täglich 9 Uhr', '0 9 * * *'],
      ['Wochentags 18 Uhr', '0 18 * * 1-5'],
      ['Montage', '0 0 * * MON'],
      ['Am 1. des Monats', '0 0 1 * *']
    ],
    copy: 'Kopieren',
    copied: 'Kopiert ✓',
    copyFailed: 'Kopieren fehlgeschlagen',
    never: 'Keine Läufe in den nächsten 8 Jahren — der Ausdruck wird möglicherweise nie ausgelöst.',
    days: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    months: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
    dows: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
    relMin: (n) => `in ${n} Min.`,
    relHour: (n) => `in ${n} Std.`,
    relDay: (n) => `in ${n} T.`,
    everyMinute: 'jede Minute',
    atTime: (h, m) => `um ${h}:${m}`,
    atMinuteEveryHour: (m) => `zur Minute ${m} jeder Stunde`,
    everyMinuteDuring: (hours) => `jede Minute in Stunde ${hours}`,
    atMinutesOfHours: (mins, hours) => `zu den Minuten [${mins}] in den Stunden [${hours}]`,
    onDom: (d) => ` am Monatstag ${d}`,
    inMonth: (m) => ` im ${m}`,
    onDow: (d) => ` am ${d}`,
    runs: (body) => `Läuft ${body}.`
  }
};

export function getLang() {
  const raw = (typeof document !== 'undefined' && document.documentElement.lang) || 'en';
  const lang = String(raw).slice(0, 2).toLowerCase();
  return STRINGS[lang] ? lang : 'en';
}

export function ui(lang = getLang()) {
  return STRINGS[STRINGS[lang] ? lang : 'en'];
}

export function explainLocalized(parsed, lang = getLang()) {
  const s = ui(lang);
  const isEvery = (arr, field) => arr.length === field.max - field.min + 1;
  const [mins, hours, doms, months, dows] = parsed.fields.map((set) => [...set].sort((a, b) => a - b));
  const pad = (n) => String(n).padStart(2, '0');

  let partMinHour;
  if (isEvery(mins, RANGES[0]) && isEvery(hours, RANGES[1])) partMinHour = s.everyMinute;
  else if (mins.length === 1 && hours.length === 1) partMinHour = s.atTime(pad(hours[0]), pad(mins[0]));
  else if (isEvery(hours, RANGES[1]) && mins.length === 1) partMinHour = s.atMinuteEveryHour(mins[0]);
  else if (isEvery(mins, RANGES[0]) && hours.length <= 3) partMinHour = s.everyMinuteDuring(hours.join(', '));
  else partMinHour = s.atMinutesOfHours(mins.join(', '), hours.join(', '));

  const partDom = isEvery(doms, RANGES[2]) ? '' : s.onDom(doms.join(', '));
  const partMonth = isEvery(months, RANGES[3]) ? '' : s.inMonth(months.map((m) => s.months[m - 1]).join(', '));
  const partDow = isEvery(dows, RANGES[4]) ? '' : s.onDow(dows.map((d) => s.dows[d]).join(', '));
  return s.runs(`${partMinHour}${partDom}${partMonth}${partDow}`).replace(/\s+/g, ' ');
}

export function relTimeLocalized(ms, lang = getLang()) {
  const s = ui(lang);
  const min = Math.round(ms / 60000);
  if (min < 60) return s.relMin(min);
  const h = Math.round(min / 60);
  if (h < 48) return s.relHour(h);
  return s.relDay(Math.round(h / 24));
}

// Used by tests to confirm English still matches the engine.
export function explainEnglishMatchesEngine(expr) {
  const parsed = parseCron(expr);
  return explain(parsed) === explainLocalized(parsed, 'en');
}
