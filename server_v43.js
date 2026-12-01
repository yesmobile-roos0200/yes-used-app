/* 중고관리앱 새 앱 · 서버 계산 (지금 앱 Code V43을 그대로 브라우저에서 실행)
 * 원본: 운영 배포 151 Code V43. 시트 읽기(getAllData·getCashIncomeRows_)만 시험 DB(used_t2_*) 데이터로 바꿔 끼움.
 * 저장 함수(appAdd 등)는 여기서 쓰지 않고 used2-adapter.js가 DB 저장 함수로 처리함.
 * 2026-12-01 중고앱 담당 Claude
 */
window.USED_SERVER_FACTORY = function (env) {
  'use strict';
  const __pad = n => (n < 10 ? '0' : '') + n;
  const __off = (d, tz) => {
    if (!tz || tz === 'Asia/Seoul' || tz === 'Etc/GMT-9') return 540;
    try {
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d);
      const g = t => Number((p.find(x => x.type === t) || {}).value);
      const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
      return Math.round((asUtc - d.getTime()) / 60000);
    } catch (e) { return 540; }
  };
  const __fmt = (d, tz, pattern) => {
    if (!(d instanceof Date)) d = new Date(d);
    const s = new Date(d.getTime() + __off(d, tz) * 60000);
    const v = { yyyy: String(s.getUTCFullYear()), MM: __pad(s.getUTCMonth() + 1), dd: __pad(s.getUTCDate()), HH: __pad(s.getUTCHours()), mm: __pad(s.getUTCMinutes()), ss: __pad(s.getUTCSeconds()), M: String(s.getUTCMonth() + 1), d: String(s.getUTCDate()), H: String(s.getUTCHours()) };
    return String(pattern).replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss|M|d|H/g, (m, lit) => lit !== undefined ? lit : v[m]);
  };
  const __props = {};
  const Session = { getScriptTimeZone: () => 'Asia/Seoul', getActiveUser: () => ({ getEmail: () => env.userEmail || '' }) };
  const Utilities = { formatDate: __fmt, getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)), sleep: () => {}, newBlob: () => { throw new Error('새 앱에서 지원 안 함: newBlob'); }, computeDigest: () => [], DigestAlgorithm: {}, Charset: {} };
  const __cache = { get: () => null, put: () => {}, remove: () => {}, removeAll: () => {}, getAll: () => ({}), putAll: () => {} };
  const CacheService = { getScriptCache: () => __cache };
  const __propStore = { getProperty: k => (k in __props ? __props[k] : null), setProperty: (k, v) => { __props[k] = String(v); }, deleteProperty: k => { delete __props[k]; }, getProperties: () => Object.assign({}, __props), getKeys: () => Object.keys(__props), setProperties: o => Object.assign(__props, o) };
  const PropertiesService = { getScriptProperties: () => __propStore, getUserProperties: () => __propStore };
  const LockService = { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {}, hasLock: () => true }) };
  const __noSheet = name => { throw new Error('새 앱에서 시트 직접 접근 없음: ' + name); };
  const SpreadsheetApp = { getActiveSpreadsheet: () => __noSheet('getActiveSpreadsheet'), openById: () => __noSheet('openById'), openByUrl: () => __noSheet('openByUrl'), flush: () => {} };
  const Logger = { log: function () { if (env.debug) console.debug.apply(console, ['[server]'].concat([].slice.call(arguments))); } };
  const HtmlService = {}, ContentService = {}, ScriptApp = {}, DriveApp = {};

/* ===== Code V43 원문 시작 ===== */
// ============================================================
// 예스중고폰 CD.02 v36 + V38 측정 + V39 현금성수익 빠른 경로 + V41 입고 빠른 경로(조건 불충족 시 전체 읽기로 자동 폴백) + V42 판매탭 캐시 키 정규화 + V43 시트 직접 수정 시 캐시 무효화 — Google Apps Script
// 기능: 세컨드3 과거표준마스터 기준 추세자료 자동 생성 + 앱 CACHE만 연결
// ============================================================

const SHEET_NAME = '중고폰관리';
const CASH_INCOME_SHEET_NAME = '현금성수익';
const CASH_INCOME_HEADERS = ['ID','날짜','월','분류','내용','금액','결제방식','메모','상태','등록일시','수정일시'];
const EDIT_LOG_SHEET_NAME = '수정이력';
const SALES_LOG_SHEET_NAME = '판매이력';
const STATUS_LOG_SHEET_NAME = '상태이력';
const SERVER_CACHE_PREFIX = 'YESPHONE_CD02_V36_';
const SERVER_CACHE_TTL = 60 * 30; // v27.3: 30분
const CACHE_STAMP_PROP = 'YESPHONE_CD02_CACHE_STAMP';
const BACKUP_KEEP_COUNT = 10;
const DRIVE_BACKUP_FOLDER_NAME = '예스중고폰_CD02_백업';
const DRIVE_BACKUP_FILE_PREFIX = '예스중고폰_CD02_백업_';
const PAST_MASTER_ID_PROP = 'YESPHONE_CD02_PAST_MASTER_ID';
const PAST_SYNC_LOG_SHEET_NAME = '동기화로그';
const PAST_SYNC_SHEET_MAP = [
  { source: 'CACHE_과거요약', target: 'CACHE_과거요약' },
  { source: '과거월별중고통계', target: 'CACHE_과거월별통계' },
  { source: '과거모델별중고통계', target: 'CACHE_과거모델통계' },
  // v29.7.2: 추세탭 기간 필터용. 표준마스터에 아직 없으면 동기화는 계속 성공시키고 경고만 남긴다.
  { source: '과거모델월별중고통계', target: 'CACHE_과거모델월별통계', optional: true },
  { source: '과거제조사별중고통계', target: 'CACHE_과거제조사통계' },
  { source: '과거현금성_월별통계', target: 'CACHE_과거현금성통계' }
];
const PAST_MODEL_MONTHLY_SOURCE_CANDIDATES = ['과거중고거래_표준', '중고거래_표준', '중고거래표준', '중고거래_표준화', '중고거래_표준_전체', '중고거래_확정'];
const PAST_MODEL_MONTHLY_TARGET_SHEET_NAME = '과거모델월별중고통계';
const PAST_MODEL_MONTHLY_CACHE_SHEET_NAME = 'CACHE_과거모델월별통계';
// v29.7.2 기준:
// - 상세 원본/표준화 원본은 세컨드3 과거표준마스터에만 보관한다.
// - 중고관리앱 본선에는 과거 원본 전체를 넣지 않고 계산된 CACHE 요약값만 저장한다.
// - 목적: 앱 속도 유지, 데이터 증가 대응, 원본 보관/복구성 확보.
// v29: 과거표준마스터 원본은 별도 구글시트에 보관하고,
// 중고관리앱은 관리자 메뉴에서 버튼식으로 요약 CACHE만 동기화한다.
// V26.2: 실제 운영 시트에 없는 보조 컬럼은 자동 추가하고, 핵심 컬럼만 필수로 검사한다.
const REQUIRED_HEADERS = ['관리번호','입고일','브랜드','모델명','용량','색상','등급','매입처','매입가','판매상태','판매일','판매가','판매처','결제방식'];
const OPTIONAL_HEADERS = ['IMEI','마진','보유일수','메모'];
let _columnsEnsured = false; // v27.3: 같은 요청 내 필수 컬럼 검사 중복 실행 방지

// ===== 홈 화면 아이콘 (icon1, 2026-10-27) =====
// 웹앱 페이지의 파비콘(Chrome 홈 화면 추가 아이콘)을 지정한다.
// 주소는 확장자(.png)로 끝나야 한다(Apps Script 요구). 이미지는 Drive의 '링크가 있는 모든 사용자(보기)' 파일이다.
// 실패해도 앱 동작에 영향이 없도록 예외를 삼키고 원래 출력을 그대로 돌려준다.
const APP_ICON_URL_I1 = 'https://drive.google.com/uc?export=view&id=1jBAmNWLVzmiN2WZIApSop52MBawsACHd&t=.png'; // 중고관리앱: 짙은 초록 + 흰색 휴대폰
function applyAppIconI1_(out) {
  try {
    return out.setFaviconUrl(APP_ICON_URL_I1);
  } catch (e) {
    return out;
  }
}

function doGet(e) {
  if (e && e.parameter && e.parameter.action) return handleAPI(e);
  return applyAppIconI1_(HtmlService.createHtmlOutputFromFile('index'));
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("시트 '" + SHEET_NAME + "'를 찾을 수 없습니다.");
  // v27.3: Apps Script는 요청 단위로 실행되므로 전역 플래그는 같은 요청 안에서만 유효하지만,
  // 한 요청 내 getSheet_() 반복 호출 시 헤더 검사 중복을 줄일 수 있다.
  if (!_columnsEnsured) {
    ensureRequiredColumns_(sheet);
    _columnsEnsured = true;
  }
  return sheet;
}


// ─── v19: 서버 캐시 유틸 ───────────────────────────────────────
function getCacheStamp_() {
  const props = PropertiesService.getScriptProperties();
  let stamp = props.getProperty(CACHE_STAMP_PROP);
  if (!stamp) {
    stamp = String(Date.now());
    props.setProperty(CACHE_STAMP_PROP, stamp);
  }
  return stamp;
}

function invalidateDataCache_() {
  PropertiesService.getScriptProperties().setProperty(CACHE_STAMP_PROP, Date.now() + '-' + Utilities.getUuid());
}

function serverCacheKey_() {
  const parts = Array.prototype.slice.call(arguments).map(function(p) {
    return String(p === undefined || p === null ? '' : p).replace(/[^0-9A-Za-z가-힣_\-|]/g, '_').slice(0, 42);
  });
  return SERVER_CACHE_PREFIX + getCacheStamp_() + '_' + parts.join('_');
}

function cacheGetObject_(key) {
  try {
    const raw = CacheService.getScriptCache().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function cachePutObject_(key, value, seconds) {
  let bytes = 0;
  try {
    const raw = JSON.stringify(value);
    bytes = Utilities.newBlob(raw).getBytes().length;
    if (bytes > 95000) {
      if (_USED_TX_V36) _USED_TX_V36.perf.cachePuts.push({ bytes: bytes, status: 'oversize' });
      Logger.log('USED_V36_CACHE ' + JSON.stringify({ bytes: bytes, status: 'oversize' }));
      return false;
    }
    CacheService.getScriptCache().put(key, raw, seconds || SERVER_CACHE_TTL);
    if (_USED_TX_V36) _USED_TX_V36.perf.cachePuts.push({ bytes: bytes, status: 'stored' });
    return true;
  } catch (error) {
    if (_USED_TX_V36) _USED_TX_V36.perf.cachePuts.push({ bytes: bytes, status: 'error' });
    try { Logger.log('USED_V36_CACHE ' + JSON.stringify({ bytes: bytes, status: 'error', message: getErrorMessage_(error) })); } catch (_) {}
    return false;
  }
}

function getAllData(sheet) {
  if (_USED_TX_V36) _USED_TX_V36.perf.ledgerReads++;
  const lastRow = sheet.getLastRow();
  _LEDGER_LASTROW_V39 = lastRow;
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return { status: 'success', data: [] };

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const tz = Session.getScriptTimeZone();

  const rows = values
    .map((row, idx) => {
      const obj = { _rowNum: idx + 2 };
      headers.forEach((h, i) => {
        let v = row[i];
        if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
        obj[h] = (v !== undefined && v !== null) ? v : '';
      });
      return obj;
    })
    .filter(row => row['관리번호'] || row['모델명']);

  return { status: 'success', data: rows };
}

function appGetAll() {
  return getAllData(getSheet_());
}

function buildCurrentSummary_(all, month) {
  all = all || [];
  month = month || getLatestMonth_(all);
  const stockRows = all.filter(r => getStatus_(r) === '재고중');
  const soldRows = all.filter(r => getStatus_(r) === '판매완료');
  const monthSoldRows = soldRows.filter(r => isSameMonth_(r['판매일'], month));
  // v29.7.4: 이달매입은 현재 재고에 남은 물량이 아니라 입고일 기준 월 누적이다.
  // 판매완료 물량도 해당 월에 입고됐으면 이달매입에 포함하고, 매입취소/반품/숨김/폐기만 제외한다.
  const monthPurchaseRows = all.filter(r => isSameMonth_(r['입고일'], month) && isPurchaseActive_(r));
  const cashMetrics = buildCashIncomeMetrics_(getCashIncomeRows_(), month);
  const longStockRows = stockRows.filter(r => {
    const days = calcDays_(r['입고일']);
    return days !== null && days >= 60;
  });
  const sales = sum_(monthSoldRows, '판매가');
  const soldCost = sum_(monthSoldRows, '매입가');
  const margin = sales - soldCost;
  return {
    totalCount: all.length,
    stockCount: stockRows.length,
    soldCount: soldRows.length,
    stockCost: sum_(stockRows, '매입가'),
    longStockCount: longStockRows.length,
    longStockCost: sum_(longStockRows, '매입가'),
    monthSoldCount: monthSoldRows.length,
    monthSales: sales,
    monthSoldCost: soldCost,
    monthMargin: margin,
    monthMarginRate: sales ? (margin / sales * 100) : 0,
    monthPurchaseCount: monthPurchaseRows.length,
    monthPurchaseCost: sum_(monthPurchaseRows, '매입가'),
    cashIncomeCount: cashMetrics.count,
    cashIncomeTotal: cashMetrics.total,
    latestMonth: formatMonth_(month),
    serverCachedAt: new Date().toISOString()
  };
}

// v15: 첫 진입은 현재재고만 전달한다. 판매완료 1,000건+는 앱 첫 화면으로 내려보내지 않는다.
function appGetInitialData() {
  const key = serverCacheKey_('initial');
  const cached = cacheGetObject_(key);
  if (cached) return cached;

  const all = getAllData(getSheet_()).data || [];
  const latest = getLatestMonth_(all);
  const stockRows = all.filter(r => getStatus_(r) === '재고중');

  const result = {
    status: 'success',
    data: stockRows,
    summary: buildCurrentSummary_(all, latest)
  };
  cachePutObject_(key, result);
  return result;
}

// v15: 판매탭은 선택 월 또는 전체보기 요청 시에만 판매완료 데이터를 전달한다.
// v29.7.4: 월간앱 연동용 요약값.
// 재고수량/장기재고/이달매입 기준을 분리해 월간앱이 잘못 매핑하지 않도록 제공한다.
function appGetMonthlySummary(params) {
  params = params || {};
  const all = getAllData(getSheet_()).data || [];
  const month = parseMonth_(params.month) || getLatestMonth_(all);
  const stockRows = all.filter(r => getStatus_(r) === '재고중');
  const m = buildMonthMetrics_(all, month, stockRows);
  const cash = buildCashIncomeMetrics_(getCashIncomeRows_(), month);
  return {
    status: 'success',
    month: formatMonth_(month),
    summary: {
      soldCount: m.soldCount,
      sales: m.sales,
      soldCost: m.soldCost,
      margin: m.margin,
      marginRate: m.marginRate,
      purchaseCount: m.newPurchaseCount,
      purchaseCost: m.newPurchase,
      stockCount: m.stockCount,
      stockCost: m.stockCost,
      longStockCount: m.longStockCount,
      // 월간앱 기존 명칭 호환용
      판매대수: m.soldCount,
      판매금액: m.sales,
      매입수량: m.newPurchaseCount,
      매입금액: m.newPurchase,
      순마진: m.margin,
      재고수량: m.stockCount,
      재고원가: m.stockCost,
      장기재고: m.longStockCount,
      현금성수익: cash.total,
      현금성건수: cash.count,
      중고통합수익: m.margin + cash.total
    },
    serverCachedAt: new Date().toISOString()
  };
}

// ─── V42: 판매탭 서버 캐시 키 정규화 ───────────────────────────
// 화면은 월을 'yyyy-MM-01'로 보내고, 저장 후 미리 만드는 판매 캐시(warmUsedViewsV36_, V39/V41 빠른 경로)는 'yyyy-MM'으로 저장해
// 서로 다른 키가 되어 미리 만든 캐시가 쓰이지 않았다. 조회 쪽 키의 월을 'yyyy-MM'으로 통일한다(저장 쪽 코드는 그대로).
// 끄려면 USED_SALES_KEY_NORMALIZE_V42 = false (V41과 같은 동작).
const USED_SALES_KEY_NORMALIZE_V42 = true;
function salesCacheMonthV42_(v) {
  if (!USED_SALES_KEY_NORMALIZE_V42) return v;
  const d = parseMonth_(v);
  if (!d) return v;
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
// 캐시에서 꺼낸 값이 이번 요청(조회 방식, 월)과 같은 조건으로 만든 것인지 확인한다. 다르면 쓰지 않고 새로 계산한다.
function salesCacheUsableV42_(cached, mode, requestedMonth) {
  if (!cached) return false;
  if (!USED_SALES_KEY_NORMALIZE_V42) return true;
  if (cached.status !== 'success' || !cached.summary || !Array.isArray(cached.data)) return false;
  if (String(cached.summary.mode || '') !== String(mode)) return false;
  const want = parseMonth_(requestedMonth);
  if (want && cached.summary.month !== formatMonth_(want)) return false;
  return true;
}
function logSalesCacheV42_(hit, mode, requestedMonth, sort, q, startedAt, rows) {
  try {
    Logger.log('USED_V42_SALES ' + JSON.stringify({ hit: hit, mode: mode, month: String(requestedMonth), keyMonth: String(salesCacheMonthV42_(requestedMonth)), sort: sort, q: q ? 1 : 0, rows: rows, ms: Date.now() - startedAt }));
  } catch (_) {}
}

function appGetSalesData(params) {
  params = params || {};
  const mode = params.mode || 'month';
  const sort = params.sort || 'date_desc';
  const q = String(params.q || '').trim().toLowerCase();
  const requestedMonth = params.month || '';
  const startedAtV42 = Date.now();
  const cacheKey = serverCacheKey_('sales', mode, salesCacheMonthV42_(requestedMonth), sort, q);
  const cached = cacheGetObject_(cacheKey);
  if (salesCacheUsableV42_(cached, mode, requestedMonth)) {
    logSalesCacheV42_(true, mode, requestedMonth, sort, q, startedAtV42, (cached.data || []).length);
    return cached;
  }

  const snapshot = { all: getAllData(getSheet_()).data || [] };
  const result = buildSalesDataFromSnapshotV36_(params, snapshot);
  cachePutObject_(cacheKey, result);
  logSalesCacheV42_(false, mode, requestedMonth, sort, q, startedAtV42, (result.data || []).length);
  return result;
}

// v15: 손익탭은 화면에 필요한 계산 결과만 전달한다. 전체 원본 1,000건+를 앱으로 내려보내지 않는다.
function appGetProfitData(params) {
  params = params || {};
  const requestedMonth = params.month || '';
  const cacheKey = serverCacheKey_('profit', requestedMonth);
  const cached = cacheGetObject_(cacheKey);
  if (cached) return cached;

  const snapshot = buildUsedMonthlySnapshotV32_();
  const result = buildProfitDataFromSnapshotV36_(params, snapshot);
  cachePutObject_(cacheKey, result);
  return result;
}


// ============================================================
// V32: 저장 직후 CACHE_당월요약 즉시 갱신
// - 원본 저장 성공과 월요약 캐시 실패를 분리
// - 중고 원장/현금성 원장을 저장당 각각 한 번만 읽어 영향월을 일괄 계산
// - 과거월에는 현재 재고수량·재고원가·장기재고를 기록하지 않음
// - 현금성수익 수정/취소 시 변경 전 월과 변경 후 월을 모두 갱신
// ============================================================
const USED_MONTH_CACHE_SHEET_V32 = 'CACHE_당월요약';
const USED_MONTH_CACHE_VERSION_V32 = 'used-v36-save-refresh';
const USED_MONTH_CACHE_WARNING_VERSION_V32 = 'used-v36-cache-warning';
const USED_MONTH_CACHE_HEADERS_V32 = [
  '월','판매대수','판매금액','판매원가','매입수량','매입금액','순마진','마진율',
  '재고수량','재고원가','장기재고','현금성건수','현금성수익','중고통합수익','갱신일시','원본버전','갱신ms','원장리비전'
];

function normalizeMonthKeyV32_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, 'Asia/Seoul', 'yyyy-MM');
  }
  const text = String(value === null || value === undefined ? '' : value).trim();
  const match = text.match(/^(20\d{2})[-./년\s]?(1[0-2]|0?[1-9])/);
  if (!match) return '';
  return match[1] + '-' + String(Number(match[2])).padStart(2, '0');
}

function currentMonthKeyV32_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM');
}

function addMonthKeyV32_(setObj, value) {
  const month = normalizeMonthKeyV32_(value);
  if (month) setObj[month] = true;
}

function collectMutationMonthsV32_(data, extraMonths) {
  const setObj = {};
  // 현재 재고 숫자는 어떤 손익 관련 저장에서도 바뀔 수 있으므로 현재월은 항상 포함한다.
  setObj[currentMonthKeyV32_()] = true;
  data = data || {};
  ['월','입고일','판매일','날짜','일자'].forEach(function(key) {
    addMonthKeyV32_(setObj, data[key]);
  });
  (extraMonths || []).forEach(function(month) {
    addMonthKeyV32_(setObj, month);
  });
  return Object.keys(setObj).sort();
}











function buildUsedMonthlySnapshotV32_() {
  const all = getAllData(getSheet_()).data || [];
  const cashRows = getCashIncomeRows_();
  const stockRows = all.filter(function(row) {
    return getStatus_(row) === '재고중';
  });
  return {
    all: all,
    cashRows: cashRows,
    stockRows: stockRows,
    currentMonth: currentMonthKeyV32_(),
    capturedAt: new Date().toISOString()
  };
}

function buildInitialDataFromSnapshotV32_(snapshot) {
  snapshot = snapshot || { all: [], cashRows: [], stockRows: [] };
  const all = snapshot.all || [];
  const stockRows = snapshot.stockRows || [];
  const latest = getLatestMonth_(all);
  const soldRows = all.filter(function(row) {
    return getStatus_(row) === '판매완료';
  });
  const monthSoldRows = soldRows.filter(function(row) {
    return isSameMonth_(row['판매일'], latest);
  });
  const monthPurchaseRows = all.filter(function(row) {
    return isSameMonth_(row['입고일'], latest) && isPurchaseActive_(row);
  });
  const cash = buildCashIncomeMetrics_(snapshot.cashRows || [], latest);
  const longStockRows = stockRows.filter(function(row) {
    const days = calcDays_(row['입고일']);
    return days !== null && days >= 60;
  });
  const sales = sum_(monthSoldRows, '판매가');
  const soldCost = sum_(monthSoldRows, '매입가');
  const margin = sales - soldCost;

  const result = {
    status: 'success',
    data: stockRows,
    summary: {
      totalCount: all.length,
      stockCount: stockRows.length,
      soldCount: soldRows.length,
      stockCost: sum_(stockRows, '매입가'),
      longStockCount: longStockRows.length,
      longStockCost: sum_(longStockRows, '매입가'),
      monthSoldCount: monthSoldRows.length,
      monthSales: sales,
      monthSoldCost: soldCost,
      monthMargin: margin,
      monthMarginRate: sales ? (margin / sales * 100) : 0,
      monthPurchaseCount: monthPurchaseRows.length,
      monthPurchaseCost: sum_(monthPurchaseRows, '매입가'),
      cashIncomeCount: cash.count,
      cashIncomeTotal: cash.total,
      latestMonth: formatMonth_(latest),
      serverCachedAt: new Date().toISOString()
    }
  };
  cachePutObject_(serverCacheKey_('initial'), result);
  return result;
}

function buildUsedMonthCachePayloadV32_(snapshot, month) {
  const base = parseMonth_(month + '-01');
  if (!base) throw new Error('월 형식을 확인할 수 없습니다: ' + month);
  const metrics = buildMonthMetrics_(snapshot.all || [], base, snapshot.stockRows || []);
  const cash = buildCashIncomeMetrics_(snapshot.cashRows || [], base);
  const payload = {
    '월': month,
    '판매대수': metrics.soldCount,
    '판매금액': metrics.sales,
    '판매원가': metrics.soldCost,
    '매입수량': metrics.newPurchaseCount,
    '매입금액': Math.abs(metrics.newPurchase),
    '순마진': metrics.margin,
    '마진율': metrics.marginRate,
    '현금성건수': cash.count,
    '현금성수익': cash.total,
    '중고통합수익': metrics.margin + cash.total
  };

  // 과거월에 현재 재고를 기록하면 과거 월말 재고처럼 오해될 수 있으므로 현재월에만 기록한다.
  if (month === snapshot.currentMonth) {
    payload['재고수량'] = metrics.stockCount;
    payload['재고원가'] = Math.abs(metrics.stockCost);
    payload['장기재고'] = metrics.longStockCount;
  } else {
    payload['재고수량'] = '';
    payload['재고원가'] = '';
    payload['장기재고'] = '';
  }
  return payload;
}







function attachMonthCacheResultV32_(result, cacheResult) {
  result = result || { status: 'success' };
  result.monthlyCache = cacheResult;
  if (cacheResult && cacheResult.status === 'warning') {
    result.monthlyCacheWarning = cacheResult.message + ' · ' + (cacheResult.warnings || []).join(' / ');
  }
  return result;
}




function appAdd(data, options) {
  return withUsedMutationV36_('add', data, 0, options, function(input) { const gsT0 = Date.now(); const sheet = getSheet_(); perfAddV38_('getSheetMs', Date.now() - gsT0); return addRowLockedV36_(sheet, input); });
}

function appUpdate(data, rowNum, options) {
  return withUsedMutationV36_('update', data, Number(rowNum), options, function(input, opts) { const gsT0 = Date.now(); const sheet = getSheet_(); perfAddV38_('getSheetMs', Date.now() - gsT0); return updateRowLockedV36_(sheet, input, Number(rowNum), opts); });
}

function appAddCashIncome(data, options) {
  return withUsedMutationV36_('cash-add', data, 0, options, function(input) { return addCashIncomeLockedV36_(input); });
}

// v32: 현금성수익 수정/취소 시 기존 월과 변경 후 월을 함께 갱신한다.
function appUpdateCashIncome(data, options) {
  return withUsedMutationV36_('cash-update', data, 0, options, function(input) { return updateCashIncomeLockedV36_(input, false); });
}

function appCancelCashIncome(data, options) {
  return withUsedMutationV36_('cash-cancel', data, 0, options, function(input) { return updateCashIncomeLockedV36_(input, true); });
}

function appGetCashIncomeData(params) {
  params = params || {};
  const requestedMonth = params.month || '';
  const month = parseMonth_(requestedMonth) || new Date();
  const rowsAll = getCashIncomeRows_().filter(r => String(r['상태'] || '정상') === '정상');
  const rows = rowsAll.filter(r => isSameMonth_(r['날짜'], month)).sort((a, b) => {
    const ad = parseDate_(a['날짜']);
    const bd = parseDate_(b['날짜']);
    return (bd ? bd.getTime() : 0) - (ad ? ad.getTime() : 0);
  });
  const total = sum_(rows, '금액');
  const byCategory = {};
  rows.forEach(r => {
    const k = String(r['분류'] || '기타현금').trim() || '기타현금';
    if (!byCategory[k]) byCategory[k] = { category: k, count: 0, total: 0 };
    byCategory[k].count += 1;
    byCategory[k].total += toNumber_(r['금액']);
  });
  return {
    status: 'success',
    month: formatMonth_(month),
    data: rows,
    summary: { count: rows.length, total: total, byCategory: Object.keys(byCategory).map(k => byCategory[k]).sort((a,b)=>b.total-a.total) },
    serverCachedAt: new Date().toISOString()
  };
}

// v27: 백업을 2중으로 생성한다.
// 1) 같은 구글시트 안에 백업 탭 생성
// 2) 구글드라이브의 별도 백업 폴더에 스프레드시트 파일 전체 복사
// 복구 자동화는 안전상 넣지 않고, 백업 파일/시트 확인까지만 제공한다.
function appBackupData() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('다른 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.');
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const source = getSheet_();
    const tz = Session.getScriptTimeZone();
    const stamp = Utilities.formatDate(new Date(), tz, 'yyyyMMdd_HHmm');

    // 1) 내부 시트 탭 백업
    const sheetBackup = createInternalBackupSheet_(ss, source, stamp);
    const deletedSheetBackups = cleanupBackupSheets_(ss, BACKUP_KEEP_COUNT);

    // 2) 드라이브 별도 파일 백업
    const driveBackup = createDriveBackupFile_(ss, stamp);
    const deletedDriveBackups = cleanupDriveBackupFiles_(driveBackup.folder, BACKUP_KEEP_COUNT);

    return {
      status: 'success',
      sheetName: sheetBackup.name,
      fileName: driveBackup.fileName,
      fileUrl: driveBackup.fileUrl,
      folderName: driveBackup.folderName,
      deletedBackups: deletedSheetBackups,
      deletedDriveBackups: deletedDriveBackups,
      keepCount: BACKUP_KEEP_COUNT,
      backupMode: 'sheet_and_drive'
    };
  } finally {
    lock.releaseLock();
  }
}

function createInternalBackupSheet_(ss, source, stamp) {
  const baseName = '백업_' + stamp;
  let name = baseName;
  let n = 2;
  while (ss.getSheetByName(name)) {
    name = baseName + '_' + n;
    n += 1;
  }

  const copied = source.copyTo(ss).setName(name);
  copied.setFrozenRows(1);

  // 웹앱 실행 환경에서는 활성 시트 이동이 실패할 수 있으므로 실패해도 백업 성공으로 본다.
  try {
    ss.setActiveSheet(copied);
    ss.moveActiveSheet(ss.getNumSheets());
  } catch (moveErr) {}

  return { name: name };
}

function createDriveBackupFile_(ss, stamp) {
  const sourceFile = DriveApp.getFileById(ss.getId());
  const folder = getOrCreateDriveBackupFolder_(sourceFile);
  const fileName = DRIVE_BACKUP_FILE_PREFIX + stamp;
  const copiedFile = sourceFile.makeCopy(fileName, folder);
  return {
    fileName: copiedFile.getName(),
    fileUrl: copiedFile.getUrl(),
    folderName: folder.getName(),
    folder: folder
  };
}

function getOrCreateDriveBackupFolder_(sourceFile) {
  // 원본 파일이 들어있는 첫 번째 부모 폴더 안에 백업 폴더를 만든다.
  // 부모 폴더를 찾지 못하면 내 드라이브 루트에 만든다.
  let parent = null;
  try {
    const parents = sourceFile.getParents();
    if (parents.hasNext()) parent = parents.next();
  } catch (e) {}

  const iterator = parent ? parent.getFoldersByName(DRIVE_BACKUP_FOLDER_NAME) : DriveApp.getFoldersByName(DRIVE_BACKUP_FOLDER_NAME);
  if (iterator.hasNext()) return iterator.next();
  return parent ? parent.createFolder(DRIVE_BACKUP_FOLDER_NAME) : DriveApp.createFolder(DRIVE_BACKUP_FOLDER_NAME);
}

function cleanupDriveBackupFiles_(folder, keepCount) {
  const files = [];
  const iterator = folder.getFiles();
  while (iterator.hasNext()) {
    const file = iterator.next();
    const name = file.getName();
    if (name.indexOf(DRIVE_BACKUP_FILE_PREFIX) !== 0) continue;
    files.push({ file: file, name: name, time: file.getDateCreated().getTime() });
  }
  files.sort(function(a, b) { return b.time - a.time; });

  let deleted = 0;
  files.slice(keepCount).forEach(function(item) {
    try {
      item.file.setTrashed(true);
      deleted += 1;
    } catch (e) {}
  });
  return deleted;
}

function appClearServerCache() {
  invalidateDataCache_();
  return { status: 'success', message: '서버 캐시가 초기화되었습니다.' };
}

function appCheckHealth() {
  const sheet = getSheet_();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const missing = REQUIRED_HEADERS.filter(h => headers.indexOf(h) === -1);
  const duplicateIds = findDuplicateManageIds_(sheet, headers).slice(0, 20);
  const backups = listBackupSheets_(SpreadsheetApp.getActiveSpreadsheet());
  return {
    status: missing.length || duplicateIds.length ? 'warning' : 'success',
    missingColumns: missing,
    duplicateManageIds: duplicateIds,
    backupCount: backups.length,
    latestBackup: backups[0] ? backups[0].name : '',
    message: buildHealthMessage_(missing, duplicateIds, backups.length)
  };
}

// ─── v29: 과거표준마스터 → 앱 CACHE 버튼식 동기화 ───────────────
// v29.7.2: DriveApp 진단 제거, clean URL로 표준마스터 열기 안정화.
function appSyncPastMaster(params) {
  params = params || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return { status: 'error', message: '다른 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }

  let inputRaw = '';
  let masterId = '';
  try {
    const props = PropertiesService.getScriptProperties();
    inputRaw = String(params.spreadsheetId || '').trim();
    const inputId = extractSpreadsheetId_(inputRaw);
    const savedId = extractSpreadsheetId_(props.getProperty(PAST_MASTER_ID_PROP) || '');
    masterId = inputId || savedId;
    if (!masterId) {
      throw new Error('과거표준마스터 구글시트 ID 또는 URL이 필요합니다.');
    }

    const master = openPastMasterSpreadsheet_(inputRaw, masterId);

    const appSs = SpreadsheetApp.getActiveSpreadsheet();
    const copied = [];
    const missing = [];
    const optionalMissing = [];
    const available = master.getSheets().map(function(s) { return s.getName(); });

    PAST_SYNC_SHEET_MAP.forEach(function(map) {
      const source = master.getSheetByName(map.source);
      if (!source) {
        if (map.optional) optionalMissing.push(map.source);
        else missing.push(map.source);
        return;
      }
      const target = getOrCreateSheetByName_(appSs, map.target);
      const info = copyPastValues_(source, target);
      copied.push({
        source: map.source,
        target: map.target,
        rows: info.rows,
        cols: info.cols,
        optional: !!map.optional
      });
    });

    if (missing.length) {
      throw new Error('표준마스터 시트명 불일치. 누락: ' + missing.join(', ') + ' / 실제 시트: ' + available.join(', '));
    }

    props.setProperty(PAST_MASTER_ID_PROP, masterId);
    const syncResult = {
      status: 'success',
      version: 'v36',
      masterId: masterId,
      masterName: master.getName(),
      copied: copied,
      optionalMissing: optionalMissing,
      syncedAt: new Date().toISOString(),
      message: optionalMissing.length ? '과거통계 CACHE 동기화 완료 · 선택 시트 없음: ' + optionalMissing.join(', ') : '과거통계 CACHE 동기화 완료'
    };

    appendPastSyncLog_(syncResult);
    invalidateDataCache_();
    return syncResult;
  } catch (err) {
    const message = getErrorMessage_(err) || '과거통계 동기화 실패';
    const errorResult = {
      status: 'error',
      version: 'v36',
      masterId: masterId || inputRaw || '',
      masterName: '',
      copied: [],
      syncedAt: new Date().toISOString(),
      message: message
    };
    try { appendPastSyncLog_(errorResult); } catch (logErr) {}
    return errorResult;
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}



// ─── v29.7: 표준마스터 상세거래 → 과거모델월별중고통계 자동 생성 ─────────
function appBuildPastModelMonthlyStats(params) {
  params = params || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return { status: 'error', message: '다른 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.' };
  }

  let inputRaw = '';
  let masterId = '';
  try {
    const props = PropertiesService.getScriptProperties();
    inputRaw = String(params.spreadsheetId || '').trim();
    const inputId = extractSpreadsheetId_(inputRaw);
    const savedId = extractSpreadsheetId_(props.getProperty(PAST_MASTER_ID_PROP) || '');
    masterId = inputId || savedId;
    if (!masterId) throw new Error('과거표준마스터 구글시트 ID 또는 URL이 필요합니다.');

    const master = openPastMasterSpreadsheet_(inputRaw, masterId);
    const source = findPastModelMonthlySourceSheet_(master, params.sourceSheet || '');
    if (!source) {
      throw new Error('상세 거래 원본 시트를 찾지 못했습니다. 필요 시트 후보: ' + PAST_MODEL_MONTHLY_SOURCE_CANDIDATES.join(', '));
    }

    const build = buildPastModelMonthlyRowsFromSheet_(source);
    const target = getOrCreateSheetByName_(master, PAST_MODEL_MONTHLY_TARGET_SHEET_NAME);
    writePastModelMonthlySheet_(target, build.values);

    const appSs = SpreadsheetApp.getActiveSpreadsheet();
    const cacheTarget = getOrCreateSheetByName_(appSs, PAST_MODEL_MONTHLY_CACHE_SHEET_NAME);
    const cacheInfo = copyPastValues_(target, cacheTarget);

    props.setProperty(PAST_MASTER_ID_PROP, masterId);
    const result = {
      status: 'success',
      version: 'v36',
      masterId: masterId,
      masterName: master.getName(),
      sourceSheet: source.getName(),
      targetSheet: PAST_MODEL_MONTHLY_TARGET_SHEET_NAME,
      cacheSheet: PAST_MODEL_MONTHLY_CACHE_SHEET_NAME,
      rows: Math.max(0, build.values.length - 1),
      sourceRows: build.sourceRows,
      skippedRows: build.skippedRows,
      monthCount: build.monthCount,
      modelCount: build.modelCount,
      cacheRows: Math.max(0, cacheInfo.rows - 1),
      copied: [{ source: PAST_MODEL_MONTHLY_TARGET_SHEET_NAME, target: PAST_MODEL_MONTHLY_CACHE_SHEET_NAME, rows: cacheInfo.rows, cols: cacheInfo.cols }],
      syncedAt: new Date().toISOString(),
      message: '세컨드3 기준 추세자료 생성 완료 · 앱 CACHE만 반영 · ' + Math.max(0, build.values.length - 1) + '행'
    };

    appendPastBuildLog_(result);
    invalidateDataCache_();
    return result;
  } catch (err) {
    const result = {
      status: 'error',
      version: 'v36',
      masterId: masterId || inputRaw || '',
      masterName: '',
      sourceSheet: '',
      rows: 0,
      syncedAt: new Date().toISOString(),
      message: getErrorMessage_(err) || '추세자료 생성 실패'
    };
    try { appendPastBuildLog_(result); } catch (logErr) {}
    return result;
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function findPastModelMonthlySourceSheet_(ss, preferred) {
  const names = [];
  if (preferred) names.push(String(preferred).trim());
  PAST_MODEL_MONTHLY_SOURCE_CANDIDATES.forEach(function(name) { names.push(name); });
  for (let i = 0; i < names.length; i++) {
    if (!names[i]) continue;
    const sheet = ss.getSheetByName(names[i]);
    if (sheet) return sheet;
  }
  return null;
}

function buildPastModelMonthlyRowsFromSheet_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const outputHeaders = ['기준월','제조사','모델표준','모델군','판매대수','판매금액','매입금액','마진금액','평균마진','마진율'];
  if (lastRow < 2 || lastCol < 1) return { values: [outputHeaders], sourceRows: 0, skippedRows: 0, monthCount: 0, modelCount: 0 };

  const values = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const headers = values[0].map(function(h) { return String(h || '').trim(); });
  const idx = buildFlexibleHeaderIndex_(headers);
  const rows = values.slice(1);
  const map = {};
  let skipped = 0;

  rows.forEach(function(row) {
    if (!row || row.every(function(v) { return String(v || '').trim() === ''; })) return;

    const status = getFlexibleCell_(row, idx, ['판매상태표준','판매상태','거래상태','상태','처리상태']);
    if (!isPastSoldRow_(status, row, idx)) { skipped += 1; return; }

    const month = normalizePastMonth_(getFlexibleCell_(row, idx, ['기준월','월','판매월','거래월','년월','연월','판매년월','월표준']) || getFlexibleCell_(row, idx, ['판매일','거래일','일자','날짜']));
    const model = normalizePastText_(getFlexibleCell_(row, idx, ['모델표준','모델명표준','모델명','모델','상품명','기종']));
    if (!month || !model) { skipped += 1; return; }

    const maker = normalizePastMaker_(getFlexibleCell_(row, idx, ['제조사','제조사표준','브랜드','브랜드표준']), model);
    const modelGroup = normalizePastText_(getFlexibleCell_(row, idx, ['모델군','모델라인','시리즈','상품분류','분류'])) || inferPastModelGroup_(model);
    const qtyRaw = toNumber_(getFlexibleCell_(row, idx, ['판매대수','중고판매대수','판매건수','건수','수량']));
    const qty = qtyRaw > 0 ? qtyRaw : 1;
    const sales = toNumber_(getFlexibleCell_(row, idx, ['판매금액','판매가','매출금액','매출','판매총액']));
    const cost = toNumber_(getFlexibleCell_(row, idx, ['매입금액','매입가','매입원가','원가','매입총액']));
    let margin = toNumber_(getFlexibleCell_(row, idx, ['마진금액_사용','마진금액','마진','순마진','계산마진','판매마진','중고마진금액','수익','이익']));
    const marginCell = getFlexibleCell_(row, idx, ['마진금액_사용','마진금액','마진','순마진','계산마진','판매마진','중고마진금액','수익','이익']);
    if (String(marginCell || '').trim() === '' && (sales || cost)) margin = sales - cost;

    const key = [month, maker, model, modelGroup].join('|');
    if (!map[key]) map[key] = { month: month, maker: maker, model: model, modelGroup: modelGroup, count: 0, sales: 0, cost: 0, margin: 0 };
    map[key].count += qty;
    map[key].sales += sales;
    map[key].cost += cost;
    map[key].margin += margin;
  });

  const dataRows = Object.keys(map).map(function(k) {
    const o = map[k];
    const avg = o.count ? Math.round(o.margin / o.count) : 0;
    const rate = o.sales ? Math.round((o.margin / o.sales * 100) * 10) / 10 : 0;
    return [o.month, o.maker, o.model, o.modelGroup, o.count, Math.round(o.sales), Math.round(o.cost), Math.round(o.margin), avg, rate];
  });

  dataRows.sort(function(a, b) {
    if (a[0] !== b[0]) return String(a[0]).localeCompare(String(b[0]));
    if (b[4] !== a[4]) return b[4] - a[4];
    return String(a[2]).localeCompare(String(b[2]));
  });

  const months = {};
  const models = {};
  dataRows.forEach(function(r) { months[r[0]] = true; models[r[1] + '|' + r[2]] = true; });

  return {
    values: [outputHeaders].concat(dataRows),
    sourceRows: rows.length,
    skippedRows: skipped,
    monthCount: Object.keys(months).length,
    modelCount: Object.keys(models).length
  };
}

function writePastModelMonthlySheet_(sheet, values) {
  sheet.clear();
  if (!values || !values.length) values = [['기준월','제조사','모델표준','모델군','판매대수','판매금액','매입금액','마진금액','평균마진','마진율']];
  sheet.getRange(1, 1, values.length, values[0].length).setValues(values);
  try {
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, values[0].length).setFontWeight('bold').setBackground('#F4F6FA');
    if (values.length > 1) {
      sheet.getRange(2, 5, values.length - 1, 1).setNumberFormat('#,##0');
      sheet.getRange(2, 6, values.length - 1, 4).setNumberFormat('#,##0');
      sheet.getRange(2, 10, values.length - 1, 1).setNumberFormat('0.0');
    }
    sheet.autoResizeColumns(1, values[0].length);
  } catch (e) {}
}

function buildFlexibleHeaderIndex_(headers) {
  const map = {};
  (headers || []).forEach(function(h, i) {
    const key = normalizeHeaderKey_(h);
    if (key && map[key] === undefined) map[key] = i;
  });
  return map;
}

function normalizeHeaderKey_(v) {
  return String(v || '').replace(/\s+/g, '').replace(/[()\[\]{}._\-\/]/g, '').toLowerCase();
}

function getFlexibleCell_(row, idx, names) {
  for (let i = 0; i < names.length; i++) {
    const key = normalizeHeaderKey_(names[i]);
    const col = idx[key];
    if (col !== undefined) return row[col];
  }
  return '';
}

function normalizePastText_(v) {
  return String(v || '').trim().replace(/\s+/g, ' ');
}

function normalizePastMaker_(maker, model) {
  const m = normalizePastText_(maker);
  const s = (m + ' ' + String(model || '')).toLowerCase();
  if (/애플|아이폰|iphone|ipad|아이패드/.test(s)) return '애플';
  if (/삼성|갤럭시|galaxy|플립|폴드|노트|와이드|버디|^s\d|\bs\d|^a\d|\ba\d|^m\d|\bm\d/.test(s)) return '삼성';
  if (/\blg\b|엘지|벨벳|\bg\d|\bq\d/.test(s)) return 'LG';
  return m || '기타';
}

function inferPastModelGroup_(model) {
  const s = String(model || '').replace(/\s+/g, '').toLowerCase();
  if (/아이폰|iphone/.test(s)) {
    if (/pro|프로/.test(s)) return 'iPhone Pro';
    if (/mini|미니/.test(s)) return 'iPhone mini';
    return 'iPhone';
  }
  if (/아이패드|ipad/.test(s)) return 'iPad';
  if (/플립|flip/.test(s)) return 'Z Flip';
  if (/폴드|fold/.test(s)) return 'Z Fold';
  if (/노트|note/.test(s)) return 'Note';
  let m = s.match(/(?:갤럭시)?s\d+/i); if (m) return 'S시리즈';
  m = s.match(/(?:갤럭시)?a\d+/i); if (m) return 'A시리즈';
  m = s.match(/(?:갤럭시)?m\d+/i); if (m) return 'M시리즈';
  if (/와이드/.test(s)) return 'Wide';
  if (/버디/.test(s)) return 'Buddy';
  if (/탭|tab/.test(s)) return 'Tablet';
  return '기타';
}

function isPastSoldRow_(status, row, idx) {
  // v29.7.2: 실제 표준마스터(V03seconed) 기준 보강.
  // 과거중고거래_표준은 판매상태표준 + 판매집계여부/통계포함여부를 갖고 있으므로
  // 판매완료가 아닌 행이 추세자료에 섞이지 않게 우선 필터링한다.
  const soldFlag = String(getFlexibleCell_(row, idx, ['판매집계여부','판매집계','판매집계대상']) || '').trim().toUpperCase();
  const statsFlag = String(getFlexibleCell_(row, idx, ['통계포함여부','통계포함','통계대상']) || '').trim().toUpperCase();
  if (soldFlag && soldFlag !== 'Y') return false;
  if (statsFlag && statsFlag !== 'Y') return false;

  const st = String(status || '').trim();
  if (st) {
    if (/취소|반품|재고|숨김|폐기|보류/.test(st)) return false;
    if (/판매완료|판매|완료|매출/.test(st)) return true;
    if (soldFlag === 'Y') return true;
    return false;
  }
  if (soldFlag === 'Y') return true;
  const saleDate = getFlexibleCell_(row, idx, ['판매일','거래일','일자','날짜']);
  const salePrice = toNumber_(getFlexibleCell_(row, idx, ['판매금액','판매가','매출금액','매출']));
  return !!saleDate || salePrice > 0;
}

function normalizePastMonth_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  let m = s.match(/(20\d{2})[-./년\s]+(1[0-2]|0?[1-9])/);
  if (m) return m[1] + '-' + String(Number(m[2])).padStart(2, '0');
  m = s.match(/^(20\d{2})(1[0-2]|0[1-9])$/);
  if (m) return m[1] + '-' + m[2];
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  return '';
}

function appendPastBuildLog_(result) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheetByName_(ss, PAST_SYNC_LOG_SHEET_NAME);
  const headers = ['시간','구분','상태','표준마스터ID','표준마스터명','복사시트수','메시지'];
  if (sheet.getLastRow() < 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  const tz = Session.getScriptTimeZone();
  sheet.appendRow([
    Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'),
    '추세자료생성',
    result.status || '',
    result.masterId || '',
    result.masterName || '',
    result.rows || 0,
    result.message || ''
  ]);
}


function openPastMasterSpreadsheet_(rawInput, masterId) {
  const input = String(rawInput || '').trim();
  const id = String(masterId || '').trim();

  if (!id) {
    throw new Error('과거표준마스터 구글시트 ID 또는 URL이 필요합니다.');
  }

  // v29.7.2: DriveApp.getFileById 진단을 제거한다.
  // 일부 계정/배포 권한 상태에서 DriveApp 진단 자체가 Unexpected error를 내며
  // 실제 스프레드시트 열기보다 먼저 실패하는 문제가 있었다.
  const cleanUrl = 'https://docs.google.com/spreadsheets/d/' + id + '/edit';

  try {
    return SpreadsheetApp.openByUrl(cleanUrl);
  } catch (urlErr) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (idErr) {
      const parts = [
        '표준마스터 열기 실패.',
        '추출한 ID: ' + id + '.',
        '입력한 주소가 Google 스프레드시트 URL인지 확인하세요.',
        '엑셀(.xlsx) 원본 URL이 아니라 변환된 Google 스프레드시트 URL이어야 합니다.',
        '현재 Apps Script 실행 계정이 해당 표준마스터 파일을 열 수 있어야 합니다.',
        'URL열기 원문: ' + getErrorMessage_(urlErr),
        'ID열기 원문: ' + getErrorMessage_(idErr)
      ];
      throw new Error(parts.join(' '));
    }
  }
}

function extractSpreadsheetUrl_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  const match = s.match(/https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]+[^\\s"']*/);
  return match ? match[0] : '';
}


function getErrorMessage_(err) {
  if (!err) return '';
  if (err.message) return String(err.message);
  try { return String(err); } catch (e) { return '알 수 없는 오류'; }
}

function extractSpreadsheetId_(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  const match = s.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  const idMatch = s.match(/[a-zA-Z0-9_-]{25,}/);
  return idMatch ? idMatch[0] : s;
}

function appGetPastSyncStatus() {
  const props = PropertiesService.getScriptProperties();
  const masterId = String(props.getProperty(PAST_MASTER_ID_PROP) || '').trim();
  const latest = getLatestPastSyncLog_();
  return {
    status: 'success',
    masterId: masterId,
    latest: latest
  };
}

function appPingV293() {
  return {
    status: 'success',
    version: 'v36',
    serverTime: new Date().toISOString(),
    message: 'server alive v36'
  };
}

function appGetPastStatsCacheV293() {
  return buildPastStatsCacheResponse_();
}

function appGetPastStatsCache() {
  return buildPastStatsCacheResponse_();
}

function buildPastStatsCacheResponse_() {
  // v29.3: 통계탭 조회를 완전히 분리/방어한다.
  // 핵심: 서버 함수는 절대 undefined/null 반환 금지.
  const result = {
    status: 'success',
    version: 'v36',
    message: '',
    summary: [],
    monthly: [],
    models: [],
    modelMonthly: [],
    makers: [],
    cash: [],
    sync: null,
    counts: { summary: 0, monthly: 0, models: 0, modelMonthly: 0, makers: 0, cash: 0 },
    sheetStatus: {}
  };

  const targets = [
    { key: 'summary', name: 'CACHE_과거요약', limit: 200 },
    { key: 'monthly', name: 'CACHE_과거월별통계', limit: 180 },
    { key: 'models', name: 'CACHE_과거모델통계', limit: 300 },
    { key: 'modelMonthly', name: 'CACHE_과거모델월별통계', limit: 3000 },
    { key: 'makers', name: 'CACHE_과거제조사통계', limit: 80 },
    { key: 'cash', name: 'CACHE_과거현금성통계', limit: 180 }
  ];

  try {
    result.sync = getLatestPastSyncLog_();
  } catch (e) {
    result.sync = null;
    result.sheetStatus['동기화로그'] = 'log_error: ' + (e && e.message ? e.message : String(e));
  }

  targets.forEach(function(t) {
    try {
      const rows = readSheetObjectsByName_(t.name, t.limit);
      result[t.key] = rows || [];
      result.counts[t.key] = result[t.key].length;
      result.sheetStatus[t.name] = 'ok:' + result.counts[t.key];
    } catch (e) {
      result[t.key] = [];
      result.counts[t.key] = 0;
      result.sheetStatus[t.name] = 'error: ' + (e && e.message ? e.message : String(e));
    }
  });

  result.message = 'CACHE 조회 완료';
  return result;
}

function getOrCreateSheetByName_(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function copyPastValues_(source, target) {
  target.clear();
  const lastRow = source.getLastRow();
  const lastCol = source.getLastColumn();
  if (lastRow < 1 || lastCol < 1) return { rows: 0, cols: 0 };

  // v29.3.8: Date/수식/서식 객체가 클라이언트 응답을 막지 않도록 표시값 기준으로 CACHE 복사.
  const values = source.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  if (!values || !values.length || !values[0].length) return { rows: 0, cols: 0 };
  target.getRange(1, 1, values.length, values[0].length).setValues(values);
  try {
    target.setFrozenRows(1);
  } catch (e) {}
  return { rows: values.length, cols: values[0].length };
}

function appendPastSyncLog_(result) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSheetByName_(ss, PAST_SYNC_LOG_SHEET_NAME);
  const headers = ['시간','구분','상태','표준마스터ID','표준마스터명','복사시트수','메시지'];
  if (sheet.getLastRow() < 1) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  const tz = Session.getScriptTimeZone();
  const copiedCount = result && result.copied ? result.copied.length : 0;
  sheet.appendRow([
    Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'),
    '과거통계동기화',
    result.status || '',
    result.masterId || '',
    result.masterName || '',
    copiedCount,
    result.message || ''
  ]);
}

function getLatestPastSyncLog_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(PAST_SYNC_LOG_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const row = sheet.getRange(sheet.getLastRow(), 1, 1, lastCol).getValues()[0];
  const tz = Session.getScriptTimeZone();
  const obj = {};
  headers.forEach(function(h, i) {
    obj[String(h || '').trim()] = normalizeClientValue_(row[i], tz);
  });
  return obj;
}

function readSheetObjectsByName_(sheetName, limit) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const readRows = Math.max(0, Math.min(lastRow - 1, limit || (lastRow - 1)));
  if (readRows < 1 || lastCol < 1) return [];
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h, i) {
    const key = String(h || '').trim();
    return key || ('컬럼' + (i + 1));
  });
  const values = sheet.getRange(2, 1, readRows, lastCol).getValues();
  const tz = Session.getScriptTimeZone();
  return values.map(function(row) {
    const obj = {};
    headers.forEach(function(h, i) {
      obj[h] = normalizeClientValue_(row[i], tz);
    });
    return obj;
  });
}

function normalizeClientValue_(v, tz) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, tz || Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') return v;
  try { return String(v); } catch (e) { return ''; }
}


function handleAPI(e) {
  // v29.3: action별로 필요한 경우에만 본선 시트를 연다.
  // 과거통계 조회는 중고폰관리 본선 검사와 분리해서 API fallback에서도 빠르게 응답한다.
  let result;
  try {
    const action = e && e.parameter ? e.parameter.action : '';
    const mutationOptions = { requestId: e.parameter.requestId || '', expectedManageId: e.parameter.expectedManageId || '' };
    if (action === 'pingV293') result = appPingV293();
    else if (action === 'getPastStatsCache' || action === 'getPastStatsCacheV293') result = appGetPastStatsCacheV293();
    else if (action === 'syncPastMaster') result = appSyncPastMaster({ spreadsheetId: e.parameter.spreadsheetId || '' });
    else if (action === 'buildPastModelMonthlyStats') result = appBuildPastModelMonthlyStats({ spreadsheetId: e.parameter.spreadsheetId || '', sourceSheet: e.parameter.sourceSheet || '' });
    else {
      const sheet = getSheet_();
      if (action === 'getAll') result = getAllData(sheet);
      else if (action === 'getMonthlySummary') result = appGetMonthlySummary({ month: e.parameter.month || '' });
      else if (action === 'getCashIncomeData') result = appGetCashIncomeData({ month: e.parameter.month || '' });
      else if (action === 'add') result = appAdd(JSON.parse(decodeURIComponent(e.parameter.data)), mutationOptions);
      else if (action === 'addCashIncome') result = appAddCashIncome(JSON.parse(decodeURIComponent(e.parameter.data || '%7B%7D')), mutationOptions);
      else if (action === 'updateCashIncome') result = appUpdateCashIncome(JSON.parse(decodeURIComponent(e.parameter.data || '%7B%7D')), mutationOptions);
      else if (action === 'cancelCashIncome') result = appCancelCashIncome(JSON.parse(decodeURIComponent(e.parameter.data || '%7B%7D')), mutationOptions);
      else if (action === 'update') result = appUpdate(JSON.parse(decodeURIComponent(e.parameter.data)), Number(e.parameter.rowNum), mutationOptions);
      else if (action === 'clearServerCache') result = appClearServerCache();
      else result = { status: 'error', message: '알 수 없는 액션' };
    }
  } catch (err) {
    result = { status: 'error', message: err && err.message ? err.message : String(err || 'API 처리 실패') };
  }
  if (!result) result = { status: 'error', message: '서버 응답 없음' };
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}



// ─── v26.7: 서버 성능/유지보수 최적화 유틸 ───────────────────
function getHeaders_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

function makeHeaderMap_(headers) {
  const map = {};
  headers.forEach(function(h, i) {
    map[String(h || '').trim()] = i;
  });
  return map;
}

function readRowObject_(sheet, headers, rowNum) {
  const values = sheet.getRange(rowNum, 1, 1, headers.length).getValues()[0];
  return rowToObject_(headers, values, rowNum);
}

function writeRowObject_(sheet, headers, rowNum, oldValues, data) {
  const values = oldValues.slice();
  const applied = {};
  const headerMap = makeHeaderMap_(headers);
  Object.keys(data || {}).forEach(function(k) {
    if (headerMap[k] === undefined) return;
    values[headerMap[k]] = data[k];
    applied[k] = data[k];
  });
  // 기존 방식은 변경 컬럼마다 setValue()를 호출했다.
  // v26.7에서는 행 전체를 한 번에 setValues() 하여 구글시트 왕복 호출 수를 줄인다.
  sheet.getRange(rowNum, 1, 1, headers.length).setValues([values]);
  return { values: values, applied: applied };
}

function appendRowFast_(sheet, headers, data) {
  const row = headers.map(function(h) { return data[h] !== undefined ? data[h] : ''; });
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1, 1, headers.length).setValues([row]);
  return nextRow;
}

function appendLogRow_(sheet, row) {
  sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setValues([row]);
}

function addRow(sheet, data, options) { return appAdd(data, options); }
function addRowLockedV36_(sheet, data) {
  requireUsedLockV36_();
    const headers = getHeaders_(sheet);
    normalizeItemByModel_(data);
    validateItem_(data, true);

    if (!String(data['관리번호'] || '').trim()) data['관리번호'] = createManageId_(sheet);
    data['관리번호'] = String(data['관리번호']).trim();

    const dupT0 = Date.now();
    if (isDuplicateManageId_(sheet, data['관리번호'])) {
      data['관리번호'] = createManageId_(sheet);
      if (isDuplicateManageId_(sheet, data['관리번호'])) throw new Error('관리번호가 중복되었습니다. 다시 등록해 주세요.');
    }

    perfAddV38_('dupCheckMs', Date.now() - dupT0);
    beforeUsedSourceWriteV36_(data, {}, true);
    const srcT0 = Date.now();
    const nextRow = appendRowFast_(sheet, headers, data);
    perfAddV38_('sourceWriteMs', Date.now() - srcT0);
    return { status: 'success', rowNum: nextRow, manageId: data['관리번호'] };
}


function updateRow(sheet, data, rowNum, options) { return appUpdate(data, rowNum, options); }
function updateRowLockedV36_(sheet, data, rowNum, options) {
  requireUsedLockV36_();
    if (!Number.isInteger(rowNum) || rowNum < 2 || rowNum > sheet.getLastRow()) throw new Error('수정할 행을 찾지 못했습니다. 새로고침해 주세요.');

    const headers = getHeaders_(sheet);
    const oldReadT0 = Date.now();
    const oldValues = sheet.getRange(rowNum, 1, 1, headers.length).getValues()[0];
    perfAddV38_('oldRowReadMs', Date.now() - oldReadT0);
    const oldObj = rowToObject_(headers, oldValues, rowNum);

    const expected = normalizeManageId_(options && options.expectedManageId);
    if (!expected || expected !== normalizeManageId_(oldObj['관리번호'])) throw new Error('관리번호가 일치하지 않습니다. 새로고침 후 해당 기기를 다시 선택해 주세요.');
    normalizeItemByModel_(data);

    if (data['관리번호'] !== undefined && String(data['관리번호'] || '').trim()) {
      data['관리번호'] = String(data['관리번호']).trim();
      if (isDuplicateManageId_(sheet, data['관리번호'], rowNum)) {
        throw new Error('관리번호가 중복되었습니다.');
      }
    }

    if (data['모델명'] !== undefined || data['매입가'] !== undefined || data['입고일'] !== undefined || data['판매가'] !== undefined) {
      validateItem_(data, false);
    }

    const headerMap = makeHeaderMap_(headers);
    const newValues = oldValues.slice(), applied = {};
    Object.keys(data || {}).forEach(function(key) { if (headerMap[key] !== undefined) { newValues[headerMap[key]] = data[key]; applied[key] = data[key]; } });
    const newObj = rowToObject_(headers, newValues, rowNum);
    const changes = diffChanges_(headers, oldObj, newObj, applied);
    const eventType = classifyUpdateEvent_(oldObj, newObj, applied);
    const affectsMonthly = changes.some(function(change) { return ['입고일','매입가','판매상태','판매일','판매가','마진'].indexOf(change.field) >= 0; });
    if (!changes.length) return { status: 'success', rowNum: rowNum, manageId: oldObj['관리번호'], data: oldObj, changedFields: [], unchanged: true };
    beforeUsedSourceWriteV36_(newObj, oldObj, affectsMonthly);
    const srcT0 = Date.now();
    sheet.getRange(rowNum, 1, 1, headers.length).setValues([newValues]);
    perfAddV38_('sourceWriteMs', Date.now() - srcT0);
    const logT0 = Date.now();
    const oldStatus = getStatus_(oldObj);
    const newStatus = getStatus_(newObj);
    let logWarning = '';
    try {
      if (eventType === '판매처리') {
        logSalesEvent_('판매처리', rowNum, oldObj, newObj);
      } else if (eventType === '판매취소') {
        logSalesEvent_('판매취소', rowNum, oldObj, newObj);
      } else if (oldStatus !== newStatus) {
        logStatusEvent_(statusEventName_(newStatus), rowNum, oldObj, newObj);
        const nonStatusChanges = changes.filter(function(c) { return c.field !== '판매상태'; });
        if (nonStatusChanges.length) logEditChanges_(rowNum, oldObj, nonStatusChanges);
      } else if (changes.length) {
        logEditChanges_(rowNum, oldObj, changes);
      }
    } catch (logErr) {
      // v28: 본 데이터 저장은 성공했으나 이력 기록만 실패한 경우 사용자에게 구분해서 알린다.
      logWarning = '저장은 완료됐지만 이력 기록에 실패했습니다';
      try { Logger.log('log write failed: ' + (logErr && logErr.message ? logErr.message : logErr)); } catch(e) {}
    }
    perfAddV38_('historyLogMs', Date.now() - logT0);

    return { status: 'success', rowNum: rowNum, manageId: newObj['관리번호'], data: newObj, logWarning: logWarning, changedFields: changes.map(function(c) { return c.field; }) };
}


function rowToObject_(headers, values, rowNum) {
  const tz = Session.getScriptTimeZone();
  const obj = { _rowNum: rowNum };
  headers.forEach((h, i) => {
    let v = values[i];
    if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    obj[h] = (v !== undefined && v !== null) ? v : '';
  });
  return obj;
}

function classifyUpdateEvent_(oldObj, newObj, applied) {
  const oldStatus = getStatus_(oldObj);
  const newStatus = getStatus_(newObj);
  if (oldStatus !== '판매완료' && newStatus === '판매완료' && applied['판매가'] !== undefined) return '판매처리';
  if (oldStatus === '판매완료' && newStatus === '재고중' && (applied['판매가'] === '' || applied['판매일'] === '' || applied['마진'] === '')) return '판매취소';
  return '수정';
}

function diffChanges_(headers, oldObj, newObj, applied) {
  const skip = ['보유일수'];
  const changes = [];
  headers.forEach(h => {
    if (skip.indexOf(h) >= 0) return;
    if (applied[h] === undefined) return;
    const before = normalizeLogValue_(oldObj[h]);
    const after = normalizeLogValue_(newObj[h]);
    if (String(before) !== String(after)) {
      changes.push({ field: h, before: before, after: after });
    }
  });
  return changes;
}

function normalizeLogValue_(v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v);
}

function getActor_() {
  try {
    return Session.getActiveUser().getEmail() || '사용자';
  } catch (e) {
    return '사용자';
  }
}

function ensureLogSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function logEditChanges_(rowNum, oldObj, changes) {
  if (!changes || !changes.length) return;
  const headers = ['시간', '구분', '행번호', '브랜드', '모델명', '변경항목', '이전값', '변경값', '사용자'];
  const sheet = ensureLogSheet_(EDIT_LOG_SHEET_NAME, headers);
  const now = new Date();
  const actor = getActor_();
  const rows = changes.map(c => [
    now,
    '정보수정',
    rowNum,
    oldObj['브랜드'] || '',
    oldObj['모델명'] || '',
    c.field,
    c.before,
    c.after,
    actor
  ]);
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
}

function logSalesEvent_(type, rowNum, oldObj, newObj) {
  const headers = ['시간', '구분', '행번호', '브랜드', '모델명', '매입가', '판매가', '마진', '판매일', '판매처', '결제방식', '이전상태', '변경상태', '사용자'];
  const sheet = ensureLogSheet_(SALES_LOG_SHEET_NAME, headers);
  const actor = getActor_();
  const base = type === '판매취소' ? oldObj : newObj;
  const row = [
    new Date(),
    type,
    rowNum,
    base['브랜드'] || newObj['브랜드'] || oldObj['브랜드'] || '',
    base['모델명'] || newObj['모델명'] || oldObj['모델명'] || '',
    base['매입가'] || '',
    base['판매가'] || '',
    base['마진'] || (toNumber_(base['판매가']) - toNumber_(base['매입가'])),
    base['판매일'] || '',
    base['판매처'] || '',
    base['결제방식'] || '',
    getStatus_(oldObj),
    getStatus_(newObj),
    actor
  ];
  appendLogRow_(sheet, row);
}


function statusEventName_(newStatus) {
  if (newStatus === '매입취소') return '매입취소';
  if (newStatus === '반품') return '반품처리';
  if (newStatus === '숨김') return '숨김처리';
  if (newStatus === '폐기') return '폐기처리';
  if (newStatus === '보류') return '보류처리';
  return '상태변경';
}

function logStatusEvent_(type, rowNum, oldObj, newObj) {
  const headers = ['시간', '구분', '행번호', '관리번호', '브랜드', '모델명', '매입가', '이전상태', '변경상태', '사용자'];
  const sheet = ensureLogSheet_(STATUS_LOG_SHEET_NAME, headers);
  const actor = getActor_();
  appendLogRow_(sheet, [
    new Date(),
    type,
    rowNum,
    newObj['관리번호'] || oldObj['관리번호'] || '',
    newObj['브랜드'] || oldObj['브랜드'] || '',
    newObj['모델명'] || oldObj['모델명'] || '',
    newObj['매입가'] || oldObj['매입가'] || '',
    getStatus_(oldObj),
    getStatus_(newObj),
    actor
  ]);
}


function normalizeBrand_(r) {
  const brand = String(r['브랜드'] || '').trim();
  if (brand) return brand;

  const info = inferModelInfo_(r['모델명']);
  if (info.brand) return info.brand;

  const model = String(r['모델명'] || '').toLowerCase();
  if (!model) return '기타';

  if (model.indexOf('아이폰') >= 0 || model.indexOf('iphone') >= 0 || model.indexOf('ipad') >= 0 || model.indexOf('아이패드') >= 0) return '애플';
  if (model.indexOf('lg') >= 0 || model.indexOf('벨벳') >= 0 || /^q\d+/i.test(model) || /^g\d+/i.test(model)) return 'LG';
  if (model.indexOf('플립') >= 0 || model.indexOf('폴드') >= 0 || model.indexOf('갤럭시') >= 0 || model.indexOf('노트') >= 0 || model.indexOf('와이드') >= 0 || model.indexOf('버디') >= 0 || /^s\d+/i.test(model) || /^a\d+/i.test(model) || /^m\d+/i.test(model)) return '삼성';
  return '기타';
}


function buildSaleAnalysis_(rows) {
  const soldWithMargin = (rows || []).map(r => {
    const obj = Object.assign({}, r);
    obj._margin = toNumber_(r['판매가']) - toNumber_(r['매입가']);
    return obj;
  });

  const top = soldWithMargin.slice().sort((a, b) => b._margin - a._margin).slice(0, 10);
  const low = soldWithMargin.slice().sort((a, b) => a._margin - b._margin).slice(0, 10);
  const loss = soldWithMargin.filter(r => r._margin < 0).sort((a, b) => a._margin - b._margin).slice(0, 10);

  const turns = soldWithMargin.map(r => {
    const inD = parseDate_(r['입고일']);
    const outD = parseDate_(r['판매일']);
    if (!inD || !outD) return null;
    return Math.max(0, Math.round((outD.getTime() - inD.getTime()) / 86400000));
  }).filter(v => v !== null);

  const avgTurn = turns.length ? Math.round(turns.reduce((s, v) => s + v, 0) / turns.length) : null;
  const brandSummary = buildBrandSummary_(soldWithMargin).slice(0, 8);
  const sales = sum_(soldWithMargin, '판매가');
  const cost = sum_(soldWithMargin, '매입가');

  return {
    soldCount: soldWithMargin.length,
    sales: sales,
    cost: cost,
    margin: sales - cost,
    top: top,
    low: low,
    loss: loss,
    avgTurn: avgTurn,
    brandSummary: brandSummary
  };
}

function isSameYear_(dateValue, year) {
  const d = parseDate_(dateValue);
  if (!d || !year) return false;
  return d.getFullYear() === Number(year);
}


function getCashIncomeSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CASH_INCOME_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CASH_INCOME_SHEET_NAME);
    sheet.getRange(1, 1, 1, CASH_INCOME_HEADERS.length).setValues([CASH_INCOME_HEADERS]);
    return sheet;
  }
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(v => String(v || '').trim());
  if (!existing.some(Boolean)) {
    sheet.getRange(1, 1, 1, CASH_INCOME_HEADERS.length).setValues([CASH_INCOME_HEADERS]);
    return sheet;
  }
  const missing = CASH_INCOME_HEADERS.filter(h => existing.indexOf(h) === -1);
  if (missing.length) {
    sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function getCashIncomeRows_() {
  if (_USED_TX_V36) _USED_TX_V36.perf.cashReads++;
  const sheet = getCashIncomeSheet_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return [];
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const tz = Session.getScriptTimeZone();
  return values.map((row, idx) => {
    const obj = { _rowNum: idx + 2 };
    headers.forEach((h, i) => {
      let v = row[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      obj[h] = (v !== undefined && v !== null) ? v : '';
    });
    return obj;
  }).filter(r => r['ID'] || r['날짜'] || r['금액'] || r['내용']);
}

function buildCashIncomeMetrics_(rows, base) {
  rows = rows || [];
  const targetRows = rows.filter(r => String(r['상태'] || '정상') === '정상' && isSameMonth_(r['날짜'], base));
  const total = sum_(targetRows, '금액');
  return {
    rows: targetRows,
    count: targetRows.length,
    total: total
  };
}

function addCashIncomeLockedV36_(data) {
  requireUsedLockV36_();
    const cashSheetT0 = Date.now();
    const sheet = getCashIncomeSheet_();
    const headers = getHeaders_(sheet);
    perfAddV38_('cashSheetMs', Date.now() - cashSheetT0);
    const tz = Session.getScriptTimeZone();
    const now = new Date();
    const date = normalizeDateText_(data['날짜'] || data['일자'] || now);
    const amount = toNumber_(data['금액']);
    if (!date) throw new Error('날짜를 입력해 주세요.');
    if (!amount) throw new Error('금액을 입력해 주세요.');
    const id = String(data['ID'] || createCashIncomeId_()).trim();
    const row = {
      'ID': id,
      '날짜': date,
      '월': String(date).slice(0, 7),
      '분류': String(data['분류'] || '기타현금').trim() || '기타현금',
      '내용': String(data['내용'] || data['메모'] || '').trim(),
      '금액': amount,
      '결제방식': String(data['결제방식'] || '현금').trim() || '현금',
      '메모': String(data['메모'] || '').trim(),
      '상태': String(data['상태'] || '정상').trim() || '정상',
      '등록일시': Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss'),
      '수정일시': ''
    };
    beforeUsedSourceWriteV36_(row, {}, true);
    const srcT0 = Date.now();
    const nextRow = appendRowFast_(sheet, headers, row);
    perfAddV38_('sourceWriteMs', Date.now() - srcT0);
    return { status: 'success', rowNum: nextRow, id: id };
}


function findCashIncomeRowNum_(sheet, headers, data) {
  const rowNum = parseInt(data['_rowNum'] || data['rowNum'] || data['행번호'] || 0, 10);
  const id = String(data['ID'] || data['id'] || '').trim();
  const lastRow = sheet.getLastRow();
  const headerMap = makeHeaderMap_(headers);
  const idCol = headerMap['ID'];
  if (rowNum >= 2 && rowNum <= lastRow) {
    if (id && idCol !== undefined) {
      const currentId = String(sheet.getRange(rowNum, idCol + 1).getValue() || '').trim();
      if (currentId === id) return rowNum;
    } else {
      return rowNum;
    }
  }
  if (!id || idCol === undefined || lastRow < 2) return 0;
  const ids = sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === id) return i + 2;
  }
  return 0;
}

function updateCashIncomeLockedV36_(data, cancelOnly) {
  requireUsedLockV36_();
    if (!String(data && (data['ID'] || data['id']) || '').trim()) throw new Error('현금성수익 ID가 없습니다. 새로고침해 주세요.');
    const cashSheetT0 = Date.now();
    const sheet = getCashIncomeSheet_();
    const headers = getHeaders_(sheet);
    perfAddV38_('cashSheetMs', Date.now() - cashSheetT0);
    const findT0 = Date.now();
    const rowNum = findCashIncomeRowNum_(sheet, headers, data || {});
    perfAddV38_('cashFindRowMs', Date.now() - findT0);
    if (!rowNum) throw new Error('현금성수익 항목을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.');
    const tz = Session.getScriptTimeZone();
    const nowText = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    const oldReadT0 = Date.now();
    const oldValues = sheet.getRange(rowNum, 1, 1, headers.length).getValues()[0];
    perfAddV38_('oldRowReadMs', Date.now() - oldReadT0);
    let update = {};
    if (cancelOnly) {
      update = { '상태': '취소', '수정일시': nowText };
    } else {
      const date = normalizeDateText_(data['날짜'] || data['일자']);
      const amount = toNumber_(data['금액']);
      if (!date) throw new Error('날짜를 입력해 주세요.');
      if (!amount) throw new Error('금액을 입력해 주세요.');
      update = {
        '날짜': date,
        '월': String(date).slice(0, 7),
        '분류': String(data['분류'] || '기타현금').trim() || '기타현금',
        '내용': String(data['내용'] || '').trim(),
        '금액': amount,
        '결제방식': String(data['결제방식'] || '현금').trim() || '현금',
        '메모': String(data['메모'] || '').trim(),
        '상태': String(data['상태'] || '정상').trim() || '정상',
        '수정일시': nowText
      };
    }
    const oldObj = rowToObject_(headers, oldValues, rowNum);
    const changes = diffChanges_(headers, oldObj, Object.assign({}, oldObj, update), update);
    const affectsMonthly = changes.some(function(c) { return ['날짜','월','금액','상태'].indexOf(c.field) >= 0; });
    beforeUsedSourceWriteV36_(update, oldObj, affectsMonthly);
    const srcT0 = Date.now();
    writeRowObject_(sheet, headers, rowNum, oldValues, update);
    perfAddV38_('sourceWriteMs', Date.now() - srcT0);
    return { status: 'success', rowNum: rowNum, id: String(data['ID'] || data['id'] || '').trim(), cancelled: !!cancelOnly };
}


function createCashIncomeId_() {
  const tz = Session.getScriptTimeZone();
  return 'CASH-' + Utilities.formatDate(new Date(), tz, 'yyyyMMdd-HHmmss') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function normalizeDateText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const raw = String(v || '').trim();
  const m = raw.match(/(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})/);
  if (m) return `${m[1]}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`;
  const d = raw ? new Date(raw) : new Date();
  if (isNaN(d.getTime())) return '';
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function buildBrandSummary_(rows) {
  const map = {};
  rows.forEach(r => {
    const brand = normalizeBrand_(r);
    if (!map[brand]) map[brand] = { brand: brand, count: 0, sales: 0, cost: 0, margin: 0 };
    const sales = toNumber_(r['판매가']);
    const cost = toNumber_(r['매입가']);
    map[brand].count += 1;
    map[brand].sales += sales;
    map[brand].cost += cost;
    map[brand].margin += (sales - cost);
  });
  return Object.keys(map).map(k => {
    const o = map[k];
    o.marginRate = o.sales ? (o.margin / o.sales * 100) : 0;
    o.avgMargin = o.count ? Math.round(o.margin / o.count) : 0;
    return o;
  }).sort((a, b) => b.margin - a.margin);
}

function buildMonthMetrics_(all, base, stockRows) {
  const soldRows = all.filter(r => getStatus_(r) === '판매완료' && isSameMonth_(r['판매일'], base));
  const purchaseRows = all.filter(r => isSameMonth_(r['입고일'], base) && isPurchaseActive_(r));
  const sales = sum_(soldRows, '판매가');
  const soldCost = sum_(soldRows, '매입가');
  const margin = sales - soldCost;
  const marginRate = sales ? (margin / sales * 100) : 0;
  const newPurchase = sum_(purchaseRows, '매입가');
  const stockCost = sum_(stockRows, '매입가');
  const longStockRows = stockRows.filter(r => {
    const days = calcDays_(r['입고일']);
    return days !== null && days >= 60;
  });
  return {
    soldRows: soldRows,
    soldCount: soldRows.length,
    sales: sales,
    soldCost: soldCost,
    margin: margin,
    marginRate: marginRate,
    newPurchase: newPurchase,
    newPurchaseCount: purchaseRows.length,
    stockCost: stockCost,
    stockCount: stockRows.length,
    longStock: longStockRows.length,
    longStockCount: longStockRows.length
  };
}

function getStatus_(r) {
  return String(r['판매상태'] || '재고중');
}

function isPurchaseActive_(r) {
  const status = getStatus_(r);
  return ['매입취소', '반품', '숨김', '폐기'].indexOf(status) === -1;
}

function sum_(rows, key) {
  return rows.reduce((s, r) => s + toNumber_(r[key]), 0);
}

function toNumber_(v) {
  return Number(String(v || '').replace(/,/g, '')) || 0;
}

function parseDate_(v) {
  if (!v) return null;
  if (v instanceof Date && !isNaN(v.getTime())) return v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function parseMonth_(v) {
  const d = parseDate_(v);
  if (!d) return null;
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function getLatestMonth_(rows) {
  let latest = null;
  rows.forEach(r => {
    const d = parseDate_(r['판매일'] || r['입고일']);
    if (d && (!latest || d.getTime() > latest.getTime())) latest = d;
  });
  const base = latest || new Date();
  return new Date(base.getFullYear(), base.getMonth(), 1);
}

function isSameMonth_(dateValue, base) {
  const d = parseDate_(dateValue);
  if (!d || !base) return false;
  return d.getFullYear() === base.getFullYear() && d.getMonth() === base.getMonth();
}

function formatMonth_(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-01';
}

function calcDays_(s) {
  const d = parseDate_(s);
  if (!d) return null;
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.floor((t.getTime() - d.getTime()) / 86400000);
}

function matchesSearch_(r, q) {
  if (!q) return true;
  return String(r['모델명'] || '').toLowerCase().indexOf(q) >= 0 ||
    String(r['브랜드'] || '').toLowerCase().indexOf(q) >= 0 ||
    String(r['색상'] || '').toLowerCase().indexOf(q) >= 0 ||
    String(r['용량'] || '').toLowerCase().indexOf(q) >= 0 ||
    String(r['등급'] || '').toLowerCase().indexOf(q) >= 0;
}

function dateNum_(s) {
  const d = parseDate_(s);
  return d ? d.getTime() : 0;
}

function sortRows_(rows, sort, dateKey) {
  const arr = rows.slice();
  arr.sort((a, b) => {
    if (sort === 'price_asc') return toNumber_(a['매입가']) - toNumber_(b['매입가']);
    if (sort === 'price_desc') return toNumber_(b['매입가']) - toNumber_(a['매입가']);
    if (sort === 'date_asc') return dateNum_(a[dateKey || '입고일']) - dateNum_(b[dateKey || '입고일']);
    return dateNum_(b[dateKey || '입고일']) - dateNum_(a[dateKey || '입고일']);
  });
  return arr;
}


// ─── v26: 모델명/브랜드/용량 자동정리 ─────────────────────────
function normalizeItemByModel_(data) {
  if (!data || data['모델명'] === undefined) return data;
  const info = inferModelInfo_(data['모델명']);
  if ((!data['브랜드'] || String(data['브랜드']).trim() === '') && info.brand) data['브랜드'] = info.brand;
  if ((!data['용량'] || String(data['용량']).trim() === '') && info.capacity) data['용량'] = info.capacity;
  return data;
}

function inferModelInfo_(raw) {
  const original = String(raw || '').trim();
  const compact = original.replace(/\s+/g, '').replace(/[＿_]/g, '-');
  const lower = compact.toLowerCase();
  let capacity = '';
  let family = compact;
  const capMatch = compact.match(/[-\s]?(64|128|256|512)(?:gb|g|기가)?$/i) || compact.match(/[-\s]?(1tb|1024)(?:gb|g)?$/i);
  if (capMatch) {
    let cap = String(capMatch[1]).toUpperCase();
    if (cap === '1024') cap = '1TB';
    else if (cap !== '1TB') cap = cap + 'GB';
    capacity = cap;
    family = compact.slice(0, capMatch.index).replace(/[-\s]+$/, '');
  }

  let brand = '';
  if (/아이폰|iphone|아이패드|ipad|맥스|미니|xs|xr/i.test(lower) || /^(1[1-6]|x|xs|xr|se)(프로|미니|맥스)?/i.test(lower)) brand = '애플';
  else if (/lg|벨벳/i.test(lower) || /^q\d{3}/i.test(lower) || /^g\d{3}/i.test(lower)) brand = 'LG';
  else if (/갤럭시|플립|폴드|노트|와이드|버디|탭|tab/i.test(lower) || /^s\d{2}/i.test(lower) || /^a\d{2,4}/i.test(lower) || /^m\d{3}/i.test(lower)) brand = '삼성';

  let normalized = family || compact;
  normalized = normalized.replace(/제트플립/gi, '플립').replace(/z플립/gi, '플립').replace(/갤럭시/gi, '');
  normalized = normalized.replace(/pro max/gi, '프로맥스').replace(/pro/gi, '프로').replace(/plus/gi, '플러스').replace(/ultra/gi, '울트라');
  if (brand === '애플') {
    normalized = normalized.replace(/^iphone/i, '아이폰').replace(/^ipad/i, '아이패드');
    if (!/^아이폰|^아이패드/i.test(normalized)) normalized = '아이폰' + normalized;
  } else if (brand === '삼성') {
    normalized = normalized.replace(/^s(\d+)/i, 'S$1').replace(/^a(\d+)/i, 'A$1').replace(/^m(\d+)/i, 'M$1');
  } else if (brand === 'LG') {
    normalized = normalized.replace(/^q(\d+)/i, 'Q$1').replace(/^g(\d+)/i, 'G$1').replace(/^lg/i, 'LG');
  }
  return { brand: brand, capacity: capacity, family: normalized, standardName: normalized };
}

function validateItem_(data, isAdd) {
  if (data['입고일'] !== undefined && data['입고일'] && isNaN(new Date(data['입고일']).getTime())) {
    throw new Error('입고일 형식이 올바르지 않습니다.');
  }
  if (data['모델명'] !== undefined && !String(data['모델명']).trim()) {
    throw new Error('모델명을 입력해 주세요.');
  }
  if (data['매입가'] !== undefined) {
    const cost = Number(String(data['매입가']).replace(/,/g, '')) || 0;
    if (cost <= 0) throw new Error('매입가는 0원보다 커야 합니다.');
    if (cost > 5000000) throw new Error('매입가가 너무 큽니다. 다시 확인해 주세요.');
  }
  if (data['판매가'] !== undefined && data['판매가'] !== '') {
    const sale = Number(String(data['판매가']).replace(/,/g, '')) || 0;
    if (sale <= 0) throw new Error('판매가는 0원보다 커야 합니다.');
  }
  if (data['판매상태'] !== undefined && data['판매상태'] !== '') {
    const allowed = ['재고중', '판매완료', '보류', '반품', '매입취소', '숨김', '폐기'];
    if (allowed.indexOf(data['판매상태']) === -1) throw new Error('상태값이 올바르지 않습니다.');
  }
}

function normalizeManageId_(id) {
  return String(id || '').trim().toUpperCase();
}

function isDuplicateManageId_(sheet, manageId, exceptRowNum) {
  const target = normalizeManageId_(manageId);
  if (!target) return false;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idx = headers.indexOf('관리번호');
  if (idx < 0) return false;

  const values = sheet.getRange(2, idx + 1, lastRow - 1, 1).getValues();
  return values.some((r, i) => {
    const rowNum = i + 2;
    return normalizeManageId_(r[0]) === target && String(rowNum) !== String(exceptRowNum || '');
  });
}

function createManageId_(sheet) {
  const tz = Session.getScriptTimeZone();
  const d = new Date();
  const prefix = 'YS-' + Utilities.formatDate(d, tz, 'yyyyMMdd');

  // v27.4: 관리번호 컬럼을 한 번만 읽어서 중복 검사한다.
  const headers = getHeaders_(sheet);
  const idx = headers.indexOf('관리번호');
  const existingIds = new Set();
  const lastRow = sheet.getLastRow();
  if (idx >= 0 && lastRow >= 2) {
    sheet.getRange(2, idx + 1, lastRow - 1, 1)
      .getValues()
      .forEach(r => {
        const v = normalizeManageId_(r[0]);
        if (v) existingIds.add(v);
      });
  }

  let seq = Math.max(1, lastRow);
  let id = prefix + '-' + String(seq).padStart(3, '0');
  while (existingIds.has(normalizeManageId_(id))) {
    seq += 1;
    id = prefix + '-' + String(seq).padStart(3, '0');
  }
  return id;
}

function ensureRequiredColumns_(sheet) {
  let headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0].map(h => String(h || '').trim());
  const missingRequired = REQUIRED_HEADERS.filter(h => headers.indexOf(h) === -1);
  if (missingRequired.length) {
    throw new Error('필수 컬럼 누락: ' + missingRequired.join(', ') + '. 중고폰관리 시트 1행을 확인해 주세요.');
  }

  // IMEI / 마진 / 보유일수 / 메모는 보조 컬럼이다.
  // 기존 시트에 없으면 앱이 멈추지 않도록 1행 끝에 자동 추가한다.
  const optionalMissing = OPTIONAL_HEADERS.filter(h => headers.indexOf(h) === -1);
  if (optionalMissing.length) {
    const startCol = sheet.getLastColumn() + 1;
    sheet.getRange(1, startCol, 1, optionalMissing.length).setValues([optionalMissing]);
    headers = headers.concat(optionalMissing);
  }
}

function findDuplicateManageIds_(sheet, headers) {
  headers = headers || sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idx = headers.indexOf('관리번호');
  if (idx < 0 || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, idx + 1, sheet.getLastRow() - 1, 1).getValues();
  const seen = {};
  const dup = [];
  values.forEach((r, i) => {
    const id = normalizeManageId_(r[0]);
    if (!id) return;
    const rowNum = i + 2;
    if (seen[id]) dup.push({ manageId: id, rows: [seen[id], rowNum].join(', ') });
    else seen[id] = rowNum;
  });
  return dup;
}

function listBackupSheets_(ss) {
  return ss.getSheets()
    .filter(s => /^백업_\d{8}_\d{4}/.test(s.getName()))
    .map(s => ({ name: s.getName(), sheet: s, key: s.getName().match(/^백업_(\d{8}_\d{4})/)[1] }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

function cleanupBackupSheets_(ss, keepCount) {
  const backups = listBackupSheets_(ss);
  let deleted = 0;
  backups.slice(keepCount).forEach(item => {
    try {
      ss.deleteSheet(item.sheet);
      deleted += 1;
    } catch (e) {}
  });
  return deleted;
}

function buildHealthMessage_(missing, duplicateIds, backupCount) {
  const parts = [];
  if (missing.length) parts.push('누락 컬럼 ' + missing.length + '개');
  if (duplicateIds.length) parts.push('중복 관리번호 ' + duplicateIds.length + '건');
  if (backupCount > BACKUP_KEEP_COUNT) parts.push('백업시트 ' + backupCount + '개');
  return parts.length ? parts.join(' · ') : '데이터 구조 정상';
}


// ─── v26.4: 관리자 메뉴 데이터 조회/복구 ─────────────────────
function appGetAdminData() {
  // v29.1: 관리자 메뉴 응답은 null을 반환하지 않도록 방어한다.
  try {
    const key = serverCacheKey_('admin');
    const cached = cacheGetObject_(key);
    if (cached && cached.status) return cached;

    const all = getAllData(getSheet_()).data || [];
    const returns = all.filter(function(r) { return getStatus_(r) === '반품'; }).sort(function(a, b) { return dateValue_(b['입고일']) - dateValue_(a['입고일']); });
    const cancels = all.filter(function(r) { return getStatus_(r) === '매입취소'; }).sort(function(a, b) { return dateValue_(b['입고일']) - dateValue_(a['입고일']); });
    const hidden = all.filter(function(r) { return getStatus_(r) === '숨김'; }).sort(function(a, b) { return dateValue_(b['입고일']) - dateValue_(a['입고일']); });
    const logs = getLogRows_(STATUS_LOG_SHEET_NAME, 80);
    const pastSync = appGetPastSyncStatus() || { status: 'success', masterId: '', latest: null };
    const result = {
      status: 'success',
      returns: returns,
      cancels: cancels,
      hidden: hidden,
      logs: logs,
      pastSync: pastSync,
      summary: {
        returnCount: returns.length,
        cancelCount: cancels.length,
        hiddenCount: hidden.length,
        logCount: logs.length,
        pastSyncedAt: pastSync && pastSync.latest ? pastSync.latest['시간'] : ''
      }
    };
    cachePutObject_(key, result);
    return result;
  } catch (err) {
    return {
      status: 'error',
      message: err && err.message ? err.message : String(err || '관리자 데이터 조회 실패'),
      returns: [],
      cancels: [],
      hidden: [],
      logs: [],
      pastSync: { status: 'success', masterId: '', latest: null },
      summary: { returnCount: 0, cancelCount: 0, hiddenCount: 0, logCount: 0, pastSyncedAt: '' }
    };
  }
}


// v29.7.2: 관리자 메뉴 빠른 진입용 — 전체 관리자 상세 데이터를 열 때마다 내려보내지 않는다.
function appGetAdminLiteData() {
  try {
    const key = serverCacheKey_('adminLite');
    const cached = cacheGetObject_(key);
    if (cached && cached.status) return cached;

    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    let returnCount = 0;
    let cancelCount = 0;
    let hiddenCount = 0;

    if (lastRow >= 2 && lastCol >= 1) {
      const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
      const statusCol = headers.indexOf('판매상태') + 1;
      if (statusCol > 0) {
        const values = sheet.getRange(2, statusCol, lastRow - 1, 1).getDisplayValues();
        values.forEach(function(row) {
          const status = String(row[0] || '').trim();
          if (status === '반품') returnCount++;
          else if (status === '매입취소') cancelCount++;
          else if (status === '숨김') hiddenCount++;
        });
      }
    }

    const pastSync = appGetPastSyncStatus() || { status: 'success', masterId: '', latest: null };
    const result = {
      status: 'success',
      lite: true,
      returns: [],
      cancels: [],
      hidden: [],
      logs: [],
      pastSync: pastSync,
      summary: {
        returnCount: returnCount,
        cancelCount: cancelCount,
        hiddenCount: hiddenCount,
        logCount: 0,
        pastSyncedAt: pastSync && pastSync.latest ? pastSync.latest['시간'] : ''
      }
    };
    cachePutObject_(key, result, 300);
    return result;
  } catch (err) {
    return {
      status: 'error',
      message: err && err.message ? err.message : String(err || '관리자 빠른 조회 실패'),
      lite: true,
      returns: [],
      cancels: [],
      hidden: [],
      logs: [],
      pastSync: { status: 'success', masterId: '', latest: null },
      summary: { returnCount: 0, cancelCount: 0, hiddenCount: 0, logCount: 0, pastSyncedAt: '' }
    };
  }
}

// v29.7.2: 관리자 상세 탭은 탭을 눌렀을 때만 불러온다.

// v29.7.3: 관리자 상세 탭 빠른 조회 — 상태열만 먼저 읽고 필요한 행만 객체화한다.
function getAdminRowsByStatusFast_(targetStatus) {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); });
  const statusIdx = headers.indexOf('판매상태');
  if (statusIdx < 0) return [];

  const statusValues = sheet.getRange(2, statusIdx + 1, lastRow - 1, 1).getDisplayValues();
  const rowNums = [];
  statusValues.forEach(function(row, idx) {
    if (String(row[0] || '').trim() === targetStatus) rowNums.push(idx + 2);
  });
  if (!rowNums.length) return [];

  // 대상 건수가 많으면 개별 row 읽기보다 기존 전체 변환이 빠를 수 있다.
  if (rowNums.length > 30) {
    return (getAllData(sheet).data || [])
      .filter(function(r) { return getStatus_(r) === targetStatus; })
      .sort(function(a, b) { return dateValue_(b['입고일']) - dateValue_(a['입고일']); });
  }

  const tz = Session.getScriptTimeZone();
  const rows = rowNums.map(function(rowNum) {
    const values = sheet.getRange(rowNum, 1, 1, lastCol).getValues()[0];
    const obj = { _rowNum: rowNum };
    headers.forEach(function(h, i) {
      let v = values[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      obj[h] = (v !== undefined && v !== null) ? v : '';
    });
    return obj;
  }).filter(function(row) { return row['관리번호'] || row['모델명']; });

  return rows.sort(function(a, b) { return dateValue_(b['입고일']) - dateValue_(a['입고일']); });
}

// v29.7.3: 관리자 상세 탭은 탭을 눌렀을 때만, 필요한 데이터만 불러온다.
function appGetAdminTabData(mode) {
  mode = String(mode || '').trim();
  try {
    const key = serverCacheKey_('adminTabFast', mode);
    const cached = cacheGetObject_(key);
    if (cached && cached.status) return cached;

    if (mode === 'logs') {
      const logs = getLogRows_(STATUS_LOG_SHEET_NAME, 80);
      const resultLogs = { status: 'success', mode: mode, logs: logs };
      cachePutObject_(key, resultLogs, 300);
      return resultLogs;
    }

    const statusMap = { 'return': '반품', 'cancel': '매입취소', 'hidden': '숨김' };
    const target = statusMap[mode];
    if (!target) throw new Error('지원하지 않는 관리자 탭입니다: ' + mode);

    const rows = getAdminRowsByStatusFast_(target);
    const result = { status: 'success', mode: mode, rows: rows };
    cachePutObject_(key, result, 300);
    return result;
  } catch (err) {
    return { status: 'error', mode: mode, message: err && err.message ? err.message : String(err || '관리자 상세 조회 실패'), rows: [], logs: [] };
  }
}

function appRestoreStatus(rowNum, targetStatus, options) {
  if (targetStatus && targetStatus !== '재고중') throw new Error('현재는 재고중 복구만 지원합니다.');
  const updates = { '판매상태':'재고중', '판매일':'', '판매가':'', '판매처':'', '결제방식':'', '마진':'' };
  return withUsedMutationV36_('restore', updates, Number(rowNum), options, function(input, opts) { return updateRowLockedV36_(getSheet_(), input, Number(rowNum), opts); });
}

function getLogRows_(sheetName, limit) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const startRow = Math.max(2, lastRow - (limit || 50) + 1);
  const values = sheet.getRange(startRow, 1, lastRow - startRow + 1, lastCol).getValues();
  const tz = Session.getScriptTimeZone();
  return values.map(function(row, idx) {
    const obj = { _rowNum: startRow + idx };
    headers.forEach(function(h, i) {
      let v = row[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm');
      obj[h] = (v !== undefined && v !== null) ? v : '';
    });
    return obj;
  }).reverse();
}

function dateValue_(s) {
  if (!s) return 0;
  const d = new Date(s);
  if (isNaN(d)) return 0;
  return d.getTime();
}


function buildSalesDataFromSnapshotV36_(params, snapshot) {
  params = params || {};
  const mode = params.mode || 'month';
  const sort = params.sort || 'date_desc';
  const q = String(params.q || '').trim().toLowerCase();
  const all = snapshot.all || [];
  const month = parseMonth_(params.month) || getLatestMonth_(all);

  let soldRows = all.filter(r => getStatus_(r) === '판매완료');
  const totalSoldCount = soldRows.length;

  if (mode !== 'all') {
    soldRows = soldRows.filter(r => isSameMonth_(r['판매일'], month));
  }
  if (q) soldRows = soldRows.filter(r => matchesSearch_(r, q));
  soldRows = sortRows_(soldRows, sort, '판매일');

  const sales = sum_(soldRows, '판매가');
  const cost = sum_(soldRows, '매입가');
  const margin = sales - cost;

  const result = {
    status: 'success',
    data: soldRows,
    summary: {
      mode: mode,
      month: formatMonth_(month),
      count: soldRows.length,
      totalSoldCount: totalSoldCount,
      sales: sales,
      cost: cost,
      margin: margin,
      latestMonth: formatMonth_(getLatestMonth_(all)),
      serverCachedAt: new Date().toISOString()
    }
  };
  return result;
}

function buildProfitDataFromSnapshotV36_(params, snapshot) {
  params = params || {};
  const all = snapshot.all || [];
  const month = parseMonth_(params.month) || getLatestMonth_(all);
  const year = month.getFullYear();
  const stockRows = all.filter(r => getStatus_(r) === '재고중');
  const soldAll = all.filter(r => getStatus_(r) === '판매완료');
  const monthMetrics = buildMonthMetrics_(all, month, stockRows);
  const cashRows = snapshot.cashRows || [];
  const cashMonthMetrics = buildCashIncomeMetrics_(cashRows, month);
  monthMetrics.cashIncome = cashMonthMetrics.total;
  monthMetrics.cashCount = cashMonthMetrics.count;
  monthMetrics.cashRows = cashMonthMetrics.rows;
  monthMetrics.totalIncome = monthMetrics.margin + cashMonthMetrics.total;

  // v27.3: 연도별 표 계산은 12개월마다 전체 데이터를 반복 순회하지 않고,
  // 한 번 순회하며 월별 버킷에 누적한다. 데이터가 늘어날수록 손익탭 응답이 가벼워진다.
  const yearMap = {};
  for (let i = 1; i <= 12; i++) {
    yearMap[i] = {
      month: i,
      soldCount: 0,
      sales: 0,
      soldCost: 0,
      margin: 0,
      newPurchase: 0,
      cashIncome: 0,
      totalIncome: 0
    };
  }

  all.forEach(r => {
    const soldDate = parseDate_(r['판매일']);
    if (getStatus_(r) === '판매완료' && soldDate && soldDate.getFullYear() === year) {
      const m = soldDate.getMonth() + 1;
      const sales = toNumber_(r['판매가']);
      const cost = toNumber_(r['매입가']);
      yearMap[m].soldCount += 1;
      yearMap[m].sales += sales;
      yearMap[m].soldCost += cost;
      yearMap[m].margin += (sales - cost);
    }

    const inDate = parseDate_(r['입고일']);
    if (inDate && inDate.getFullYear() === year && isPurchaseActive_(r)) {
      const m = inDate.getMonth() + 1;
      yearMap[m].newPurchase += toNumber_(r['매입가']);
    }
  });

  cashRows.forEach(r => {
    const cashDate = parseDate_(r['날짜']);
    if (cashDate && cashDate.getFullYear() === year && String(r['상태'] || '정상') === '정상') {
      const m = cashDate.getMonth() + 1;
      yearMap[m].cashIncome += toNumber_(r['금액']);
    }
  });
  const yearRows = Object.keys(yearMap).map(k => {
    yearMap[k].totalIncome = yearMap[k].margin + yearMap[k].cashIncome;
    return yearMap[k];
  });

  // v21: 상세 분석 기준 선택
  // - 이번달 / 올해 / 전체 기준으로 고마진, 저마진, 손실판매, 평균 회전일, 브랜드별 마진을 나눠서 계산한다.
  // - 장기재고 원가합계와 장기재고 TOP은 항상 현재 재고 기준으로 유지한다.
  const soldMonth = soldAll.filter(r => isSameMonth_(r['판매일'], month));
  const soldYear = soldAll.filter(r => isSameYear_(r['판매일'], year));
  const detailScopes = {
    month: buildSaleAnalysis_(soldMonth),
    year: buildSaleAnalysis_(soldYear),
    all: buildSaleAnalysis_(soldAll)
  };

  const longStockAll = stockRows.map(r => {
    const obj = Object.assign({}, r);
    obj._days = calcDays_(r['입고일']);
    return obj;
  }).filter(r => r._days !== null && r._days >= 60).sort((a, b) => b._days - a._days);
  const currentStockDetail = {
    longStock: longStockAll.slice(0, 10),
    longStockCost: sum_(longStockAll, '매입가'),
    longStockCount: longStockAll.length
  };

  const result = {
    status: 'success',
    month: formatMonth_(month),
    monthMetrics: monthMetrics,
    yearRows: yearRows,
    detailScopes: detailScopes,
    currentStockDetail: currentStockDetail,
    cashMetrics: cashMonthMetrics,
    // v27.4: detailScopes/currentStockDetail로 분리 제공해 중복 응답 크기를 줄인다.
    serverCachedAt: new Date().toISOString()
  };
  return result;
}

// V36: 한 저장의 원장 쓰기→스냅샷→캐시 확정까지 같은 ScriptLock을 유지한다.
// ScriptLock은 이 중고 Apps Script 프로젝트에만 적용된다. 월간앱/수동 시트 편집은 별도다.
const USED_REQUEST_PREFIX_V36 = 'USED36_REQ_';
const USED_REQUEST_RETENTION_MS_V36 = 7 * 24 * 60 * 60 * 1000;
let _USED_TX_V36 = null;
// V38: 저장 지연 원인 측정 전용. Logger.log만 사용하고 동작·시트·캐시·잠금은 바꾸지 않는다.
let _USED_PERF_V38 = null;
// V39: 현금성수익 저장 때 중고폰 원장은 바뀌지 않으므로, 확실한 경우에만 원장 전체 재읽기를 생략한다.
// 조건이 하나라도 맞지 않으면 V38과 같은 전체 스냅샷 방식으로 자동 복귀한다. 끄려면 false.
const USED_FAST_ENABLED_V39 = true;
const USED_FAST_PROP_V39 = 'USED_V39_LAST_FULL';
const USED_FAST_MAX_AGE_MS_V39 = 30 * 60 * 1000; // 서버 캐시 TTL(30분)과 같은 기준
const USED_FAST_ACTIONS_V39 = ['cash-add', 'cash-update', 'cash-cancel'];
const USED_FAST_FIELDS_V39 = ['월','판매대수','판매금액','판매원가','매입수량','매입금액','순마진','마진율','재고수량','재고원가','장기재고','현금성건수','현금성수익','중고통합수익'];
const USED_FAST_NUMERIC_V39 = ['판매대수','판매금액','판매원가','매입수량','매입금액','순마진','마진율'];
let _LEDGER_LASTROW_V39 = 0;
// V41: 신규 입고(appAdd) 저장도 같은 방식의 빠른 경로를 쓴다. 원장 전체를 다시 읽지 않고 방금 추가한 1행만 읽어
// 직전 정상 월요약·초기 요약에 그 1행의 영향만 더한다. 사전·사후 조건이 하나라도 어긋나면 전체 읽기로 돌아간다. 끄려면 false.
const USED_FAST_ADD_ENABLED_V41 = true;
function perfAddV38_(name, ms) {
  try { if (_USED_PERF_V38) _USED_PERF_V38[name] = (_USED_PERF_V38[name] || 0) + ms; } catch (_) {}
}

function stableJsonV36_(value) {
  if (Array.isArray(value)) return '[' + value.map(stableJsonV36_).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(function(k) {
    return JSON.stringify(k) + ':' + stableJsonV36_(value[k]);
  }).join(',') + '}';
  return JSON.stringify(value === undefined ? null : value);
}
function requestHashV36_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, stableJsonV36_(value), Utilities.Charset.UTF_8)
    .map(function(b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}
function requireUsedLockV36_() {
  if (!_USED_TX_V36) throw new Error('V36 저장 진입점을 통해 실행해 주세요.');
}
function usedMutationOptionsV36_(data, options) {
  return Object.assign({}, options || {}, {
    requestId: (options && options.requestId) || (data && data.requestId) || '',
    expectedManageId: (options && options.expectedManageId) || (data && data.expectedManageId) || ''
  });
}
function cleanUsedMutationDataV36_(data) {
  const copy = Object.assign({}, data || {});
  delete copy.requestId;
  delete copy.expectedManageId;
  return copy;
}
function usedRequestKeyV36_(requestId) {
  const id = String(requestId || '');
  const match = id.match(/^u36-(\d{13})-[A-Za-z0-9-]{12,80}$/);
  if (!match) { const error = new Error('저장 요청 정보가 없습니다. 앱을 새로고침한 후 다시 저장해 주세요.'); error.retrySafe = true; throw error; }
  const age = Date.now() - Number(match[1]);
  if (age < -300000) { const error = new Error('기기 날짜와 시간을 확인한 뒤 앱을 다시 열어 주세요.'); error.retrySafe = true; throw error; }
  if (age > USED_REQUEST_RETENTION_MS_V36) throw new Error('7일이 지난 저장 요청입니다. 원장 저장 여부를 먼저 확인해 주세요.');
  return USED_REQUEST_PREFIX_V36 + id;
}
function pruneUsedRequestsV36_(props) {
  const all = props.getProperties();
  let retained = 0;
  Object.keys(all).forEach(function(key) {
    if (key.indexOf(USED_REQUEST_PREFIX_V36) !== 0) return;
    let item;
    try { item = JSON.parse(all[key]); } catch (_) { retained++; return; }
    if (item.state !== 'pending' && Date.now() - Number(item.createdAt || 0) > USED_REQUEST_RETENTION_MS_V36) props.deleteProperty(key);
    else retained++;
  });
  if (retained >= 300) throw new Error('저장 요청 기록이 300건에 도달했습니다. 미확인 요청과 사용량을 점검해 주세요.');
}
function withUsedMutationV36_(action, data, rowNum, options, mutate) {
  const startedAt = Date.now();
  _USED_PERF_V38 = {};
  options = usedMutationOptionsV36_(data, options);
  data = cleanUsedMutationDataV36_(data);
  let key;
  try { key = usedRequestKeyV36_(options.requestId); }
  catch (error) { if (error.retrySafe) return { status: 'error', retrySafe: true, message: getErrorMessage_(error) }; throw error; }
  const hash = requestHashV36_({ action: action, data: data, rowNum: rowNum || 0, expectedManageId: options.expectedManageId });
  perfAddV38_('preLockMs', Date.now() - startedAt);
  const lock = LockService.getScriptLock();
  const lockT0 = Date.now();
  const lockOk = lock.tryLock(10000);
  perfAddV38_('lockWaitMs', Date.now() - lockT0);
  if (!lockOk) {
    try {
      const pLock = _USED_PERF_V38 || {};
      pLock.totalMs = Date.now() - startedAt;
      Logger.log('USED_V38_PERF ' + JSON.stringify({ action: action, requestId: options.requestId, lockTimeout: true, ms: pLock }));
    } catch (_) {}
    _USED_PERF_V38 = null;
    throw new Error('다른 저장 작업이 진행 중입니다. 같은 내용으로 다시 시도해 주세요.');
  }
  let props, record, result;
  try {
    props = PropertiesService.getScriptProperties();
    const extEdit0V43 = USED_EDIT_INVALIDATE_ENABLED_V43 ? props.getProperty(USED_EXT_EDIT_PROP_V43) : null;
    const propReadT0 = Date.now();
    const stored = props.getProperty(key);
    record = stored ? JSON.parse(stored) : null;
    perfAddV38_('requestPropertyReadMs', Date.now() - propReadT0);
    if (record && record.hash !== hash) return { status: 'error', retrySafe: false, message: '같은 요청번호의 저장 내용이 달라졌습니다. 원장 저장 여부를 확인해 주세요.' };
    if (record && record.state === 'pending') return {
      status: 'uncertain', requestId: options.requestId,
      message: '이 요청은 저장 완료 여부 확인이 필요합니다. 중복 저장을 막기 위해 재실행하지 않았습니다. 새로고침 후 원장을 확인해 주세요.'
    };
    _USED_TX_V36 = { requestId: options.requestId, revision: options.requestId, options: options,
      months: [], cache: null, sourceWriteAttempted: false, result: null,
      perf: { ledgerReads: 0, cashReads: 0, monthlyCacheWrites: 0, cachePuts: [] } };
    _USED_TX_V36.actionV39 = action;
    if (record && record.state === 'done') {
      result = Object.assign({}, record.result, { replayed: true, requestId: options.requestId });
      _USED_TX_V36.months = record.months || [];
      // 재시도 응답은 과거 저장 당시의 화면 대신 현재 원장 스냅샷을 동봉한다.
      finishUsedMutationV36_(result, true);
      recheckExtEditV43_(props, extEdit0V43);
      return result;
    }
    if (!record) { const pruneT0 = Date.now(); try { pruneUsedRequestsV36_(props); } finally { perfAddV38_('pruneMs', Date.now() - pruneT0); } }
    record = { state: 'pending', hash: hash, createdAt: Date.now(), action: action, rowNum: rowNum || 0, targetId: options.expectedManageId || data['관리번호'] || data['ID'] || '' };
    const pendWriteT0 = Date.now();
    props.setProperty(key, JSON.stringify(record)); // 원장 쓰기 전에 영속 기록한다.
    perfAddV38_('requestPropertyWriteMs', Date.now() - pendWriteT0);
    try {
      const mutT0 = Date.now();
      try { result = mutate(data, options); } finally { perfAddV38_('mutateMs', Date.now() - mutT0); }
      const flushT0 = Date.now();
      SpreadsheetApp.flush();
      perfAddV38_('flushMs', Date.now() - flushT0);
      // 저장 중 시작된 조회가 예전 값을 새 캐시 키에 남겨도 완료 후 키와 분리한다.
      const postInvT0 = Date.now();
      if (_USED_TX_V36.sourceWriteAttempted) invalidateDataCache_();
      perfAddV38_('postInvalidateMs', Date.now() - postInvT0);
    } catch (error) {
      if (!_USED_TX_V36.sourceWriteAttempted) {
        record.state = 'rejected';
        props.setProperty(key, JSON.stringify(record));
        return { status: 'error', retrySafe: true, message: getErrorMessage_(error) };
      }
      return { status: 'uncertain', requestId: options.requestId,
        message: '저장 결과를 확정하지 못했습니다. 다시 등록하지 말고 새로고침 후 원장을 확인해 주세요. ' + getErrorMessage_(error) };
    }
    result.requestId = options.requestId;
    record.state = 'done';
    record.months = _USED_TX_V36.months.slice();
    record.result = { status: 'success', rowNum: result.rowNum, manageId: result.manageId || '', id: result.id || '', cancelled: !!result.cancelled };
    const doneWriteT0 = Date.now();
    try { props.setProperty(key, JSON.stringify(record)); }
    catch (error) { result.requestWarning = '원본 저장은 완료됐지만 요청 완료 기록에 실패했습니다. 재등록 전에 원장을 확인해 주세요.'; }
    perfAddV38_('requestPropertyWriteMs', Date.now() - doneWriteT0);
    // 이 단계가 실패해도 원본 저장 성공을 실패로 바꾸지 않는다.
    const finishT0 = Date.now();
    try { finishUsedMutationV36_(result, false); } finally { perfAddV38_('finishMs', Date.now() - finishT0); }
    recheckExtEditV43_(props, extEdit0V43);
    return result;
  } finally {
    if (_USED_TX_V36) {
      _USED_TX_V36.perf.elapsedMs = Date.now() - startedAt;
      if (result) result.perfV36 = _USED_TX_V36.perf;
      try { Logger.log('USED_V36_PERF ' + JSON.stringify({ action: action, requestId: options.requestId, perf: _USED_TX_V36.perf })); } catch (_) {}
      try {
        const p38 = _USED_PERF_V38 || {};
        p38.totalMs = Date.now() - startedAt;
        p38.pathV39 = (_USED_TX_V36 && _USED_TX_V36.pathV39) || 'n/a';
        const top = ['preLockMs','lockWaitMs','requestPropertyReadMs','pruneMs','mutateMs','flushMs','postInvalidateMs','finishMs','requestPropertyWriteMs'].reduce(function(a, k) { return a + (p38[k] || 0); }, 0);
        p38.otherMs = p38.totalMs - top;
        Logger.log('USED_V38_PERF ' + JSON.stringify({ action: action, requestId: options.requestId, ms: p38 }));
      } catch (_) {}
    }
    _USED_PERF_V38 = null;
    _USED_TX_V36 = null;
    lock.releaseLock();
  }
}
function prepareUsedMonthCacheV36_() {
  requireUsedLockV36_();
  if (_USED_TX_V36.cache) return _USED_TX_V36.cache;
  const prepT0 = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(USED_MONTH_CACHE_SHEET_V32);
  const created = !sheet;
  if (!sheet) sheet = ss.insertSheet(USED_MONTH_CACHE_SHEET_V32);
  const values = sheet.getLastRow() ? sheet.getDataRange().getValues() : [];
  let headers = (values[0] || []).map(function(h) { return String(h || '').trim(); });
  if (!headers.some(Boolean)) headers = [];
  const missing = USED_MONTH_CACHE_HEADERS_V32.filter(function(h) { return headers.indexOf(h) < 0; });
  if (missing.length) {
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
  }
  if (created) sheet.setFrozenRows(1);
  const rows = {}, monthIndex = headers.indexOf('월');
  values.slice(1).forEach(function(row, index) {
    const month = normalizeMonthKeyV32_(row[monthIndex]);
    if (!month) return;
    if (rows[month]) throw new Error('월요약 캐시에 같은 월이 중복되어 있습니다: ' + month);
    rows[month] = { rowNum: index + 2, values: headers.map(function(_, i) { return row[i] === undefined ? '' : row[i]; }) };
  });
  _USED_TX_V36.cache = { sheet: sheet, headers: headers, rows: rows, nextRow: Math.max(2, values.length + 1) };
  perfAddV38_('cachePrepMs', Date.now() - prepT0);
  return _USED_TX_V36.cache;
}
function writeUsedCacheRowV36_(month, payload, warning) {
  const cache = prepareUsedMonthCacheV36_();
  let entry = cache.rows[month];
  if (!entry) entry = cache.rows[month] = { rowNum: cache.nextRow++, values: cache.headers.map(function() { return ''; }) };
  const obj = Object.assign({}, payload || {}, {
    '월': month, '갱신일시': warning ? '' : Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    '갱신ms': warning ? 0 : Date.now(), '원본버전': warning ? USED_MONTH_CACHE_WARNING_VERSION_V32 : USED_MONTH_CACHE_VERSION_V32,
    '원장리비전': _USED_TX_V36.revision
  });
  const row = cache.headers.map(function(h, i) { return Object.prototype.hasOwnProperty.call(obj, h) ? obj[h] : entry.values[i]; });
  cache.sheet.getRange(entry.rowNum, 1, 1, cache.headers.length).setValues([row]);
  entry.values = row;
  _USED_TX_V36.perf.monthlyCacheWrites++;
  return { month: month, rowNum: entry.rowNum, refreshedAt: obj['갱신일시'], updatedMs: obj['갱신ms'], sourceVersion: obj['원본버전'] };
}
function beforeUsedSourceWriteV36_(newData, oldData, affectsMonthly) {
  requireUsedLockV36_();
  const beforeT0 = Date.now();
  if (affectsMonthly) {
    const warnT0 = Date.now();
    const oldMonths = [];
    ['월','입고일','판매일','날짜','일자'].forEach(function(key) {
      const month = normalizeMonthKeyV32_(oldData && oldData[key]);
      if (month) oldMonths.push(month);
    });
    _USED_TX_V36.months = collectMutationMonthsV32_(newData, oldMonths);
    captureFastBaselineV39_(newData);
    _USED_TX_V36.months.forEach(function(month) { writeUsedCacheRowV36_(month, {}, true); });
    perfAddV38_('beforeCacheWarnMs', Date.now() - warnT0);
  }
  // 먼저 경고/무효화를 확정한다. 도중 중단 시 오래된 캐시가 정상으로 남지 않게 한다.
  const invT0 = Date.now();
  invalidateDataCache_();
  perfAddV38_('beforeInvalidateMs', Date.now() - invT0);
  const bFlushT0 = Date.now();
  SpreadsheetApp.flush();
  perfAddV38_('beforeFlushMs', Date.now() - bFlushT0);
  _USED_TX_V36.sourceWriteAttempted = true;
  perfAddV38_('beforeSourceWriteMs', Date.now() - beforeT0);
}
function refreshUsedCachesFromSnapshotV36_(snapshot, months) {
  requireUsedLockV36_();
  const refreshed = [], warnings = [], failed = [];
  (months || []).forEach(function(month) {
    try { refreshed.push(writeUsedCacheRowV36_(month, buildUsedMonthCachePayloadV32_(snapshot, month), false)); }
    catch (error) {
      failed.push(month); warnings.push(month + ': ' + getErrorMessage_(error));
      try { writeUsedCacheRowV36_(month, {}, true); } catch (_) {}
    }
  });
  try { SpreadsheetApp.flush(); }
  catch (error) {
    warnings.push('캐시 반영 확인 실패: ' + getErrorMessage_(error));
    (months || []).forEach(function(month) { if (failed.indexOf(month) < 0) failed.push(month); try { writeUsedCacheRowV36_(month, {}, true); } catch (_) {} });
    try { SpreadsheetApp.flush(); } catch (_) {}
  }
  return { status: warnings.length ? 'warning' : 'success', months: months, refreshed: refreshed,
    failedMonths: failed, warnings: warnings, message: warnings.length ? '원본 저장 완료 · 월요약 갱신 확인 필요' : '월요약 캐시 갱신 완료' };
}
function finishUsedMutationV36_(result, replayed) {
  const ctx = _USED_TX_V36;
  if (!ctx.months.length && !ctx.options.includeInitial && !replayed) return;
  if (!replayed && ctx.fastV39 && (ctx.fastV39.kind === 'add' ? tryFastAddFinishV41_(result) : tryFastCashFinishV39_(result))) return;
  const startedAt = Date.now();
  let snapshot;
  try {
    snapshot = buildUsedMonthlySnapshotV32_();
    ctx.perf.snapshotMs = Date.now() - startedAt;
    perfAddV38_('snapshotMs', Date.now() - startedAt);
    const monthT0 = Date.now();
    if (ctx.months.length) attachMonthCacheResultV32_(result, refreshUsedCachesFromSnapshotV36_(snapshot, ctx.months));
    perfAddV38_('monthlyCacheMs', Date.now() - monthT0);
    const initT0 = Date.now();
    result.initial = buildInitialDataFromSnapshotV32_(snapshot);
    perfAddV38_('buildInitialMs', Date.now() - initT0);
    if (result.manageId) result.data = (snapshot.all || []).find(function(r) { return normalizeManageId_(r['관리번호']) === normalizeManageId_(result.manageId); }) || result.data;
    if (result.data) result.rowNum = result.data._rowNum;
    const warmStart = Date.now();
    warmUsedViewsV36_(snapshot, ctx.options);
    ctx.perf.warmMs = Date.now() - warmStart;
    perfAddV38_('warmCacheMs', Date.now() - warmStart);
    markFullSnapshotV39_();
    if (!ctx.pathV39) ctx.pathV39 = 'full';
  } catch (error) {
    result.initialError = getErrorMessage_(error);
    result.monthlyCacheWarning = '원본 저장 완료 · 최신 요약 확인 필요: ' + getErrorMessage_(error);
    ctx.months.forEach(function(month) { try { writeUsedCacheRowV36_(month, {}, true); } catch (_) {} });
    try { SpreadsheetApp.flush(); } catch (_) {}
  }
}
function warmUsedViewsV36_(snapshot, options) {
  options = options || {};
  const month = snapshot.currentMonth;
  const salesParams = { month: month, mode: 'month', sort: options.sort || 'date_desc' };
  const sales = buildSalesDataFromSnapshotV36_(salesParams, snapshot);
  cachePutObject_(serverCacheKey_('sales', 'month', month, salesParams.sort, ''), sales);
  const profit = buildProfitDataFromSnapshotV36_({ month: month }, snapshot);
  cachePutObject_(serverCacheKey_('profit', month), profit);
}
function rebuildUsedMonthlyCachesV36() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('다른 저장 작업이 진행 중입니다. 잠시 후 다시 실행해 주세요.');
  try {
    _USED_TX_V36 = { revision: 'rebuild-' + Utilities.getUuid(), cache: null, options: {},
      perf: { ledgerReads: 0, cashReads: 0, monthlyCacheWrites: 0, cachePuts: [] } };
    const cache = prepareUsedMonthCacheV36_();
    const months = [currentMonthKeyV32_()];
    const vi = cache.headers.indexOf('원본버전'), ti = cache.headers.indexOf('갱신일시');
    Object.keys(cache.rows).forEach(function(month) {
      const row = cache.rows[month].values;
      if ((/warning/i.test(String(row[vi])) || !row[ti]) && months.indexOf(month) < 0) months.push(month);
    });
    months.forEach(function(month) { writeUsedCacheRowV36_(month, {}, true); });
    invalidateDataCache_();
    SpreadsheetApp.flush();
    const snapshot = buildUsedMonthlySnapshotV32_();
    const result = refreshUsedCachesFromSnapshotV36_(snapshot, months);
    buildInitialDataFromSnapshotV32_(snapshot);
    warmUsedViewsV36_(snapshot, {});
    Logger.log(JSON.stringify(result));
    return result;
  } finally { _USED_TX_V36 = null; lock.releaseLock(); }
}
// 선택 설치: 기존 트리거는 수정/삭제하지 않는다. 같은 핸들러가 있으면 새로 만들지 않는다.
function installUsedDailyCacheTriggerV36() {
  const handler = 'rebuildUsedMonthlyCachesV36';
  const matches = ScriptApp.getProjectTriggers().filter(function(t) { return t.getHandlerFunction() === handler; });
  if (matches.length) return { status: 'exists', count: matches.length };
  ScriptApp.newTrigger(handler).timeBased().atHour(0).nearMinute(30).everyDays(1).inTimezone('Asia/Seoul').create();
  return { status: 'success', message: '서울시간 00:30 전후 일일 캐시 갱신 설치' };
}
function inspectUsedV36() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const pending = Object.keys(props).filter(function(k) { return k.indexOf(USED_REQUEST_PREFIX_V36) === 0; }).map(function(k) {
    try { const r = JSON.parse(props[k]); return { requestId: k.slice(USED_REQUEST_PREFIX_V36.length), state: r.state, action: r.action, rowNum: r.rowNum, targetId: r.targetId, createdAt: r.createdAt }; }
    catch (_) { return { requestId: k.slice(USED_REQUEST_PREFIX_V36.length), state: 'invalid' }; }
  }).filter(function(r) { return r.state === 'pending' || r.state === 'invalid'; });
  const result = { version: 'v36', spreadsheetTimeZone: SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), scriptTimeZone: Session.getScriptTimeZone(), unresolvedRequests: pending };
  Logger.log(JSON.stringify(result));
  return result;
}

// ============================================================
// V39: 현금성수익 저장 빠른 경로
// - 대상: cash-add / cash-update / cash-cancel (중고폰 원장은 바뀌지 않는 저장)
// - 조건: 최근 30분 안에 전체 스냅샷이 만들어졌고, 원장 행 수가 그때와 같고,
//         영향월 캐시 행이 정상(경고 아님)이며, 초기 요약 서버 캐시가 살아 있을 때
// - 하나라도 어긋나면 기존 V38 전체 스냅샷 방식으로 자동 복귀한다.
// - 빠른 경로는 신선도 기준(마지막 전체 스냅샷 시각)을 갱신하지 않으므로 연쇄적으로 오래된 값이 이어지지 않는다.
// ============================================================
function markFullSnapshotV39_() {
  try {
    if (!_LEDGER_LASTROW_V39) return;
    const anchorT0 = Date.now();
    PropertiesService.getScriptProperties().setProperty(USED_FAST_PROP_V39, JSON.stringify({ ts: Date.now(), lastRow: _LEDGER_LASTROW_V39 }));
    perfAddV38_('anchorWriteMs', Date.now() - anchorT0);
  } catch (_) {}
}

function fastFallbackV39_(ctx, reason) {
  ctx.fastV39 = null;
  ctx.pathV39 = 'fallback:' + reason;
}

function captureFastBaselineV39_(newData) {
  const ctx = _USED_TX_V36;
  ctx.fastV39 = null;
  try {
    if (!USED_FAST_ENABLED_V39) return;
    const isAddV41 = ctx.actionV39 === 'add' && USED_FAST_ADD_ENABLED_V41;
    if (USED_FAST_ACTIONS_V39.indexOf(ctx.actionV39) < 0 && !isAddV41) return;
    if (!ctx.months || !ctx.months.length) return;
    const t0 = Date.now();
    const raw = PropertiesService.getScriptProperties().getProperty(USED_FAST_PROP_V39);
    const anchor = raw ? JSON.parse(raw) : null;
    if (!anchor || !anchor.ts || !anchor.lastRow) return fastFallbackV39_(ctx, 'no-anchor');
    const age = Date.now() - Number(anchor.ts);
    if (age < 0 || age > USED_FAST_MAX_AGE_MS_V39) return fastFallbackV39_(ctx, 'anchor-old');
    const ledgerSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!ledgerSheet || ledgerSheet.getLastRow() !== Number(anchor.lastRow)) return fastFallbackV39_(ctx, 'ledger-rows-changed');
    const cache = prepareUsedMonthCacheV36_();
    const vi = cache.headers.indexOf('원본버전'), ti = cache.headers.indexOf('갱신ms');
    if (vi < 0 || ti < 0) return fastFallbackV39_(ctx, 'cache-headers');
    const rows = {};
    for (let k = 0; k < ctx.months.length; k++) {
      const month = ctx.months[k];
      const entry = cache.rows[month];
      if (!entry) return fastFallbackV39_(ctx, 'month-missing');
      if (String(entry.values[vi]) !== USED_MONTH_CACHE_VERSION_V32 || !(Number(entry.values[ti]) > 0)) return fastFallbackV39_(ctx, 'month-not-clean');
      const obj = {};
      USED_FAST_FIELDS_V39.forEach(function(h) { const i = cache.headers.indexOf(h); obj[h] = i < 0 ? '' : entry.values[i]; });
      for (let n = 0; n < USED_FAST_NUMERIC_V39.length; n++) {
        if (typeof obj[USED_FAST_NUMERIC_V39[n]] !== 'number') return fastFallbackV39_(ctx, 'month-not-numeric');
      }
      if (month === currentMonthKeyV32_()) {
        if (typeof obj['재고수량'] !== 'number' || typeof obj['재고원가'] !== 'number' || typeof obj['장기재고'] !== 'number') return fastFallbackV39_(ctx, 'stock-not-numeric');
      }
      rows[month] = obj;
    }
    const initial = cacheGetObject_(serverCacheKey_('initial'));
    if (!initial || initial.status !== 'success' || !initial.summary || !initial.summary.latestMonth || !Array.isArray(initial.data)) return fastFallbackV39_(ctx, 'no-initial-cache');
    const sort = (ctx.options && ctx.options.sort) || 'date_desc';
    const salesMonth = currentMonthKeyV32_();
    const sales = cacheGetObject_(serverCacheKey_('sales', 'month', salesMonth, sort, ''));
    ctx.fastV39 = { rows: rows, initial: initial, sales: sales, salesMonth: salesMonth, salesSort: sort, anchorRaw: raw, kind: isAddV41 ? 'add' : 'cash', anchor: anchor };
    if (isAddV41) { const whyV41 = fastAddPrecheckV41_(newData, ctx.fastV39); if (whyV41) return fastFallbackV39_(ctx, whyV41); }
    perfAddV38_('fastCheckMs', Date.now() - t0);
  } catch (error) {
    fastFallbackV39_(ctx, 'check-error');
    try { Logger.log('USED_V39_FAST_CHECK_ERROR ' + getErrorMessage_(error)); } catch (_) {}
  }
}

function tryFastCashFinishV39_(result) {
  const ctx = _USED_TX_V36;
  const fast = ctx.fastV39;
  const t0 = Date.now();
  try {
    // 저장 도중 시트를 직접 고쳐 기준 시각이 지워졌거나 바뀌었다면 전체 읽기로 돌아간다.
    if (PropertiesService.getScriptProperties().getProperty(USED_FAST_PROP_V39) !== fast.anchorRaw) {
      fastFallbackV39_(ctx, 'anchor-changed');
      return false;
    }
    const readT0 = Date.now();
    const cashRows = getCashIncomeRows_();
    perfAddV38_('fastCashReadMs', Date.now() - readT0);
    const payloads = {};
    ctx.months.forEach(function(month) {
      const base = parseMonth_(month + '-01');
      if (!base) throw new Error('월 형식을 확인할 수 없습니다: ' + month);
      const cash = buildCashIncomeMetrics_(cashRows, base);
      const payload = Object.assign({}, fast.rows[month]);
      payload['월'] = month;
      payload['현금성건수'] = cash.count;
      payload['현금성수익'] = cash.total;
      payload['중고통합수익'] = Number(fast.rows[month]['순마진']) + cash.total;
      payloads[month] = payload;
    });
    const init = JSON.parse(JSON.stringify(fast.initial));
    const latest = parseMonth_(init.summary.latestMonth);
    if (!latest) throw new Error('초기 요약의 기준월을 읽을 수 없습니다.');
    const latestCash = buildCashIncomeMetrics_(cashRows, latest);
    init.summary.cashIncomeCount = latestCash.count;
    init.summary.cashIncomeTotal = latestCash.total;
    init.summary.serverCachedAt = new Date().toISOString();
    const monthT0 = Date.now();
    const refreshed = refreshUsedCachesFromPayloadsV39_(payloads, ctx.months);
    perfAddV38_('monthlyCacheMs', Date.now() - monthT0);
    if (refreshed.status !== 'success') throw new Error('월요약 갱신 확인 실패: ' + (refreshed.warnings || []).join(' / '));
    attachMonthCacheResultV32_(result, refreshed);
    cachePutObject_(serverCacheKey_('initial'), init);
    result.initial = init;
    if (fast.sales) cachePutObject_(serverCacheKey_('sales', 'month', fast.salesMonth, fast.salesSort, ''), fast.sales);
    ctx.pathV39 = 'fast';
    perfAddV38_('fastFinishMs', Date.now() - t0);
    return true;
  } catch (error) {
    try { Logger.log('USED_V39_FAST_FALLBACK ' + getErrorMessage_(error)); } catch (_) {}
    fastFallbackV39_(ctx, 'finish-error');
    return false;
  }
}

function refreshUsedCachesFromPayloadsV39_(payloads, months) {
  requireUsedLockV36_();
  const refreshed = [], warnings = [], failed = [];
  (months || []).forEach(function(month) {
    try { refreshed.push(writeUsedCacheRowV36_(month, payloads[month], false)); }
    catch (error) {
      failed.push(month); warnings.push(month + ': ' + getErrorMessage_(error));
      try { writeUsedCacheRowV36_(month, {}, true); } catch (_) {}
    }
  });
  try { SpreadsheetApp.flush(); }
  catch (error) {
    warnings.push('캐시 반영 확인 실패: ' + getErrorMessage_(error));
    (months || []).forEach(function(month) { if (failed.indexOf(month) < 0) failed.push(month); try { writeUsedCacheRowV36_(month, {}, true); } catch (_) {} });
    try { SpreadsheetApp.flush(); } catch (_) {}
  }
  return { status: warnings.length ? 'warning' : 'success', months: months, refreshed: refreshed,
    failedMonths: failed, warnings: warnings, message: warnings.length ? '원본 저장 완료 · 월요약 갱신 확인 필요' : '월요약 캐시 갱신 완료' };
}

// V39: 사용자가 시트 셀을 직접 고치면 빠른 경로의 기준 시각을 지워 다음 현금 저장이 전체 읽기를 하게 한다.
// onEdit(단순 트리거)은 사람이 시트에서 직접 편집할 때만 실행되고, 이 앱의 저장(setValues 등)에는 실행되지 않는다.
// ─── V43: 시트 직접 수정 시 캐시 무효화 ─────────────────────────
// 중고폰관리·CACHE_당월요약·현금성수익 시트를 사람이 직접 고치면(onEdit) 빠른 경로 기준(USED_V39_LAST_FULL)을 지우고
// 서버 캐시 도장도 바꿔 이전 캐시(앱 시작·판매·손익·관리)를 전부 쓰지 않게 한다. 다른 시트는 기존처럼 아무것도 하지 않는다.
// 앱 저장(스크립트의 setValues)은 onEdit을 실행하지 않으므로 정상 저장에서 추가 무효화는 생기지 않는다.
// 저장 도중 직접 수정이 끼어들면, 저장이 끝날 때 표식(USED_V43_EXT_EDIT)이 바뀐 것을 보고 한 번 더 무효화한다(되살림 방지).
// 끄려면 USED_EDIT_INVALIDATE_ENABLED_V43 = false (V42와 같은 동작).
// 한계: onEdit은 사람이 셀 값을 바꿀 때만 실행된다. 행·열 삽입/삭제, 다른 스크립트·API·AppSheet가 쓴 값은 감지하지 못한다(30분 유효기간이 그대로 안전망).
const USED_EDIT_INVALIDATE_ENABLED_V43 = true;
const USED_EXT_EDIT_PROP_V43 = 'USED_V43_EXT_EDIT';
const USED_EXT_EDIT_SHEETS_V43 = [SHEET_NAME, USED_MONTH_CACHE_SHEET_V32, CASH_INCOME_SHEET_NAME];
function onEdit(e) {
  try {
    const sheet = e && e.range && e.range.getSheet();
    if (!sheet) return;
    const name = sheet.getName();
    if (!USED_EDIT_INVALIDATE_ENABLED_V43) {
      if (name === SHEET_NAME || name === USED_MONTH_CACHE_SHEET_V32) {
        PropertiesService.getScriptProperties().deleteProperty(USED_FAST_PROP_V39);
      }
      return;
    }
    if (USED_EXT_EDIT_SHEETS_V43.indexOf(name) < 0) return;
    const props = PropertiesService.getScriptProperties();
    props.deleteProperty(USED_FAST_PROP_V39);
    props.setProperty(USED_EXT_EDIT_PROP_V43, Date.now() + '|' + name);
    invalidateDataCache_();
  } catch (_) {}
}
// 저장 시작 때 읽어 둔 표식과 지금 표식이 다르면(저장 도중 직접 수정) 캐시와 빠른 경로 기준을 한 번 더 무효화한다.
function recheckExtEditV43_(props, before) {
  if (!USED_EDIT_INVALIDATE_ENABLED_V43) return;
  try {
    const now = props.getProperty(USED_EXT_EDIT_PROP_V43);
    if (now === before) return;
    invalidateDataCache_();
    props.deleteProperty(USED_FAST_PROP_V39);
    Logger.log('USED_V43_EXT_EDIT ' + JSON.stringify({ before: before, now: now }));
  } catch (_) {}
}

// ============================================================
// V41: 신규 입고 빠른 경로
// - 대상: action 'add'. 입고 상태가 재고중/보류이고, 입고일의 월이 요약 기준월(latestMonth) 이하일 때만.
// - 사전 조건(저장 전): V39 조건 전부 + 기준 시각이 오늘, 두 독립 캐시(월요약 현재월 행, 초기 요약)의 재고수량·재고원가·장기재고가 서로 일치.
// - 사후 조건(저장 후): 원장 행 수가 기준+1, 방금 추가한 행이 마지막 행이고 관리번호 일치, 상태·매입가·입고일 정상.
// - 빠른 마무리가 끝나면 기준 시각(ts)은 그대로 두고 기준 행 수만 +1 한다. 그래서 연속 입고가 빠르게 처리돼도 30분이 지나면
//   반드시 한 번은 전체 읽기로 돌아간다. 어긋나거나 오류가 나면 기존 전체 읽기(V39/V38 방식)로 처리한다.
// ============================================================
function fastAddPrecheckV41_(newData, fast) {
  newData = newData || {};
  const status = String(newData['판매상태'] || '재고중');
  if (status !== '재고중' && status !== '보류') return 'add-status';
  if (newData['판매일'] || newData['판매가']) return 'add-status';
  if (!(toNumber_(newData['매입가']) > 0)) return 'add-price';
  const inDate = parseDate_(newData['입고일']);
  if (!inDate) return 'add-date';
  const tz = 'Asia/Seoul';
  if (Utilities.formatDate(new Date(Number(fast.anchor.ts)), tz, 'yyyyMMdd') !== Utilities.formatDate(new Date(), tz, 'yyyyMMdd')) return 'day-changed';
  const init = fast.initial, s = init.summary;
  const latest = parseMonth_(s.latestMonth);
  if (!latest) return 'add-latest';
  if (new Date(inDate.getFullYear(), inDate.getMonth(), 1).getTime() > latest.getTime()) return 'add-month-after-latest';
  const curRow = fast.rows[currentMonthKeyV32_()];
  if (!curRow) return 'add-cross-check';
  if (Number(s.stockCount) !== Number(curRow['재고수량']) || !Array.isArray(init.data) || init.data.length !== Number(s.stockCount)) return 'add-cross-check';
  if (Math.abs(Number(s.stockCost)) !== Number(curRow['재고원가'])) return 'add-cross-check';
  if (Number(s.longStockCount) !== Number(curRow['장기재고'])) return 'add-cross-check';
  // 메모리에 이미 있는 재고 목록(init.data) 자체로 한 번 더 계산해 요약과 비교한다(시트 추가 읽기 없음).
  let dataCost = 0, dataLong = 0, dataLongCost = 0;
  for (let i = 0; i < init.data.length; i++) {
    const r = init.data[i];
    if (getStatus_(r) !== '재고중') return 'add-data-check';
    const c = toNumber_(r['매입가']);
    dataCost += c;
    const d = calcDays_(r['입고일']);
    if (d !== null && d >= 60) { dataLong++; dataLongCost += c; }
  }
  if (dataCost !== Number(s.stockCost) || dataLong !== Number(s.longStockCount) || dataLongCost !== Number(s.longStockCost)) return 'add-data-check';
  return '';
}

function tryFastAddFinishV41_(result) {
  const ctx = _USED_TX_V36;
  const fast = ctx.fastV39;
  const t0 = Date.now();
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty(USED_FAST_PROP_V39) !== fast.anchorRaw) { fastFallbackV39_(ctx, 'anchor-changed'); return false; }
    const sheet = getSheet_();
    const nextRow = Number(result.rowNum);
    if (!Number.isInteger(nextRow) || nextRow !== Number(fast.anchor.lastRow) + 1 || sheet.getLastRow() !== nextRow) { fastFallbackV39_(ctx, 'add-row-mismatch'); return false; }
    const readT0 = Date.now();
    const headers = getHeaders_(sheet);
    const row = rowToObject_(headers, sheet.getRange(nextRow, 1, 1, headers.length).getValues()[0], nextRow);
    perfAddV38_('fastAddReadMs', Date.now() - readT0);
    if (!normalizeManageId_(result.manageId) || normalizeManageId_(row['관리번호']) !== normalizeManageId_(result.manageId)) { fastFallbackV39_(ctx, 'add-row-mismatch'); return false; }
    const status = getStatus_(row);
    if ((status !== '재고중' && status !== '보류') || row['판매일'] || row['판매가']) { fastFallbackV39_(ctx, 'add-status'); return false; }
    const price = toNumber_(row['매입가']);
    if (!(price > 0)) { fastFallbackV39_(ctx, 'add-price'); return false; }
    const inDate = parseDate_(row['입고일']);
    if (!inDate) { fastFallbackV39_(ctx, 'add-date'); return false; }
    const init = JSON.parse(JSON.stringify(fast.initial));
    const s = init.summary;
    const latest = parseMonth_(s.latestMonth);
    if (!latest || new Date(inDate.getFullYear(), inDate.getMonth(), 1).getTime() > latest.getTime()) { fastFallbackV39_(ctx, 'add-month-after-latest'); return false; }
    const isStock = status === '재고중';
    const active = isPurchaseActive_(row);
    const days = calcDays_(row['입고일']);
    const isLong = isStock && days !== null && days >= 60;
    const cur = currentMonthKeyV32_();
    const payloads = {};
    ctx.months.forEach(function(month) {
      const base = parseMonth_(month + '-01');
      if (!base) throw new Error('월 형식을 확인할 수 없습니다: ' + month);
      const p = Object.assign({}, fast.rows[month]);
      p['월'] = month;
      if (active && isSameMonth_(row['입고일'], base)) {
        p['매입수량'] = Number(p['매입수량']) + 1;
        p['매입금액'] = Math.abs(Number(p['매입금액']) + price);
      }
      if (month === cur && isStock) {
        p['재고수량'] = Number(p['재고수량']) + 1;
        p['재고원가'] = Math.abs(Number(p['재고원가']) + price);
        if (isLong) p['장기재고'] = Number(p['장기재고']) + 1;
      }
      payloads[month] = p;
    });
    s.totalCount = Number(s.totalCount) + 1;
    if (isStock) {
      s.stockCount = Number(s.stockCount) + 1;
      s.stockCost = Number(s.stockCost) + price;
      if (isLong) { s.longStockCount = Number(s.longStockCount) + 1; s.longStockCost = Number(s.longStockCost) + price; }
      init.data.push(row);
    }
    if (active && isSameMonth_(row['입고일'], latest)) {
      s.monthPurchaseCount = Number(s.monthPurchaseCount) + 1;
      s.monthPurchaseCost = Number(s.monthPurchaseCost) + price;
    }
    s.serverCachedAt = new Date().toISOString();
    const monthT0 = Date.now();
    const refreshed = refreshUsedCachesFromPayloadsV39_(payloads, ctx.months);
    perfAddV38_('monthlyCacheMs', Date.now() - monthT0);
    if (refreshed.status !== 'success') throw new Error('월요약 갱신 확인 실패: ' + (refreshed.warnings || []).join(' / '));
    attachMonthCacheResultV32_(result, refreshed);
    cachePutObject_(serverCacheKey_('initial'), init);
    result.initial = init;
    result.data = row;
    result.rowNum = row._rowNum;
    if (fast.sales) cachePutObject_(serverCacheKey_('sales', 'month', fast.salesMonth, fast.salesSort, ''), fast.sales);
    // 새 기준 행 수를 쓰기 직전에 기준 기록이 그대로인지 다시 확인한다(그 사이 시트를 직접 고쳐 onEdit이 지웠다면 되살리지 않는다).
    if (props.getProperty(USED_FAST_PROP_V39) !== fast.anchorRaw) { fastFallbackV39_(ctx, 'add-anchor-changed'); return false; }
    const anchorT0 = Date.now();
    props.setProperty(USED_FAST_PROP_V39, JSON.stringify({ ts: fast.anchor.ts, lastRow: nextRow }));
    perfAddV38_('anchorWriteMs', Date.now() - anchorT0);
    ctx.pathV39 = 'fast';
    perfAddV38_('fastFinishMs', Date.now() - t0);
    return true;
  } catch (error) {
    try { Logger.log('USED_V41_FAST_FALLBACK ' + getErrorMessage_(error)); } catch (_) {}
    fastFallbackV39_(ctx, 'add-finish-error');
    return false;
  }
}

/* ===== Code V43 원문 끝 ===== */

  // 시트 읽기 → 시험 DB 데이터
  getSheet_ = function () { return { __newApp: true }; };
  getAllData = function () { return { status: 'success', data: env.getItems().map(r => Object.assign({}, r)) }; };
  getCashIncomeRows_ = function () { return env.getCash().map(r => Object.assign({}, r)); };

  return {
    appGetInitialData, appGetSalesData, appGetProfitData, appGetCashIncomeData, appGetMonthlySummary,
    appGetAdminData, appGetAdminLiteData, appGetAdminTabData, appCheckHealth, appGetAll,
    appGetPastStatsCacheV293, appGetPastStatsCache, appPingV293,
    _props: __props
  };
};
