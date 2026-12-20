// Workout log: connects the app on your phone to this Google Sheet.
// Paste this whole file into Extensions > Apps Script, then Deploy > New deployment > Web app.
// The app only talks to this script with the secret below, so keep the web app URL to yourself.

// The line below limits this script to this one spreadsheet, nothing else in your Google account.
/**
 * @OnlyCurrentDoc
 */

const SECRET = '__SECRET__';
const SCRIPT_VERSION = 2; // 2: cardio duration and intensity columns

const TABS = {
  'Log': ['ID', 'Date', 'Time', 'Activity', 'Exercise', 'Set', 'Reps', 'Weight (kg)',
          'Equipment', 'Springs', 'Box', 'Hand weights (kg)', 'Ankle weights (kg)',
          'Side', 'Form score', 'Hold (s)', 'Props', 'Note', 'Duration (min)', 'Intensity (1-5)'],
  'Check-ins': ['ID', 'Date', 'Sessions', 'Soreness (0-3)', 'Where', 'Pain', 'Note'],
  'Exercises': ['Activity', 'Exercise'],
};

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return reply({ ok: false, error: 'bad request' }); }
  if (body.secret !== SECRET) return reply({ ok: false, error: 'wrong secret' });
  if (body.action === 'ping') { setupTabs(); return reply({ ok: true, version: SCRIPT_VERSION }); }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    setupTabs();
    const done = [];
    for (const op of body.ops || []) {
      if (op.action === 'append') appendRow(op.tab, op.row);
      else if (op.action === 'delete') deleteRow(op.tab, op.id);
      done.push(op.opId);
    }
    return reply({ ok: true, done: done, version: SCRIPT_VERSION });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  if ((e.parameter || {}).secret !== SECRET) return reply({ ok: false, error: 'wrong secret' });
  setupTabs();
  const out = {};
  for (const name of ['Log', 'Check-ins']) {
    const values = sheet(name).getDataRange().getValues();
    const head = values.shift();
    out[name] = values.filter((r) => r[0] !== '').map((r) => {
      const o = {};
      head.forEach((h, i) => { o[h] = r[i] instanceof Date ? Utilities.formatDate(r[i], 'UTC', 'yyyy-MM-dd') : r[i]; });
      return o;
    });
  }
  return reply({ ok: true, data: out, version: SCRIPT_VERSION });
}

function appendRow(tab, row) {
  const sh = sheet(tab);
  const head = TABS[tab];
  if (findRow(sh, row['ID']) > 0) return; // already saved, e.g. a retry
  sh.appendRow(head.map((h) => (row[h] === undefined || row[h] === null ? '' : row[h])));
  if (tab === 'Log' && row['Exercise']) {
    const ex = sheet('Exercises');
    const known = ex.getDataRange().getValues().some((r) => r[0] === row['Activity'] && r[1] === row['Exercise']);
    if (!known) ex.appendRow([row['Activity'], row['Exercise']]);
  }
}

function deleteRow(tab, id) {
  const sh = sheet(tab);
  const r = findRow(sh, id);
  if (r > 0) sh.deleteRow(r);
}

function findRow(sh, id) {
  if (!id) return -1;
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function sheet(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function setupTabs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  for (const name of Object.keys(TABS)) {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
      sh.setFrozenRows(1);
      sh.getRange('A:A').setNumberFormat('@');
      if (name !== 'Exercises') sh.getRange('B:B').setNumberFormat('@');
      if (name === 'Log') sh.getRange('C:C').setNumberFormat('@');
    } else if (sh.getLastColumn() < TABS[name].length) {
      // A newer version added columns: add their headings.
      const have = sh.getLastColumn();
      sh.getRange(1, have + 1, 1, TABS[name].length - have).setValues([TABS[name].slice(have)]).setFontWeight('bold');
    }
  }
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
