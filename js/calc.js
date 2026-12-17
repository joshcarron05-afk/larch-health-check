/*
 * Larch Bank mortgage health check: repayment calculations.
 *
 * Every figure in the prototype comes from this file, using the standard
 * annuity (repayment mortgage) formula. No figure is produced by AI.
 *
 *   M = P * r / (1 - (1 + r)^-n)
 *   P = balance, r = annual rate / 12, n = months left
 *
 * Rounding rule (BUILD_LOG D-12): repayments are rounded to the nearest euro
 * for display, and every difference shown on screen (rises, savings) is
 * worked out from those rounded figures, so the numbers on screen add up.
 *
 * Works in the browser (window.LarchCalc) and in Node (module.exports),
 * so scripts/check-calc.mjs tests exactly the code the app runs.
 */
(function (root) {
  'use strict';

  function monthlyRepayment(balance, annualRatePct, years) {
    var n = Math.round(years * 12);
    var r = annualRatePct / 100 / 12;
    if (r === 0) return balance / n;
    return (balance * r) / (1 - Math.pow(1 + r, -n));
  }

  // Avoid floating-point noise such as 4.15 + 1 = 5.1500000000000004
  function addRate(a, b) {
    return Math.round((a + b) * 10000) / 10000;
  }

  function scenario(profile, ratePct, years) {
    var exact = monthlyRepayment(profile.balance, ratePct, years);
    var shown = Math.round(exact);
    return {
      rate: ratePct,
      years: years,
      exact: exact,
      shown: shown,
      // share of take-home pay, from the exact repayment
      pct: Math.round((exact / profile.takeHome) * 100)
    };
  }

  /*
   * All scenarios for one profile:
   *  today    - current fixed rate
   *  variable - after the fixed rate ends, on the bank's variable rate
   *  rise     - variable rate plus an illustrative 1 percentage point
   *  refix    - a new fixed rate (e.g. 3 years at 3.45%)
   *  extend   - variable rate, term extended by profile.extendYears
   */
  function scenarios(profile) {
    var s = {
      today: scenario(profile, profile.fixedRate, profile.yearsLeft),
      variable: scenario(profile, profile.variableRate, profile.yearsLeft),
      rise: scenario(profile, addRate(profile.variableRate, 1), profile.yearsLeft),
      refix: scenario(profile, profile.refixRate, profile.yearsLeft),
      extend: scenario(profile, profile.variableRate, profile.yearsLeft + profile.extendYears)
    };
    // Differences from the rounded figures shown on screen
    s.variable.diff = s.variable.shown - s.today.shown;
    s.rise.diff = s.rise.shown - s.today.shown;
    s.refix.saving = s.variable.shown - s.refix.shown;
    s.extend.saving = s.variable.shown - s.extend.shown;
    // Extra interest over the life of the loan from extending the term,
    // on the variable rate, rounded to the nearest EUR 100 ("about")
    var totalExtended = s.extend.exact * s.extend.years * 12;
    var totalCurrent = s.variable.exact * s.variable.years * 12;
    s.extend.extraInterest = Math.round((totalExtended - totalCurrent) / 100) * 100;
    return s;
  }

  // EUR formatting without relying on browser locale support
  function euro(n, decimals) {
    var d = decimals || 0;
    var fixed = Math.abs(n).toFixed(d);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + '€' + parts.join('.');
  }

  function rate(pct) {
    return pct.toFixed(2) + '%';
  }

  /*
   * Open-banking simulation (D-40): facts from a profile's sample accounts at
   * another bank. Plain arithmetic on the sample data; no AI.
   */
  // Number of consecutive month-on-month rises at the end of a series
  function monthsRising(series) {
    var n = 0;
    for (var i = series.length - 1; i > 0; i--) {
      if (series[i] > series[i - 1]) n++; else break;
    }
    return n;
  }

  function otherAccountFacts(profile) {
    var ob = profile.otherBank || { salaryIn: null, cardBalances: [] };
    var salary = ob.salaryIn ? ob.salaryIn[ob.salaryIn.length - 1] : null;
    var cards = ob.cardBalances || [];
    var rising = monthsRising(cards);
    return {
      salaryIn: salary,
      // salary paid in at the other bank is within 2% of the take-home pay used
      salaryMatches: salary !== null && Math.abs(salary - profile.takeHome) <= profile.takeHome * 0.02,
      cardMonthsRising: rising,
      cardRisingConcern: rising >= 3,
      cardFrom: cards.length ? cards[cards.length - 1 - rising] : null,
      cardTo: cards.length ? cards[cards.length - 1] : null
    };
  }

  var api = {
    monthsRising: monthsRising,
    otherAccountFacts: otherAccountFacts,
    monthlyRepayment: monthlyRepayment,
    scenarios: scenarios,
    addRate: addRate,
    euro: euro,
    rate: rate
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LarchCalc = api;
})(this);
