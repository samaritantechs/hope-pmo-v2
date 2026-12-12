// =====================================================================================
// REFERENCE ONLY -- NOT PART OF THIS SYSTEM, NOT RUN BY ANYTHING HERE.
//
// This is the legacy "HOPE Fleet Management System" Google Apps Script backend (Code.gs),
// pasted by the owner in the chat on 12 Dec 2026 as reference material for item 9 of that
// day's standing order (CHAT.md section 2): the driver/fleet feature, which the owner's own
// words put LAST in the build order ("START WITH THE SYSTEM ISSUES then finish with the
// drivers switch"). It is filed here, unused, so the chat that eventually builds item 9 can
// read it without it ever having lived only in a conversation that could be lost.
//
// It already shows the thing CHAT.md's own note about item 9 warns against: a SEPARATE
// staff/team/zone register (StaffDatabase, ZoneCodes, StaffTeamMap -- all plain Sheets
// tabs read by name, with brittle positional/formula-based staff IDs this file's own
// "remap" and "freeze" functions exist to patch over) instead of this system's own
// staff_registry/teams/access_codes. When item 9 is built, that is reused, one definition
// in one place -- never a second register, per the owner's own order.
//
// ONE LINE REDACTED ON THE WAY IN: the legacy app's real ADMIN_LOGIN_CODE (a working
// credential for a live or recently-live system) was a hard-coded plaintext constant in
// the original paste. This is a public repository (CLAUDE.md section 2), so it is replaced
// below with a placeholder rather than committed. Everything else is reproduced exactly as
// pasted -- no other secret, key, Drive/Sheet ID, phone number, email address or staff name
// was found in it (a plain business-logic file for a Sheets-backed fleet app).
// =====================================================================================

// =====================================================
// HOPE MICROCREDIT FLEET MANAGEMENT SYSTEM — Code.gs v2.2
// New in v2.2:
//  - StaffDatabase column AUTO-DETECTION by header row
//    (fixes wrong roles + staff names showing IDs)
//  - Driver names everywhere (vehicles return driver name)
//  - Vehicle Management driver list filtered by role=Driver
//  - 3 photos compulsory on all operational reports
//  - getStaffByZone returns id+name+role for accident forms
//  - One-time submission tokens (no duplicate submissions)
//  - Script locks around ID generation
// =====================================================

// ==============================
// CONSTANTS & CONFIGURATION
// ==============================
var STAFF_DB_SHEET_NAME        = 'StaffDatabase';
var ZONE_CODES_SHEET_NAME      = 'ZoneCodes';
var VEHICLES_SHEET_NAME        = 'Vehicles';
var STAFF_TEAM_MAP_SHEET_NAME  = 'StaffTeamMap';
var FAULT_REPORTS_SHEET_NAME   = 'FaultReports';
var GARAGE_BILLS_SHEET_NAME    = 'GarageBills';
var MILEAGE_LOG_SHEET_NAME     = 'MileageLog';
var FUEL_LOG_SHEET_NAME        = 'FuelLog';
var CAR_WASH_LOG_SHEET_NAME    = 'CarWashLog';
var ACCIDENT_LOG_SHEET_NAME    = 'ACCIDENTLOG';
var EQUIPMENT_INVENTORY_SHEET_NAME = 'EquipmentInventory';
var LICENCE_TRACKER_SHEET_NAME = 'LicenceTracker';
var PHOTOS_FOLDER_NAME         = 'FleetPhotos';
var SETTINGS_SHEET_NAME        = 'AppSettings';
var PROFILE_PHOTOS_FOLDER_NAME = 'FleetProfilePhotos';

var ADMIN_LOGIN_CODE = '<REDACTED -- this was the legacy app's real admin login code; ask the owner for it out of band if it is ever needed, never commit a real one here>';

// FALLBACK StaffDatabase column indexes (1-based) — used only when
// header auto-detection cannot find the column by name.
var STAFF_DB_ID_COL    = 2;   // B
var STAFF_DB_NAME_COL  = 3;   // C
var STAFF_DB_ROLES_COL = 6;   // F
var STAFF_DB_ZONE_COL  = 10;  // J
var STAFF_DB_PHOTO_COL = 11;  // K

// StaffTeamMap column indexes (1-based)
var MAP_STAFFID_COL = 1; // A
var MAP_TEAM_COL    = 2; // B

// ==============================
// SMALL UTILITIES
// ==============================

/** Get a sheet safely; returns null instead of throwing. */
function safeSheet(name) {
  try { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
  catch (e) { return null; }
}

/** Get all values from a sheet safely; returns [] if missing/empty. */
function safeValues(name) {
  var sh = safeSheet(name);
  if (!sh || sh.getLastRow() < 1) return [];
  return sh.getDataRange().getValues();
}

/** Normalize ANY cell (Date object or string) to 'yyyy-MM-dd'. */
function toDateStr(cell) {
  if (cell instanceof Date) {
    return Utilities.formatDate(cell, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  var s = String(cell || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  var d = new Date(s);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return s;
}

/** Parse a cell into a Date safely; null if invalid. */
function toDateObj(cell) {
  if (cell instanceof Date) return cell;
  var d = new Date(cell);
  return isNaN(d.getTime()) ? null : d;
}

function todayStr() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/** Normalize an ID for matching: trim, uppercase, drop trailing .0 */
function normId(x) {
  var s = String(x == null ? '' : x);
  // Remove ALL whitespace anywhere (incl. non-breaking space + zero-width chars),
  // which are the usual reason a pasted ID fails to match. Then upper-case.
  s = s.replace(/[\s\u00A0\u200B\u200C\u200D\uFEFF]/g, '').toUpperCase();
  s = s.replace(/[\u2044\uFF0F\u2215]/g, '/'); // normalise fraction/fullwidth slashes to '/'
  if (/^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, ''); // 1001.0 -> 1001
  return s;
}

/** True if a cell value looks like an identifier (no spaces, not too long). */
function idLike_(v) {
  var s = String(v == null ? '' : v).trim();
  return !!s && s.length <= 24 && !/\s/.test(s);
}

/** Run fn under a script lock (prevents race conditions on ID generation). */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try { return fn(); }
  finally { lock.releaseLock(); }
}

/**
 * DOUBLE-SUBMISSION GUARD.
 * The frontend sends a one-time token with each submission. If the same
 * token arrives twice (double click / repeated press), the second call
 * is rejected before anything is written.
 */
function consumeToken_(token) {
  if (!token) return; // older clients without tokens
  var cache = CacheService.getScriptCache();
  var key = 'tok_' + String(token);
  if (cache.get(key)) {
    throw new Error('This report was already submitted. Duplicate submission blocked.');
  }
  cache.put(key, '1', 600); // remember for 10 minutes
}

/** Require a minimum number of photo URLs in a comma-joined string. */
function requirePhotos_(photoStr, n) {
  var arr = String(photoStr || '').split(',').filter(function(u) { return u.trim() !== ''; });
  if (arr.length < n) throw new Error('At least ' + n + ' photos are required for this report.');
}

// =====================================================
// STAFF ROSTER COLUMN DETECTION + MULTI-SHEET RESOLUTION
// Names/roles are resolved from the primary StaffDatabase AND from any
// OTHER tab that looks like a staff roster (has both an ID and a Name
// column and isn't a known system sheet). This fixes the case where a
// newer batch of staff was entered in a second tab: their names now
// resolve everywhere instead of falling back to the raw ID.
// =====================================================

/** Detect id/name/role/zone/photo column indexes from a header row (-1 if absent). */
function detectCols_(headers) {
  var cols = { id:-1, name:-1, role:-1, zone:-1, photo:-1 };
  var found = {};
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i]).toLowerCase().trim();
    if (!h) continue;
    if (!found.id && (h === 'id' || /staff.*id|employee.*id|emp.*id|^id\s*(no|number|#)?$|namba.*ya.*mfanyakazi|kitambulisho/.test(h))) {
      cols.id = i; found.id = true;
    } else if (!found.name && /name|jina/.test(h) && !/user\s*name|file|sheet/.test(h)) {
      cols.name = i; found.name = true;
    } else if (!found.role && /role|position|cheo|designation|title/.test(h)) {
      cols.role = i; found.role = true;
    } else if (!found.zone && /zone|kanda|branch|region/.test(h)) {
      cols.zone = i; found.zone = true;
    } else if (!found.photo && /photo|picture|image|picha|avatar/.test(h)) {
      cols.photo = i; found.photo = true;
    }
  }
  return cols;
}

/** Known system sheets that are never staff rosters. */
function systemSheetNames_() {
  return [ZONE_CODES_SHEET_NAME, VEHICLES_SHEET_NAME, STAFF_TEAM_MAP_SHEET_NAME, FAULT_REPORTS_SHEET_NAME,
    GARAGE_BILLS_SHEET_NAME, MILEAGE_LOG_SHEET_NAME, FUEL_LOG_SHEET_NAME, CAR_WASH_LOG_SHEET_NAME,
    ACCIDENT_LOG_SHEET_NAME, EQUIPMENT_INVENTORY_SHEET_NAME, LICENCE_TRACKER_SHEET_NAME,
    SETTINGS_SHEET_NAME, 'FuelCards', 'TyrePurchases', 'AuditLog'];
}

// Primary StaffDatabase columns (detected, with hard-coded fallbacks).
var STAFF_COLS_MEMO_ = null;
function getStaffCols_() {
  if (STAFF_COLS_MEMO_) return STAFF_COLS_MEMO_;
  var cols = {
    id:    STAFF_DB_ID_COL - 1,
    name:  STAFF_DB_NAME_COL - 1,
    role:  STAFF_DB_ROLES_COL - 1,
    zone:  STAFF_DB_ZONE_COL - 1,
    photo: STAFF_DB_PHOTO_COL - 1
  };
  var sh = safeSheet(STAFF_DB_SHEET_NAME);
  if (sh && sh.getLastRow() >= 1 && sh.getLastColumn() >= 1) {
    var d = detectCols_(sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]);
    if (d.id    >= 0) cols.id    = d.id;
    if (d.name  >= 0) cols.name  = d.name;
    if (d.role  >= 0) cols.role  = d.role;
    if (d.zone  >= 0) cols.zone  = d.zone;
    if (d.photo >= 0) cols.photo = d.photo;
  }
  STAFF_COLS_MEMO_ = cols;
  return cols;
}

// List of staff-roster sheets: primary first (priority), then any other
// non-system tab whose header row has BOTH an ID and a Name column.
var STAFF_ROSTERS_MEMO_ = null;
function staffRosterSheets_() {
  if (STAFF_ROSTERS_MEMO_) return STAFF_ROSTERS_MEMO_;
  var out = [{ name: STAFF_DB_SHEET_NAME, cols: getStaffCols_() }];
  var system = systemSheetNames_();
  try {
    var sheets = SpreadsheetApp.getActiveSpreadsheet().getSheets();
    for (var s = 0; s < sheets.length; s++) {
      var nm = sheets[s].getName();
      if (nm === STAFF_DB_SHEET_NAME) continue;
      if (system.indexOf(nm) !== -1) continue;
      if (sheets[s].getLastRow() < 1 || sheets[s].getLastColumn() < 1) continue;
      var d = detectCols_(sheets[s].getRange(1, 1, 1, sheets[s].getLastColumn()).getValues()[0]);
      if (d.id >= 0 && d.name >= 0) out.push({ name: nm, cols: d });
    }
  } catch (e) {}
  STAFF_ROSTERS_MEMO_ = out;
  return out;
}

/** Name for a row: detected name column, else the longest name-like cell. */
function nameFromRowCols_(row, cols) {
  var nm = String(row[cols.name] == null ? '' : row[cols.name]).trim();
  if (nm) return nm;
  var best = '';
  for (var k = 0; k < row.length; k++) {
    if (k === cols.id) continue;
    var v = String(row[k] == null ? '' : row[k]).trim();
    if (!v) continue;
    if (/[A-Za-z\u00C0-\u024F]/.test(v) && !/^[0-9.\-\/]+$/.test(v) && v.length > best.length) best = v;
  }
  return best;
}

// staffId -> staffName, scanning every roster sheet (primary wins ties).
var STAFF_NAME_MAP_MEMO_ = null;
function buildStaffNameMap_() {
  if (STAFF_NAME_MAP_MEMO_) return STAFF_NAME_MAP_MEMO_;
  var rosters = staffRosterSheets_();
  var map = {};
  for (var s = 0; s < rosters.length; s++) {
    var cols = rosters[s].cols;
    var data = safeValues(rosters[s].name);
    // Pass 1 — detected ID column authoritative
    for (var i = 1; i < data.length; i++) {
      var nm = nameFromRowCols_(data[i], cols);
      if (!nm) continue;
      var id = normId(data[i][cols.id]);
      if (id && !map[id]) map[id] = nm;
    }
    // Pass 2 — any other ID-like cell in the row
    for (var j = 1; j < data.length; j++) {
      var nm2 = nameFromRowCols_(data[j], cols);
      if (!nm2) continue;
      for (var k = 0; k < data[j].length; k++) {
        if (k === cols.id || k === cols.name) continue;
        if (!idLike_(data[j][k])) continue;
        var key = normId(data[j][k]);
        if (key && !map[key]) map[key] = nm2;
      }
    }
  }
  STAFF_NAME_MAP_MEMO_ = map;
  return map;
}

// staffId -> role (lowercased), scanning every roster sheet (primary wins ties).
var STAFF_ROLE_MAP_MEMO_ = null;
function buildStaffRoleMap_() {
  if (STAFF_ROLE_MAP_MEMO_) return STAFF_ROLE_MAP_MEMO_;
  var rosters = staffRosterSheets_();
  var map = {};
  for (var s = 0; s < rosters.length; s++) {
    var cols = rosters[s].cols;
    var data = safeValues(rosters[s].name);
    for (var i = 1; i < data.length; i++) {
      var role = cols.role >= 0 ? String(data[i][cols.role] == null ? '' : data[i][cols.role]).trim().toLowerCase() : '';
      var id = normId(data[i][cols.id]);
      if (id && !(id in map)) map[id] = role;
    }
    for (var j = 1; j < data.length; j++) {
      var role2 = cols.role >= 0 ? String(data[j][cols.role] == null ? '' : data[j][cols.role]).trim().toLowerCase() : '';
      for (var k = 0; k < data[j].length; k++) {
        if (k === cols.id || k === cols.name) continue;
        if (!idLike_(data[j][k])) continue;
        var key = normId(data[j][k]);
        if (key && !(key in map)) map[key] = role2;
      }
    }
  }
  STAFF_ROLE_MAP_MEMO_ = map;
  return map;
}

// ==============================
// WEB APP ENTRY POINT
// ==============================
function doGet(e) {
  var t = HtmlService.createTemplateFromFile('Index');
  t.userData    = JSON.stringify(getStaffTeamMapDirect());
  t.loadingTime = getLoadingTime();
  return t.evaluate()
      .setTitle('HOPE FLEET MANAGEMENT')
      .setFaviconUrl('https://img.icons8.com/color/48/car--v1.png')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ==============================
// APP SETTINGS
// ==============================
function getLoadingTime() {
  var data = safeValues(SETTINGS_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'loadingTime') return Number(data[i][1]) || 2000;
  }
  return 2000;
}

function setLoadingTime(ms) {
  var sheet = safeSheet(SETTINGS_SHEET_NAME);
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SETTINGS_SHEET_NAME);
    sheet.appendRow(['key', 'value']);
  }
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'loadingTime') {
      sheet.getRange(i + 1, 2).setValue(ms);
      return 'Loading time updated to ' + ms + 'ms';
    }
  }
  sheet.appendRow(['loadingTime', ms]);
  return 'Loading time set to ' + ms + 'ms';
}

function getAppSettings() {
  var data = safeValues(SETTINGS_SHEET_NAME);
  var settings = { loadingTime: 2000, logoUrl: '' };
  for (var i = 1; i < data.length; i++) {
    var key = String(data[i][0]).trim();
    if (key === 'loadingTime') settings.loadingTime = Number(data[i][1]) || 2000;
    if (key === 'directUrl')   settings.logoUrl = data[i][1] || '';
  }
  return settings;
}

// ==============================
// CANONICAL WEB APP URL (for hard reload)
// Returns the deployed /exec URL so the client can reload the
// OUTER Google frame instead of the sandboxed iframe.
// ==============================
function getScriptUrl() {
  try { return ScriptApp.getService().getUrl(); }
  catch (e) { return ''; }
}

// ==============================
// AUTO-SYNC SETTING (admin-controlled, seconds)
// 0 = off; minimum 5s enforced on BOTH client and server.
// ==============================
function getAutoSyncSeconds() {
  var data = safeValues(SETTINGS_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'autoSyncSeconds') return Number(data[i][1]) || 0;
  }
  return 0;
}

function setAutoSyncSeconds(s) {
  var n = parseInt(s, 10);
  if (isNaN(n) || n < 0) n = 0;
  if (n > 0 && n < 5) n = 5; // enforce 5s minimum when enabled
  var sheet = safeSheet(SETTINGS_SHEET_NAME);
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SETTINGS_SHEET_NAME);
    sheet.appendRow(['key', 'value']);
  }
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'autoSyncSeconds') {
      sheet.getRange(i + 1, 2).setValue(n);
      return n;
    }
  }
  sheet.appendRow(['autoSyncSeconds', n]);
  return n;
}

// ==============================
// LANGUAGE STRINGS
// ==============================
function getLanguageStrings() {
  return {
    en: {
      loginTitle: 'HOPE FLEET MANAGEMENT', loginCode: 'Login Code', loginBtn: 'Login',
      invalidCode: 'Invalid login code. Please try again.', language: 'Kiswahili',
      logout: 'Logout', welcome: 'Welcome, ',
      menuDashboard: 'Dashboard', menuZoneSetup: 'Zone & Team Setup', menuUserMgmt: 'User Management',
      menuVehicles: 'Vehicle Management', menuUserReport: 'User Report', menuLicenceExpiry: 'Licence Expiry',
      menuFuelCards: 'Fuel Cards', menuTyre: 'Tyre Exchange', menuLogo: 'Upload Logo',
      menuAuditLog: 'Audit Log', menuLinkCheck: 'Staff Link Check', menuMorning: 'Morning Mileage', menuEvening: 'Evening Mileage',
      menuFuel: 'Log Fuel', menuWash: 'Log Car Wash', menuFault: 'Report Fault',
      menuMechanic: 'Garage Mechanic', menuAccident: 'Report Accident', menuEquip: 'Equipment & Licence',
      menuReports: 'Download Reports', menuSettings: 'App Settings', menuRoles: 'Staff & Roles',
      driver: 'Driver', vehicle: 'Vehicle', zone: 'Zone', team: 'Team', comments: 'Comments',
      submit: 'Submit', cancel: 'Cancel', save: 'Save', delete: 'Delete', edit: 'Edit', actions: 'Actions',
      morningTitle: 'Morning Mileage', startMileage: 'Start Mileage (km)',
      oilOK: 'Engine Oil OK', waterOK: 'Water/Coolant OK', tyresOK: 'Tyres OK',
      eveningTitle: 'Evening Mileage', endMileage: 'End Mileage (km)',
      fuelTitle: 'Log Fuel', litres: 'Litres', cost: 'Cost (TZS)', receiptPhoto: 'Photos (minimum 3)',
      washTitle: 'Log Car Wash', washCost: 'Car Wash Cost (TZS)', washPhotos: 'Car Wash Photos (minimum 3)',
      faultTitle: 'Report Fault', faultType: 'Fault Type', description: 'Description', status: 'Status',
      addAnother: 'Add Another Fault', pending: 'Pending', needsGarage: 'Needs Garage', resolved: 'Resolved',
      mechanicTitle: 'Garage Bill (Date Range)', fromDate: 'From Date', toDate: 'To Date',
      showFaults: 'Show Faults', noFaults: 'No faults found in this date range.',
      saveBill: 'Save Bill & Resolve Faults',
      accidentTitle: 'Report Accident', accidentDate: 'Date of Accident', accidentTime: 'Time (24hrs)',
      staffName: 'Staff Name', position: 'Position', activity: 'Activity at Time of Accident',
      location: 'Accident Location', accidentType: 'Type of Accident', cause: 'Cause of Accident',
      injuryDamage: 'Injury / Damage Details', witnesses: 'Witnesses', reportedBy: 'Reported By',
      correctiveAction: 'Corrective / Preventive Action', accidentPhotos: 'Accident Photos (minimum 3)',
      yes: 'Yes', no: 'No',
      equipTitle: 'Equipment & Licence Check', equipInventory: 'Equipment Inventory',
      spareTyre: 'Spare Tyre Available', wheelSpanner: 'Wheel Spanner', triangle: 'Triangle',
      fireExtinguisher: 'Fire Extinguisher', saveEquip: 'Save Equipment Check',
      licenceInfo: 'Licence Information', licenceNumber: 'Licence Number', expiryDate: 'Expiry Date',
      renewalStatus: 'Renewal Status', valid: 'Valid', expiring: 'Expiring', expired: 'Expired',
      saveLicence: 'Save Licence Record', zoneManagementTitle: 'Zone & Team Setup',
      addZone: 'Add Zone/Team', helpTitle: 'User Guide'
    },
    sw: {
      loginTitle: 'HOPE MFUMO WA USIMAMIZI WA MAGARI', loginCode: 'Nambari ya Kuingia', loginBtn: 'Ingia',
      invalidCode: 'Nambari batili. Tafadhali jaribu tena.', language: 'English',
      logout: 'Toka', welcome: 'Karibu, ',
      menuDashboard: 'Dashibodi', menuZoneSetup: 'Mipangilio ya Kanda na Timu', menuUserMgmt: 'Usimamizi wa Watumiaji',
      menuVehicles: 'Usimamizi wa Magari', menuUserReport: 'Ripoti ya Watumiaji', menuLicenceExpiry: 'Leseni Zinazoisha',
      menuFuelCards: 'Kadi za Mafuta', menuTyre: 'Ununuzi wa Matairi', menuLogo: 'Pakia Nembo',
      menuAuditLog: 'Kumbukumbu ya Audit', menuLinkCheck: 'Ukaguzi wa Viungo vya Wafanyakazi', menuMorning: 'Maili Asubuhi', menuEvening: 'Maili Jioni',
      menuFuel: 'Weka Mafuta', menuWash: 'Osha Gari', menuFault: 'Ripoti Hitilafu',
      menuMechanic: 'Fundi Garage', menuAccident: 'Ripoti Ajali', menuEquip: 'Vifaa na Leseni',
      menuReports: 'Pakua Ripoti', menuSettings: 'Mipangilio', menuRoles: 'Wafanyakazi na Majukumu',
      driver: 'Dereva', vehicle: 'Gari', zone: 'Kanda', team: 'Timu', comments: 'Maoni',
      submit: 'Wasilisha', cancel: 'Ghairi', save: 'Hifadhi', delete: 'Futa', edit: 'Hariri', actions: 'Vitendo',
      morningTitle: 'Maili Asubuhi', startMileage: 'Maili ya Kuanza (km)',
      oilOK: 'Mafuta ya Injini Sawa', waterOK: 'Maji/Kipozezi Sawa', tyresOK: 'Matairi Sawa',
      eveningTitle: 'Maili Jioni', endMileage: 'Maili ya Mwisho (km)',
      fuelTitle: 'Weka Mafuta', litres: 'Lita', cost: 'Gharama (TZS)', receiptPhoto: 'Picha (angalau 3)',
      washTitle: 'Osha Gari', washCost: 'Gharama ya Kuosha (TZS)', washPhotos: 'Picha za Kuosha (angalau 3)',
      faultTitle: 'Ripoti Hitilafu', faultType: 'Aina ya Hitilafu', description: 'Maelezo', status: 'Hali',
      addAnother: 'Ongeza Hitilafu Nyingine', pending: 'Inasubiri', needsGarage: 'Inahitaji Garage', resolved: 'Imesuluhishwa',
      mechanicTitle: 'Bili ya Garage', fromDate: 'Kuanzia Tarehe', toDate: 'Hadi Tarehe',
      showFaults: 'Onyesha Hitilafu', noFaults: 'Hakuna hitilafu katika muda huu.',
      saveBill: 'Hifadhi Bili na Suluhisha',
      accidentTitle: 'Ripoti Ajali', accidentDate: 'Tarehe ya Ajali', accidentTime: 'Saa (24h)',
      staffName: 'Jina la Mfanyakazi', position: 'Nafasi', activity: 'Shughuli Wakati wa Ajali',
      location: 'Mahali pa Ajali', accidentType: 'Aina ya Ajali', cause: 'Chanzo cha Ajali',
      injuryDamage: 'Maelezo ya Majeruhi/Uharibifu', witnesses: 'Mashahidi', reportedBy: 'Imeripotiwa na',
      correctiveAction: 'Hatua ya Kurekebisha', accidentPhotos: 'Picha za Ajali (angalau 3)',
      yes: 'Ndiyo', no: 'Hapana',
      equipTitle: 'Vifaa na Leseni', equipInventory: 'Orodha ya Vifaa',
      spareTyre: 'Spare Tyre Ipo', wheelSpanner: 'Spana ya Gurudumu', triangle: 'Triangle',
      fireExtinguisher: 'Kizima Moto', saveEquip: 'Hifadhi Vifaa',
      licenceInfo: 'Taarifa za Leseni', licenceNumber: 'Nambari ya Leseni', expiryDate: 'Tarehe ya Mwisho',
      renewalStatus: 'Hali ya Usasishaji', valid: 'Halali', expiring: 'Inakaribia Kuisha', expired: 'Imeisha',
      saveLicence: 'Hifadhi Leseni', zoneManagementTitle: 'Mipangilio ya Kanda na Timu',
      addZone: 'Ongeza Kanda/Timu', helpTitle: 'Mwongozo wa Mtumiaji'
    }
  };
}

// ==============================
// LOGIN
// ==============================
function login(code) {
  if (code === ADMIN_LOGIN_CODE) return { role: 'Admin', name: 'Administrator' };
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    var loginCode = String(data[i][6]).trim(); // column G
    if (loginCode && loginCode === code) {
      var team = data[i][3], zone = data[i][0], leader = data[i][5];
      var adv = String(data[i][1]).trim(), staffL = String(data[i][2]).trim();
      if (team === 'FLEET_MGR') return { role: 'FleetManager', name: 'Fleet Manager' };
      if (adv && staffL) return { role: 'Leader', zone: zone, leader: leader, teams: getTeamsForZone(zone), name: leader };
      return { role: 'Driver', team: team, zone: zone, drivers: getMappedDriversByTeam(team), name: team };
    }
  }
  return null;
}

function getTeamsForZone(zone) {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  var teams = [];
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === zone) {
      var t = String(data[i][3]).trim();
      if (t && teams.indexOf(t) === -1) teams.push(t);
    }
  }
  return teams.sort();
}

// ==============================
// FETCH DATA HELPERS
// ==============================

/**
 * Staff of a zone — returns id + NAME + ROLE (sorted by name).
 * Used by accident form to populate Staff Name and Reported By
 * dropdowns with everyone in the driver's zone.
 */
function getStaffByZone(zone) {
  var c = getStaffCols_();
  var data = safeValues(STAFF_DB_SHEET_NAME);
  var z = String(zone || '').trim().toLowerCase();
  var staffList = [];
  for (var i = 1; i < data.length; i++) {
    var rowZone = String(data[i][c.zone] == null ? '' : data[i][c.zone]).trim().toLowerCase();
    var name = String(data[i][c.name] == null ? '' : data[i][c.name]).trim();
    if (!name) continue;
    if (rowZone === z) {
      staffList.push({
        id: data[i][c.id],
        name: name,
        role: String(data[i][c.role] == null ? '' : data[i][c.role]).trim()
      });
    }
  }
  staffList.sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); });
  return staffList;
}

function getStaffNameById(staffId) {
  var map = buildStaffNameMap_();
  return map[normId(staffId)] || null;
}

function getMappedDriversByTeam(team) {
  var data = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  var drivers = [];
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][MAP_TEAM_COL - 1]).trim().toLowerCase() === String(team).trim().toLowerCase()) {
      drivers.push(data[i][MAP_STAFFID_COL - 1]);
    }
  }
  return drivers;
}

/** Mapped staff of a team with their NAMES (single sheet read). */
function getMappedDriversWithNamesByTeam(team) {
  var ids = getMappedDriversByTeam(team);
  var nameMap = buildStaffNameMap_();
  var result = [];
  for (var i = 0; i < ids.length; i++) {
    var key = normId(ids[i]);
    result.push({ id: ids[i], name: nameMap[key] || String(ids[i]) });
  }
  result.sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); });
  return result;
}

/**
 * Mapped staff of a team whose DB role is Driver — used by
 * Vehicle Management so only actual drivers can be assigned.
 * Falls back to all mapped staff if none are tagged Driver yet,
 * so the dropdown is never empty while roles are being set up.
 */
function getDriversForTeamByRole(team) {
  var all = getMappedDriversWithNamesByTeam(team);
  var roleMap = buildStaffRoleMap_();
  var drivers = all.filter(function(d) {
    var r = roleMap[normId(d.id)] || '';
    return r.indexOf('driver') !== -1 || r.indexOf('dereva') !== -1;
  });
  return { drivers: (drivers.length ? drivers : all), filtered: drivers.length > 0 };
}

/** Distinct roles actually present in StaffDatabase (sorted). */
function getDistinctRoles() {
  var c = getStaffCols_();
  var data = safeValues(STAFF_DB_SHEET_NAME);
  var set = {};
  for (var i = 1; i < data.length; i++) {
    var r = String(data[i][c.role] == null ? '' : data[i][c.role]).trim();
    if (r) set[r] = true;
  }
  return Object.keys(set).sort();
}

/**
 * Vehicles — positional mapping + driver NAME resolution.
 */
function getAllVehicles() {
  var data = safeValues(VEHICLES_SHEET_NAME);
  var nameMap = buildStaffNameMap_();
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    if (!String(data[i][0]).trim() && !String(data[i][1]).trim()) continue;
    var driverId = data[i][5] || '';
    rows.push({
      VehicleID:          data[i][0] || '',
      PlateNo:            data[i][1] || '',
      Type:               data[i][2] || '',
      Team:               data[i][3] || '',
      Zone:               data[i][4] || '',
      AssignedDriverID:   driverId,
      AssignedDriverName: driverId ? (nameMap[normId(driverId)] || String(driverId)) : '',
      CurrentOdometer:    data[i][6] || 0,
      Status:             data[i][7] || 'Active',
      InsuranceExpiry:    data[i][8] ? toDateStr(data[i][8]) : '',
      _rowIndex: i + 1
    });
  }
  return rows;
}

function getTeamVehicles(team) {
  var data = safeValues(VEHICLES_SHEET_NAME);
  var vehicles = [];
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === String(team).trim()) {
      var odo = data[i][6];
      if ((odo === '' || odo === null || odo === undefined) && !isNaN(Number(data[i][5])) && data[i][5] !== '') {
        odo = data[i][5];
      }
      vehicles.push({
        vehicleId: data[i][0],
        plateNo: data[i][1],
        type: data[i][2],
        currentOdometer: odo || 0
      });
    }
  }
  return vehicles;
}

function getAllTeams() {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  var teams = [];
  for (var i = 1; i < data.length; i++) {
    var t = String(data[i][3]).trim();
    if (t && t !== 'FLEET_MGR' && teams.indexOf(t) === -1) teams.push(t);
  }
  return teams.sort();
}

function getZoneByTeam(team) {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === String(team).trim()) return { zone: data[i][0] };
  }
  return { zone: '' };
}

function getAllZones() {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  var zones = [];
  for (var i = 1; i < data.length; i++) {
    var z = String(data[i][0]).trim();
    if (z && zones.indexOf(z) === -1) zones.push(z);
  }
  return zones.sort();
}

function getNextVehicleId() {
  var data = safeValues(VEHICLES_SHEET_NAME);
  var maxNum = 0;
  for (var i = 1; i < data.length; i++) {
    var vid = String(data[i][0]);
    if (vid.match(/^V\d+$/)) {
      var n = parseInt(vid.substring(1));
      if (n > maxNum) maxNum = n;
    }
  }
  return 'V' + (maxNum + 1);
}

// ==============================
// DUPLICATE CHECK HELPERS (date-normalized)
// ==============================
function hasMorningMileageToday(vehicleId) {
  var data = safeValues(MILEAGE_LOG_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === 'Morning' &&
        String(data[i][5]).trim() === String(vehicleId).trim() &&
        toDateStr(data[i][1]) === today) return true;
  }
  return false;
}

function hasEveningMileageToday(vehicleId) {
  var data = safeValues(MILEAGE_LOG_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][3]).trim() === 'Evening' &&
        String(data[i][5]).trim() === String(vehicleId).trim() &&
        toDateStr(data[i][1]) === today) return true;
  }
  return false;
}

function hasCarWashToday(vehicleId) {
  var data = safeValues(CAR_WASH_LOG_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][4]).trim() === String(vehicleId).trim() && toDateStr(data[i][1]) === today) return true;
    if (String(data[i][5]).trim() === String(vehicleId).trim() && toDateStr(data[i][1]) === today) return true;
  }
  return false;
}

function hasEquipmentCheckToday(vehicleId) {
  var data = safeValues(EQUIPMENT_INVENTORY_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim() === String(vehicleId).trim() && toDateStr(data[i][2]) === today) return true;
  }
  return false;
}

function hasDuplicateLicence(vehicleId, licenceNumber, expiryDate, renewalStatus) {
  var data = safeValues(LICENCE_TRACKER_SHEET_NAME);
  var dayAgo = new Date(Date.now() - 24*60*60*1000);
  for (var i = 1; i < data.length; i++) {
    var rowDate = toDateObj(data[i][6]);
    if (String(data[i][1]).trim() === String(vehicleId).trim() &&
        String(data[i][2]).trim() === String(licenceNumber).trim() &&
        toDateStr(data[i][3]) === expiryDate &&
        String(data[i][4]).trim() === renewalStatus &&
        rowDate && rowDate >= dayAgo) return true;
  }
  return false;
}

// =====================================================
// SAVE FUNCTIONS
// All operational saves now:
//  1. consume a one-time submission token (no duplicates)
//  2. require minimum 3 photos where applicable
// =====================================================
function saveMorningMileage(formData) {
  consumeToken_(formData.token);
  requirePhotos_(formData.photoURLs, 3);
  if (hasMorningMileageToday(formData.vehicleId)) throw new Error('Morning mileage already submitted today.');
  var sheet = safeSheet(MILEAGE_LOG_SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + MILEAGE_LOG_SHEET_NAME + '" not found.');
  var now = new Date();
  sheet.appendRow(['', todayStr(), Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss'),
    'Morning', formData.driverId, formData.vehicleId, formData.plateNo, formData.team, formData.zone,
    formData.mileage, formData.oilOK || false, formData.waterOK || false, formData.tyresOK || false,
    formData.comments || '', formData.photoURLs || '']);
  return 'Morning mileage recorded.';
}

function saveEveningMileage(formData) {
  consumeToken_(formData.token);
  requirePhotos_(formData.photoURLs, 3);
  if (hasEveningMileageToday(formData.vehicleId)) throw new Error('Evening mileage already submitted today.');
  var sheet = safeSheet(MILEAGE_LOG_SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + MILEAGE_LOG_SHEET_NAME + '" not found.');
  var now = new Date();
  sheet.appendRow(['', todayStr(), Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss'),
    'Evening', formData.driverId, formData.vehicleId, formData.plateNo, formData.team, formData.zone,
    formData.mileage, '', '', '', formData.comments || '', formData.photoURLs || '']);
  updateVehicleOdometer(formData.vehicleId, formData.mileage);
  return 'Evening mileage recorded.';
}

function updateVehicleOdometer(vehicleId, newOdo) {
  var sheet = safeSheet(VEHICLES_SHEET_NAME);
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(vehicleId).trim()) {
      sheet.getRange(i + 1, 7).setValue(newOdo); // column G = CurrentOdometer
      break;
    }
  }
}

function saveFuelLog(formData) {
  consumeToken_(formData.token);
  var photos = formData.photoURLs || formData.photoURL || '';
  requirePhotos_(photos, 3);
  var sheet = safeSheet(FUEL_LOG_SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + FUEL_LOG_SHEET_NAME + '" not found.');
  var now = new Date();
  sheet.appendRow(['', todayStr(), Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss'),
    formData.driverId, formData.vehicleId, formData.plateNo, formData.team, formData.zone,
    formData.litres, formData.cost, photos]);
  try { deductFuelCardBalance(formData.team, formData.cost); } catch(e) {}
  return 'Fuel log saved.';
}

function saveCarWashLog(formData) {
  consumeToken_(formData.token);
  requirePhotos_(formData.photoURLs, 3);
  if (hasCarWashToday(formData.vehicleId)) throw new Error('Car wash already recorded today.');
  var sheet = safeSheet(CAR_WASH_LOG_SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + CAR_WASH_LOG_SHEET_NAME + '" not found.');
  var now = new Date();
  sheet.appendRow(['', todayStr(), Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss'),
    formData.driverId, formData.vehicleId, formData.plateNo, formData.team, formData.zone,
    formData.cost, formData.photoURLs || '']);
  return 'Car wash log saved.';
}

function saveFaults(faultsArray, vehicleId, driverId, team, zone, photoURLs, token) {
  consumeToken_(token);
  requirePhotos_(photoURLs, 3);
  return withLock_(function() {
    var sheet = safeSheet(FAULT_REPORTS_SHEET_NAME);
    if (!sheet) throw new Error('Sheet "' + FAULT_REPORTS_SHEET_NAME + '" not found.');
    var data = sheet.getDataRange().getValues();
    var lastId = 0;
    for (var i = 1; i < data.length; i++) {
      var id = String(data[i][0]);
      if (id.match(/^FLT-\d{4}$/)) { var n = parseInt(id.split('-')[1]); if (n > lastId) lastId = n; }
    }
    var dateTime = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    for (var j = 0; j < faultsArray.length; j++) {
      lastId++;
      var f = faultsArray[j];
      sheet.appendRow(['FLT-' + ('0000' + lastId).slice(-4), dateTime, vehicleId, driverId,
        f.faultType, f.description, f.status || 'Pending', '', '', '', '', photoURLs || '']);
    }
    return 'Fault report submitted (' + faultsArray.length + ' fault(s)).';
  });
}

function getFaultsByVehicleAndDateRange(vehicleId, fromDate, toDate) {
  var data = safeValues(FAULT_REPORTS_SHEET_NAME);
  var faults = [];
  var from = new Date(fromDate), to = new Date(toDate);
  to.setHours(23,59,59,999);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][2]).trim() !== String(vehicleId).trim()) continue;
    var dt = toDateObj(data[i][1]);
    if (dt && dt >= from && dt <= to) {
      faults.push({ faultId: data[i][0], dateTime: toDateStr(data[i][1]), type: data[i][4],
        description: data[i][5], status: data[i][6], cost: data[i][8] || 0, billId: data[i][10] || '' });
    }
  }
  return faults;
}

function saveGarageBill(vehicleId, team, zone, fromDate, toDate, faultCosts, token) {
  consumeToken_(token);
  return withLock_(function() {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var billSheet = ss.getSheetByName(GARAGE_BILLS_SHEET_NAME);
    if (!billSheet) {
      billSheet = ss.insertSheet(GARAGE_BILLS_SHEET_NAME);
      billSheet.appendRow(['BillID','FromDate','ToDate','VehicleID','Team','Zone','TotalCost','PaidBy','FaultIDs']);
    }
    var totalCost = faultCosts.reduce(function(s, fc) { return s + fc.cost; }, 0);
    var billData = billSheet.getDataRange().getValues();
    var lastNum = 0;
    for (var i = 1; i < billData.length; i++) {
      var id = String(billData[i][0]);
      if (id.match(/^GB-\d{4}$/)) { var n = parseInt(id.split('-')[1]); if (n > lastNum) lastNum = n; }
    }
    var newBillId = 'GB-' + ('0000' + (lastNum + 1)).slice(-4);
    billSheet.appendRow([newBillId, fromDate, toDate, vehicleId, team, zone, totalCost, 'Company',
      faultCosts.map(function(fc){return fc.faultId;}).join(', ')]);
    var faultSheet = ss.getSheetByName(FAULT_REPORTS_SHEET_NAME);
    var faultData = faultSheet.getDataRange().getValues();
    for (var f = 0; f < faultCosts.length; f++) {
      for (var r = 1; r < faultData.length; r++) {
        if (String(faultData[r][0]).trim() === String(faultCosts[f].faultId).trim()) {
          faultSheet.getRange(r + 1, 7).setValue('Resolved');
          faultSheet.getRange(r + 1, 9).setValue(faultCosts[f].cost);
          faultSheet.getRange(r + 1, 11).setValue(newBillId);
          break;
        }
      }
    }
    return 'Garage bill ' + newBillId + ' saved. Total: TZS ' + totalCost.toLocaleString();
  });
}

function saveAccident(formData) {
  consumeToken_(formData.token);
  if (!formData.photos || formData.photos.length < 3) {
    throw new Error('At least 3 photos are required for an accident report.');
  }
  return withLock_(function() {
    var sheet = safeSheet(ACCIDENT_LOG_SHEET_NAME);
    if (!sheet) throw new Error('Sheet "' + ACCIDENT_LOG_SHEET_NAME + '" not found.');
    var data = sheet.getDataRange().getValues();
    var lastNo = 0;
    for (var i = 1; i < data.length; i++) { var n = parseInt(data[i][0]); if (!isNaN(n) && n > lastNo) lastNo = n; }
    var photoUrls = formData.photos.join(',');
    sheet.appendRow([lastNo + 1, formData.date, formData.team, formData.time, formData.staffName,
      formData.position, formData.activity, formData.location, formData.accidentType,
      formData.description, formData.cause, formData.injuryDamage, formData.assetInvolved,
      formData.medicalTreatment, formData.reportedPolice, formData.witnesses, formData.reportedBy,
      formData.correctiveAction || '', formData.repairCost || 0, formData.paidBy || '', photoUrls]);
    return 'Accident report saved. Accident No. ' + (lastNo + 1);
  });
}

function saveEquipmentCheck(formData) {
  consumeToken_(formData.token);
  if (hasEquipmentCheckToday(formData.vehicleId)) throw new Error('Equipment check already submitted today.');
  return withLock_(function() {
    var sheet = safeSheet(EQUIPMENT_INVENTORY_SHEET_NAME);
    if (!sheet) throw new Error('Sheet "' + EQUIPMENT_INVENTORY_SHEET_NAME + '" not found.');
    var data = sheet.getDataRange().getValues();
    var lastId = 0;
    for (var i = 1; i < data.length; i++) {
      var id = String(data[i][0]);
      if (id.match(/^EQ-\d{4}$/)) { var n = parseInt(id.split('-')[1]); if (n > lastId) lastId = n; }
    }
    var newId = 'EQ-' + ('0000' + (lastId + 1)).slice(-4);
    sheet.appendRow([newId, formData.vehicleId, todayStr(), formData.driverId,
      formData.spareTyre ? 'Yes' : 'No', formData.wheelSpanner ? 'Yes' : 'No',
      formData.triangle ? 'Yes' : 'No', formData.fireExtinguisher ? 'Yes' : 'No', formData.comments || '']);
    return 'Equipment check saved (' + newId + ').';
  });
}

function saveLicenceRecord(formData) {
  consumeToken_(formData.token);
  if (hasDuplicateLicence(formData.vehicleId, formData.licenceNumber, formData.expiryDate, formData.renewalStatus))
    throw new Error('Duplicate licence record.');
  return withLock_(function() {
    var sheet = safeSheet(LICENCE_TRACKER_SHEET_NAME);
    if (!sheet) throw new Error('Sheet "' + LICENCE_TRACKER_SHEET_NAME + '" not found.');
    var data = sheet.getDataRange().getValues();
    var lastId = 0;
    for (var i = 1; i < data.length; i++) {
      var id = String(data[i][0]);
      if (id.match(/^LIC-\d{4}$/)) { var n = parseInt(id.split('-')[1]); if (n > lastId) lastId = n; }
    }
    var newId = 'LIC-' + ('0000' + (lastId + 1)).slice(-4);
    sheet.appendRow([newId, formData.vehicleId, formData.licenceNumber, formData.expiryDate,
      formData.renewalStatus, formData.driverId, todayStr()]);
    return 'Licence record saved (' + newId + ').';
  });
}

function getLatestLicence(vehicleId) {
  var data = safeValues(LICENCE_TRACKER_SHEET_NAME);
  var latest = null;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim() === String(vehicleId).trim()) {
      latest = { licenceNumber: data[i][2], expiryDate: toDateStr(data[i][3]), renewalStatus: data[i][4] };
    }
  }
  return latest;
}

// ==============================
// PHOTO UPLOAD
// ==============================
function uploadPhotos(photosBase64, fileNames) {
  photosBase64 = photosBase64 || [];
  fileNames = fileNames || [];
  var folder = getOrCreatePhotosFolder();
  var urls = [];
  for (var i = 0; i < photosBase64.length; i++) {
    if (!photosBase64[i]) continue;
    try {
      var blob = Utilities.newBlob(Utilities.base64Decode(photosBase64[i]), 'image/jpeg', fileNames[i] || ('photo' + (i + 1) + '.jpg'));
      var file = folder.createFile(blob);
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
      urls.push(file.getUrl());
    } catch (err) {
      throw new Error('Photo ' + (i + 1) + ' could not be uploaded (' + err.message + '). Please try again with fewer or smaller photos.');
    }
  }
  return urls;
}

function uploadProfilePhoto(base64Data, staffId, fileName) {
  var folders = DriveApp.getFoldersByName(PROFILE_PHOTOS_FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(PROFILE_PHOTOS_FOLDER_NAME);
  var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/jpeg', fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var directUrl = 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w200';
  var sheet = safeSheet(STAFF_DB_SHEET_NAME);
  if (sheet) {
    var c = getStaffCols_();
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (normId(data[i][c.id]) === normId(staffId) || normId(data[i][0]) === normId(staffId) ||
          (data[i].length > 1 && normId(data[i][1]) === normId(staffId))) {
        sheet.getRange(i + 1, c.photo + 1).setValue(directUrl);
        break;
      }
    }
  }
  return directUrl;
}

function getOrCreatePhotosFolder() {
  var folders = DriveApp.getFoldersByName(PHOTOS_FOLDER_NAME);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(PHOTOS_FOLDER_NAME);
}

// ==============================
// STAFF MANAGEMENT — ADD + DUPLICATE DETECTION
// ==============================
function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function nameSimilarity(a, b) {
  a = normName(a); b = normName(b);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.indexOf(b) !== -1 || b.indexOf(a) !== -1) return 0.9;
  var wa = a.split(' '), wb = b.split(' ');
  var shared = 0;
  wa.forEach(function(w) { if (w.length > 2 && wb.indexOf(w) !== -1) shared++; });
  var maxLen = Math.max(wa.length, wb.length);
  return maxLen ? shared / maxLen : 0;
}

function findSimilarStaff(name, role, zone) {
  var c = getStaffCols_();
  var data = safeValues(STAFF_DB_SHEET_NAME);
  var suggestions = [];
  for (var i = 1; i < data.length; i++) {
    var exName = data[i][c.name];
    var exRole = String(data[i][c.role] == null ? '' : data[i][c.role]).trim();
    var exZone = String(data[i][c.zone] == null ? '' : data[i][c.zone]).trim();
    if (!exName) continue;
    var sim = nameSimilarity(name, exName);
    var roleMatch = exRole && role && exRole.toLowerCase() === String(role).toLowerCase();
    var zoneMatch = exZone && zone && exZone.toLowerCase() === String(zone).toLowerCase();
    var score = (sim >= 0.5 ? 1 : 0) + (roleMatch ? 1 : 0) + (zoneMatch ? 1 : 0);
    if (sim >= 0.85 || score >= 2) {
      suggestions.push({
        staffId: data[i][c.id],
        name: exName,
        role: exRole,
        zone: exZone,
        similarity: Math.round(sim * 100)
      });
    }
  }
  suggestions.sort(function(a, b) { return b.similarity - a.similarity; });
  return suggestions.slice(0, 5);
}

function addStaff(formData, force) {
  var name = String(formData.name || '').trim();
  var role = String(formData.role || '').trim();
  var zone = String(formData.zone || '').trim();
  var staffId = String(formData.staffId || '').trim();
  if (!name || !staffId) throw new Error('Staff ID and Name are required.');

  var sheet = safeSheet(STAFF_DB_SHEET_NAME);
  if (!sheet) throw new Error('Sheet "' + STAFF_DB_SHEET_NAME + '" not found.');
  var c = getStaffCols_();

  // Hard block: exact same Staff ID always rejected
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (normId(data[i][c.id]) === normId(staffId)) {
      return { duplicate: true, hardBlock: true,
        suggestions: [{ staffId: staffId, name: data[i][c.name],
          role: data[i][c.role] || '', zone: data[i][c.zone] || '', similarity: 100 }] };
    }
  }

  if (force !== true) {
    var suggestions = findSimilarStaff(name, role, zone);
    if (suggestions.length > 0) {
      return { duplicate: true, hardBlock: false, suggestions: suggestions };
    }
  }

  // Consume the one-time token only when we are actually writing
  consumeToken_(formData.token);

  var lastCol = Math.max(sheet.getLastColumn(), c.id + 1, c.name + 1, c.role + 1, c.zone + 1, c.photo + 1);
  var newRow = [];
  for (var k = 0; k < lastCol; k++) newRow.push('');
  newRow[c.id]   = staffId;
  newRow[c.name] = name;
  newRow[c.role] = role;
  newRow[c.zone] = zone;
  sheet.appendRow(newRow);
  logAudit(formData.userName, 'Added Staff', 'ID: ' + staffId + ', Name: ' + name + ', Role: ' + role + ', Zone: ' + zone, STAFF_DB_SHEET_NAME, sheet.getLastRow());
  return { duplicate: false, message: 'Staff "' + name + '" added successfully.' };
}

function getAllStaffWithRoles() {
  var c = getStaffCols_();
  var data = safeValues(STAFF_DB_SHEET_NAME);
  var result = [];
  for (var i = 1; i < data.length; i++) {
    var sid = data[i][c.id];
    var nm = data[i][c.name];
    if (sid == null || String(sid).trim() === '') continue;
    result.push({
      rowIndex: i + 1,
      staffId: sid,
      name: nm || '',
      role: data[i][c.role] || '',
      zone: data[i][c.zone] || '',
      profilePhoto: data[i][c.photo] || ''
    });
  }
  result.sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); });
  return result;
}

function updateUserRole(rowIndex, newRole, userName) {
  var sheet = safeSheet(STAFF_DB_SHEET_NAME);
  if (!sheet) throw new Error('StaffDatabase not found.');
  var c = getStaffCols_();
  sheet.getRange(rowIndex, c.role + 1).setValue(newRole);
  logAudit(userName, 'Updated User Role', 'Row ' + rowIndex + ' role set to ' + newRole, STAFF_DB_SHEET_NAME, rowIndex);
  return 'Role updated.';
}

// ==============================
// ADMIN DASHBOARD DATA — FULLY GUARDED
// ==============================
function getAdminDashboardDataExtended() {
  var stats = {
    totalVehicles: 0, totalDrivers: 0, openFaults: 0, licenceExpiries: 0,
    monthlyFuelCost: 0, monthlyFuelLitres: 0,
    top5Consumers: [], fuelTrend: [], faultTrend: [],
    todayMileage: [], recentFuel: [], recentAccidents: []
  };

  var vehData = safeValues(VEHICLES_SHEET_NAME);
  for (var i = 1; i < vehData.length; i++) {
    if (String(vehData[i][0]).trim() || String(vehData[i][1]).trim()) stats.totalVehicles++;
  }
  var mapData = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  for (var i = 1; i < mapData.length; i++) {
    if (String(mapData[i][0]).trim()) stats.totalDrivers++;
  }

  var faultData = safeValues(FAULT_REPORTS_SHEET_NAME);
  var faultTrendMap = {};
  for (var i = 1; i < faultData.length; i++) {
    var st = String(faultData[i][6]).trim();
    if (st === 'Pending' || st === 'Needs Garage') stats.openFaults++;
    var fd = toDateObj(faultData[i][1]);
    if (fd) {
      var mk = Utilities.formatDate(fd, Session.getScriptTimeZone(), 'yyyy-MM');
      faultTrendMap[mk] = (faultTrendMap[mk] || 0) + 1;
    }
  }
  stats.faultTrend = Object.keys(faultTrendMap).sort().slice(-6)
    .map(function(m) { return { month: m, count: faultTrendMap[m] }; });

  var licData = safeValues(LICENCE_TRACKER_SHEET_NAME);
  for (var i = 1; i < licData.length; i++) {
    var ls = String(licData[i][4]).trim();
    if (ls === 'Expiring' || ls === 'Expired') stats.licenceExpiries++;
  }

  var fuelData = safeValues(FUEL_LOG_SHEET_NAME);
  var now = new Date();
  var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  var thirtyDaysAgo = new Date(Date.now() - 30*24*60*60*1000);
  var sevenDaysAgo  = new Date(Date.now() - 7*24*60*60*1000);
  var vehicleFuelMap = {};
  var fuelTrendMap = {};

  for (var i = 1; i < fuelData.length; i++) {
    var rowDate = toDateObj(fuelData[i][1]);
    if (!rowDate) continue;
    var litres = Number(fuelData[i][8]); var cost = Number(fuelData[i][9]);
    var vehicle = String(fuelData[i][4] || '').trim();
    if ((isNaN(litres) || litres === 0) && !isNaN(Number(fuelData[i][9])) && !isNaN(Number(fuelData[i][10])) && Number(fuelData[i][10]) > 0) {
      litres = Number(fuelData[i][9]); cost = Number(fuelData[i][10]);
      vehicle = String(fuelData[i][6] || vehicle).trim();
    }
    litres = isNaN(litres) ? 0 : litres;
    cost = isNaN(cost) ? 0 : cost;

    if (rowDate >= monthStart) {
      stats.monthlyFuelLitres += litres;
      stats.monthlyFuelCost   += cost;
      if (vehicle) {
        if (!vehicleFuelMap[vehicle]) vehicleFuelMap[vehicle] = { litres: 0, cost: 0 };
        vehicleFuelMap[vehicle].litres += litres;
        vehicleFuelMap[vehicle].cost   += cost;
      }
    }
    if (rowDate >= thirtyDaysAgo) {
      var dk = toDateStr(fuelData[i][1]);
      fuelTrendMap[dk] = (fuelTrendMap[dk] || 0) + cost;
    }
    if (rowDate >= sevenDaysAgo) {
      stats.recentFuel.push({ vehicle: vehicle, litres: litres, cost: cost, date: toDateStr(fuelData[i][1]) });
    }
  }
  stats.monthlyFuelCost   = Math.round(stats.monthlyFuelCost);
  stats.monthlyFuelLitres = Math.round(stats.monthlyFuelLitres * 100) / 100;
  stats.top5Consumers = Object.keys(vehicleFuelMap).map(function(v) {
    return { vehicle: v, litres: vehicleFuelMap[v].litres, cost: vehicleFuelMap[v].cost };
  }).sort(function(a, b) { return b.cost - a.cost; }).slice(0, 5);
  stats.fuelTrend = Object.keys(fuelTrendMap).sort()
    .map(function(d) { return { date: d, cost: fuelTrendMap[d] }; });

  var mileageData = safeValues(MILEAGE_LOG_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < mileageData.length; i++) {
    if (toDateStr(mileageData[i][1]) === today) {
      stats.todayMileage.push({
        entryType: mileageData[i][3],
        vehicle: mileageData[i][6] || mileageData[i][5],
        mileage: mileageData[i][9],
        time: mileageData[i][2] instanceof Date
          ? Utilities.formatDate(mileageData[i][2], Session.getScriptTimeZone(), 'HH:mm')
          : mileageData[i][2]
      });
    }
  }

  var accData = safeValues(ACCIDENT_LOG_SHEET_NAME);
  for (var i = 1; i < accData.length; i++) {
    var ad = toDateObj(accData[i][1]);
    if (ad && ad >= thirtyDaysAgo) {
      stats.recentAccidents.push({ date: toDateStr(accData[i][1]), staff: accData[i][4], type: accData[i][8], location: accData[i][7] });
    }
  }

  return stats;
}

// ==============================
// LEADER DASHBOARD — GUARDED
// ==============================
function getLeaderDashboardData(teams) {
  teams = teams || [];
  var stats = { totalVehicles: 0, totalDrivers: 0, openFaults: 0, licenceExpiries: 0,
                todayMileage: [], recentFuel: [], recentAccidents: [] };
  var vehData = safeValues(VEHICLES_SHEET_NAME);
  for (var i = 1; i < vehData.length; i++) {
    if (teams.indexOf(String(vehData[i][3]).trim()) >= 0) stats.totalVehicles++;
  }
  var mapData = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  for (var i = 1; i < mapData.length; i++) {
    if (teams.indexOf(String(mapData[i][1]).trim()) >= 0) stats.totalDrivers++;
  }
  var faultData = safeValues(FAULT_REPORTS_SHEET_NAME);
  for (var i = 1; i < faultData.length; i++) {
    var fTeam = getVehicleTeam(faultData[i][2], vehData);
    var st = String(faultData[i][6]).trim();
    if (teams.indexOf(fTeam) >= 0 && (st === 'Pending' || st === 'Needs Garage')) stats.openFaults++;
  }
  var licData = safeValues(LICENCE_TRACKER_SHEET_NAME);
  for (var i = 1; i < licData.length; i++) {
    var lTeam = getVehicleTeam(licData[i][1], vehData);
    var ls = String(licData[i][4]).trim();
    if (teams.indexOf(lTeam) >= 0 && (ls === 'Expiring' || ls === 'Expired')) stats.licenceExpiries++;
  }
  var mileageData = safeValues(MILEAGE_LOG_SHEET_NAME);
  var today = todayStr();
  for (var i = 1; i < mileageData.length; i++) {
    if (teams.indexOf(String(mileageData[i][7]).trim()) >= 0 && toDateStr(mileageData[i][1]) === today) {
      stats.todayMileage.push({ entryType: mileageData[i][3], vehicle: mileageData[i][6], mileage: mileageData[i][9],
        time: mileageData[i][2] instanceof Date ? Utilities.formatDate(mileageData[i][2], Session.getScriptTimeZone(), 'HH:mm') : mileageData[i][2] });
    }
  }
  var fuelData = safeValues(FUEL_LOG_SHEET_NAME);
  var sevenDaysAgo = new Date(Date.now() - 7*24*60*60*1000);
  for (var i = 1; i < fuelData.length; i++) {
    var fdt = toDateObj(fuelData[i][1]);
    if (teams.indexOf(String(fuelData[i][6]).trim()) >= 0 && fdt && fdt >= sevenDaysAgo) {
      stats.recentFuel.push({ vehicle: fuelData[i][4], litres: fuelData[i][8], cost: fuelData[i][9], date: toDateStr(fuelData[i][1]) });
    }
  }
  var accData = safeValues(ACCIDENT_LOG_SHEET_NAME);
  var thirtyDaysAgo = new Date(Date.now() - 30*24*60*60*1000);
  for (var i = 1; i < accData.length; i++) {
    var adt = toDateObj(accData[i][1]);
    if (teams.indexOf(String(accData[i][2]).trim()) >= 0 && adt && adt >= thirtyDaysAgo) {
      stats.recentAccidents.push({ date: toDateStr(accData[i][1]), staff: accData[i][4], type: accData[i][8], location: accData[i][7] });
    }
  }
  return stats;
}

function getVehicleTeam(vehicleId, vehData) {
  for (var i = 1; i < vehData.length; i++) {
    if (String(vehData[i][0]).trim() === String(vehicleId).trim()) return String(vehData[i][3]).trim();
  }
  return '';
}

// ==============================
// ZONE CODES CRUD
// ==============================
function getAllZoneCodes() {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  if (!data.length) return [];
  var headers = data[0];
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) row[headers[j]] = data[i][j];
    row._rowIndex = i + 1;
    rows.push(row);
  }
  rows.sort(function(a, b) { return String(a.TEAM || '').localeCompare(String(b.TEAM || '')); });
  return rows;
}

function saveZoneCode(formData) {
  consumeToken_(formData.token);
  var sheet = safeSheet(ZONE_CODES_SHEET_NAME);
  if (!sheet) throw new Error('ZoneCodes sheet not found.');
  var values = [formData.ZONE, formData.ADV_CODE, formData.STAFF_L_CODE, formData.TEAM, formData.FLEET_CODE, formData.LEADER, formData.LOGIN_CODE];
  var action = formData.rowIndex ? 'Updated' : 'Added';
  if (formData.rowIndex) {
    sheet.getRange(formData.rowIndex, 1, 1, values.length).setValues([values]);
  } else {
    sheet.appendRow(values);
  }
  logAudit(formData.userName, action + ' Zone Code', 'Zone: ' + formData.ZONE + ', Team: ' + formData.TEAM, ZONE_CODES_SHEET_NAME, formData.rowIndex || sheet.getLastRow());
  return 'Zone code saved.';
}

function deleteZoneCode(rowIndex, userName) {
  var sheet = safeSheet(ZONE_CODES_SHEET_NAME);
  if (!sheet) throw new Error('ZoneCodes sheet not found.');
  var rowData = sheet.getRange(rowIndex, 1, 1, 7).getValues()[0];
  sheet.deleteRow(rowIndex);
  logAudit(userName, 'Deleted Zone Code', 'Zone: ' + rowData[0] + ', Team: ' + rowData[3], ZONE_CODES_SHEET_NAME, rowIndex);
  return 'Deleted.';
}

// ==============================
// STAFF TEAM MAP CRUD
// ==============================
function saveStaffTeamMap(formData) {
  consumeToken_(formData.token);
  var sheet = safeSheet(STAFF_TEAM_MAP_SHEET_NAME);
  if (!sheet) throw new Error('StaffTeamMap sheet not found.');
  var values = [formData.staffId, formData.team, formData.zone, formData.regDate || new Date()];
  var action = formData.rowIndex ? 'Updated' : 'Added';
  if (formData.rowIndex) {
    sheet.getRange(formData.rowIndex, 1, 1, values.length).setValues([values]);
  } else {
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (normId(data[i][0]) === normId(formData.staffId) &&
          String(data[i][1]).trim() === String(formData.team).trim()) {
        throw new Error('This staff is already mapped to this team.');
      }
    }
    sheet.appendRow(values);
  }
  logAudit(formData.userName, action + ' User Mapping', 'Staff: ' + formData.staffId + ', Team: ' + formData.team, STAFF_TEAM_MAP_SHEET_NAME, formData.rowIndex || sheet.getLastRow());
  return 'User mapping saved.';
}

function deleteStaffTeamMap(rowIndex, userName) {
  var sheet = safeSheet(STAFF_TEAM_MAP_SHEET_NAME);
  if (!sheet) throw new Error('StaffTeamMap sheet not found.');
  var rowData = sheet.getRange(rowIndex, 1, 1, 4).getValues()[0];
  sheet.deleteRow(rowIndex);
  logAudit(userName, 'Deleted User Mapping', 'Staff: ' + rowData[0] + ', Team: ' + rowData[1], STAFF_TEAM_MAP_SHEET_NAME, rowIndex);
  return 'Deleted.';
}

/** Sorted alphabetically by TEAM. Staff NAMES resolved via robust map. */
function getStaffTeamMapDirect() {
  var data = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  if (data.length < 2) return [];
  var nameMap = buildStaffNameMap_();
  var result = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    var staffId = data[i][0];
    result.push({
      staffId: staffId,
      staffName: nameMap[normId(staffId)] || String(staffId),
      team: data[i][1] || '',
      zone: data[i][2] || '',
      regDate: toDateStr(data[i][3]),
      rowIndex: i + 1
    });
  }
  result.sort(function(a, b) { return String(a.team).localeCompare(String(b.team)); });
  return result;
}

// ==============================
// VEHICLES CRUD
// ==============================
function saveVehicle(formData) {
  consumeToken_(formData.token);
  var sheet = safeSheet(VEHICLES_SHEET_NAME);
  if (!sheet) throw new Error('Vehicles sheet not found.');
  var values = [formData.VehicleID, formData.PlateNo, formData.Type, formData.Team, formData.Zone,
    formData.AssignedDriverID || '', formData.CurrentOdometer || 0, formData.Status || 'Active',
    formData.InsuranceExpiry || ''];
  var action = formData.rowIndex ? 'Updated' : 'Added';
  if (formData.rowIndex) {
    sheet.getRange(formData.rowIndex, 1, 1, values.length).setValues([values]);
  } else {
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim().toLowerCase() === String(formData.PlateNo).trim().toLowerCase()) {
        throw new Error('A vehicle with plate "' + formData.PlateNo + '" already exists.');
      }
    }
    sheet.appendRow(values);
  }
  logAudit(formData.userName, action + ' Vehicle', 'Vehicle: ' + formData.VehicleID + ' (' + formData.PlateNo + ')', VEHICLES_SHEET_NAME, formData.rowIndex || sheet.getLastRow());
  return 'Vehicle saved.';
}

function deleteVehicle(rowIndex, userName) {
  var sheet = safeSheet(VEHICLES_SHEET_NAME);
  if (!sheet) throw new Error('Vehicles sheet not found.');
  var rowData = sheet.getRange(rowIndex, 1, 1, 9).getValues()[0];
  sheet.deleteRow(rowIndex);
  logAudit(userName, 'Deleted Vehicle', 'Vehicle: ' + rowData[0] + ' (' + rowData[1] + ')', VEHICLES_SHEET_NAME, rowIndex);
  return 'Deleted.';
}

// ==============================
// AUDIT LOG
// ==============================
function logAudit(user, action, details, sheetName, rowIndex) {
  var sheet = safeSheet('AuditLog');
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet('AuditLog');
    sheet.appendRow(['Timestamp', 'User', 'Action', 'Details', 'Sheet', 'RowIndex']);
  }
  sheet.appendRow([new Date(), user || 'Unknown', action, details, sheetName, rowIndex || '']);
}

function getAuditLog() {
  var data = safeValues('AuditLog');
  if (!data.length) return [];
  var headers = data[0].map(function(h) { return String(h).trim(); });
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) {
      row[headers[j]] = (data[i][j] instanceof Date)
        ? Utilities.formatDate(data[i][j], Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss')
        : data[i][j];
    }
    rows.push(row);
  }
  return rows.reverse();
}

// ==============================
// FUEL CARDS
// ==============================
function getFuelCards() {
  var data = safeValues('FuelCards');
  var cards = [];
  for (var i = 1; i < data.length; i++) {
    cards.push({ team: data[i][0], cardNumber: data[i][1], balance: data[i][2], lastUpdated: toDateStr(data[i][3]) });
  }
  return cards;
}

function updateFuelCard(team, amount, mode) {
  var sheet = safeSheet('FuelCards');
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet('FuelCards');
    sheet.appendRow(['Team', 'CardNumber', 'Balance', 'LastUpdated']);
  }
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(team).trim()) {
      var newBalance = mode === 'add' ? Number(data[i][2]) + Number(amount) : Number(amount);
      sheet.getRange(i + 1, 3).setValue(newBalance);
      sheet.getRange(i + 1, 4).setValue(new Date());
      return newBalance;
    }
  }
  sheet.appendRow([team, '', Number(amount), new Date()]);
  return Number(amount);
}

function deductFuelCardBalance(team, amount) {
  var sheet = safeSheet('FuelCards');
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(team).trim()) {
      var newBalance = Number(data[i][2]) - Number(amount);
      sheet.getRange(i + 1, 3).setValue(newBalance);
      sheet.getRange(i + 1, 4).setValue(new Date());
      return newBalance;
    }
  }
}

// ==============================
// TYRE PURCHASES
// ==============================
function saveTyrePurchase(formData) {
  consumeToken_(formData.token);
  var photos = formData.photoURLs || formData.photoURL || '';
  requirePhotos_(photos, 3);
  var sheet = safeSheet('TyrePurchases');
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet('TyrePurchases');
    sheet.appendRow(['Date', 'VehicleID', 'PlateNo', 'TyreSide', 'Cost', 'DriverName', 'InvoicePhotoURL']);
  }
  sheet.appendRow([formData.date || new Date(), formData.vehicleId, formData.plateNo,
    formData.tyreSide, formData.cost, formData.driverName, photos]);
  return 'Tyre purchase recorded.';
}

// ==============================
// LOGO UPLOAD
// ==============================
function uploadLogo(base64Data, fileName) {
  var folder = getOrCreatePhotosFolder();
  var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/png', fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var directUrl = 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w320';
  var sheet = safeSheet(SETTINGS_SHEET_NAME);
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SETTINGS_SHEET_NAME);
    sheet.appendRow(['key', 'value']);
  }
  var data = sheet.getDataRange().getValues();
  var found = false;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'directUrl') {
      sheet.getRange(i + 1, 2).setValue(directUrl);
      found = true;
      break;
    }
  }
  if (!found) sheet.appendRow(['directUrl', directUrl]);
  return directUrl;
}

function getLogoUrl() {
  var data = safeValues(SETTINGS_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'directUrl') return data[i][1] || '';
  }
  return '';
}

// ==============================
// LICENCE EXPIRY
// ==============================
function getLicencesExpiringSoon(days) {
  var data = safeValues(LICENCE_TRACKER_SHEET_NAME);
  var soon = [];
  var today = new Date();
  for (var i = 1; i < data.length; i++) {
    var expiry = toDateObj(data[i][3]);
    if (!expiry) continue;
    var diff = (expiry - today) / (1000 * 60 * 60 * 24);
    if (diff >= 0 && diff <= days) {
      soon.push({ vehicleId: data[i][1], licenceNumber: data[i][2], expiryDate: toDateStr(data[i][3]),
        status: data[i][4], daysLeft: Math.ceil(diff) });
    }
  }
  soon.sort(function(a, b) { return a.daysLeft - b.daysLeft; });
  return soon;
}

// ==============================
// ADMIN USER REPORT
// ==============================
function getAdminUserReport() {
  var vehData = safeValues(VEHICLES_SHEET_NAME);
  var licData = safeValues(LICENCE_TRACKER_SHEET_NAME);
  var nameMap = buildStaffNameMap_();
  var report = [];
  for (var v = 1; v < vehData.length; v++) {
    if (!String(vehData[v][0]).trim()) continue;
    var vehicleId = vehData[v][0];
    var driverId = String(vehData[v][5] || '').trim();
    var licenceNo = '', licenceExpiry = '';
    for (var l = 1; l < licData.length; l++) {
      if (String(licData[l][1]).trim() === String(vehicleId).trim()) {
        licenceNo = licData[l][2];
        licenceExpiry = toDateStr(licData[l][3]);
      }
    }
    report.push({
      team: vehData[v][3], plateNo: vehData[v][1],
      driverName: driverId ? (nameMap[normId(driverId)] || driverId) : 'Unassigned',
      licenceNo: licenceNo, licenceExpiry: licenceExpiry,
      insuranceExpiry: vehData[v][8] ? toDateStr(vehData[v][8]) : ''
    });
  }
  report.sort(function(a, b) { return String(a.team).localeCompare(String(b.team)); });
  return report;
}

// ==============================
// REPORT DOWNLOADS (CSV by date range)
// ==============================
function generateReportData(fromDate, toDate, reportType) {
  var from = new Date(fromDate);
  var to = new Date(toDate);
  to.setHours(23,59,59,999);
  var rows = [];

  function inRange(cell) {
    var d = toDateObj(cell);
    return d && d >= from && d <= to;
  }

  if (reportType === 'fuel') {
    var data = safeValues(FUEL_LOG_SHEET_NAME);
    var nameMap = buildStaffNameMap_();
    rows.push(['Date','Time','Driver','Vehicle ID','Plate No','Team','Zone','Litres','Cost (TZS)']);
    for (var i = 1; i < data.length; i++) {
      if (inRange(data[i][1])) rows.push([toDateStr(data[i][1]), data[i][2], nameMap[normId(data[i][3])] || data[i][3], data[i][4], data[i][5], data[i][6], data[i][7], data[i][8], data[i][9]]);
    }
  } else if (reportType === 'mileage') {
    var data = safeValues(MILEAGE_LOG_SHEET_NAME);
    var nameMap = buildStaffNameMap_();
    rows.push(['Date','Time','Entry','Driver','Vehicle ID','Plate No','Team','Zone','Mileage (km)','Oil OK','Water OK','Tyres OK','Comments']);
    for (var i = 1; i < data.length; i++) {
      if (inRange(data[i][1])) rows.push([toDateStr(data[i][1]), data[i][2], data[i][3], nameMap[normId(data[i][4])] || data[i][4], data[i][5], data[i][6], data[i][7], data[i][8], data[i][9], data[i][10], data[i][11], data[i][12], data[i][13]]);
    }
  } else if (reportType === 'faults') {
    var data = safeValues(FAULT_REPORTS_SHEET_NAME);
    var nameMap = buildStaffNameMap_();
    rows.push(['Fault ID','Date/Time','Vehicle ID','Driver','Fault Type','Description','Status','Cost (TZS)','Bill ID']);
    for (var i = 1; i < data.length; i++) {
      if (inRange(data[i][1])) rows.push([data[i][0], toDateStr(data[i][1]), data[i][2], nameMap[normId(data[i][3])] || data[i][3], data[i][4], data[i][5], data[i][6], data[i][8], data[i][10]]);
    }
  } else if (reportType === 'accidents') {
    var data = safeValues(ACCIDENT_LOG_SHEET_NAME);
    rows.push(['No.','Date','Team','Time','Staff Name','Position','Activity','Location','Type','Description','Cause']);
    for (var i = 1; i < data.length; i++) {
      if (inRange(data[i][1])) rows.push([data[i][0], toDateStr(data[i][1]), data[i][2], data[i][3], data[i][4], data[i][5], data[i][6], data[i][7], data[i][8], data[i][9], data[i][10]]);
    }
  } else if (reportType === 'carwash') {
    var data = safeValues(CAR_WASH_LOG_SHEET_NAME);
    var nameMap = buildStaffNameMap_();
    rows.push(['Date','Time','Driver','Vehicle ID','Plate No','Team','Zone','Cost (TZS)']);
    for (var i = 1; i < data.length; i++) {
      if (inRange(data[i][1])) rows.push([toDateStr(data[i][1]), data[i][2], nameMap[normId(data[i][3])] || data[i][3], data[i][4], data[i][5], data[i][6], data[i][7], data[i][8]]);
    }
  }

  return { rows: rows, fromDate: fromDate, toDate: toDate, reportType: reportType };
}

// ==============================
// DATA CHECK — UNLINKED STAFF
// Lists IDs used in StaffTeamMap / Vehicles that do NOT resolve to a
// name in StaffDatabase, so the admin can see exactly which records to
// add. Distinguishes "no row at all" from "row exists but no name".
// ==============================
function getUnlinkedStaffReport() {
  var nameMap = buildStaffNameMap_();
  var rosters = staffRosterSheets_();

  // Count named staff + collect every id-like value across ALL roster sheets,
  // and record what was scanned so a missing tab is obvious.
  var presentIds = {};
  var dbCount = 0;
  var scanned = [];
  for (var s = 0; s < rosters.length; s++) {
    var cols = rosters[s].cols;
    var data = safeValues(rosters[s].name);
    var named = 0;
    for (var i = 1; i < data.length; i++) {
      if (nameFromRowCols_(data[i], cols)) named++;
      for (var k = 0; k < data[i].length; k++) {
        if (idLike_(data[i][k])) presentIds[normId(data[i][k])] = true;
      }
    }
    dbCount += named;
    scanned.push({ sheet: rosters[s].name, names: named });
  }

  var unlinked = [];
  var seen = {};
  function check(id, source, ctx) {
    var key = normId(id);
    if (!key) return;
    if (nameMap[key]) return;                 // resolves fine
    var dk = key + '|' + source;
    if (seen[dk]) return; seen[dk] = true;
    unlinked.push({
      id: String(id).trim(),
      source: source,
      context: String(ctx || '').trim(),
      status: presentIds[key] ? 'In a staff sheet but that row has no name'
                              : 'Not found in any staff sheet'
    });
  }

  var mapData = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  for (var m = 1; m < mapData.length; m++) {
    if (mapData[m][0]) check(mapData[m][0], 'Mapping', mapData[m][1]);
  }
  var vehData = safeValues(VEHICLES_SHEET_NAME);
  for (var v = 1; v < vehData.length; v++) {
    if (vehData[v][5]) check(vehData[v][5], 'Vehicle', vehData[v][1] || vehData[v][0]);
  }

  unlinked.sort(function(a, b) { return String(a.context).localeCompare(String(b.context)); });
  return { dbCount: dbCount, totalUnlinked: unlinked.length, unlinked: unlinked, scanned: scanned };
}

// ==============================
// STAFF ID REMAP (relink stale IDs to current staff)
// The StaffDatabase ID is formula/position-based, so IDs stored in
// StaffTeamMap / Vehicles drift over time. These functions suggest the
// current ID for each stale one (same initials, nearest serial) and let
// an admin apply the correction in-app. Nothing is auto-applied.
// ==============================

/** prefix (initials) before first '/'. */
function idPrefix_(s) { var p = String(s || '').split('/'); return normId(p[0]); }
/** numeric middle part of an ID, or null. */
function idSerial_(s) {
  var p = String(s || '').split('/');
  return (p.length >= 2 && /^\d+$/.test(String(p[1]).trim())) ? parseInt(p[1], 10) : null;
}

function getStaffRemapSuggestions() {
  var nameMap = buildStaffNameMap_();

  // Index CURRENT staff by ID prefix (initials) -> [{id,name,serial}]
  var byPrefix = {};
  var rosters = staffRosterSheets_();
  for (var s = 0; s < rosters.length; s++) {
    var cols = rosters[s].cols;
    var data = safeValues(rosters[s].name);
    for (var i = 1; i < data.length; i++) {
      var idv = data[i][cols.id];
      if (!idLike_(idv)) continue;
      var nm = nameFromRowCols_(data[i], cols);
      if (!nm) continue;
      var pre = idPrefix_(idv);
      if (!pre) continue;
      (byPrefix[pre] = byPrefix[pre] || []).push({ id: String(idv).trim(), name: nm, serial: idSerial_(idv) });
    }
  }

  // Collect stale IDs from Vehicles + StaffTeamMap, with where-used context
  var used = {}; // storedKey -> { storedId, contexts:[] }
  function note(storedId, ctx) {
    var key = normId(storedId);
    if (!key || nameMap[key]) return;            // resolves fine -> skip
    if (!used[key]) used[key] = { storedId: String(storedId).trim(), contexts: [] };
    if (ctx) used[key].contexts.push(ctx);
  }
  var veh = safeValues(VEHICLES_SHEET_NAME);
  for (var v = 1; v < veh.length; v++) {
    if (veh[v][5]) note(veh[v][5], 'Vehicle ' + (veh[v][1] || veh[v][0] || '') + (veh[v][3] ? ' (' + veh[v][3] + ')' : ''));
  }
  var stm = safeValues(STAFF_TEAM_MAP_SHEET_NAME);
  for (var m = 1; m < stm.length; m++) {
    if (stm[m][0]) note(stm[m][0], 'Mapping: ' + (stm[m][1] || ''));
  }

  var items = [];
  Object.keys(used).forEach(function(key) {
    var u = used[key];
    var pre = idPrefix_(u.storedId);
    var sn = idSerial_(u.storedId);
    var cands = (byPrefix[pre] || []).slice().sort(function(a, b) {
      return Math.abs((a.serial || 0) - (sn || 0)) - Math.abs((b.serial || 0) - (sn || 0));
    }).slice(0, 5).map(function(c) {
      return { id: c.id, name: c.name, diff: (c.serial != null && sn != null) ? Math.abs(c.serial - sn) : '' };
    });
    items.push({
      storedId: u.storedId,
      usedIn: u.contexts.join('; '),
      candidates: cands,
      unique: cands.length === 1
    });
  });
  items.sort(function(a, b) { return String(a.usedIn).localeCompare(String(b.usedIn)); });
  return { items: items };
}

/** pairs: [{storedId, newId}] — rewrites every matching ID in Vehicles col F and StaffTeamMap col A. */
function applyStaffRemapBatch(pairs, userName) {
  if (!pairs || !pairs.length) return { updated: 0, rows: 0 };
  var map = {};
  pairs.forEach(function(p) {
    var k = normId(p.storedId);
    if (k && p.newId) map[k] = String(p.newId).trim();
  });

  var rows = 0, ids = 0;
  function rewrite(sheetName, col) {
    var sh = safeSheet(sheetName);
    if (!sh || sh.getLastRow() < 2) return;
    var rng = sh.getRange(2, col, sh.getLastRow() - 1, 1);
    var vals = rng.getValues();
    var changed = false, localRows = 0;
    for (var i = 0; i < vals.length; i++) {
      var cur = vals[i][0];
      if (!cur) continue;
      var nk = normId(cur);
      if (map.hasOwnProperty(nk) && String(cur).trim() !== map[nk]) {
        vals[i][0] = map[nk];
        changed = true; localRows++;
      }
    }
    if (changed) { rng.setValues(vals); rows += localRows; }
  }
  rewrite(VEHICLES_SHEET_NAME, 6);          // AssignedDriverID = col F
  rewrite(STAFF_TEAM_MAP_SHEET_NAME, 1);    // Staff ID = col A
  ids = Object.keys(map).length;

  STAFF_NAME_MAP_MEMO_ = null; STAFF_ROLE_MAP_MEMO_ = null; // force fresh resolution
  logAudit(userName, 'Applied Staff ID Remap', ids + ' ID(s), ' + rows + ' row(s) updated', 'Vehicles/StaffTeamMap', '');
  return { updated: ids, rows: rows };
}

/**
 * Freeze the StaffDatabase ID column: replace the formula with its current
 * computed values so IDs stop drifting when rows are sorted/inserted/deleted.
 * App "Add Staff" types the ID, so it is unaffected; only sheet auto-generation stops.
 */
function freezeStaffIds(userName) {
  var sh = safeSheet(STAFF_DB_SHEET_NAME);
  if (!sh) throw new Error('StaffDatabase sheet not found.');
  var col = getStaffCols_().id + 1; // 1-based
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return { frozen: 0 };
  var rng = sh.getRange(2, col, lastRow - 1, 1);
  var vals = rng.getValues();   // computed values
  rng.setValues(vals);          // writing values replaces the formulas
  var n = 0;
  for (var i = 0; i < vals.length; i++) { if (String(vals[i][0]).trim() !== '') n++; }
  STAFF_NAME_MAP_MEMO_ = null; STAFF_ROLE_MAP_MEMO_ = null;
  logAudit(userName, 'Froze Staff IDs', n + ' ID(s) converted from formula to static text', STAFF_DB_SHEET_NAME, '');
  return { frozen: n };
}

// ==============================
// FLEET CODE VALIDATION
// ==============================
function validateFleetCode(code) {
  var data = safeValues(ZONE_CODES_SHEET_NAME);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][4]).trim() === code) {
      return { zone: data[i][0], team: data[i][3], leader: data[i][5] };
    }
  }
  return null;
}
