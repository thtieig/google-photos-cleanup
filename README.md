# Bulk cleanup for Google Photos (unofficial)

![license](https://img.shields.io/badge/license-MIT-blue) ![runs in](https://img.shields.io/badge/runs%20in-browser%20console-lightgrey)

> **Warning:** this tool is built to remove *everything* from a Google Photos account. Back up anything you want to keep first. Use it at your own risk (see [LICENSE](LICENSE)).

**Unofficial.** This is an independent project, not affiliated with, endorsed by or supported by Google. "Google Photos" is a trademark of Google LLC and is used here only to say what the tool works with. The script contains no Google code and uses no Google API. It clicks the normal web page the way a person would, at a person's pace, so a change to Google Photos can break it at any time.

**Responsible use.** Only run it on an account that is yours. Never run it on someone else's account or in someone else's signed-in browser. You are responsible for following Google's terms of service for your own account.

**Read before you paste.** Pasting code into a browser console gives it full control of that page. Get the script only from this repository and read it first: it is one short file with no network calls of its own.

## Empty the whole library

`src/google-photos-cleanup.js` moves every photo and video in a Google Photos account to the Bin: first the **Library**, then the **Archive**. It runs unattended, recovers by itself when Google Photos gets stuck, and stops when both are empty.

**It never deletes permanently.** It only uses "Move to bin". Emptying the Bin is always a manual last step, so you can still change your mind until then.

**Not covered:** the **Locked Folder** (check it in the phone app), and photos other people shared with you (they belong to them).

---

## 1. Before you start (once)

- [ ] Everything you want to keep is downloaded or migrated. After you empty the Bin there is no way back.
- [ ] The Google account language is **English** (UK or US) at [myaccount.google.com/language](https://myaccount.google.com/language). The script finds buttons by their English labels ("Move to bin", "selected"). In another language it can't find them and stops without changing anything.
- [ ] Windows: **Settings › System › Power & battery › Screen, sleep & hibernate timeouts** → set *sleep* to **Never** while plugged in. A sleeping PC stops everything.

---

## 2. Start it (Brave on Windows)

1. **Open a dedicated browser window.** Press **Win + R**, paste this, and press Enter:

   ```
   brave.exe --user-data-dir="%TEMP%\gp-cleanup" --incognito --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling https://photos.google.com
   ```

   This opens a separate copy of Brave with its own blank profile. Your normal Brave, its logins and its windows are not touched. The extra settings stop Brave pausing the page when the window is covered.

   If Windows says it can't find `brave.exe`, replace it with
   `"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"` (including the quotes).

2. **Sign in** to the Google account you want to empty.

3. **Check that the settings took effect.** In that same window press **Ctrl + T** and go to `brave://version`:
   - **Profile Path** should contain `gp-cleanup`.
   - **Command Line** should contain `--disable-backgrounding-occluded-windows`.

   If either is missing, see "If something goes wrong". You can still run the script, but then the window must stay visible on screen.

4. **Open the launch page.** In the address bar go to **`photos.google.com/robots.txt`**. A short plain-text page is expected.

5. **Paste the script.** Press **F12**, open **Console**, and paste the whole content of `src/google-photos-cleanup.js`. Press Enter.
   - If the browser refuses the paste, type `allow pasting`, press Enter, then paste again.

6. **Pin the window to every desktop.** Press **Win + Tab**, right-click the cleanup window, and choose **Show this window on all desktops**.

A dark bar appears at the bottom showing progress. You can now leave it.

---

## 3. Other browsers

The script works in any Chromium-based browser. Only the launch command changes.

| Browser | Step 1 command (Win + R) | Version page (step 3) |
|---|---|---|
| **Brave** | `brave.exe --user-data-dir="%TEMP%\gp-cleanup" --incognito --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling https://photos.google.com` | `brave://version` |
| **Chrome** | `chrome.exe --user-data-dir="%TEMP%\gp-cleanup" --incognito --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling https://photos.google.com` | `chrome://version` |
| **Edge** | `msedge.exe --user-data-dir="%TEMP%\gp-cleanup" --inprivate --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling https://photos.google.com` | `edge://version` |
| **Firefox** | No equivalent settings. Use a Private Window and keep it **visible on screen** the whole time. Should work, but it hasn't been tested. | – |
| **Mac (any browser)** | Same steps, but no launch command. Keep the window visible and stop the Mac sleeping (System Settings › Lock Screen / Displays, or the `caffeinate` command in Terminal). | – |

---

## 4. While it runs

**The status bar** shows the mode, the page (Library or Archive), how many tiles have been moved, the speed per hour, the time running, and what it's doing right now.

| Bar shows | Meaning | What to do |
|---|---|---|
| **Self-restarting mode** | Best mode. Reloads itself when stuck and does the Archive automatically. | Nothing. |
| **Single-page mode** | Fallback mode. Recovers from most problems but can't reload itself. | When it says DONE, open `photos.google.com/archive` and paste the script again. |
| **PAUSED – window not visible** | The browser has stopped drawing the page, so Google Photos ignores clicks. | Bring the window back on screen. It resumes by itself. |
| **Recovering (n)** | Something got stuck. It waits a bit, reloads, and tries again. | Nothing. This is normal now and then. |
| **STOPPED – …** | It gave up, or a problem needs you. The reason is in the bar. | See section 5. |
| **DONE** | Finished. | See section 6. |

**Rules for leaving it alone:**

- ✅ Switch virtual desktops (once the window is pinned to all desktops).
- ✅ Put other windows on top of it (only if step 3 showed the settings took effect).
- ❌ Don't minimise it.
- ❌ Don't let the PC sleep.
- ❌ Don't click inside the Photos page while it runs.

**Stopping:** click **Stop** in the bar. You can restart at any time by pasting the script again. It simply carries on with whatever is left.

Counts are *tiles*: a photo stack or burst counts as one tile but may hold several files.

---

## 5. If something goes wrong

| Problem | Fix |
|---|---|
| The version page doesn't show `gp-cleanup` or the extra settings. | You're probably in a window from your normal browser (for example, one opened from the taskbar). Close **all** windows of that browser, including any icon in the system tray, then run the Win + R command again. |
| The bar says **"Self-restarting mode is not possible here"**. | Google wouldn't load inside the launch page. In the same window go to `photos.google.com`, paste the script again (Single-page mode), and later do `/archive` the same way. |
| It keeps pausing when you switch desktops. | Pin the window to all desktops (step 6), or keep it on your current desktop. |
| **STOPPED – … signed out** | Sign in again in that window, go back to `photos.google.com/robots.txt`, and paste the script again. |
| **STOPPED – Gave up after 15 recoveries** | Google is having a bad spell or the page changed. Wait 30 minutes and paste the script again. If it happens again, copy the last 20 console lines for troubleshooting. |
| The console shows a `powerPreference … requestAdapter()` warning. | That message comes from Google Photos itself, not the script. Ignore it. |

---

## 6. When it says DONE

1. Look at the **Library** and the **Archive** (`photos.google.com/archive`) and confirm they are empty.
2. If you used it, check the **Locked Folder** in the Google Photos phone app.
3. Go to **`photos.google.com/trash`** and choose **Empty bin**. ⚠️ This is permanent.
4. The storage figure can take up to **72 hours** to update.
5. Close the cleanup window and delete the folder `%TEMP%\gp-cleanup`. To find it, paste `%TEMP%` into Win + R.

---

## 7. Adjustable settings (top of the script)

You normally don't need to change these.

| Setting | Default | What it does |
|---|---|---|
| `batchSize` | 50 | Tiles moved to the Bin per round. |
| `refreshEveryBatches` | 40 | Self-restarting mode reloads the page every ~2,000 tiles to stay fast. |
| `maxFailuresInARow` | 15 | Number of failed recoveries in a row before it stops (about 50 minutes of retrying). |
| `pages` | Library, Archive | What it empties in Self-restarting mode. |


---

## 8. Project layout

```
src/google-photos-cleanup.js   the script you paste into the console
.github/workflows/ci.yml       syntax check on every push
CHANGELOG.md  CONTRIBUTING.md  LICENSE  SECURITY.md
```

No dependencies, no build step, no network calls of its own. The script only talks to the Google Photos page it runs in.
