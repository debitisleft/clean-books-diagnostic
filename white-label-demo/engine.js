/*
 * Clean Books Diagnostic — scoring engine
 * No dependencies. Works in the browser and Node.
 * This is a planning tool, not an audit, tax opinion, or assurance service.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CleanBooks = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var QUESTIONS = [
    {
      id: 'reconciliation',
      category: 'Books',
      weight: 5,
      prompt: 'How often are bank and credit-card accounts reconciled?',
      help: 'Reconciling means matching the ledger to the bank statement, not just glancing at the balance.',
      options: [
        { label: 'Monthly, every account', value: 3 },
        { label: 'Quarterly, or when someone remembers', value: 2 },
        { label: 'Once a year at tax time', value: 1 },
        { label: 'Never, or not sure', value: 0 }
      ],
      action: 'Book a catch-up reconciliation: match every bank and card account to the ledger, then lock the prior period.'
    },
    {
      id: 'backlog',
      category: 'Books',
      weight: 5,
      prompt: 'How far behind is the bookkeeping?',
      help: 'Use the oldest month that still needs work.',
      options: [
        { label: 'Current within 30 days', value: 3 },
        { label: 'One to three months behind', value: 2 },
        { label: 'Three to twelve months behind', value: 1 },
        { label: 'More than a year behind', value: 0 }
      ],
      action: 'Clear the backlog in dated batches, starting with the oldest open bank month; do not post current activity on top of unreconciled history.'
    },
    {
      id: 'personalBusiness',
      category: 'Controls',
      weight: 5,
      prompt: 'How separate are business and personal money?',
      help: 'Commingling is the most common source of cleanup work and tax risk.',
      options: [
        { label: 'Separate business accounts for everything', value: 3 },
        { label: 'Mostly separate, occasional personal charge', value: 2 },
        { label: 'Mixed often', value: 1 },
        { label: 'Same account for both', value: 0 }
      ],
      action: 'Open a dedicated business checking account and route all business income and expenses through it; document owner draws and contributions.'
    },
    {
      id: 'chartOfAccounts',
      category: 'Books',
      weight: 3,
      prompt: 'How would you describe the chart of accounts?',
      help: 'A clean chart maps to the tax return and management reports without mystery accounts.',
      options: [
        { label: 'Reviewed and clean', value: 3 },
        { label: 'Mostly usable, some clutter', value: 2 },
        { label: 'Messy or duplicated accounts', value: 1 },
        { label: "Don't know what it is", value: 0 }
      ],
      action: 'Rebuild the chart of accounts around tax and reporting lines; archive unused accounts and standardize naming.'
    },
    {
      id: 'receipts',
      category: 'Documentation',
      weight: 3,
      prompt: 'How are receipts and supporting documents captured?',
      help: 'Supporting documents are what make deductions defensible.',
      options: [
        { label: 'Same day, one system', value: 3 },
        { label: 'Weekly batch', value: 2 },
        { label: 'Shoebox or camera roll', value: 1 },
        { label: 'Barely captured', value: 0 }
      ],
      action: 'Adopt same-day receipt capture with a single inbox; link each receipt to its transaction.'
    },
    {
      id: 'software',
      category: 'Systems',
      weight: 3,
      prompt: 'What runs the books?',
      help: 'This is about whether the system produces reliable, exportable records.',
      options: [
        { label: 'Current cloud ledger with bank feeds', value: 3 },
        { label: 'Desktop software, updated manually', value: 2 },
        { label: 'Spreadsheets', value: 1 },
        { label: 'Nothing consistent', value: 0 }
      ],
      action: 'Move to a current cloud ledger with bank feeds and a documented monthly close checklist.'
    },
    {
      id: 'salesTax',
      category: 'Compliance',
      weight: 4,
      prompt: 'How is sales tax handled?',
      help: 'Choose Not applicable only if you have confirmed there are no applicable sales tax obligations. Choose Not sure if you are unsure whether sales tax applies or whether filings are current.',
      options: [
        { label: 'Automated and filed on time', value: 3 },
        { label: 'Manual but current', value: 2 },
        { label: 'Late or catching up', value: 1 },
        { label: 'Not sure whether sales tax applies or filings are current', value: 'unknown' },
        { label: 'Not applicable — no applicable sales tax obligations', value: 'not-applicable' }
      ],
      action: 'Review registration, taxability and the filing calendar; fix unfiled periods before the next due date.',
      naNote: 'Sales tax',
      unknownFlag: 'Sales tax obligations or filing status are uncertain.',
      unknownAction: 'Confirm with your advisor whether sales tax registration or filings are required and, if so, whether they are current.'
    },
    {
      id: 'payroll',
      category: 'Compliance',
      weight: 3,
      prompt: 'How is payroll handled?',
      help: 'Choose Not applicable only if you have confirmed there are no applicable payroll obligations. Choose Not sure if applicability or filing status is unclear. Consider owner pay and worker classification.',
      options: [
        { label: 'Payroll service handles filings', value: 3 },
        { label: 'Software with some manual checks', value: 2 },
        { label: 'Manual calculations', value: 1 },
        { label: 'Not sure whether payroll applies or filings are current', value: 'unknown' },
        { label: 'Not applicable — no applicable payroll obligations', value: 'not-applicable' }
      ],
      action: 'Confirm worker classification and payroll filings; use a payroll service or a documented calculation worksheet.',
      naNote: 'Payroll',
      unknownFlag: 'Payroll obligations or filing status are uncertain.',
      unknownAction: 'Confirm with your advisor whether payroll applies, including any questions about worker classification and owner pay. If it applies, check whether filings are current.'
    },
    {
      id: 'receivables',
      category: 'Cash flow',
      weight: 3,
      prompt: 'How are unpaid customer invoices tracked?',
      help: 'If you collect payment up front, answer based on how you track what is still owed.',
      options: [
        { label: 'Invoice register with aging', value: 3 },
        { label: 'Simple list, reviewed sometimes', value: 2 },
        { label: 'In my head or my inbox', value: 1 },
        { label: 'Not tracked', value: 0 }
      ],
      action: 'Create an invoice register with due dates and aging; follow up on anything over 30 days.'
    },
    {
      id: 'payables',
      category: 'Cash flow',
      weight: 3,
      prompt: 'How are bills and due dates tracked?',
      help: 'Late fees and missed discounts are avoidable cash leaks.',
      options: [
        { label: 'Recorded when received, one calendar', value: 3 },
        { label: 'Mostly tracked', value: 2 },
        { label: 'Reactive, paid when noticed', value: 1 },
        { label: 'Not tracked', value: 0 }
      ],
      action: 'Record bills when received and track due dates in one schedule; stop paying from memory.'
    },
    {
      id: 'retention',
      category: 'Documentation',
      weight: 3,
      prompt: 'How organized are past records and backups?',
      help: 'Think about whether a lender, buyer, or auditor could review the last two years.',
      options: [
        { label: 'Organized by year, backed up', value: 3 },
        { label: 'Mostly findable', value: 2 },
        { label: 'Scattered across email and drives', value: 1 },
        { label: 'Effectively nonexistent', value: 0 }
      ],
      action: 'Set a document retention folder structure and a monthly export/backup routine.'
    },
    {
      id: 'handoff',
      category: 'Documentation',
      weight: 2,
      prompt: 'If a new bookkeeper started Monday, what would they receive?',
      help: 'A clean handoff is a strong signal that the books are maintainable.',
      options: [
        { label: 'A complete packet and a walkthrough', value: 3 },
        { label: 'Access plus some notes', value: 2 },
        { label: 'Access only', value: 1 },
        { label: 'Nothing usable', value: 0 }
      ],
      action: 'Assemble a prior-year handoff packet: trial balance, general ledger, fixed-asset list, loan statements, and open items.'
    }
  ];

  var REVENUE_BANDS = [
    { id: 'under-100k', label: 'Under $100k', baseHours: 8 },
    { id: '100k-500k', label: '$100k–$500k', baseHours: 16 },
    { id: '500k-2m', label: '$500k–$2m', baseHours: 32 },
    { id: 'over-2m', label: 'Over $2m', baseHours: 52 },
    { id: 'prefer-not', label: 'Prefer not to say', baseHours: 20 }
  ];

  var TIERS = [
    {
      key: 'clean',
      min: 80,
      label: 'Clean',
      summary: 'The books look maintainable. Focus on keeping the monthly rhythm and using the numbers to make decisions.'
    },
    {
      key: 'watchlist',
      min: 60,
      label: 'Watchlist',
      summary: 'The core is workable, but a few gaps will turn into cleanup work if they are left alone.'
    },
    {
      key: 'at-risk',
      min: 40,
      label: 'At risk',
      summary: 'Material gaps exist. A focused cleanup now is cheaper than reconstructing records later.'
    },
    {
      key: 'critical',
      min: 0,
      label: 'Critical',
      summary: 'The records are not yet reliable enough for tax, lending, or management decisions. Start with controls and catch-up work.'
    }
  ];

  function tierFor(score) {
    for (var i = 0; i < TIERS.length; i++) {
      if (score >= TIERS[i].min) return TIERS[i];
    }
    return TIERS[TIERS.length - 1];
  }

  function getQuestion(id) {
    for (var i = 0; i < QUESTIONS.length; i++) {
      if (QUESTIONS[i].id === id) return QUESTIONS[i];
    }
    return null;
  }

  function isValidAnswer(q, v) {
    if (typeof v === 'number') {
      return isFinite(v) && v >= 0 && v <= 3;
    }
    if (typeof v === 'string') {
      if (v !== 'unknown' && v !== 'not-applicable') return false;
      for (var i = 0; i < q.options.length; i++) {
        if (q.options[i].value === v) return true;
      }
    }
    return false;
  }

  function validate(answers) {
    if (!answers || typeof answers !== 'object') {
      throw new Error('Answers are required.');
    }
    for (var i = 0; i < QUESTIONS.length; i++) {
      var q = QUESTIONS[i];
      var v = answers[q.id];
      if (!isValidAnswer(q, v)) {
        throw new Error('Missing or invalid answer for "' + q.id + '".');
      }
    }
    if (REVENUE_BANDS.map(function (b) { return b.id; }).indexOf(answers.revenueBand) === -1) {
      throw new Error('Missing or invalid revenue band.');
    }
  }

  function scoreAnswers(answers) {
    validate(answers);

    var totalWeight = 0;
    var earned = 0;
    var categories = {};
    var gaps = [];
    var scopeNotes = [];

    QUESTIONS.forEach(function (q) {
      var rawValue = answers[q.id];
      if (rawValue === 'not-applicable') {
        scopeNotes.push(q.naNote);
        return;
      }
      var value = rawValue === 'unknown' ? 0 : rawValue;
      totalWeight += q.weight;
      earned += q.weight * (value / 3);

      if (!categories[q.category]) {
        categories[q.category] = { weight: 0, earned: 0 };
      }
      categories[q.category].weight += q.weight;
      categories[q.category].earned += q.weight * (value / 3);

      if (value < 3) {
        gaps.push({
          id: q.id,
          category: q.category,
          gap: q.weight * (1 - value / 3),
          action: rawValue === 'unknown' ? q.unknownAction : q.action
        });
      }
    });

    var score = Math.round((earned / totalWeight) * 100);
    var tier = tierFor(score);
    var band = REVENUE_BANDS.filter(function (b) { return b.id === answers.revenueBand; })[0];
    var factor = 0.45 + (1 - score / 100) * 1.6;
    var mid = Math.max(2, Math.round(band.baseHours * factor));
    var hours = {
      low: Math.max(2, Math.round(mid * 0.75)),
      high: Math.max(3, Math.round(mid * 1.3)),
      mid: mid,
      basis: band.label
    };

    gaps.sort(function (a, b) { return b.gap - a.gap; });

    var flags = [];
    if (answers.personalBusiness === 0) {
      flags.push('Business and personal funds are mixed — the highest-risk issue in the assessment.');
    }
    if (answers.reconciliation === 0) {
      flags.push('No bank reconciliation — balances and tax figures cannot be relied on.');
    }
    if (answers.backlog === 0) {
      flags.push('Backlog over 12 months — cleanup effort and prior-period risk are material.');
    }
    if (answers.salesTax === 0) {
      flags.push('Sales-tax position unclear or late — possible registration and penalty exposure.');
    }
    if (answers.salesTax === 'unknown') {
      flags.push(getQuestion('salesTax').unknownFlag);
    }
    if (answers.retention === 0) {
      flags.push('No usable record retention — audit, lender, or buyer requests will be difficult.');
    }
    if (answers.payroll === 'unknown') {
      flags.push(getQuestion('payroll').unknownFlag);
    }

    var categoryScores = Object.keys(categories).map(function (name) {
      return {
        name: name,
        score: Math.round((categories[name].earned / categories[name].weight) * 100)
      };
    }).sort(function (a, b) { return a.score - b.score; });

    return {
      score: score,
      tier: tier,
      hours: hours,
      flags: flags,
      priorities: gaps.slice(0, 4),
      categories: categoryScores,
      scopeNotes: scopeNotes,
      revenueBand: band.label,
      answeredAt: new Date().toISOString()
    };
  }

  function summaryText(result, preparedFor) {
    var lines = [];
    lines.push('Clean Books Diagnostic');
    if (preparedFor) lines.push('Prepared for: ' + preparedFor);
    lines.push('Score: ' + result.score + '/100 — ' + result.tier.label);
    lines.push('Estimated cleanup: ' + result.hours.low + '–' + result.hours.high + ' hours (' + result.hours.basis + ' revenue band)');
    var scopeNotes = Array.isArray(result.scopeNotes) ? result.scopeNotes : [];
    if (scopeNotes.length) {
      lines.push('');
      lines.push('Self-reported as not applicable; excluded from scoring:');
      scopeNotes.forEach(function (n) { lines.push('- ' + n); });
    }
    if (result.flags.length) {
      lines.push('');
      lines.push('Priority risks:');
      result.flags.forEach(function (f) { lines.push('- ' + f); });
    }
    if (result.priorities.length) {
      lines.push('');
      lines.push('First actions:');
      result.priorities.forEach(function (p, i) { lines.push((i + 1) + '. ' + p.action); });
    }
    lines.push('');
    lines.push('Planning estimate only. Not an audit, tax, or legal opinion.');
    return lines.join('\n');
  }

  return {
    QUESTIONS: QUESTIONS,
    REVENUE_BANDS: REVENUE_BANDS,
    TIERS: TIERS,
    scoreAnswers: scoreAnswers,
    summaryText: summaryText,
    tierFor: tierFor,
    getQuestion: getQuestion
  };
});
