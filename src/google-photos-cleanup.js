// Google Photos – empty the whole library (v6)
// Paste into the DevTools console (see README.md).
// Unofficial: not affiliated with or endorsed by Google. Use only on your own account.
// Needs the Google account language set to English (it matches English button labels).
//
// - It only ever uses "Move to bin". It never deletes permanently; you empty the Bin yourself.
// - Opened on https://photos.google.com/robots.txt it runs in SELF-RESTARTING mode: Google Photos is
//   loaded inside the page, and the script reloads it whenever it gets stuck, then carries on. It
//   clears the Library first, then the Archive.
// - Pasted on the normal Google Photos page it runs in SINGLE-PAGE mode (fallback): it recovers
//   from most problems but can't survive a reload, and it only clears the page you are on.
// - Stop it at any time with the Stop button in the bar at the bottom of the window.

(async () => {
  'use strict';

  // =============================== SETTINGS ================================
  const CFG = {
    batchSize: 50,              // tiles per "Move to bin"
    clickGapMs: 120,            // pause between clicks
    settleMs: 1500,             // a selection counts as settled once unchanged for this long
    settleMaxMs: 20000,         // longest wait for one selection round to settle
    selectRounds: 3,            // extra rounds to re-click tiles whose click didn't register
    deleteTimeoutMs: 180000,    // longest wait for Google to finish one "Move to bin"
    pageLoadTimeoutMs: 90000,   // longest wait for Google Photos to load (self-restarting mode)
    emptyWaitMs: 25000,         // wait this long for photos to appear before calling a page empty
    refreshEveryBatches: 40,    // self-restarting mode: fresh page every ~2,000 tiles
    maxFailuresInARow: 15,      // give up after this many recoveries in a row with no progress
    pages: ['', 'archive'],     // self-restarting mode: main Library, then Archive
  };
  // ========================================================================

  const TAG = '[GP cleanup v6]';
  const time = () => new Date().toLocaleTimeString('en-GB');
  const log = msg => console.log(`${TAG} ${time()} ${msg}`);
  const warn = msg => console.warn(`${TAG} ${time()} ${msg}`);
  const sleepRaw = ms => new Promise(r => setTimeout(r, ms));
  const norm = v => String(v || '').replace(/\s+/g, ' ').trim();

  class Stopped extends Error {}
  class Fatal extends Error {}

  // ------------------------------ start checks ------------------------------
  if (window.__gpCleanup && window.__gpCleanup.running) {
    warn('Already running in this window. Use the Stop button first.');
    return;
  }
  if (location.hostname !== 'photos.google.com') {
    warn('Open https://photos.google.com/robots.txt first, then paste the script again. Nothing was changed.');
    return;
  }
  const GRID_PATH = /^(\/u\/\d+)?\/?(archive\/?)?$/;
  const hostIsPhotosApp = !!document.querySelector('[role="main"], c-wiz');
  if (hostIsPhotosApp && !GRID_PATH.test(location.pathname)) {
    warn('Go to the main Photos page (or /archive) first. Nothing was changed.');
    return;
  }

  const state = window.__gpCleanup = {
    running: true, stop: false, mode: hostIsPhotosApp ? 'Single-page' : 'Self-restarting',
    page: '', total: 0, batches: 0, failures: 0, status: 'Starting', started: Date.now(),
  };
  let frame = null;

  // ------------------------------ status bar -------------------------------
  document.getElementById('gp-cleanup-bar')?.remove();
  const bar = document.createElement('div');
  bar.id = 'gp-cleanup-bar';
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:36px;z-index:2147483647;display:flex;' +
    'align-items:center;gap:12px;padding:0 12px;background:#1f1f1f;color:#fff;' +
    'font:13px/1.2 "Segoe UI",system-ui,sans-serif;box-shadow:0 -2px 6px rgba(0,0,0,.3)';
  const info = document.createElement('span');
  info.style.cssText = 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  const stopBtn = document.createElement('button');
  stopBtn.textContent = 'Stop';
  stopBtn.style.cssText = 'padding:4px 14px;border:0;border-radius:4px;background:#d93025;color:#fff;cursor:pointer;font:inherit';
  stopBtn.onclick = () => { state.stop = true; stopBtn.disabled = true; stopBtn.textContent = 'Stopping…'; };
  bar.append(info, stopBtn);
  document.documentElement.appendChild(bar);

  const fmtDuration = ms => {
    const m = Math.floor(ms / 60000);
    return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
  };
  const render = () => {
    const ms = Date.now() - state.started;
    const perHour = ms > 60000 ? Math.round(state.total / (ms / 3600000)) : 0;
    info.textContent = `${state.mode} mode | ${state.page || '…'} | Moved to Bin: ` +
      `${state.total.toLocaleString('en-GB')} tiles (${state.batches} batches, ~${perHour.toLocaleString('en-GB')}/h) | ` +
      `${fmtDuration(ms)} | ${state.status}`;
    if (frame) document.title = `${state.total.toLocaleString('en-GB')} moved – GP cleanup`;
  };
  const setStatus = s => { state.status = s; render(); };
  const ticker = setInterval(render, 1000);

  // ------------------- waiting that pauses while hidden --------------------
  // Google Photos doesn't process clicks while the window is hidden (minimised, on another
  // virtual desktop, screen locked). Instead of timing out, pause until it's visible again.
  const checkStop = () => { if (state.stop) throw new Stopped('Stopped by user.'); };
  const waitVisible = async () => {
    if (!document.hidden) return;
    const t0 = Date.now();
    const prev = state.status;
    setStatus('PAUSED – window not visible');
    warn('Window not visible – paused (Google Photos ignores clicks while hidden).');
    while (document.hidden) { checkStop(); await sleepRaw(1000); }
    log(`Visible again after ${Math.round((Date.now() - t0) / 1000)}s – resuming.`);
    setStatus(prev);
    await sleepRaw(3000); // let Google Photos catch up on anything queued
  };
  const sleep = async ms => {
    for (let left = ms; left > 0; left -= 250) {
      checkStop();
      await waitVisible();
      await sleepRaw(Math.min(250, left));
    }
  };
  // Hidden time doesn't count towards the timeout.
  const waitFor = async (fn, ms, what) => {
    for (let spent = 0; spent < ms; spent += 250) {
      checkStop();
      await waitVisible();
      let v = null;
      try { v = fn(); } catch (_) { /* DOM mid-render; try again */ }
      if (v) return v;
      await sleepRaw(250);
    }
    throw new Error(`timed out after ${Math.round(ms / 1000)}s waiting for ${what}`);
  };

  // ------------------------------ page access ------------------------------
  const D = () => {
    if (!frame) return document;
    try {
      const d = frame.contentDocument;
      return d && d.location.hostname === 'photos.google.com' ? d : null;
    } catch (_) { return null; }
  };
  const onGridPage = () => { const d = D(); return !!d && GRID_PATH.test(d.location.pathname); };
  const isVisible = el => {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 10 && r.height > 10;
  };
  const usable = el => isVisible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true';

  const getMain = () => {
    const d = D();
    if (!d) return null;
    const mains = [...d.querySelectorAll('[role="main"]')];
    return mains.find(m => m.querySelector('[role="checkbox"]')) || mains.find(isVisible) || null;
  };
  // Every photo/video tile has a checkbox. Day headers ("Select all photos from …") are skipped.
  const isDayHeader = label => /^(de)?select all\b/i.test(label);
  const getTiles = () => {
    const m = getMain();
    if (!m) return [];
    return [...m.querySelectorAll('[role="checkbox"][aria-label]')].filter(el =>
      isVisible(el) && !el.closest('[role="dialog"],[role="alertdialog"]') &&
      !isDayHeader(norm(el.getAttribute('aria-label'))));
  };
  const mediaLinks = () => {
    const m = getMain();
    return m ? m.querySelectorAll('a[href*="/photo/"], a[href*="/video/"]').length : 0;
  };

  const findDeleteButton = () => {
    const d = D();
    if (!d) return null;
    const preferred = [...d.querySelectorAll('div[data-delete-origin] button')].filter(usable);
    if (preferred.length === 1) return preferred[0];
    if (preferred.length > 1) return null;
    const fallback = [...d.querySelectorAll('button[aria-label], [role="button"][aria-label]')].filter(el =>
      usable(el) && !el.closest('[role="dialog"],[role="alertdialog"]') &&
      /move to (bin|trash)/i.test(norm(`${el.getAttribute('aria-label')} ${el.getAttribute('title') || ''}`)));
    return fallback.length === 1 ? fallback[0] : null;
  };
  // Google shows e.g. "13 selected" near the toolbar.
  const toolbarCount = () => {
    let node = findDeleteButton();
    for (let depth = 0; node && depth < 8; depth++, node = node.parentElement) {
      const m = norm(node.innerText || node.textContent).match(/\b(\d[\d,]*)\s+selected\b/i);
      if (m) return Number(m[1].replace(/,/g, ''));
    }
    return null;
  };
  const checkedTiles = () => getTiles().filter(t => t.getAttribute('aria-checked') === 'true');
  const selectedCount = () => Math.max(toolbarCount() || 0, checkedTiles().length);

  const dialogs = () => {
    const d = D();
    return d ? [...d.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter(isVisible) : [];
  };
  const CONFIRM_RE = /^move to (bin|trash)$/i;   // never "Delete permanently"
  const CANCEL_RE = /^(cancel|close)$/i;
  const findDialogButton = re => {
    const all = dialogs();
    const dlg = all[all.length - 1];
    if (!dlg) return null;
    const matches = [...dlg.querySelectorAll('button, [role="button"]')].filter(b =>
      usable(b) && [b.innerText, b.textContent, b.getAttribute('aria-label'), b.getAttribute('title')]
        .filter(Boolean).map(norm).some(t => re.test(t)));
    return matches.length === 1 ? matches[0] : null;
  };

  // ---------------------------- self-restarting ----------------------------
  const navigateFrame = src => new Promise(resolve => {
    const t = setTimeout(resolve, 60000);
    frame.addEventListener('load', () => { clearTimeout(t); resolve(); }, { once: true });
    frame.src = src;
  });
  const loadPage = async url => {
    setStatus(`Loading ${state.page}…`);
    await navigateFrame('about:blank');
    await navigateFrame(url);
    await waitFor(() => {
      const d = D();
      return d && d.readyState === 'complete' && d.querySelector('[role="main"], c-wiz');
    }, CFG.pageLoadTimeoutMs, 'Google Photos to load');
    await sleep(3000);
  };

  // --------------------------------- work ----------------------------------
  const settle = async () => {
    let last = -1, stable = 0;
    for (let spent = 0; spent < CFG.settleMaxMs; spent += 250) {
      await sleep(250);
      const c = selectedCount();
      if (c === last) { stable += 250; if (stable >= CFG.settleMs) return c; }
      else { last = c; stable = 0; }
    }
    return last;
  };

  // Select up to batchSize tiles from the top. Tiles are looked up fresh before every click
  // (Google redraws them). A click that doesn't register within 2s is skipped, never blocking;
  // the next round retries it after the selection has settled. Everything is being deleted,
  // so an accidental un-select just means that photo goes in a later batch.
  const selectBatch = async () => {
    for (let round = 0; round < CFG.selectRounds; round++) {
      const clicked = new Set();
      while (selectedCount() < CFG.batchSize) {
        checkStop();
        await waitVisible();
        const tile = getTiles().find(t => t.getAttribute('aria-checked') !== 'true' &&
          !clicked.has(norm(t.getAttribute('aria-label'))));
        if (!tile) break;
        clicked.add(norm(tile.getAttribute('aria-label')));
        const before = selectedCount();
        tile.click();
        try { await waitFor(() => selectedCount() > before, 2000, 'click'); }
        catch (e) { if (e instanceof Stopped) throw e; }
        await sleepRaw(CFG.clickGapMs);
      }
      const now = await settle();
      if (now >= CFG.batchSize || clicked.size === 0) break;
    }
    return selectedCount();
  };

  const moveSelectedToBin = async () => {
    const btn = await waitFor(findDeleteButton, 20000, 'the "Move to bin" button');
    btn.click();
    const next = await waitFor(() => findDialogButton(CONFIRM_RE) ||
      (selectedCount() === 0 && dialogs().length === 0 ? 'already-done' : null),
      30000, 'the "Move to bin" confirmation');
    if (next !== 'already-done') next.click();
    await waitFor(() => dialogs().length === 0, 30000, 'the confirmation to close');
    await waitFor(() => selectedCount() === 0,
      CFG.deleteTimeoutMs, 'Google to finish moving the batch to the Bin');
  };

  const looksEmpty = async () => {
    const m = getMain();
    if (m) m.scrollTop = 0;
    try {
      await waitFor(() => getTiles().length > 0 || selectedCount() > 0, CFG.emptyWaitMs, 'photos to appear');
      return false;
    } catch (e) {
      if (e instanceof Stopped) throw e;
    }
    return mediaLinks() === 0;
  };

  const recover = async (reason, url) => {
    state.failures++;
    warn(`Problem: ${reason}. Recovery ${state.failures}/${CFG.maxFailuresInARow}.`);
    if (state.failures > CFG.maxFailuresInARow) {
      throw new Fatal(`Gave up after ${CFG.maxFailuresInARow} recoveries in a row with no progress. Last problem: ${reason}`);
    }
    try { const cancel = findDialogButton(CANCEL_RE); if (cancel) cancel.click(); } catch (_) {}
    const wait = Math.min(5000 * 2 ** (state.failures - 1), 300000); // 5s, 10s, 20s … max 5 min
    setStatus(`Recovering (${state.failures}) – waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
    if (frame) {
      try { await loadPage(url); }
      catch (e) { if (e instanceof Stopped) throw e; warn(`Reload failed: ${e.message}`); }
    } else {
      const d = D();
      if (d && /\/(photo|video)\//.test(d.location.pathname)) history.back();
      const m = getMain();
      if (m) { m.scrollTop = m.scrollHeight; await sleep(1500); m.scrollTop = 0; await sleep(1500); }
    }
  };

  const reportUnusualLabels = () => {
    const known = /^(burst photo|photo stack|photo|video|live photo|motion photo|animation|panorama|collage|cinematic photo)\b/i;
    const odd = [...new Set(getTiles().map(t => norm(t.getAttribute('aria-label'))).filter(l => !known.test(l)))];
    if (odd.length) log(`Note: unusual tile labels (included anyway): ${JSON.stringify(odd.slice(0, 5))}`);
  };

  const clearPage = async pageKey => {
    state.page = pageKey === 'archive' ? 'Archive' : 'Library';
    state.failures = 0;
    const url = `${location.origin}/${pageKey}`;
    if (frame) await loadPage(url);
    log(`Clearing ${state.page}.`);
    let emptyChecks = 0, sinceRefresh = 0, reported = false;

    while (true) {
      checkStop();
      try {
        if (!D()) throw new Error('cannot read the Photos page (signed out, or Google refused to show it here)');
        if (!onGridPage()) throw new Error(`page changed to ${D().location.pathname}`);

        if (getTiles().length === 0 && selectedCount() === 0) {
          if (await looksEmpty()) {
            emptyChecks++;
            if (emptyChecks >= 2) { log(`${state.page} is empty.`); return; }
            log(`${state.page} looks empty – double-checking.`);
            setStatus('Double-checking that it is empty');
            if (frame) await loadPage(url); else await sleep(10000);
          } else if (getTiles().length === 0 && mediaLinks() > 0) {
            throw new Error('photos are visible but none can be selected');
          }
          continue;
        }
        emptyChecks = 0;
        if (!reported) { reportUnusualLabels(); reported = true; }

        const main = getMain();
        if (main) main.scrollTop = 0;
        await sleep(600);
        setStatus('Selecting');
        const n = await selectBatch();
        if (n === 0) throw new Error('clicks are not selecting anything');

        setStatus(`Moving ${n} to Bin`);
        await moveSelectedToBin();
        state.total += n;
        state.batches++;
        state.failures = 0;
        sinceRefresh++;
        log(`${state.page}: moved ${n} to Bin (total ${state.total}).`);
        setStatus('Working');

        if (frame && sinceRefresh >= CFG.refreshEveryBatches) {
          log('Routine refresh to keep the page fast.');
          sinceRefresh = 0;
          await loadPage(url);
        }
        await sleep(800);
      } catch (e) {
        if (e instanceof Stopped || e instanceof Fatal) throw e;
        await recover(e.message, url);
        sinceRefresh = 0;
      }
    }
  };

  // --------------------------------- run -----------------------------------
  try {
    log(`Starting in ${state.mode} mode. Only "Move to bin" is used; nothing is deleted permanently.`);
    if (hostIsPhotosApp) {
      const pageKey = /archive\/?$/.test(location.pathname) ? 'archive' : '';
      await clearPage(pageKey);
      const doneMsg = pageKey === 'archive'
        ? 'DONE – Archive is empty. Empty the Bin yourself when ready.'
        : 'DONE – Library is empty. Next: open photos.google.com/archive and paste the script again.';
      setStatus(doneMsg);
      log(doneMsg);
    } else {
      document.documentElement.style.overflow = 'hidden';
      frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:calc(100% - 36px);border:0;z-index:2147483646;background:#fff';
      document.documentElement.appendChild(frame);
      try {
        state.page = 'Library';
        await loadPage(`${location.origin}/`);
      } catch (e) {
        if (e instanceof Stopped) throw e;
        throw new Fatal('Self-restarting mode is not possible here (Google would not load inside the page). ' +
          'Fallback: open https://photos.google.com in this window and paste the script again (single-page mode).');
      }
      for (const pageKey of CFG.pages) await clearPage(pageKey);
      const doneMsg = 'DONE – Library and Archive are empty. Empty the Bin yourself when ready (photos.google.com/trash).';
      setStatus(doneMsg);
      log(doneMsg);
    }
  } catch (e) {
    const msg = e instanceof Stopped ? 'Stopped by you.' : `STOPPED – ${e.message}`;
    setStatus(msg);
    (e instanceof Stopped ? log : warn)(msg);
    if (!(e instanceof Stopped) && !(e instanceof Fatal)) console.error(e);
  } finally {
    clearInterval(ticker);
    state.running = false;
    stopBtn.disabled = true;
    stopBtn.textContent = 'Finished';
    render();
    log(`Total moved to Bin: ~${state.total} tiles in ${fmtDuration(Date.now() - state.started)}. ` +
      'Stacks and bursts count as one tile each.');
  }
})();
