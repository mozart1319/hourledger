"use strict";
var LS_KEY = "hourledger-v1";
var editingId = null;

function defaultState() {
  return {
    entries: [],
    clients: {},
    running: null,
    settings: { currency: "$", business: "", invoiceNo: "INV-001", invFrom: "", invTo: "", invClient: "__ALL__", billableOnly: true }
  };
}
function loadState() {
  try {
    var raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultState();
    var p = JSON.parse(raw), d = defaultState();
    p.entries = Array.isArray(p.entries) ? p.entries : [];
    p.clients = (p.clients && typeof p.clients === "object") ? p.clients : {};
    p.settings = Object.assign(d.settings, p.settings || {});
    if (!p.running || !p.running.start) p.running = null;
    return p;
  } catch (e) { return defaultState(); }
}
var state = loadState();
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
function $(id) { return document.getElementById(id); }
function uid() { return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9); }
function pad(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function hm(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function parseNum(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? n : 0; }
function money(amount) {
  return (state.settings.currency || "$") + Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function entryAmount(e) { return e.billable ? (e.seconds / 3600) * (e.rate || 0) : 0; }
function fmtDur(seconds) {
  seconds = Math.max(0, Math.round(seconds || 0));
  var h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return h + "h " + m + "m";
  return m > 0 ? m + "m" : seconds + "s";
}
function fmtDurClock(seconds) {
  seconds = Math.max(0, Math.round(seconds || 0));
  return Math.floor(seconds / 3600) + ":" + pad(Math.floor((seconds % 3600) / 60));
}
function fmtClock(seconds) {
  seconds = Math.max(0, Math.round(seconds || 0));
  return pad(Math.floor(seconds / 3600)) + ":" + pad(Math.floor((seconds % 3600) / 60)) + ":" + pad(seconds % 60);
}
function rememberRate(client, rate) { if (client && rate > 0) state.clients[client] = rate; }
function setStatus(text) { $("timerStatus").textContent = text; }
function setFormStatus(text) { var el = $("formStatus"); if (el) el.textContent = text; }

function rebuildClientSelect(select, allLabel) {
  var current = select.value;
  var names = {};
  Object.keys(state.clients).forEach(function (c) { names[c] = true; });
  state.entries.forEach(function (e) { if (e.client) names[e.client] = true; });
  var list = Object.keys(names).sort(function (a, b) { return a.localeCompare(b); });
  select.textContent = "";
  var opt = document.createElement("option"); opt.value = "__ALL__"; opt.textContent = allLabel; select.appendChild(opt);
  list.forEach(function (c) { var o = document.createElement("option"); o.value = c; o.textContent = c; select.appendChild(o); });
  select.value = "__ALL__";
  if (list.indexOf(current) >= 0 || current === "__ALL__") select.value = current;
}
function renderDatalist() {
  var dl = $("clientList"); dl.textContent = "";
  var names = {};
  Object.keys(state.clients).forEach(function (c) { names[c] = true; });
  state.entries.forEach(function (e) { if (e.client) names[e.client] = true; });
  Object.keys(names).sort().forEach(function (c) { var o = document.createElement("option"); o.value = c; dl.appendChild(o); });
}

function getFiltered() {
  var client = $("filterClient").value, from = $("filterFrom").value, to = $("filterTo").value;
  var q = $("filterSearch").value.trim().toLowerCase();
  return state.entries.filter(function (e) {
    var d = ymd(new Date(e.start));
    if (client && client !== "__ALL__" && e.client !== client) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    if (q) {
      var hay = (e.client + " " + (e.project || "") + " " + (e.task || "") + " " + (e.note || "")).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }).sort(function (a, b) { return new Date(b.start) - new Date(a.start); });
}

function renderEntries() {
  var rows = getFiltered();
  var body = $("entriesBody"); body.textContent = "";
  rows.forEach(function (e) {
    var tr = document.createElement("tr");
    var d = new Date(e.start);
    function cell(text) { var td = document.createElement("td"); td.textContent = text; tr.appendChild(td); return td; }
    cell(ymd(d));
    cell(e.client || "General");
    var pt = [(e.project || ""), (e.task || "")].filter(Boolean).join(" — ");
    var ptCell = cell(pt || "—");
    if (e.note) { var small = document.createElement("div"); small.textContent = e.note; small.style.color = "var(--muted)"; small.style.fontSize = "12px"; ptCell.appendChild(small); }
    cell(fmtDur(e.seconds));
    var amt = cell(e.billable ? money(entryAmount(e)) : "Not billable"); amt.className = "num";
    var act = document.createElement("td"); act.className = "num";
    var wrap = document.createElement("div"); wrap.className = "row-actions";
    var editBtn = document.createElement("button"); editBtn.type = "button"; editBtn.className = "small-btn ghost"; editBtn.textContent = "Edit";
    editBtn.addEventListener("click", function () { loadEntryToForm(e); });
    var delBtn = document.createElement("button"); delBtn.type = "button"; delBtn.className = "small-btn ghost danger-text"; delBtn.textContent = "Delete";
    delBtn.addEventListener("click", function () {
      if (!confirm("Delete this entry? This cannot be undone.")) return;
      state.entries = state.entries.filter(function (x) { return x.id !== e.id; });
      if (editingId === e.id) cancelEdit();
      save(); renderAll(); setStatus("Entry deleted.");
    });
    wrap.appendChild(editBtn); wrap.appendChild(delBtn); act.appendChild(wrap); tr.appendChild(act);
    body.appendChild(tr);
  });
  $("emptyState").style.display = rows.length ? "none" : "block";
  var secs = rows.reduce(function (s, e) { return s + e.seconds; }, 0);
  var amt = rows.reduce(function (s, e) { return s + entryAmount(e); }, 0);
  $("totalHours").textContent = fmtDur(secs);
  $("totalAmount").textContent = money(amt);
  $("entryCount").textContent = String(rows.length);
  $("totalsLine").textContent = rows.length
    ? rows.length + (rows.length === 1 ? " entry" : " entries") + " · " + fmtDur(secs) + " (" + (secs / 3600).toFixed(2) + "h) · " + money(amt) + " billable"
    : "No entries match the current filter.";
}

function syncRunningUI() {
  var running = !!state.running;
  $("startBtn").disabled = running;
  $("stopBtn").disabled = !running;
  ["clientInput", "projectInput", "taskInput", "rateInput", "noteInput", "billableToggle"].forEach(function (id) { $(id).disabled = running; });
  $("timerDisplay").classList.toggle("running", running);
  if (running) {
    $("clientInput").value = state.running.client || "";
    $("projectInput").value = state.running.project || "";
    $("taskInput").value = state.running.task || "";
    $("rateInput").value = state.running.rate || "";
    $("noteInput").value = state.running.note || "";
    $("billableToggle").checked = state.running.billable !== false;
    setStatus("Running since " + hm(new Date(state.running.start)) + " — safe to reload, the timer resumes.");
  }
}
function renderTimerDisplay() {
  if (!state.running) { $("timerDisplay").textContent = "00:00:00"; return; }
  $("timerDisplay").textContent = fmtClock((Date.now() - new Date(state.running.start).getTime()) / 1000);
}

function startTimer() {
  if (state.running) return;
  var client = $("clientInput").value.trim();
  if (!client) { setStatus("Enter a client name first — invoices are grouped by client."); $("clientInput").focus(); return; }
  var rate = parseNum($("rateInput").value);
  rememberRate(client, rate);
  state.running = {
    client: client, project: $("projectInput").value.trim(), task: $("taskInput").value.trim(),
    note: $("noteInput").value.trim(), rate: rate, billable: $("billableToggle").checked, start: new Date().toISOString()
  };
  save(); syncRunningUI(); renderTimerDisplay(); renderDatalist();
  setStatus("Timer running. Press Stop & save when the work block ends.");
}
function stopTimer() {
  if (!state.running) return;
  var startMs = new Date(state.running.start).getTime();
  var seconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));
  var entry = {
    id: uid(), client: state.running.client || "General", project: state.running.project || "", task: state.running.task || "",
    note: state.running.note || "", rate: state.running.rate || 0, billable: state.running.billable !== false,
    start: new Date(startMs).toISOString(), end: new Date(startMs + seconds * 1000).toISOString(), seconds: seconds
  };
  state.entries.push(entry);
  rememberRate(entry.client, entry.rate);
  state.running = null;
  save(); syncRunningUI(); renderTimerDisplay(); renderAll();
  setStatus("Saved entry: " + entry.client + " · " + fmtDur(entry.seconds) + (entry.billable ? " · " + money(entryAmount(entry)) : " · not billable"));
}

function defaultManualTimes() {
  $("mDate").value = ymd(new Date());
  $("mStart").value = "09:00"; $("mEnd").value = "10:00";
}
function cancelEdit() {
  editingId = null;
  $("manualForm").reset(); defaultManualTimes(); $("mBillable").checked = true;
  $("manualSubmitBtn").textContent = "Add entry";
  $("cancelEditBtn").hidden = true; $("editBanner").hidden = true;
  setFormStatus("");
}
function loadEntryToForm(e) {
  editingId = e.id;
  var s = new Date(e.start), en = new Date(e.end);
  $("mDate").value = ymd(s); $("mStart").value = hm(s); $("mEnd").value = hm(en);
  $("mClient").value = e.client || ""; $("mProject").value = e.project || ""; $("mTask").value = e.task || "";
  $("mNote").value = e.note || ""; $("mRate").value = e.rate || ""; $("mBillable").checked = e.billable !== false;
  $("manualSubmitBtn").textContent = "Save changes";
  $("cancelEditBtn").hidden = false; $("editBanner").hidden = false;
  setFormStatus("Loaded: " + (e.client || "General") + " — adjust and save.");
  var form = $("manualForm"); if (form.scrollIntoView) form.scrollIntoView({ block: "center" });
}

function manualSubmit(ev) {
  ev.preventDefault();
  var client = $("mClient").value.trim();
  if (!client) { setFormStatus("Client is required."); $("mClient").focus(); return; }
  var start = new Date($("mDate").value + "T" + $("mStart").value + ":00");
  var end = new Date($("mDate").value + "T" + $("mEnd").value + ":00");
  if (isNaN(start) || isNaN(end) || end <= start) { setFormStatus("End time must be after start time."); return; }
  var data = {
    client: client, project: $("mProject").value.trim(), task: $("mTask").value.trim(), note: $("mNote").value.trim(),
    rate: parseNum($("mRate").value), billable: $("mBillable").checked,
    start: start.toISOString(), end: end.toISOString(), seconds: Math.round((end - start) / 1000)
  };
  rememberRate(client, data.rate);
  var msg;
  if (editingId) {
    var found = false;
    state.entries = state.entries.map(function (e) { if (e.id === editingId) { found = true; return Object.assign({}, e, data); } return e; });
    if (!found) { data.id = uid(); state.entries.push(data); }
    msg = "Entry updated.";
  } else {
    data.id = uid(); state.entries.push(data);
    msg = "Entry added: " + client + " \u00b7 " + fmtDur(data.seconds) + (data.billable ? " \u00b7 " + money(entryAmount(data)) : " \u00b7 not billable");
  }
  save();
  cancelEdit();
  renderAll();
  setFormStatus(msg);
  setStatus(msg);
}
function getInvoiceEntries() {
  var from = $("invFrom").value, to = $("invTo").value, client = $("invClient").value, billableOnly = $("invBillableOnly").checked;
  return state.entries.filter(function (e) {
    var d = ymd(new Date(e.start));
    if (from && d < from) return false;
    if (to && d > to) return false;
    if (client && client !== "__ALL__" && e.client !== client) return false;
    if (billableOnly && !e.billable) return false;
    return true;
  });
}
function groupedInvoice() {
  var map = {}, order = [];
  getInvoiceEntries().forEach(function (e) {
    var key = JSON.stringify([e.client || "General", e.project || "", e.task || "", e.rate || 0]);
    if (!map[key]) { map[key] = { client: e.client || "General", project: e.project || "", task: e.task || "", rate: e.rate || 0, seconds: 0, amount: 0 }; order.push(key); }
    map[key].seconds += e.seconds; map[key].amount += entryAmount(e);
  });
  return order.map(function (k) { return map[k]; }).sort(function (a, b) {
    return (a.client + a.project + a.task).localeCompare(b.client + b.project + b.task);
  });
}
function saveInvoiceSettings() {
  state.settings.business = $("invBusiness").value;
  state.settings.invoiceNo = $("invNumber").value || "INV-001";
  state.settings.currency = $("invCurrency").value;
  state.settings.invFrom = $("invFrom").value; state.settings.invTo = $("invTo").value;
  state.settings.invClient = $("invClient").value; state.settings.billableOnly = $("invBillableOnly").checked;
  save();
}
function renderInvoice() {
  var groups = groupedInvoice();
  var body = $("invSummaryBody"); body.textContent = "";
  groups.forEach(function (g) {
    var tr = document.createElement("tr");
    var label = [g.client, g.project, g.task].filter(Boolean).join(" — ");
    var c1 = document.createElement("td"); c1.textContent = label; tr.appendChild(c1);
    var c2 = document.createElement("td"); c2.textContent = (g.seconds / 3600).toFixed(2); c2.className = "num"; tr.appendChild(c2);
    var c3 = document.createElement("td"); c3.textContent = money(g.rate); c3.className = "num"; tr.appendChild(c3);
    var c4 = document.createElement("td"); c4.textContent = money(g.amount); c4.className = "num"; tr.appendChild(c4);
    body.appendChild(tr);
  });
  var secs = groups.reduce(function (s, g) { return s + g.seconds; }, 0);
  var amt = groups.reduce(function (s, g) { return s + g.amount; }, 0);
  $("invEmpty").style.display = groups.length ? "none" : "block";
  $("invHours").textContent = (secs / 3600).toFixed(2);
  $("invTotal").textContent = money(amt);
  $("invTotalInline").textContent = money(amt);
  var biz = $("invBusiness").value.trim() || "Your business";
  $("invBusinessLabel").textContent = biz;
  var range = [$("invFrom").value, $("invTo").value].filter(Boolean).join(" to ");
  $("invMeta").textContent = ($("invNumber").value || "INV-001") + (range ? " · " + range : "");
}

function renderAll() {
  renderDatalist();
  rebuildClientSelect($("filterClient"), "All clients");
  var invVal = $("invClient").value;
  rebuildClientSelect($("invClient"), "All clients");
  if (state.settings.invClient && state.settings.invClient !== "__ALL__") {
    var has = state.entries.some(function (e) { return e.client === state.settings.invClient; }) || state.clients[state.settings.invClient];
    if (has) $("invClient").value = state.settings.invClient; else $("invClient").value = invVal || "__ALL__";
  }
  renderEntries(); renderInvoice();
}

/* ---------- exports ---------- */
function downloadBlob(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
}
function csvEscape(v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function exportRows() { return getFiltered().slice().sort(function (a, b) { return new Date(a.start) - new Date(b.start); }); }
function exportCSV() {
  var head = ["Date", "Client", "Project", "Task", "Start", "End", "Duration", "Hours", "Rate", "Amount", "Billable", "Note"];
  var lines = [head.join(",")];
  exportRows().forEach(function (e) {
    var s = new Date(e.start), en = new Date(e.end);
    lines.push([ymd(s), e.client, e.project, e.task, hm(s), hm(en), fmtDurClock(e.seconds), (e.seconds / 3600).toFixed(2), (e.rate || 0).toFixed(2), entryAmount(e).toFixed(2), e.billable ? "Yes" : "No", e.note || ""].map(csvEscape).join(","));
  });
  downloadBlob(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), "hourledger-timesheet-" + ymd(new Date()) + ".csv");
  setStatus("CSV exported for the current filter.");
}
function exportJSON() {
  var payload = { app: "HourLedger", exportedAt: new Date().toISOString(), entries: state.entries, clients: state.clients, settings: state.settings };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "hourledger-backup-" + ymd(new Date()) + ".json");
  setStatus("Backup exported. Keep it somewhere safe — import restores entries, rates and settings.");
}
function importJSON(file) {
  if (!file) return;
  file.text().then(function (text) {
    var p; try { p = JSON.parse(text); } catch (e) { setStatus("Import failed: not a valid HourLedger backup file."); return; }
    if (!Array.isArray(p.entries)) { setStatus("Import failed: backup has no entries list."); return; }
    if (state.entries.length && !confirm("Replace all current entries with this backup? Export a backup first if unsure.")) return;
    var clean = [];
    p.entries.forEach(function (e) {
      var s = new Date(e.start), en = new Date(e.end);
      if (isNaN(s) || isNaN(en)) return;
      clean.push({
        id: String(e.id || uid()), client: String(e.client || "General"), project: String(e.project || ""), task: String(e.task || ""),
        note: String(e.note || ""), rate: Math.max(0, parseNum(e.rate)), billable: e.billable !== false,
        start: s.toISOString(), end: en.toISOString(), seconds: Math.max(1, Math.round(e.seconds || (en - s) / 1000))
      });
    });
    var d = defaultState();
    state = { entries: clean, clients: (p.clients && typeof p.clients === "object") ? p.clients : {}, running: null, settings: Object.assign(d.settings, p.settings || {}) };
    editingId = null; save();
    syncInvoiceInputs(); syncRunningUI(); renderTimerDisplay(); renderAll();
    setStatus("Backup imported: " + clean.length + " entries restored.");
  });
}

/* Minimal real .xlsx writer (ZIP store, inline strings) — no external library, works offline. */
var CRC_TABLE = (function () {
  var t = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) {
  var c = 0xFFFFFFFF;
  for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zipStore(files) {
  var enc = new TextEncoder(), parts = [], central = [], offset = 0;
  function u16(v) { var b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; }
  function u32(v) { var b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0, true); return b; }
  files.forEach(function (f) {
    var data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
    var name = enc.encode(f.name), crc = crc32(data);
    var local = [u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x5c21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name, data];
    local.forEach(function (p) { parts.push(p); });
    var cen = [u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x5c21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name];
    central.push(cen);
    offset += local.reduce(function (s, p) { return s + p.length; }, 0);
  });
  var cdSize = central.reduce(function (s, c) { return s + c.reduce(function (a, p) { return a + p.length; }, 0); }, 0);
  var all = parts.slice();
  central.forEach(function (c) { c.forEach(function (p) { all.push(p); }); });
  all.push(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0));
  var total = all.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(total), pos = 0;
  all.forEach(function (p) { out.set(p, pos); pos += p.length; });
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
function xmlEscape(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function colRef(n) { var s = ""; n++; while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }
function sheetXml(rows) {
  var body = rows.map(function (row, ri) {
    var cells = row.map(function (cell, ci) {
      var ref = colRef(ci) + (ri + 1);
      if (typeof cell === "number" && isFinite(cell)) return '<c r="' + ref + '"><v>' + cell + "</v></c>";
      return '<c r="' + ref + '" t="inlineStr"><is><t>' + xmlEscape(cell) + "</t></is></c>";
    }).join("");
    return '<row r="' + (ri + 1) + '">' + cells + "</row>";
  }).join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + body + "</sheetData></worksheet>";
}
function exportXLSX() {
  var head = ["Date", "Client", "Project", "Task", "Start", "End", "Duration", "Hours", "Rate", "Amount", "Billable", "Note"];
  var rows = [head];
  exportRows().forEach(function (e) {
    var s = new Date(e.start), en = new Date(e.end);
    rows.push([ymd(s), e.client || "", e.project || "", e.task || "", hm(s), hm(en), fmtDurClock(e.seconds), Math.round((e.seconds / 3600) * 100) / 100, e.rate || 0, Math.round(entryAmount(e) * 100) / 100, e.billable ? "Yes" : "No", e.note || ""]);
  });
  var invRows = [["Client", "Project", "Task", "Hours", "Rate", "Amount"]];
  var groups = groupedInvoice();
  groups.forEach(function (g) { invRows.push([g.client, g.project, g.task, Math.round((g.seconds / 3600) * 100) / 100, g.rate || 0, Math.round(g.amount * 100) / 100]); });
  invRows.push(["TOTAL", "", "", Math.round(groups.reduce(function (s, g) { return s + g.seconds; }, 0) / 3600 * 100) / 100, "", Math.round(groups.reduce(function (s, g) { return s + g.amount; }, 0) * 100) / 100]);
  var files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: "xl/workbook.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Timesheet" sheetId="1" r:id="rId1"/><sheet name="Invoice" sheetId="2" r:id="rId2"/></sheets></workbook>' },
    { name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>' },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml(rows) },
    { name: "xl/worksheets/sheet2.xml", data: sheetXml(invRows) }
  ];
  downloadBlob(zipStore(files), "hourledger-timesheet-" + ymd(new Date()) + ".xlsx");
  setStatus("Excel workbook exported: Timesheet sheet plus Invoice summary sheet.");
}

function addSamples() {
  function at(dayOffset, h, m) { var d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d; }
  function mk(dayOffset, sh, sm, eh, em, client, project, task, rate) {
    var s = at(dayOffset, sh, sm), en = at(dayOffset, eh, em);
    return { id: uid(), client: client, project: project, task: task, note: "Sample entry — edit or delete anytime", rate: rate, billable: true, start: s.toISOString(), end: en.toISOString(), seconds: Math.round((en - s) / 1000) };
  }
  state.entries.push(mk(-1, 9, 0, 10, 30, "Acme Studio", "Website redesign", "Design review", 75));
  state.entries.push(mk(-1, 11, 0, 12, 0, "Acme Studio", "Website redesign", "Frontend fixes", 75));
  state.entries.push(mk(0, 8, 30, 9, 15, "Northwind", "Support retainer", "Client call and follow-up", 60));
  rememberRate("Acme Studio", 75); rememberRate("Northwind", 60);
  save(); renderAll();
  setStatus("3 sample entries added. Delete them anytime — they are only for trying the exports.");
}

function syncInvoiceInputs() {
  var s = state.settings;
  if (!s.invFrom) { var n = new Date(); s.invFrom = ymd(new Date(n.getFullYear(), n.getMonth(), 1)); }
  if (!s.invTo) { var n2 = new Date(); s.invTo = ymd(new Date(n2.getFullYear(), n2.getMonth() + 1, 0)); }
  $("invBusiness").value = s.business || "";
  $("invNumber").value = s.invoiceNo || "INV-001";
  $("invCurrency").value = s.currency || "$";
  $("invFrom").value = s.invFrom; $("invTo").value = s.invTo;
  $("invBillableOnly").checked = s.billableOnly !== false;
}

function init() {
  defaultManualTimes();
  syncInvoiceInputs();
  rebuildClientSelect($("filterClient"), "All clients");
  rebuildClientSelect($("invClient"), "All clients");
  if (state.settings.invClient) $("invClient").value = state.settings.invClient;
  syncRunningUI(); renderTimerDisplay(); renderAll();
  setInterval(renderTimerDisplay, 250);

  $("startBtn").addEventListener("click", startTimer);
  $("stopBtn").addEventListener("click", stopTimer);
  $("clientInput").addEventListener("change", function () { var r = state.clients[$("clientInput").value.trim()]; if (r) $("rateInput").value = r; });
  $("mClient").addEventListener("change", function () { var r = state.clients[$("mClient").value.trim()]; if (r) $("mRate").value = r; });
  $("manualForm").addEventListener("submit", manualSubmit);
  $("cancelEditBtn").addEventListener("click", cancelEdit);
  ["filterClient", "filterFrom", "filterTo"].forEach(function (id) { $(id).addEventListener("change", renderEntries); });
  $("filterSearch").addEventListener("input", renderEntries);
  $("clearFiltersBtn").addEventListener("click", function () { $("filterClient").value = "__ALL__"; $("filterFrom").value = ""; $("filterTo").value = ""; $("filterSearch").value = ""; renderEntries(); });
  $("sampleBtn").addEventListener("click", addSamples);
  $("exportCsvBtn").addEventListener("click", exportCSV);
  $("exportXlsxBtn").addEventListener("click", exportXLSX);
  $("exportJsonBtn").addEventListener("click", exportJSON);
  $("importFile").addEventListener("change", function () { importJSON(this.files && this.files[0]); this.value = ""; });
  $("clearAllBtn").addEventListener("click", function () {
    if (!confirm("Delete ALL entries? Export a backup first. This cannot be undone.")) return;
    state.entries = []; state.running = null; editingId = null; save();
    cancelEdit(); syncRunningUI(); renderTimerDisplay(); renderAll(); setStatus("All entries deleted.");
  });
  ["invBusiness", "invNumber"].forEach(function (id) { $(id).addEventListener("input", function () { saveInvoiceSettings(); renderInvoice(); }); });
  ["invCurrency", "invFrom", "invTo", "invClient", "invBillableOnly"].forEach(function (id) { $(id).addEventListener("change", function () { saveInvoiceSettings(); renderInvoice(); renderEntries(); }); });
  $("printInvoiceBtn").addEventListener("click", function () { window.print(); });

  if ("serviceWorker" in navigator) {
    try { navigator.serviceWorker.register("sw.js"); } catch (e) {}
  }
}
document.addEventListener("DOMContentLoaded", init);
