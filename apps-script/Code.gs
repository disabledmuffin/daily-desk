/**
 * Daily Desk back end — runs in YOUR Google account as a Google Apps Script.
 *
 * What it does
 *  - Every hour (and when the app asks), reads Gmail, Google Calendar and
 *    Google Tasks, works out what needs you, and caches the result.
 *  - Stores Waiting items, inbox decisions and a log in a private Google Sheet
 *    called "Daily Desk data" in your Drive.
 *  - Makes changes only when the app asks AND you confirmed them in the app:
 *    adds calendar events, saves Gmail DRAFTS, adds/completes Google Tasks.
 *  - If you add a YNAB_TOKEN script property, reads your YNAB balances and
 *    spending for the Finances page. It only ever reads; it never changes YNAB.
 *  - It never sends email. There is no send code in this file.
 *
 * Security: the web app only answers requests that carry your private access
 * key (made by setup() and stored in Script Properties). Keep the connect link
 * to yourself; run rotateKey() to invalidate it at any time.
 *
 * Setup: see apps-script/README.md in the repo.
 */

var APP_URL = 'https://disabledmuffin.github.io/daily-desk/';
var DAYS_AHEAD = 31;
var INBOX_DAYS = 7;
var CACHE_MAX_AGE_MIN = 15;
var RECENT_DAYS = 14;
var FINANCE_START = '2027-01'; // finance charts begin here (after the YNAB Fresh Start)
var FINANCE_UPCOMING_DAYS = 14;

// ---------------------------------------------------------------------------
// Setup & maintenance (run these from the Apps Script editor)
// ---------------------------------------------------------------------------

/** Run once after deploying the web app. Creates the Sheet, key, hourly trigger and your connect link. */
function setup() {
  webAppUrl_(); // stops early with instructions if the /exec address isn't set
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KEY')) props.setProperty('KEY', newKey_());
  var ss = sheet_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'hourlySync') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('hourlySync').timeBased().everyHours(1).create();
  hourlySync();
  var link = connectLink_();
  var setupTab = tab_(ss, 'Setup', ['Daily Desk']);
  setupTab.getRange('A2:A5').setValues([
    ['Open this link once on each device (phone and computer) to connect the app:'],
    [link],
    ['Keep it private. To revoke it, run rotateKey() in the Apps Script editor and open the new link.'],
    ['Last setup: ' + new Date()],
  ]);
  Logger.log('Sheet: ' + ss.getUrl());
  Logger.log('Connect link (open on each device): ' + link);
}

/** Makes a new access key. Old connect links stop working. */
function rotateKey() {
  PropertiesService.getScriptProperties().setProperty('KEY', newKey_());
  sheet_().getSheetByName('Setup').getRange('A3').setValue(connectLink_());
  Logger.log('New connect link: ' + connectLink_());
}

/** Runs every hour from the trigger. */
function hourlySync() {
  buildSnapshot_(true);
}

// ---------------------------------------------------------------------------
// Web app
// ---------------------------------------------------------------------------

function doGet() {
  return ContentService.createTextOutput('Daily Desk is running. Open the app to use it.');
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || req.key !== key) return json_({ ok: false, error: 'Not authorised. Open your connect link again.' });
    switch (req.action) {
      case 'sync':
        return json_({ ok: true, data: buildSnapshot_(!!req.force) });
      case 'apply':
        applyOp_(req.op || {});
        return json_({ ok: true });
      case 'saveReceipt':
        return json_({ ok: true, data: saveReceipt_(String(req.messageId || '')) });
      case 'checkWaiting':
        return json_({ ok: true, data: checkWaiting_(req.id) });
      default:
        return json_({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

// ---------------------------------------------------------------------------
// Snapshot: everything the app shows
// ---------------------------------------------------------------------------

function buildSnapshot_(force) {
  var ss = sheet_();
  var cached = readCache_(ss);
  if (!force && cached && minutesSince_(cached.syncedAt) < CACHE_MAX_AGE_MIN) return withLocal_(ss, cached);

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return cached ? withLocal_(ss, cached) : null;
  try {
    var now = new Date();
    var cal = readCalendars_(now);
    var tasks = readTasks_(now);
    var snap = {
      syncedAt: now.toISOString(),
      calendars: cal.calendars,
      calendarColors: cal.colors,
      meetings: cal.meetings,
      awayDays: cal.awayDays,
      inbox: readInbox_(now),
      recent: readRecent_(),
      todoGroups: tasks.groups,
      todos: tasks.todos,
      finances: readFinances_(ss, now, cached && cached.finances),
    };
    writeCache_(ss, snap);
    return withLocal_(ss, snap);
  } finally {
    lock.releaseLock();
  }
}

/** Adds the Sheet-backed parts (always fresh) to a cached snapshot. */
function withLocal_(ss, snap) {
  var waiting = readWaiting_(ss);
  var inboxStatus = readInboxStatus_(ss);
  var today = isoDate_(new Date());
  // To-do groups, subgroups and subtasks live in the Sheet; Google Tasks stays flat.
  var groups = ensureGroups_(ss, snap.todoGroups || []);
  var todos = applyTodoMeta(snap.todos, readTodoMeta_(ss));
  var plan = buildPlan(todos.map(function (t) { return Object.assign({}, t, { group: groupLabel(groups, t.group) }); }), today);
  var dayAgo = Date.now() - 24 * 3600 * 1000;
  var weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  return Object.assign({}, snap, {
    receipts: readReceipts_(ss),
    groups: groups,
    todos: todos,
    waiting: waiting,
    inboxStatus: inboxStatus,
    plan: plan,
    review: {
      newMatters: snap.inbox.filter(function (m) { return new Date(m.receivedAt).getTime() > dayAgo && !inboxStatus[m.id]; }).length,
      resolved: waiting.filter(function (w) { return w.status === 'resolved' && w.resolvedAt && new Date(w.resolvedAt).getTime() > weekAgo; }).length,
      awaitingReply: waiting.filter(function (w) { return w.status === 'waiting'; }).length,
    },
  });
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

function readCalendars_(now) {
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()); // from Sunday, for the Calendar week
  var end = new Date(today.getTime() + DAYS_AHEAD * 24 * 3600 * 1000);
  var defaultId = CalendarApp.getDefaultCalendar().getId();
  var calendars = CalendarApp.getAllCalendars().filter(function (c) { return !c.isHidden(); });
  // Your main calendar first: the app adds approved events there.
  calendars.sort(function (a, b) { return (b.getId() === defaultId) - (a.getId() === defaultId); });
  var meetings = [];
  var allDay = [];
  var colors = {};
  calendars.forEach(function (c) {
    var name = c.getName();
    colors[name] = c.getColor();
    c.getEvents(start, end).forEach(function (ev) {
      var s = ev.isAllDayEvent() ? ev.getAllDayStartDate() : ev.getStartTime();
      var e = ev.isAllDayEvent() ? ev.getAllDayEndDate() : ev.getEndTime();
      var item = {
        id: ev.getId() + '@' + s.getTime(),
        title: ev.getTitle() || '(No title)',
        start: s.toISOString(),
        end: e.toISOString(),
        location: ev.getLocation() || undefined,
        calendar: name,
        allDay: ev.isAllDayEvent() || undefined,
      };
      meetings.push(item);
      if (ev.isAllDayEvent()) allDay.push({ title: item.title, start: s, end: e });
    });
  });
  meetings.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  return { calendars: calendars.map(function (c) { return c.getName(); }), colors: colors, meetings: meetings, awayDays: awayDays(allDay) };
}

// ---------------------------------------------------------------------------
// Gmail
// ---------------------------------------------------------------------------

function readInbox_(now) {
  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  var query = 'in:inbox newer_than:' + INBOX_DAYS + 'd -category:promotions -category:social -category:forums';
  var threads = GmailApp.search(query, 0, 50);
  var out = [];
  threads.forEach(function (t) {
    var msgs = t.getMessages();
    var last = msgs[msgs.length - 1];
    var from = last.getFrom();
    var item = classifyEmail({
      from: from,
      to: last.getTo() + ',' + last.getCc(),
      subject: last.getSubject(),
      body: last.getPlainBody().slice(0, 3000),
      me: me,
      lastFromMe: from.toLowerCase().indexOf(me) >= 0,
      important: t.isImportant(),
    });
    if (!item) return;
    out.push(Object.assign(item, {
      id: last.getId(),
      threadId: t.getId(),
      from: displayName(from),
      subject: last.getSubject() || '(No subject)',
      receivedAt: last.getDate().toISOString(),
      link: 'https://mail.google.com/mail/u/0/#all/' + t.getId(),
    }));
    if (item.kind === 'event') item.suggestedEvent = guessEvent(last.getSubject(), last.getPlainBody().slice(0, 3000), now);
  });
  return out;
}

/** Every recent inbox conversation (any category), for "All mail" and Save receipt. */
function readRecent_() {
  return GmailApp.search('in:inbox newer_than:' + RECENT_DAYS + 'd', 0, 60).map(function (t) {
    var msgs = t.getMessages();
    var last = msgs[msgs.length - 1];
    var atts = last.getAttachments({ includeInlineImages: false });
    return {
      id: last.getId(),
      threadId: t.getId(),
      from: displayName(last.getFrom()),
      subject: last.getSubject() || '(No subject)',
      receivedAt: last.getDate().toISOString(),
      link: 'https://mail.google.com/mail/u/0/#all/' + t.getId(),
      attachments: atts.length,
    };
  });
}

// ---------------------------------------------------------------------------
// Receipts: copy a bill/receipt (or a PDF of the email) into your receipts folder.
// The folder is a Script property, RECEIPTS_FOLDER, e.g. "Expenses/Receipts"
// (a path from My Drive), so it isn't in this public code.
// ---------------------------------------------------------------------------

function saveReceipt_(messageId) {
  var ss = sheet_();
  var done = readReceipts_(ss)[messageId];
  if (done) return { files: done, already: true }; // never add the same email twice
  var folder = receiptsFolder_();
  var msg = GmailApp.getMessageById(messageId);
  var date = Utilities.formatDate(msg.getDate(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var atts = msg.getAttachments({ includeInlineImages: false });
  var picks = pickReceiptAttachments(atts.map(function (a) { return { name: a.getName(), type: a.getContentType(), size: a.getSize() }; }), msg.getSubject());
  var names = [];
  if (picks.length) {
    picks.forEach(function (i) {
      var blob = atts[i].copyBlob();
      var name = safeName(date + ' ' + atts[i].getName());
      folder.createFile(blob.setName(name));
      names.push(name);
    });
  } else {
    var name = safeName(date + ' ' + (msg.getSubject() || 'Email')) + '.pdf';
    folder.createFile(emailPdf_(msg).setName(name));
    names.push(name);
  }
  upsert_(tab_(ss, 'Receipts', ['messageId', 'files', 'savedAt']), messageId, [messageId, names.join(' | '), new Date().toISOString()]);
  log_(ss, 'receipt', 'Saved ' + names.join(', ') + ' to receipts');
  return { files: names, already: false };
}

function receiptsFolder_() {
  var path = String(PropertiesService.getScriptProperties().getProperty('RECEIPTS_FOLDER') || '').trim();
  if (!path) throw new Error('Set the receipts folder first: in the script editor, Project Settings → Script properties → add RECEIPTS_FOLDER with the folder path from My Drive, like "Expenses/Receipts".');
  var folder = DriveApp.getRootFolder();
  path.split('/').map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (part) {
    var it = folder.getFoldersByName(part);
    if (!it.hasNext()) throw new Error('Couldn’t find the folder “' + part + '” in ' + path + '. Check RECEIPTS_FOLDER in Script properties.');
    folder = it.next();
  });
  return folder;
}

function emailPdf_(msg) {
  var esc = function (x) { return String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var html = '<html><body style="font-family:Arial,sans-serif;font-size:12px">' +
    '<p><b>From:</b> ' + esc(msg.getFrom()) + '<br><b>To:</b> ' + esc(msg.getTo()) + '<br><b>Date:</b> ' + esc(msg.getDate()) +
    '<br><b>Subject:</b> ' + esc(msg.getSubject()) + '</p><hr>' + (msg.getBody() || '<pre>' + esc(msg.getPlainBody()) + '</pre>') + '</body></html>';
  return Utilities.newBlob(html, 'text/html', 'email.html').getAs('application/pdf');
}

function readReceipts_(ss) {
  var out = {};
  tab_(ss, 'Receipts', ['messageId', 'files', 'savedAt']).getDataRange().getDisplayValues().slice(1).forEach(function (r) {
    if (r[0]) out[r[0]] = r[1].split(' | ');
  });
  return out;
}

// ---------------------------------------------------------------------------
// Finances (YNAB, read only). The access token is a Script property, YNAB_TOKEN;
// it stays in this script and is never sent to the app.
// ---------------------------------------------------------------------------

/** What the Finances page shows. A YNAB problem never stops the rest of the sync. */
function readFinances_(ss, now, last) {
  var props = PropertiesService.getScriptProperties();
  var token = String(props.getProperty('YNAB_TOKEN') || '').trim();
  if (!token) return { status: 'off' };
  try {
    var plan = pickPlan(ynabGet_(token, ['/plans'])[0].plans, String(props.getProperty('YNAB_PLAN') || ''));
    if (!plan) throw new Error('No YNAB plan found. Check the YNAB_PLAN script property.');
    var today = isoDate_(now);
    var months = financeMonths(today, FINANCE_START, String(plan.first_month || '').slice(0, 7));
    var base = '/plans/' + encodeURIComponent(plan.id);
    var paths = [base + '/accounts', base + '/scheduled_transactions', base + '/categories'];
    if (months.length) paths.push(base + '/transactions?since_date=' + months[0] + '-01');
    var got = ynabGet_(token, paths);
    var txs = months.length ? got[3].transactions : [];
    var groups = categoryGroups(got[2].category_groups);
    var showUnder = readShowUnder_(ss, groups);
    var totals = financeTotals(got[0].accounts);

    // One row per month in the Sheet, so history outlives a YNAB Fresh Start.
    var tab = tab_(ss, 'Finances', ['month', 'planId', 'netAssets', 'detail', 'updatedAt']);
    var saved = readFinanceRows_(tab);
    months.forEach(function (m) {
      if (saved[m] && saved[m].planId !== plan.id && m !== today.slice(0, 7)) return; // an earlier plan's month: keep it
      var row = Object.assign({ month: m, net: netAtEndOf(m, totals.net, got[0].accounts, txs) }, financeFlow(txs, got[0].accounts, m, groups));
      upsert_(tab, 'm' + m, ['m' + m, plan.id, row.net, JSON.stringify({ income: row.income, out: row.out, toSort: row.toSort }), now.toISOString()]);
      saved[m] = { planId: plan.id, row: row };
    });
    return Object.assign({ status: 'ok', asOf: now.toISOString() }, totals, {
      months: Object.keys(saved).sort().slice(-24).map(function (m) {
        return Object.assign({}, saved[m].row, { out: saved[m].row.out.map(function (l) {
          var under = showUnder[(l.group || '') + '|' + l.name];
          return under ? Object.assign({}, l, { sub: under }) : l;
        }) });
      }),
      upcoming: upcomingMoney(got[1].scheduled_transactions, got[0].accounts, today, FINANCE_UPCOMING_DAYS),
      investmentsUpdated: investmentsUpdated(got[0].accounts, txs),
    });
  } catch (err) {
    console.error(err);
    var msg = String((err && err.message) || err);
    return last && last.status === 'ok' ? Object.assign({}, last, { error: msg }) : { status: 'error', error: msg };
  }
}

function ynabGet_(token, paths) {
  return UrlFetchApp.fetchAll(paths.map(function (p) {
    return { url: 'https://api.ynab.com/v1' + p, method: 'get', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  })).map(function (res) {
    var code = res.getResponseCode();
    if (code === 401) throw new Error('YNAB didn’t accept the access token. Make a new one and update YNAB_TOKEN in Script properties.');
    if (code === 429) throw new Error('YNAB’s hourly limit was reached. It will try again on the next sync.');
    if (code !== 200) throw new Error('YNAB couldn’t be read (' + code + '). It will try again on the next sync.');
    return JSON.parse(res.getContentText()).data;
  });
}

/**
 * The Sheet's "Money groups" tab lists every YNAB category, and new ones are
 * added as they appear. Daily Desk sorts them by itself; typing a name in the
 * third column puts that category under it instead, in every month.
 */
function readShowUnder_(ss, groups) {
  var tab = tab_(ss, 'Money groups', ['YNAB group', 'Category', 'Show under (blank = automatic)']);
  var out = {}, listed = {}, fresh = [];
  tab.getDataRange().getValues().slice(1).forEach(function (r) {
    var key = r[0] + '|' + r[1];
    listed[key] = true;
    if (String(r[2] || '').trim()) out[key] = String(r[2]).trim();
  });
  Object.keys(groups).forEach(function (id) {
    var g = groups[id], key = g.group + '|' + g.name;
    if (!g.group || listed[key]) return;
    listed[key] = true;
    fresh.push([g.group, g.name, '']);
  });
  if (fresh.length) tab.getRange(tab.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh);
  return out;
}

function readFinanceRows_(tab) {
  var out = {};
  tab.getDataRange().getValues().slice(1).forEach(function (r) {
    if (!r[0]) return;
    try {
      var m = String(r[0]).slice(1);
      out[m] = { planId: r[1], row: Object.assign({ month: m, net: Number(r[2]) }, JSON.parse(r[3])) };
    } catch (e) { /* an edited row: skip it */ }
  });
  return out;
}

// ---------------------------------------------------------------------------
// Google Tasks (each task list is a To-do group)
// ---------------------------------------------------------------------------

function readTasks_(now) {
  var lists = (Tasks.Tasklists.list({ maxResults: 100 }).items || []);
  var weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();
  var todos = [];
  lists.forEach(function (l) {
    var pageToken;
    do {
      var res = Tasks.Tasks.list(l.id, { showCompleted: true, showHidden: true, maxResults: 100, pageToken: pageToken });
      (res.items || []).forEach(function (t) {
        if (!t.title) return;
        var done = t.status === 'completed';
        if (done && (!t.completed || t.completed < weekAgo)) return;
        todos.push({
          id: l.id + ':' + t.id,
          title: t.title,
          group: l.title,
          due: t.due ? t.due.slice(0, 10) : undefined,
          done: done,
          source: t.notes ? t.notes.split('\n')[0].slice(0, 120) : undefined,
          syncedAt: now.toISOString(),
        });
      });
      pageToken = res.nextPageToken;
    } while (pageToken);
  });
  return { groups: lists.map(function (l) { return l.title; }), todos: todos };
}

// ---------------------------------------------------------------------------
// Changes the app asks for (each one already confirmed by you in the app)
// ---------------------------------------------------------------------------

function applyOp_(op) {
  var ss = sheet_();
  switch (op.type) {
    case 'addEvent': {
      var ev = op.event;
      var opts = ev.location ? { location: ev.location } : {};
      CalendarApp.getDefaultCalendar().createEvent(ev.title, new Date(ev.start), new Date(ev.end), opts);
      log_(ss, 'calendar', 'Added event: ' + ev.title);
      break;
    }
    case 'saveDraft': {
      // Drafts only. Daily Desk never sends.
      var id = String(op.messageId || '');
      if (id.indexOf('waiting:') === 0) {
        var w = findWaiting_(ss, id.slice(8));
        if (w && w.threadId) {
          var msgs = GmailApp.getThreadById(w.threadId).getMessages();
          msgs[msgs.length - 1].createDraftReply(op.body);
        } else {
          GmailApp.createDraft('', 'Following up: ' + (w ? w.what : ''), op.body);
        }
      } else {
        GmailApp.getMessageById(id).createDraftReply(op.body);
      }
      log_(ss, 'draft', 'Saved a draft (not sent)');
      break;
    }
    case 'trashEmail': {
      // Only when you tap Delete. Gmail keeps it in Trash for 30 days.
      var thread = op.threadId ? GmailApp.getThreadById(op.threadId) : GmailApp.getMessageById(op.messageId).getThread();
      thread.moveToTrash();
      upsert_(tab_(ss, 'Inbox', ['messageId', 'status', 'updatedAt']), op.messageId, [op.messageId, 'deleted', new Date().toISOString()]);
      log_(ss, 'inbox', 'Moved an email to Trash');
      break;
    }
    case 'setInboxStatus':
      upsert_(tab_(ss, 'Inbox', ['messageId', 'status', 'updatedAt']), op.messageId, [op.messageId, op.status, new Date().toISOString()]);
      break;
    case 'addTodo': {
      // New to-dos go in a list with the group's name if there is one, else your first list.
      var lists = Tasks.Tasklists.list({ maxResults: 100 }).items || [];
      var list = lists.filter(function (l) { return l.title === op.todo.group; })[0] || lists[0];
      var task = { title: op.todo.title };
      if (op.todo.due) task.due = op.todo.due + 'T00:00:00.000Z';
      if (op.todo.source) task.notes = op.todo.source;
      var made = Tasks.Tasks.insert(task, list.id);
      var parent = /^[^:]+:[^:]+$/.test(String(op.todo.parentId || '')) ? op.todo.parentId : '';
      if (op.todo.group !== list.title || parent) {
        upsert_(todoMetaTab_(ss), list.id + ':' + made.id, [list.id + ':' + made.id, op.todo.group || '', parent]);
      }
      buildSnapshot_(true);
      break;
    }
    case 'addGroup':
      upsert_(groupsTab_(ss), op.group.id, [op.group.id, op.group.name, op.group.parentId || '']);
      break;
    case 'updateGroup': {
      var g = readGroups_(ss).filter(function (x) { return x.id === op.id; })[0];
      if (!g) break;
      var ng = Object.assign({}, g, op.patch);
      upsert_(groupsTab_(ss), g.id, [g.id, ng.name, ng.parentId || '']);
      break;
    }
    case 'deleteGroup': {
      var gs = groupsTab_(ss);
      var gids = gs.getRange(1, 1, Math.max(gs.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
      var at = gids.indexOf(String(op.id));
      if (at > 0) gs.deleteRow(at + 1);
      break;
    }
    case 'updateTodo': {
      var parts = String(op.id).split(':');
      if (parts.length !== 2) break; // not synced yet; next sync reconciles
      var patch = {};
      if ('done' in op.patch) patch.status = op.patch.done ? 'completed' : 'needsAction';
      if (op.patch.title) patch.title = op.patch.title;
      if (op.patch.due) patch.due = op.patch.due + 'T00:00:00.000Z';
      if (Object.keys(patch).length) Tasks.Tasks.patch(patch, parts[0], parts[1]);
      if ('group' in op.patch || 'parentId' in op.patch) {
        var cur = readTodoMeta_(ss)[op.id] || {};
        var cached = (readCache_(ss) || { todos: [] }).todos.filter(function (t) { return t.id === op.id; })[0];
        var groupId = 'group' in op.patch ? op.patch.group : cur.groupId || (cached && cached.group) || '';
        var parentId = 'parentId' in op.patch ? op.patch.parentId || '' : cur.parentId || '';
        upsert_(todoMetaTab_(ss), op.id, [op.id, groupId, parentId]);
      }
      break;
    }
    case 'addWaiting':
      upsert_(waitingTab_(ss), op.item.id, waitingRow_(op.item));
      break;
    case 'updateWaiting': {
      var cur = findWaiting_(ss, op.id);
      if (!cur) break;
      var next = Object.assign({}, cur, op.patch);
      if (op.patch.status === 'resolved' && !cur.resolvedAt) next.resolvedAt = new Date().toISOString();
      upsert_(waitingTab_(ss), op.id, waitingRow_(next));
      break;
    }
    default:
      throw new Error('Unknown change: ' + op.type);
  }
}

function checkWaiting_(id) {
  var ss = sheet_();
  var w = findWaiting_(ss, id);
  if (!w) return { resolved: false, evidence: 'Not found.' };
  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  var since = new Date(w.since + 'T00:00:00');
  if (w.threadId) {
    var msgs = GmailApp.getThreadById(w.threadId).getMessages();
    var reply = msgs.filter(function (m) { return m.getDate() > since && m.getFrom().toLowerCase().indexOf(me) < 0; }).pop();
    if (reply) {
      return { resolved: true, evidence: displayName(reply.getFrom()) + ' replied on ' + Utilities.formatDate(reply.getDate(), Session.getScriptTimeZone(), 'EEE MMM d') + ': “' + reply.getPlainBody().slice(0, 140).replace(/\s+/g, ' ').trim() + '”' };
    }
    return { resolved: false, evidence: 'No reply in the thread since ' + w.since + '.' };
  }
  var hits = GmailApp.search('"' + w.who.replace(/"/g, '') + '" after:' + w.since.replace(/-/g, '/'), 0, 3);
  if (hits.length) {
    var m = hits[0].getMessages().pop();
    return { resolved: false, evidence: 'Possible update: “' + m.getSubject() + '” from ' + displayName(m.getFrom()) + ' on ' + Utilities.formatDate(m.getDate(), Session.getScriptTimeZone(), 'EEE MMM d') + '. Tap “Got it” if that settles it.' };
  }
  return { resolved: false, evidence: 'Nothing from ' + w.who + ' since ' + w.since + '.' };
}

// ---------------------------------------------------------------------------
// Pure helpers (also unit-tested in the repo: apps-script/logic.test.mjs)
// ---------------------------------------------------------------------------

var PATTERNS = {
  delivery: /\b(shipped|out for delivery|has been delivered|was delivered|tracking number|track your (package|order)|your package|on its way|order (update|status))\b/i,
  event: /\b(flight|boarding pass|itinerary|hotel|reservation|booking confirm|your booking|check-in|appointment|confirmation number|reservation number)\b/i,
  action: /\b(bill|payment (is )?due|amount due|invoice|due date|renew(al)?|expir(es|ing)|rsvp|please confirm|confirm your|sign (the|your)|signature required|action required|verify your)\b/i,
  machine: /(no-?reply|do-?not-?reply|notifications?@|mailer-daemon|newsletter|news@|info@|marketing|updates?@)/i,
  away: /\b(away|ooo|out of office|vacation|holiday|pto)\b/i,
};

// Signs of a mass or automated email (banks, stores, alerts): never offer a reply for these.
var AUTOMATED = /(unsubscribe|manage (your )?(email )?preferences|view (this|it) in (your )?browser|do not reply|please don.t reply|this is an automated|automated message|you are receiving this|privacy policy|©|&copy;)/i;

/** Decides whether an email needs you. Returns {kind, needed, reason, draft?} or null. */
function classifyEmail(m) {
  if (m.lastFromMe) return null; // you already replied
  var text = m.subject + '\n' + m.body;
  if (PATTERNS.delivery.test(text)) return null; // Tim: no delivery updates
  var machine = PATTERNS.machine.test(m.from) || AUTOMATED.test(m.body);
  if (PATTERNS.event.test(text)) {
    return { kind: 'event', needed: 'Looks like a booking or appointment. Check the date and add it to your calendar.', reason: 'Mentions a booking, flight or appointment' };
  }
  if (PATTERNS.action.test(text)) {
    return { kind: 'action', needed: firstSentence(m.body) || m.subject, reason: 'Asks you to pay, renew, confirm or sign something' };
  }
  var toMe = (m.to || '').toLowerCase().indexOf(m.me) >= 0;
  var asks = !!firstQuestion(m.body.slice(0, 1500));
  if (!machine && toMe && asks) {
    return { kind: 'reply', needed: firstQuestion(m.body) || 'Asks you a question', reason: 'A direct question to you, not answered yet', draft: '' };
  }
  if (!machine && m.important && toMe) {
    return { kind: 'reply', needed: firstSentence(m.body) || m.subject, reason: 'Gmail marked it important and you haven’t replied', draft: '' };
  }
  return null;
}

var MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Best guess at the event in a booking email: the first future date like
 * "Jan 12", "January 12, 2027" or "1/12/2027", plus a time like "3:30 PM" near it.
 * Always shown to you as editable before anything is added.
 */
function guessEvent(subject, body, now) {
  var text = subject + '\n' + body;
  var date = null;
  var idx = -1;
  var re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/gi;
  var m;
  while ((m = re.exec(text))) {
    var y = m[3] ? +m[3] : now.getFullYear();
    var d = new Date(y, MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2]);
    if (!m[3] && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(y + 1);
    if (d >= new Date(now.getFullYear(), now.getMonth(), now.getDate())) { date = d; idx = m.index; break; }
  }
  if (!date) {
    var n = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/.exec(text);
    if (n) { date = new Date(n[3].length === 2 ? 2000 + +n[3] : +n[3], +n[1] - 1, +n[2]); idx = n.index; }
  }
  var hasDate = !!date;
  if (!date) date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  var after = idx >= 0 ? text.slice(idx, idx + 200) : text;
  var t = /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/i.exec(after);
  var h = 9, min = 0;
  if (t) { h = (+t[1] % 12) + (t[3].toLowerCase() === 'p' ? 12 : 0); min = t[2] ? +t[2] : 0; }
  var start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, min);
  var end = new Date(start.getTime() + 60 * 60000);
  var title = String(subject || 'Event').replace(/^(re|fwd?):\s*/i, '').replace(/\b(your|booking|reservation|confirmation|confirmed|itinerary)\b[:\s-]*/gi, ' ').replace(/\s+/g, ' ').trim() || 'Event';
  return { title: title, start: start.toISOString(), end: end.toISOString(), guessed: !(hasDate && t) };
}

/** All-day events that look like time away → list of YYYY-MM-DD. End date is exclusive. */
function awayDays(allDayEvents) {
  var days = {};
  allDayEvents.forEach(function (e) {
    if (!PATTERNS.away.test(e.title)) return;
    for (var d = new Date(e.start); d < e.end; d.setDate(d.getDate() + 1)) days[isoDate_(d)] = true;
  });
  return Object.keys(days).sort();
}

/** Plan today = open to-dos due today or earlier, overdue first. */
function buildPlan(todos, todayIso) {
  return todos
    .filter(function (t) { return t.due && t.due <= todayIso; })
    .sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; })
    .map(function (t) {
      return { id: t.id, title: t.title, estimateMin: 0, reason: t.due < todayIso ? 'Overdue since ' + t.due + ' · ' + t.group : 'Due today · ' + t.group, done: t.done };
    });
}

function displayName(from) {
  var m = String(from).match(/^\s*"?([^"<]+?)"?\s*</);
  return m ? m[1].trim() : String(from).replace(/[<>]/g, '').trim();
}

function firstSentence(body) {
  var s = String(body || '').replace(/\s+/g, ' ').trim().match(/^(.{10,160}?[.!?])(\s|$)/);
  return s ? s[1] : String(body || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

function firstQuestion(body) {
  var text = String(body || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ');
  var q = text.match(/([^.!?]{8,160}\?)/);
  return q ? q[1].trim() : '';
}

function isoDate_(d) {
  var y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
}

function minutesSince_(iso) {
  return (Date.now() - new Date(iso).getTime()) / 60000;
}

var RECEIPT_WORDS = /(receipt|invoice|bill|statement|order|payment|paid|copay|co-pay|eob|explanation.of.benefits|visit|summary|charge|tuition|fee|registration)/i;
var RECEIPT_TYPES = /^(application\/pdf|image\/(png|jpe?g|heic|heif|gif|webp))$/i;

/**
 * Which attachments to save as the receipt: PDFs or images whose name looks like
 * a bill or receipt. If none are named that way but the subject is about a
 * receipt/bill and there is exactly one PDF, that one. Otherwise none (the
 * email itself is saved as a PDF).
 */
function pickReceiptAttachments(atts, subject) {
  var ok = [];
  atts.forEach(function (a, i) {
    if (RECEIPT_TYPES.test(a.type) && a.size > 2000 && RECEIPT_WORDS.test(a.name)) ok.push(i);
  });
  if (ok.length) return ok;
  var pdfs = [];
  atts.forEach(function (a, i) { if (/pdf/i.test(a.type)) pdfs.push(i); });
  return pdfs.length === 1 && RECEIPT_WORDS.test(subject || '') ? pdfs : [];
}

function safeName(s) {
  return String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** Overlays group and parent from the Sheet onto synced tasks. */
function applyTodoMeta(todos, meta) {
  var ids = {};
  todos.forEach(function (t) { ids[t.id] = true; });
  return todos.map(function (t) {
    var m = meta[t.id];
    if (!m) return t;
    var out = Object.assign({}, t);
    if (m.groupId) out.group = m.groupId;
    if (m.parentId && ids[m.parentId] && m.parentId !== t.id) out.parentId = m.parentId;
    return out;
  });
}

/** "Home › Garage" for a group id. */
function groupLabel(groups, id) {
  var g = groups.filter(function (x) { return x.id === id; })[0];
  if (!g) return id;
  var p = g.parentId && groups.filter(function (x) { return x.id === g.parentId; })[0];
  return p ? p.name + ' › ' + g.name : g.name;
}

// --- Finances (pure). YNAB amounts are in thousandths; outflows are negative. ---

var BANK_TYPES = { checking: 1, savings: 1, cash: 1 };
var OWN_NAMES = /^(starting balance|(reconciliation|manual) balance adjustment)$/i;

function dollars_(milli) { return Math.round(milli / 10) / 100; }

/** The plan in use: YNAB_PLAN by name if set, else the latest one that a Fresh Start hasn't archived. */
function pickPlan(plans, name) {
  if (name.trim()) return plans.filter(function (p) { return p.name.toLowerCase() === name.trim().toLowerCase(); })[0] || null;
  var live = plans.filter(function (p) { return !/\barchived\b/i.test(p.name); });
  return (live.length ? live : plans).slice().sort(function (a, b) { return String(b.last_modified_on || '').localeCompare(String(a.last_modified_on || '')); })[0] || null;
}

/** This month and up to two before it (late imports and categories still change those), oldest first. */
function financeMonths(today, start, planStart) {
  var y = +today.slice(0, 4), m = +today.slice(5, 7), out = [];
  for (var i = 2; i >= 0; i--) {
    var n = y * 12 + m - 1 - i;
    var key = Math.floor(n / 12) + '-' + ('0' + ((n % 12) + 1)).slice(-2);
    if (key >= start && key >= (planStart || '')) out.push(key);
  }
  return out;
}

/** 'bank' | 'card' | 'investment', or '' for accounts left out of net assets (home, mortgage, loans). */
function accountKind(a) {
  if (a.deleted) return '';
  if (BANK_TYPES[a.type]) return 'bank';
  if (a.type === 'creditCard') return 'card';
  return a.type === 'otherAsset' ? 'investment' : '';
}

/** Net assets = bank accounts, less card balances, plus investments. */
function financeTotals(accounts) {
  var t = { bank: 0, card: 0, investment: 0 };
  accounts.forEach(function (a) { var k = accountKind(a); if (k) t[k] += a.balance; });
  return { net: dollars_(t.bank + t.card + t.investment), bank: dollars_(t.bank), cards: dollars_(t.card), investments: dollars_(t.investment) };
}

/** Net assets at the end of a month: today's, minus everything dated after it. */
function netAtEndOf(month, netNow, accounts, txs) {
  var counted = {}, later = 0;
  accounts.forEach(function (a) { if (accountKind(a)) counted[a.id] = true; });
  txs.forEach(function (t) { if (!t.deleted && counted[t.account_id] && t.date.slice(0, 7) > month) later += t.amount; });
  return Math.round((netNow - later / 1000) * 100) / 100;
}

/** Category id → its name and YNAB group ('' once hidden, when YNAB no longer says which group it was in). */
function categoryGroups(list) {
  var out = {};
  (list || []).forEach(function (g) {
    if (g.internal || /^(Internal Master Category|Credit Card Payments)$/i.test(g.name)) return;
    var group = /^Hidden Categories$/i.test(g.name) ? '' : cleanName(g.name).replace(/\|/g, '/');
    (g.categories || []).forEach(function (c) { if (!c.deleted) out[c.id] = { group: group, name: cleanName(c.name) }; });
  });
  return out;
}

/**
 * Where a month's income went. Leaves out moves between your own accounts,
 * activity inside investment accounts, and starting balances. Unsorted
 * amounts are netted, so an unmatched card payment cancels itself out.
 */
function financeFlow(txs, accounts, month, groups) {
  var inPlan = {}, income = {}, spent = {}, saved = {}, unsorted = 0, count = 0;
  accounts.forEach(function (a) { inPlan[a.id] = !!a.on_budget; });
  var add = function (o, k, v) { o[k] = (o[k] || 0) + v; };
  txs.forEach(function (t) {
    if (t.deleted || !inPlan[t.account_id] || t.date.slice(0, 7) !== month || OWN_NAMES.test(t.payee_name || '')) return;
    var subs = (t.subtransactions || []).filter(function (x) { return !x.deleted; });
    (subs.length ? subs : [t]).forEach(function (x) {
      var cat = x.category_name && x.category_name !== 'Uncategorized' ? cleanName(x.category_name) : '';
      if (!cat) {
        if (x.transfer_account_id) return;
        unsorted += x.amount;
        count++;
      } else if (/^Inflow:/i.test(x.category_name)) {
        add(income, cleanName(x.payee_name || t.payee_name || 'Income'), x.amount);
      } else {
        var key = ((groups && groups[x.category_id]) || { group: '' }).group + '|' + cat;
        add(spent, key, -x.amount);
        if ((x.transfer_account_id && inPlan[x.transfer_account_id] === false) || /\b(savings?|invest(ing|ments?)?|retirement)\b/i.test(cat)) saved[key] = true;
      }
    });
  });
  var credits = 0;
  var inc = [], out = [];
  Object.keys(income).forEach(function (k) {
    if (income[k] > 0) inc.push({ name: k, amount: dollars_(income[k]) });
    else if (income[k] < 0) out.push({ name: k, amount: dollars_(-income[k]) });
  });
  Object.keys(spent).forEach(function (k) {
    var bar = k.indexOf('|');
    if (spent[k] > 0) out.push(Object.assign({ name: k.slice(bar + 1), amount: dollars_(spent[k]) }, bar ? { group: k.slice(0, bar) } : {}, saved[k] ? { kind: 'saved' } : {}));
    else credits -= spent[k];
  });
  if (credits > 0) inc.push({ name: 'Refunds', amount: dollars_(credits) });
  if (unsorted > 0) inc.push({ name: 'No category', amount: dollars_(unsorted), kind: 'unsorted' });
  if (unsorted < 0) out.push({ name: 'No category', amount: dollars_(-unsorted), kind: 'unsorted' });
  var big = function (a, b) { return b.amount - a.amount; };
  return { income: inc.sort(big), out: out.sort(big), toSort: count };
}

/** Scheduled bills and paychecks from today, soonest first. */
function upcomingMoney(scheduled, accounts, today, days) {
  var inPlan = {}, out = [];
  accounts.forEach(function (a) { inPlan[a.id] = !!a.on_budget; });
  var step = { daily: 1, weekly: 7, everyOtherWeek: 14 };
  var noon = function (iso) { return new Date(iso + 'T12:00:00'); };
  var end = noon(today);
  end.setDate(end.getDate() + days);
  var last = isoDate_(end);
  scheduled.forEach(function (s) {
    if (s.deleted || !inPlan[s.account_id]) return;
    if (s.transfer_account_id && inPlan[s.transfer_account_id]) return; // e.g. paying your own card
    var memo = String(s.memo || '').split('(')[0].trim();
    var cat = s.category_name && !/^(Inflow:|Uncategorized$|Split)/i.test(s.category_name) ? s.category_name : '';
    var name = cleanName(memo && memo.length <= 40 ? memo : cat || s.payee_name || 'Scheduled');
    for (var d = noon(s.date_next); isoDate_(d) <= last; d.setDate(d.getDate() + step[s.frequency])) {
      if (isoDate_(d) >= today) out.push({ date: isoDate_(d), name: name, amount: dollars_(s.amount) });
      if (!step[s.frequency]) break;
    }
  });
  return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.amount - b.amount; });
}

/** The oldest "last updated" date among investment accounts, or null if one was never updated. */
function investmentsUpdated(accounts, txs) {
  var dates = accounts.filter(function (a) { return accountKind(a) === 'investment' && !a.closed; }).map(function (a) {
    var d = String(a.last_reconciled_at || '').slice(0, 10);
    txs.forEach(function (t) {
      if (!t.deleted && t.account_id === a.id && /balance adjustment$/i.test(t.payee_name || '') && t.date > d) d = t.date;
    });
    return d;
  }).sort();
  return dates[0] || null;
}

/** Drops a leading emoji: "🛒 Groceries" → "Groceries". */
function cleanName(s) {
  return String(s).replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s+/g, ' ').trim() || String(s);
}

// ---------------------------------------------------------------------------
// Sheet storage
// ---------------------------------------------------------------------------

function sheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* deleted: make a new one */ }
  }
  var ss = SpreadsheetApp.create('Daily Desk data');
  props.setProperty('SHEET_ID', ss.getId());
  waitingTab_(ss);
  tab_(ss, 'Inbox', ['messageId', 'status', 'updatedAt']);
  tab_(ss, 'Log', ['at', 'type', 'text']);
  tab_(ss, 'Cache', ['snapshot (managed by Daily Desk, do not edit)']);
  var first = ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);
  return ss;
}

function tab_(ss, name, header) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

var WAITING_COLS = ['id', 'who', 'what', 'since', 'expectedBy', 'status', 'evidence', 'threadId', 'resolvedAt'];
function waitingTab_(ss) { return tab_(ss, 'Waiting', WAITING_COLS); }
function waitingRow_(w) { return WAITING_COLS.map(function (k) { return w[k] == null ? '' : String(w[k]); }); }

function readWaiting_(ss) {
  var rows = waitingTab_(ss).getDataRange().getDisplayValues().slice(1);
  return rows.filter(function (r) { return r[0]; }).map(function (r) {
    var w = {};
    WAITING_COLS.forEach(function (k, i) { if (r[i] !== '') w[k] = r[i]; });
    return w;
  });
}

function findWaiting_(ss, id) {
  return readWaiting_(ss).filter(function (w) { return w.id === id; })[0] || null;
}

function groupsTab_(ss) { return tab_(ss, 'Groups', ['id', 'name', 'parentId']); }
function todoMetaTab_(ss) { return tab_(ss, 'Todos', ['taskId', 'groupId', 'parentId']); }

function readGroups_(ss) {
  return groupsTab_(ss).getDataRange().getDisplayValues().slice(1)
    .filter(function (r) { return r[0]; })
    .map(function (r) { var g = { id: r[0], name: r[1] || r[0] }; if (r[2]) g.parentId = r[2]; return g; });
}

/** Groups from the Sheet, adding one for any Google Tasks list not there yet. */
function ensureGroups_(ss, listTitles) {
  var groups = readGroups_(ss);
  var have = {};
  groups.forEach(function (g) { have[g.id] = true; });
  var sh = groupsTab_(ss);
  listTitles.forEach(function (t) {
    if (have[t]) return;
    sh.appendRow([t, t, '']);
    groups.push({ id: t, name: t });
    have[t] = true;
  });
  return groups;
}

function readTodoMeta_(ss) {
  var out = {};
  todoMetaTab_(ss).getDataRange().getDisplayValues().slice(1).forEach(function (r) {
    if (r[0]) out[r[0]] = { groupId: r[1], parentId: r[2] };
  });
  return out;
}

function readInboxStatus_(ss) {
  var out = {};
  tab_(ss, 'Inbox', ['messageId', 'status', 'updatedAt']).getDataRange().getDisplayValues().slice(1).forEach(function (r) { if (r[0]) out[r[0]] = r[1]; });
  return out;
}

function upsert_(sh, id, row) {
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues().map(function (r) { return r[0]; });
  var at = ids.indexOf(String(id));
  if (at > 0) sh.getRange(at + 1, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
}

function log_(ss, type, text) {
  tab_(ss, 'Log', ['at', 'type', 'text']).appendRow([new Date().toISOString(), type, text]);
}

// The cached snapshot is split over cells (a cell holds at most 50,000 characters).
function writeCache_(ss, snap) {
  var sh = tab_(ss, 'Cache', ['snapshot (managed by Daily Desk, do not edit)']);
  var s = JSON.stringify(snap);
  var chunks = [];
  for (var i = 0; i < s.length; i += 45000) chunks.push([s.slice(i, i + 45000)]);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).clearContent();
  if (chunks.length) sh.getRange(2, 1, chunks.length, 1).setValues(chunks);
}

function readCache_(ss) {
  var sh = ss.getSheetByName('Cache');
  if (!sh || sh.getLastRow() < 2) return null;
  try {
    return JSON.parse(sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; }).join(''));
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------------------

/**
 * The deployed web app address (ends in /exec). Set it once in Project Settings →
 * Script properties as WEB_APP_URL. The editor's own address ends in /dev and
 * only works while you're signed in to the editor, so the app can't use it.
 */
function webAppUrl_() {
  var url = String(PropertiesService.getScriptProperties().getProperty('WEB_APP_URL') || '').trim();
  if (!url) {
    var guess = ScriptApp.getService().getUrl() || '';
    if (/\/exec$/.test(guess)) url = guess;
  }
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    throw new Error(
      'Daily Desk needs your web app address. In Deploy → Manage deployments, copy the Web app URL (it ends in /exec). ' +
      'Then go to Project Settings (gear icon) → Script properties → Add script property, name it WEB_APP_URL, paste the URL, save, and run setup again.'
    );
  }
  return url;
}

function connectLink_() {
  var url = webAppUrl_();
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify({ u: url, k: PropertiesService.getScriptProperties().getProperty('KEY') }));
  return APP_URL + 'settings/?connect=' + payload;
}

function newKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
