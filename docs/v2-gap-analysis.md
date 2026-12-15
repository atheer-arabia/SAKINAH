# SAKINAH V2 — Current-State Gap Analysis

**Audited ref:** `feature/sakinah-v2`  
**Audited commit:** `37b92d0d91f893ef142c271a523038e461c88319`  
**Date:** 2026-12-15  
**Scope:** Compare the repository implementation with the approved SAKINAH V2 product direction. This document records repository evidence; a route or UI label is not treated as a completed feature.

## Executive finding

The current branch is a limited worship-tracking application, not the approved V2 daily Islamic companion. The current CI is green, but CI success validates the existing scope and does not establish V2 feature completeness.

## Implemented foundations (partial)

| Area | Current evidence | Status / limitation |
|---|---|---|
| Daily home | `src/app/page.tsx` | Greeting, date, links and settings. No live next-prayer card, contextual daily plan, or cross-section dashboard. |
| Prayer | `src/app/prayer/page.tsx` | Fetches timings from AlAdhan using geolocation, computes Qibla bearing, caches timings, and records five prayers. Notification logic runs while the page is active; no verified background adhan/audio scheduling. |
| Adhkar | `src/app/worship/page.tsx` | Morning/evening adhkar, counters, local progress and reminder logic. Reminder delivery depends on the page/runtime being active; no verified operating-system scheduled reminders. |
| Tasbeeh | `src/app/tasbeeh/page.tsx` | Tap counter, undo, local history and experimental speech recognition. Browser/device support and recognition accuracy are not guaranteed. |
| Journey | `src/app/journey/page.tsx`, `src/lib/worship-record.ts` | Tracks selected prayer/adhkar/tasbeeh progress and personal goals locally. Historical data is limited to records created or migrated by the app. |
| Good deeds | `src/app/deeds/page.tsx` | Daily checklist stored locally. It is not currently included in the shared worship record or Journey summary. |
| Backup | `src/app/backup/page.tsx` | JSON export/import of `sakina.*` localStorage keys. It is not encrypted and does not yet cover IndexedDB or remote sync. |
| Appearance/navigation | `src/app/globals.css`, `dark-theme.css`, `src/components/bottom-nav.tsx` | RTL, green/gold liquid-glass styling, dark mode and bottom navigation exist. Visual consistency still needs device-level review. |

## Approved V2 areas missing or not evidenced

- Quran: mushaf, search, tafsir, recitation, reading plan, khatma and memorization.
- Worship learning: practical wudu/prayer lessons, madhhab-aware learning content, source references and quizzes.
- Sakinah / heart: contextual support for common daily emotional states, with reviewed adhkar and source material.
- Zakat and giving: verified zakat calculator and a private record for financial/in-kind charity and service.
- Ask Sakinah: grounded knowledge assistant with source citations and explicit limits; no fatwa generation.
- Cross-section intelligence: contextual prompts, seasonal adaptation, unified reminders and daily planning.
- Offline-first data architecture: IndexedDB, resilient migrations, optional encrypted sync and encrypted backup.
- Installable PWA: no manifest or service-worker entry was found in the audited repository tree. Offline app-shell behavior and installability are therefore not established.

## Scope conflict that must be resolved

`tests/scope.test.mjs` explicitly asserts that Quran and knowledge routes do not exist and that Quran wording must not appear in the app UI. Those assertions encode the earlier worship-only direction and conflict with the approved V2 scope. They must be replaced with tests that reflect the current product decision before those V2 modules are implemented. Do not add empty placeholder routes merely to satisfy a checklist.

## Verification snapshot

For audited commit `37b92d0d91f893ef142c271a523038e461c88319`:
- GitHub Actions run `49519558484` completed successfully: unit tests, full ESLint, TypeScript, production build, font coverage, Tailwind CSS verification and Chromium route/style checks.
- Vercel commit status reported successful deployment.
- These checks cover the current limited application; they do not validate the missing V2 modules, true background notifications, offline operation, encrypted backup or production device behavior.

## Recommended implementation sequence

1. **Product and data foundation:** replace obsolete worship-only scope assertions; define shared domain models, migrations, storage abstraction and privacy boundaries. Preserve existing local user data.
2. **Daily core:** unify prayer, adhkar, tasbeeh, deeds and Journey records; build a useful home dashboard and reliable reminder behavior with explicit platform limitations.
3. **Quran:** add trusted text/data sources, mushaf navigation, search, tafsir, recitation and reading/memorization progress with attribution and validation.
4. **Learning and heart:** practical worship lessons, reviewed madhhab-aware references, quizzes and contextual non-clinical support.
5. **Giving and assistant:** sourced zakat calculations, private charity ledger, and a constrained Ask Sakinah knowledge experience.
6. **PWA, resilience and release:** manifest, service worker/offline shell, IndexedDB migration, encrypted backup/sync design, accessibility, device QA and end-to-end tests.

## Release rule

A feature is not complete because its page renders. Completion requires working behavior, persistence and recovery, loading/error/empty states, accessibility, offline behavior where promised, automated tests, and a real-device check for device-dependent capabilities. Keep all work on `feature/sakinah-v2`; do not merge to `main` or promote production without explicit approval.
