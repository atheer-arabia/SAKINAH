# SAKINAH — Product Foundation V3

Status: Proposed product baseline for the rebuild.
Branch: `rebuild/product-foundation`
This document does not authorize merging, production deployment, or replacing the current release.

## 1. Product promise

SAKINAH is a calm, reliable daily companion that helps a Muslim organize the five prayers and maintain a personal routine of authentic adhkar and duas. It should reduce friction, not create pressure, gamify worship, issue fatwas, or pretend to know religious rulings.

## 2. Scope

### Core product (first release)
1. **Today** — a focused daily home screen: next prayer when timings are valid, today's five-prayer checklist, a relevant adhkar entry point, and a small personal progress summary.
2. **Prayer** — location and calculation-method setup, daily prayer times, next-prayer countdown, optional reminders/adhan settings, qibla, and a simple private prayer log. Clearly disclose permissions, calculation method, and stale/missing timing data.
3. **Adhkar & duas** — morning, evening, after-prayer, sleep/waking collections; readable Arabic text, source/reference, optional translation, favorites, session progress, and sensible reminders. No invented counts or unsourced text.
4. **Tasbeeh** — large tactile tap counter, undo/reset with confirmation, optional voice recognition for istighfar only when explicitly enabled, visible listening state, manual correction, and local session history.
5. **My routine** — a restrained daily/weekly view of prayer and adhkar completion, with no shame language, streak pressure, or misleading percentage totals.
6. **Settings & privacy** — theme, text size, reminders, prayer calculation settings, backup/export, data deletion, and clear local-storage explanation.

### Explicitly out of scope for this release
- Quran/mushaf, tafsir, audio recitation, memorization.
- Fiqh answers, fatwas, religious chatbot, or generated religious rulings.
- Financial/zakat tools, social feeds, community features, and broad content portals.
- Any feature that is only a decorative card or nonfunctional placeholder.

New scope requires a separate product decision and source-backed content plan.

## 3. Primary navigation

Use four persistent destinations:
- **اليوم**
- **الصلاة**
- **الأذكار**
- **رحلتي**

Tasbeeh is directly accessible from the adhkar area and the Today screen. Settings and backup live under a compact secondary menu. Avoid a large "More" dumping ground.

## 4. Core user journeys

### First launch
- Explain the app's purpose in one short screen.
- Ask for location only when the user enables prayer times; offer manual city/location setup if permission is denied.
- Explain notification permission at the moment reminders are configured, not on launch.
- Let the user use adhkar and tasbeeh without creating an account.

### Daily use
- Open Today and immediately see the next prayer only if today's valid timings are available.
- Mark a prayer privately as completed; allow correction.
- Open the currently relevant adhkar collection in one action.
- Read, favorite, and complete adhkar without forced timers or artificial engagement.
- Use tap tasbeeh with a clear count and undo. Voice mode must never silently increment from uncertain recognition.

### Offline use
- Previously loaded adhkar, favorites, settings, and local logs remain available offline.
- Prayer times show their date and freshness; never present stale timings as current.
- Clearly distinguish features that need connectivity or device permissions.

## 5. Visual and interaction direction

- Arabic-first, RTL, mobile-first, polished native-app feel.
- Keep the approved royal green and restrained gold palette.
- Preserve the liquid/water-inspired visual language as a subtle material treatment, not as blur on every element.
- Strong typography hierarchy, generous spacing, calm surfaces, restrained shadows, consistent iconography, and clear touch targets.
- Avoid excessive rounded cards, repeated gradients, tiny labels, ornamental borders, and competing hero panels.
- One primary action per screen. Secondary actions must not visually compete.
- Light and dark themes must both be deliberately designed, not mechanically inverted.
- Accessibility: readable Arabic sizes, strong contrast, focus states, reduced motion/transparency support, and screen-reader labels.

## 6. Product and engineering principles

- Offline-first for core reading and personal records.
- Local-first storage; no account required. Any future sync must be optional and explicitly explained.
- Prayer calculations must expose the selected method and timezone. Never fabricate timings.
- Religious content must have a traceable source/reference and editorial review; generated content is not a source.
- Every control must work. No fake buttons, dead links, placeholder screens, or progress values derived from unrelated metrics.
- Data model and date handling must use the device's local calendar consistently, with explicit handling for day changes and timezone changes.
- Request microphone, location, and notification permissions only when needed.
- Voice recognition is optional, permission-gated, transparent while listening, and always manually correctable.

## 7. Quality gates before an APK

1. Product flows reviewed on a narrow Android viewport and a larger phone viewport.
2. Visual review of Today, Prayer, Adhkar list/detail, Tasbeeh, and My Routine in light and dark modes.
3. Functional tests for prayer log, adhkar progress/favorites, tap counter/undo, voice permission/error states, persistence, and backup/restore.
4. Offline tests for all promised offline functions.
5. Arabic typography, RTL, contrast, touch-target, and horizontal-overflow checks.
6. Build and automated test suite pass.
7. Manual Android install and real-device walkthrough pass.
8. User approval of the experience before merge or production release.

## 8. Rebuild sequence

1. Audit existing routes, state, styles, and data behavior against this baseline.
2. Define a small design system and screen-level wireframes before implementation.
3. Rebuild the Today screen and navigation as the visual/interaction standard.
4. Rebuild Prayer, Adhkar, and Tasbeeh around shared components and reliable local data.
5. Add My Routine, settings, privacy, and backup.
6. Verify on real Android hardware, then prepare a new APK.

## 9. Acceptance standard

The first release is ready only when a new user can set up prayer times, understand the home screen immediately, complete a prayer log, read and favorite sourced adhkar, use the tap counter reliably, reopen the app with their data intact, and access the promised core content without internet. A visually attractive mockup alone does not pass.
