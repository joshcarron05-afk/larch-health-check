// Checks the repayment figures the prototype shows against the figures in
// Part 2 (Appendix F) and the agreed profile figures.
// Run: node scripts/check-calc.mjs   (exits with code 1 on any mismatch)
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../js/calc.js');
const { profiles } = require('../js/profiles.js');

const expected = {
  // Part 2 sample figures (Aoife)
  aoife: {
    today: 1156, variable: 1309, rise: 1444, refix: 1218,
    variableDiff: 153, riseDiff: 288, refixSaving: 91,
    pct: [32, 36, 40]
  },
  // Comfortable profile: EUR 919 rising to EUR 1,000, +EUR 81
  ciaran: {
    today: 919, variable: 1000, rise: 1081, refix: 946,
    variableDiff: 81, riseDiff: 162, refixSaving: 54,
    pct: [19, 21, 23]
  },
  // Struggling profile
  niamh: {
    today: 1146, variable: 1361, rise: 1516, refix: 1258,
    variableDiff: 215, riseDiff: 370, refixSaving: 103,
    pct: [37, 44, 49]
  }
};

let failures = 0;
function check(label, actual, want) {
  const ok = actual === want;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label.padEnd(34)} ${String(actual).padStart(8)}${ok ? '' : `  (expected ${want})`}`);
}

for (const [id, e] of Object.entries(expected)) {
  const p = profiles[id];
  const s = C.scenarios(p);
  console.log(`\n${p.first}: ${C.euro(p.balance)}, ${p.yearsLeft} years, fixed ${C.rate(p.fixedRate)}, take-home ${C.euro(p.takeHome)}`);
  check('today (fixed)', s.today.shown, e.today);
  check(`after fixed ends (${C.rate(s.variable.rate)})`, s.variable.shown, e.variable);
  check(`if rates rise 1 point (${C.rate(s.rise.rate)})`, s.rise.shown, e.rise);
  check(`re-fix 3 years (${C.rate(s.refix.rate)})`, s.refix.shown, e.refix);
  check('rise after fixed ends', s.variable.diff, e.variableDiff);
  check('rise if rates rise 1 point', s.rise.diff, e.riseDiff);
  check('re-fix saving vs variable', s.refix.saving, e.refixSaving);
  check('% take-home: today', s.today.pct, e.pct[0]);
  check('% take-home: variable', s.variable.pct, e.pct[1]);
  check('% take-home: rise', s.rise.pct, e.pct[2]);
  // Consistency rules: differences add up from the rounded figures
  check('diff = shown - shown (variable)', s.variable.diff, s.variable.shown - s.today.shown);
  check('saving = shown - shown (re-fix)', s.refix.saving, s.variable.shown - s.refix.shown);
  console.log(`      term +${p.extendYears} years on variable: ${C.euro(s.extend.shown)} (saves ${C.euro(s.extend.saving)}/month, about ${C.euro(s.extend.extraInterest)} more interest overall)`);
}

// v2: simulated other-bank facts (D-40). These are worked out in code from the
// sample data; the wording is chosen from them, never generated.
console.log('\nOther accounts (simulation, Alder Bank)');
check('monthsRising [1,2,3,2,3,4]', C.monthsRising([1, 2, 3, 2, 3, 4]), 2);
check('monthsRising [] ', C.monthsRising([]), 0);
const obExpected = {
  aoife:  { salaryIn: 3600, salaryMatches: true,  cardMonthsRising: 1, cardRisingConcern: false },
  ciaran: { salaryIn: null, salaryMatches: false, cardMonthsRising: 0, cardRisingConcern: false },
  niamh:  { salaryIn: null, salaryMatches: false, cardMonthsRising: 4, cardRisingConcern: true, cardFrom: 640, cardTo: 1840 }
};
for (const [id, e] of Object.entries(obExpected)) {
  const f = C.otherAccountFacts(profiles[id]);
  for (const [k, want] of Object.entries(e)) check(`${profiles[id].first}: ${k}`, f[k], want);
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
