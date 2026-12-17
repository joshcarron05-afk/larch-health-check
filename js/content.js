/*
 * Words that respond to the customer: the personalised line on the outlook
 * screen and the prepared "Ask about this outlook" answers.
 *
 * No AI runs here. These are fixed templates filled in with the customer's
 * figures from calc.js (BUILD_LOG D-17, D-18; cluster D, E7).
 */
(function (root) {
  'use strict';

  var C = (typeof module !== 'undefined' && module.exports) ? require('./calc.js') : root.LarchCalc;
  var euro = C.euro;
  var rate = C.rate;

  var COST_NAMES = {
    energy: 'energy bills',
    childcare: 'childcare costs',
    loans: 'other loan repayments'
  };

  function joinList(items) {
    if (items.length === 1) return items[0];
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  /*
   * ---------------------------------------------------------------
   * DRAFT WORDING: awaiting review before v1 (tone is a risk control, E16).
   * One sentence for each combination of the income and costs answers,
   * plus an optional second sentence when the customer says "a bit tight".
   * ---------------------------------------------------------------
   */
  var PERSONAL_LINES_STATUS = 'DRAFT';

  function personalLine(answers) {
    answers = answers || {};
    var costs = (answers.costs || [])
      .filter(function (c) { return c !== 'none'; })
      .map(function (c) { return COST_NAMES[c]; });
    var c = costs.length ? joinList(costs) : null;
    var line;

    switch (answers.income) {
      case 'down':
        line = c
          ? 'You said your income may go down and your ' + c + ' are rising. Acting before February gives you the most options.'
          : 'You said your income may go down. Acting before February gives you the most options.';
        break;
      case 'same':
        line = c
          ? 'You said your ' + c + ' are going up. It’s worth seeing how the new repayment fits alongside them before February.'
          : 'You don’t expect big changes to your income or other costs. Looking at your options before February means you choose your rate, rather than moving to the variable rate by default.';
        break;
      case 'up':
        line = c
          ? 'You said your income may go up, but your ' + c + ' are rising too. Comparing options before February means you can pick the one that fits.'
          : 'You said your income may go up. It’s still worth comparing options before February, while they’re all open to you.';
        break;
      default:
        line = 'Acting before February gives you the most options.';
    }

    if (answers.comfort === 'tight') {
      line += ' You also said things feel a bit tight. A call-back is there if you’d like to talk it through.';
    }
    return line;
  }

  /*
   * Prepared example answers for "Ask about this outlook".
   * Each answer uses the customer's own figures. Labelled in the UI as
   * example answers prepared in advance, not generated live.
   * "What happens if I can't pay?" points to the call-back and MABS and
   * promises no outcome (BUILD_LOG D-18).
   */
  function assistantAnswers(p, s) {
    return [
      {
        id: 'why',
        q: 'Why is my repayment going up?',
        a: [
          'Your fixed rate of ' + rate(p.fixedRate) + ' ends on 31 January. If you don’t choose a new rate, your mortgage moves to our variable rate, which is ' + rate(p.variableRate) + ' today.',
          'On your balance of ' + euro(p.balance) + ' with ' + p.yearsLeft + ' years left, that takes your monthly repayment from ' + euro(s.today.shown) + ' to about ' + euro(s.variable.shown) + ', a rise of ' + euro(s.variable.diff) + '. Your balance and term stay the same. Only the rate changes.'
        ]
      },
      {
        id: 'variable',
        q: 'What is a variable rate?',
        a: [
          'A variable rate can go up or down over time, so your repayment can change too. A fixed rate stays the same for a set period, so you know what you’ll pay.',
          'Our variable rate is ' + rate(p.variableRate) + ' today, which would make your repayment about ' + euro(s.variable.shown) + '. If it rose by 1 percentage point to ' + rate(s.rise.rate) + ', your repayment would be about ' + euro(s.rise.shown) + '. That rise is an illustration, not a forecast.'
        ]
      },
      {
        id: 'cantpay',
        q: 'What happens if I can’t pay?',
        a: [
          'If you think you might struggle, it usually helps to talk to someone early, before a payment is missed.',
          'You can ask us for a call-back at a time that suits you. That shares only your request and the time you choose, not this check.',
          'You can also talk to MABS, the Money Advice and Budgeting Service. It’s free, independent and confidential, and you don’t need to tell us you’ve contacted them.',
          'What’s possible depends on your circumstances, so this check can’t tell you what the outcome would be.'
        ],
        actions: ['callback', 'mabs']
      },
      {
        id: 'refix',
        q: 'How does re-fixing change this?',
        a: [
          'A ' + p.refixYears + '-year fixed rate of ' + rate(p.refixRate) + ' would make your repayment about ' + euro(s.refix.shown) + ' a month, compared with ' + euro(s.variable.shown) + ' on the variable rate. That’s about ' + euro(s.refix.saving) + ' less each month, and it wouldn’t change if rates rose.',
          'The trade-off: the rate is fixed for ' + p.refixYears + ' years, and a fee may apply if you switch or pay off the mortgage early during that time.'
        ]
      }
    ];
  }

  /*
   * ---------------------------------------------------------------
   * "Why you're seeing this" lines (BUILD_LOG D-32; E14, cluster C).
   * DRAFT WORDING: awaiting review before v1, like the personal lines.
   * Each line explains, from the profile and answers, why something is shown.
   * ---------------------------------------------------------------
   */
  var WHY_LINES_STATUS = 'DRAFT';

  function inviteReason(p) {
    return 'You’re seeing this because your fixed rate ends on 31 January.';
  }

  function optionReasons(p, s, answers) {
    answers = answers || {};
    var talk;
    if (answers.comfort === 'struggling') talk = 'Shown because you said repayments are a struggle at the moment.';
    else if (answers.comfort === 'tight') talk = 'Shown because you said repayments feel a bit tight.';
    else if (answers.income === 'down') talk = 'Shown because you said your income may go down.';
    else talk = 'Shown because a short-term arrangement is easier to agree early, if you ever need one.';
    return {
      refix: 'Shown first because it lowers your monthly repayment and keeps it the same for ' + p.refixYears + ' years, even if rates rise.',
      extend: 'Shown because it lowers your monthly repayment by about ' + euro(s.extend.saving) + ', though you’d pay more interest overall.',
      talk: talk,
      mabs: 'Shown to everyone, because it’s free, independent advice that doesn’t go through us.',
      spending: p.spendingReason
    };
  }

  /*
   * "My plan" templates (BUILD_LOG D-34; E17). Each step has a due date as a
   * number of days after the demo date (31 October), all before 31 January:
   * 15 = 15 Nov, 30 = 30 Nov, 45 = 15 Dec, 61 = 31 Dec, 76 = 15 Jan.
   * A step with auto: 'callback' counts as done once a call-back is requested.
   */
  var PLANS = {
    refix: {
      title: 'Fix your rate again',
      steps: [
        { id: 'compare', text: 'Compare fixed rates, including other lenders’', due: 45, link: 'ccpc' },
        { id: 'callback', text: 'Request a call-back to ask about a fixed rate', due: 61, auto: 'callback' },
        { id: 'decide', text: 'Decide and confirm your new rate', due: 76 }
      ]
    },
    extend: {
      title: 'Spread it over a longer term',
      steps: [
        { id: 'callback', text: 'Request a call-back to ask about a longer term', due: 30, auto: 'callback' },
        { id: 'budget', text: 'Check the extra interest against your budget', due: 45 },
        { id: 'agree', text: 'Agree any change before 31 January', due: 76 }
      ]
    },
    talk: {
      title: 'Talk to us early',
      steps: [
        { id: 'callback', text: 'Request a call-back at a time that suits you', due: 15, auto: 'callback' },
        { id: 'notes', text: 'Note your income and main costs before the call', due: 30 },
        { id: 'next', text: 'Agree next steps on the call', due: 45 }
      ]
    },
    mabs: {
      title: 'Get free, independent advice',
      steps: [
        { id: 'read', text: 'Read MABS’s mortgage arrears pages', due: 15, link: 'mabs' },
        { id: 'contact', text: 'Contact MABS to arrange a chat', due: 30 },
        { id: 'budget', text: 'Go through your budget with a MABS adviser', due: 61 }
      ]
    },
    spending: {
      title: 'Review your spending',
      steps: [
        { id: 'look', text: 'Look at your biggest costs in Insights', due: 15 },
        { id: 'budget', text: 'Set a monthly budget', due: 30 },
        { id: 'review', text: 'Check how the month went', due: 61 }
      ]
    }
  };

  /*
   * "Where this comes from" (BUILD_LOG D-33). Real Irish rules and services
   * behind the design. Larch Bank is fictional and not connected to them.
   * SOURCES_CHECKED: the date the links were last checked. Update it when you
   * re-check them.
   */
  var SOURCES_CHECKED = '2026-11-27';
  var SOURCES = {
    mabs: {
      org: 'MABS',
      title: 'Mortgage arrears help',
      url: 'https://www.mabs.ie/en/mortgage-arrears/',
      what: 'The Money Advice and Budgeting Service: free, confidential and independent money advice, including a dedicated mortgage arrears service.'
    },
    cbiArrears: {
      org: 'Central Bank of Ireland',
      title: 'Mortgages and financial difficulty',
      url: 'https://www.centralbank.ie/consumer-hub/mortgages-and-financial-difficulty',
      what: 'How lenders must treat borrowers in or facing mortgage arrears. These protections were the Code of Conduct on Mortgage Arrears until March 2026, when they moved into the Consumer Protection Code.'
    },
    cbiCode: {
      org: 'Central Bank of Ireland',
      title: 'Consumer Protection Code',
      url: 'https://www.centralbank.ie/regulation/consumer-protection/consumer-protection-code',
      what: 'The rules lenders follow with consumers, including the mortgage arrears and pre-arrears requirements.'
    },
    ccpc: {
      org: 'CCPC',
      title: 'Switching your mortgage',
      url: 'https://www.ccpc.ie/manage-your-money/buying-a-home/about-mortgages/switching-your-mortgage',
      what: 'The Competition and Consumer Protection Commission’s independent guide to switching your mortgage or rate, and the costs to check first.'
    }
  };
  var SOURCE_ORDER = ['mabs', 'cbiArrears', 'cbiCode', 'ccpc'];

  /*
   * ---------------------------------------------------------------
   * Open-banking simulation lines (BUILD_LOG D-40; F7, W3).
   * DRAFT WORDING: to be rewritten. The facts come from
   * calc.otherAccountFacts(); only the words live here.
   *   - credit card balance rising 3+ months in a row (Niamh): calm, points to options
   *   - salary paid in matches the take-home pay used (Aoife): no change
   *   - otherwise (Ciaran): nothing of concern
   * ---------------------------------------------------------------
   */
  var OTHER_ACCOUNT_LINES_STATUS = 'DRAFT';

  function otherAccountLine(bankName, f) {
    if (f.cardRisingConcern) {
      return { text: 'Your ' + bankName + ' credit card balance has gone up in each of the last ' + f.cardMonthsRising + ' months. That often happens when costs rise, and it\u2019s worth looking at now, while there\u2019s time. The options on the next screen may help.', toOptions: true };
    }
    if (f.salaryMatches) {
      return { text: 'Your salary is paid into your ' + bankName + ' account, and it matches the take-home pay we used. Your outlook doesn\u2019t change.' };
    }
    return { text: 'We didn\u2019t find anything in your ' + bankName + ' accounts that changes your outlook.' };
  }

  // Short version for the support team's view (screen 7), shown only if the customer shares
  function otherAccountStaffLine(bankName, f) {
    if (f.cardRisingConcern) return 'Credit card at ' + bankName + ': balance up in each of the last ' + f.cardMonthsRising + ' months.';
    if (f.salaryMatches) return 'Salary paid into ' + bankName + ' matches the income used.';
    return 'Nothing of note in the ' + bankName + ' accounts.';
  }

  var api = {
    otherAccountLine: otherAccountLine,
    otherAccountStaffLine: otherAccountStaffLine,
    OTHER_ACCOUNT_LINES_STATUS: OTHER_ACCOUNT_LINES_STATUS,
    personalLine: personalLine,
    PERSONAL_LINES_STATUS: PERSONAL_LINES_STATUS,
    assistantAnswers: assistantAnswers,
    COST_NAMES: COST_NAMES,
    inviteReason: inviteReason,
    optionReasons: optionReasons,
    WHY_LINES_STATUS: WHY_LINES_STATUS,
    PLANS: PLANS,
    SOURCES: SOURCES,
    SOURCE_ORDER: SOURCE_ORDER,
    SOURCES_CHECKED: SOURCES_CHECKED
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LarchContent = api;
})(this);
