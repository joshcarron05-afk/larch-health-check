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

  var api = {
    personalLine: personalLine,
    PERSONAL_LINES_STATUS: PERSONAL_LINES_STATUS,
    assistantAnswers: assistantAnswers,
    COST_NAMES: COST_NAMES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LarchContent = api;
})(this);
