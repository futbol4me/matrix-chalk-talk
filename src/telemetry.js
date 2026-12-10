/*
 * telemetry.js — anonymous, cookieless usage logging for Matrix Chalk Talk (BETA).
 *
 * Designed for two purposes:
 *   1. Learn how students actually use the site (session length, repeat visits,
 *      which tabs/lenses get used, Paper Drill accuracy with Guide On vs Off).
 *   2. Produce a clean, tidy tabular dataset ready for a Jupyter Notebook
 *      (`pandas`) data science project.
 *
 * Privacy rules (strictly enforced):
 *   - Zero personal data: no names, no emails, no IP addresses, no cookies.
 *   - Only random anonymous IDs (`visitor_id` in localStorage for repeat-visit
 *     counts, `session_id` in sessionStorage for one sitting).
 *   - Built-in Opt-Out toggle in the page footer (stops all logging immediately).
 *   - Works 100% offline: fails silently when offline or when TELEMETRY_ENDPOINT
 *     is empty, and lets any user download their own session log as JSON.
 *
 * To turn on live cloud collection into a Google Sheet:
 *   1. Follow the 4 steps at the top of docs/google-apps-script-collector.gs.
 *   2. Paste your deployed Web App "/exec" URL into TELEMETRY_ENDPOINT below.
 *   3. Run `npm run build` and push to main.
 */

/* Deployed Google Apps Script Web App "/exec" collector (@OnlyCurrentDoc-scoped). */
const TELEMETRY_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbxAXzQya9E0j_RPxFCY8g_NRe-W0ajuw30gTrybM43dMbshyWDpFZE8fineFZkrj1DTLw/exec';

const TELEMETRY_STORAGE_KEYS = {
  visitorId: 'mct_visitor_id',
  visitCount: 'mct_visit_count',
  optOut: 'mct_telemetry_opt_out',
};

/* Everything this session's logger tracks in memory. */
const telemetryState = {
  visitorId: '',
  visitNumber: 1,
  sessionId: '',
  startedAt: Date.now(),
  currentTab: '',
  tabEnteredAt: Date.now(),
  interactionCount: 0,
  isOptedOut: false,
  pendingBatch: [], // events waiting to be sent to TELEMETRY_ENDPOINT
  sessionLog: [], // full copy of this session's events (for local JSON export)
  flushTimerId: null,
  hasEnded: false,
};

/* Generate a short random anonymous ID (uses crypto.randomUUID when available). */
function randomAnonymousId(prefix) {
  if (window.crypto && typeof crypto.randomUUID === 'function') {
    return prefix + '_' + crypto.randomUUID().slice(0, 12);
  }
  return prefix + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/* Safe wrappers around localStorage / sessionStorage (private browsing can throw). */
function readStorage(storage, key) {
  try {
    return storage.getItem(key);
  } catch (_) {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    storage.setItem(key, String(value));
  } catch (_) {
    // Ignore storage quota or private-mode errors.
  }
}

/* Just the hostname of document.referrer (or "direct"), never a full private URL. */
function referrerHost() {
  if (!document.referrer) return 'direct';
  try {
    return new URL(document.referrer).hostname || 'direct';
  } catch (_) {
    return 'direct';
  }
}

/*
 * Build one tidy row object ready for Google Sheets / CSV / pandas DataFrame.
 * Every row has the exact same 11 columns so pandas can load it without cleanup.
 */
function buildEventRow(eventName, detail = {}, dwellMs = null) {
  const now = Date.now();
  return {
    timestamp: new Date(now).toISOString(),
    visitor_id: telemetryState.visitorId,
    visit_number: telemetryState.visitNumber,
    session_id: telemetryState.sessionId,
    session_ms: now - telemetryState.startedAt,
    event: eventName,
    tab: telemetryState.currentTab || location.hash.slice(1) || 'scaling',
    dwell_ms: dwellMs === null ? '' : dwellMs,
    detail: Object.keys(detail).length ? JSON.stringify(detail) : '',
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    referrer: referrerHost(),
  };
}

/*
 * Record one anonymous usage event. Every tab calls this single function.
 * Example: trackEvent('multiply_lens', { lens: 'crossroads', stage: '3d' })
 */
function trackEvent(eventName, detail = {}, dwellMs = null) {
  if (telemetryState.isOptedOut || !telemetryState.sessionId) return;
  if (eventName !== 'session_start' && eventName !== 'session_end') {
    telemetryState.interactionCount++;
  }
  const row = buildEventRow(eventName, detail, dwellMs);
  telemetryState.sessionLog.push(row);
  telemetryState.pendingBatch.push(row);

  // Flush automatically once 8 events queue up so we do not wait for the timer.
  if (telemetryState.pendingBatch.length >= 8) {
    flushTelemetry(false);
  }
}

/* Called by main.js whenever the student switches tabs; logs dwell time on the previous tab. */
function trackTabChange(nextTab) {
  const now = Date.now();
  if (telemetryState.currentTab && telemetryState.currentTab !== nextTab) {
    const dwellMs = now - telemetryState.tabEnteredAt;
    trackEvent('tab_leave', { to: nextTab }, dwellMs);
  }
  telemetryState.currentTab = nextTab;
  telemetryState.tabEnteredAt = now;
  trackEvent('tab_view', { tab: nextTab });
}

/*
 * Send queued events to TELEMETRY_ENDPOINT and clear the queue.
 *
 * TRICK (CORS + sendBeacon):
 *   1. Google Apps Script Web Apps do not answer browser CORS preflight (OPTIONS)
 *      requests triggered by `Content-Type: application/json`. Sending JSON as
 *      `text/plain;charset=UTF-8` is a "simple request" that skips OPTIONS cleanly.
 *   2. When a user closes the tab, normal `fetch()` calls get cancelled mid-flight.
 *      `navigator.sendBeacon()` hands the payload to the browser itself so it finishes
 *      sending in the background even after the page disappears!
 */
function flushTelemetry(isLeavingPage = false) {
  if (!TELEMETRY_ENDPOINT || !telemetryState.pendingBatch.length) return;
  const rowsToSend = telemetryState.pendingBatch.splice(0);
  const bodyText = JSON.stringify({ events: rowsToSend });

  try {
    if (isLeavingPage && navigator.sendBeacon) {
      const blob = new Blob([bodyText], { type: 'text/plain;charset=UTF-8' });
      navigator.sendBeacon(TELEMETRY_ENDPOINT, blob);
      return;
    }
    fetch(TELEMETRY_ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: bodyText,
    }).catch(() => {
      // Offline or blocked: ignore quietly so learning is never interrupted.
    });
  } catch (_) {
    // Ignore quietly.
  }
}

/* Trigger a download of this session's anonymous event log as a JSON file (great for Jupyter!). */
function downloadSessionData() {
  const filename = `chalk-talk-session-${telemetryState.sessionId || 'local'}.json`;
  const blob = new Blob([JSON.stringify(telemetryState.sessionLog, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* Toggle anonymous logging on or off, saved in localStorage for future visits. */
function toggleTelemetryOptOut() {
  telemetryState.isOptedOut = !telemetryState.isOptedOut;
  writeStorage(localStorage, TELEMETRY_STORAGE_KEYS.optOut, telemetryState.isOptedOut ? '1' : '0');
  if (telemetryState.isOptedOut) {
    telemetryState.pendingBatch = [];
  } else {
    trackEvent('telemetry_opted_in');
  }
  syncTelemetryFooterUI();
}

/* Keep the footer "Anonymous stats: On / Off" button label aligned with current state. */
function syncTelemetryFooterUI() {
  const toggleButton = $('#telemetry-toggle');
  if (!toggleButton) return;
  toggleButton.setAttribute('aria-pressed', String(!telemetryState.isOptedOut));
  toggleButton.textContent = telemetryState.isOptedOut ? 'Anonymous stats: Off' : 'Anonymous stats: On';
}

/*
 * Start telemetry once at page boot.
 * TRICK (localStorage vs sessionStorage):
 *   - `localStorage` survives closing the browser, so `visitor_id` and `visit_count`
 *     let us measure repeat visitors anonymously.
 *   - `sessionStorage` resets when the tab closes, so `session_id` groups all clicks
 *     from one study session together.
 */
function initTelemetry() {
  telemetryState.isOptedOut = readStorage(localStorage, TELEMETRY_STORAGE_KEYS.optOut) === '1';

  let visitorId = readStorage(localStorage, TELEMETRY_STORAGE_KEYS.visitorId);
  let visitCount = Number(readStorage(localStorage, TELEMETRY_STORAGE_KEYS.visitCount)) || 0;
  if (!visitorId) {
    visitorId = randomAnonymousId('v');
    writeStorage(localStorage, TELEMETRY_STORAGE_KEYS.visitorId, visitorId);
  }

  let sessionId = readStorage(sessionStorage, 'mct_session_id');
  if (!sessionId) {
    sessionId = randomAnonymousId('s');
    writeStorage(sessionStorage, 'mct_session_id', sessionId);
    visitCount += 1;
    writeStorage(localStorage, TELEMETRY_STORAGE_KEYS.visitCount, visitCount);
  }

  telemetryState.visitorId = visitorId;
  telemetryState.visitNumber = visitCount;
  telemetryState.sessionId = sessionId;
  telemetryState.startedAt = Date.now();
  telemetryState.tabEnteredAt = Date.now();

  const fromSource = new URLSearchParams(window.location.search).get('from') || '';
  trackEvent('session_start', {
    is_repeat_visitor: visitCount > 1,
    device: window.innerWidth < 640 ? 'mobile' : 'desktop',
    from_source: fromSource,
  });

  // Periodic background flush every 12 seconds when an endpoint is configured.
  telemetryState.flushTimerId = setInterval(() => flushTelemetry(false), 12000);

  // Flush final session length when the tab goes hidden or closes.
  const endSession = () => {
    if (telemetryState.hasEnded) return;
    telemetryState.hasEnded = true;
    const dwellMs = Date.now() - telemetryState.tabEnteredAt;
    trackEvent(
      'session_end',
      {
        total_interactions: telemetryState.interactionCount,
        last_tab_dwell_ms: dwellMs,
      },
      Date.now() - telemetryState.startedAt,
    );
    flushTelemetry(true);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') endSession();
    else telemetryState.hasEnded = false;
  });
  window.addEventListener('pagehide', endSession);

  // Wire footer privacy toggle + local session export button.
  syncTelemetryFooterUI();
  const toggleButton = $('#telemetry-toggle');
  if (toggleButton) toggleButton.addEventListener('click', toggleTelemetryOptOut);
  const exportButton = $('#telemetry-export');
  if (exportButton) exportButton.addEventListener('click', downloadSessionData);
}
