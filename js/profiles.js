/*
 * Fictional test profiles. No real personal or financial data.
 * Larch Bank and every person here are invented for the prototype.
 *
 * Bank rates are shared by all profiles: variable 4.15%, 3-year fixed 3.45%.
 * All fixed rates end on 31 January 2027; the demo date is 31 October 2026,
 * three months before (BUILD_LOG D-03, E13).
 */
(function (root) {
  'use strict';

  // The fictional second bank used by the open-banking simulation (D-40)
  var OTHER_BANK = { name: 'Alder Bank', accessDays: 180 };

  var BANK = {
    variableRate: 4.15,
    refixRate: 3.45,
    refixYears: 3,
    extendYears: 5
  };

  function make(p) {
    var out = {};
    Object.keys(BANK).forEach(function (k) { out[k] = BANK[k]; });
    Object.keys(p).forEach(function (k) { out[k] = p[k]; });
    return out;
  }

  var profiles = {
    aoife: make({
      id: 'aoife',
      first: 'Aoife',
      surnameInitial: 'M',
      initials: 'AM',
      demoLabel: 'Aoife',
      demoBlurb: 'The default from the concept screens. Repayment rises by about {variableDiff}.',
      monthSpend: 1486.2,
      balance: 238400,
      yearsLeft: 24,
      fixedRate: 2.95,
      fixedEnd: '2027-01-31',
      takeHome: 3600,
      salaryTrend: 'Steady',
      spendingLine: 'Your energy spend is up 18% on last year. Set a budget in Insights to free up room before February.',
      spendingReason: 'Shown because your energy spend is up 18% on last year.',
      // Simulated accounts at fictional Alder Bank (D-40): salary paid in each month,
      // and the credit card balance at each month end, oldest first
      otherBank: { salaryIn: [3600, 3600, 3600, 3600, 3600], cardBalances: [410, 380, 395, 360, 372] },
      sampleAnswers: { income: 'down', costs: ['energy'], comfort: 'tight' }
    }),
    ciaran: make({
      id: 'ciaran',
      first: 'Ciarán',
      surnameInitial: 'B',
      initials: 'CB',
      demoLabel: 'Ciarán',
      demoBlurb: 'Comfortable, with a smaller rise of about {variableDiff}.',
      monthSpend: 2104.55,
      balance: 152000,
      yearsLeft: 18,
      fixedRate: 3.1,
      fixedEnd: '2027-01-31',
      takeHome: 4800,
      salaryTrend: 'Steady',
      spendingLine: 'Your spending is about the same as last year. Insights can show where your money goes each month.',
      spendingReason: 'Shown last because your spending is about the same as last year.',
      otherBank: { salaryIn: null, cardBalances: [220, 180, 240, 210, 195] },
      sampleAnswers: { income: 'same', costs: ['none'], comfort: 'comfortable' }
    }),
    niamh: make({
      id: 'niamh',
      first: 'Niamh',
      surnameInitial: 'K',
      initials: 'NK',
      demoLabel: 'Niamh',
      demoBlurb: 'Under pressure. Choosing “Struggling” on step 1 opens the call-back and MABS route.',
      monthSpend: 1392.8,
      balance: 265000,
      yearsLeft: 27,
      fixedRate: 2.65,
      fixedEnd: '2027-01-31',
      takeHome: 3100,
      salaryTrend: 'Lower in October',
      spendingLine: 'Your childcare spend is up 22% on last year. Set a budget in Insights to free up room before February.',
      spendingReason: 'Shown because your childcare spend is up 22% on last year.',
      otherBank: { salaryIn: null, cardBalances: [640, 910, 1180, 1520, 1840] },
      sampleAnswers: { income: 'down', costs: ['energy', 'childcare'], comfort: 'struggling' }
    })
  };

  var api = { profiles: profiles, order: ['aoife', 'ciaran', 'niamh'], BANK: BANK, OTHER_BANK: OTHER_BANK };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LarchProfiles = api;
})(this);
