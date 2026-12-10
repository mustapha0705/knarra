# Tasks

Work one task at a time. A task is done only when its completion evidence matches its acceptance criteria and the learning-log entry exists. M3–M9 tasks, including the frontend integration checkpoints (KNAR-302, KNAR-402, KNAR-502, KNAR-602), are headlines; expand them into full entries at the start of their milestone. Every task follows the completion sequence in `AGENT_WORKFLOW.md`.

Statuses: `ready | in-progress | blocked | review | done | planned`.

## Index

| ID | Status | Milestone | Task | Depends on |
| --- | --- | --- | --- | --- |
| KNAR-000 | done | M0 | Minimal Export spike | none |
| KNAR-001 | done | M0 | Make the spike reproducible from Git | KNAR-000 |
| KNAR-002 | done | M0 | Planning documents | KNAR-000 |
| KNAR-003 | done | M0 | Add staged frontend integration checkpoints | KNAR-002 |
| KNAR-101 | done | M1 | Backend TypeScript toolchain | KNAR-001, KNAR-002 |
| KNAR-102 | done | M1 | Structural Composition schemas v1 | KNAR-101 |
| KNAR-103 | done | M1 | Semantic Composition validation | KNAR-102 |
| KNAR-104 | done | M1 | EditOperation v1 schema | KNAR-102 |
| KNAR-105 | done | M1 | Pure atomic operation reducer | KNAR-103, KNAR-104 |
| KNAR-106 | done | M1 | Schema version and migration boundary | KNAR-102 |
| KNAR-201 | done | M2 | Deterministic render compiler | M1 |
| KNAR-301 | done | M3 | FFmpeg executor and media probe | KNAR-201 |
| KNAR-302 | done | M3 | Project-driven synchronous Export integration (frontend checkpoint) | KNAR-201, KNAR-301 |
| KNAR-303 | done | M3 | Remove the demo render endpoint | KNAR-302 |
| KNAR-401 | done | M4 | Project persistence and versions | M1 |
| KNAR-402 | done | M4 | Project save and reopen integration (frontend checkpoint) | KNAR-401, KNAR-302 |
| KNAR-501 | done | M5 | Asset ingestion and proxies | KNAR-301, KNAR-401 |
| KNAR-502 | planned | M5 | Asset ingestion and proxy integration (frontend checkpoint) | KNAR-501, KNAR-402 |
| KNAR-601 | planned | M6 | Asynchronous render jobs | KNAR-301, KNAR-401 |
| KNAR-602 | planned | M6 | Asynchronous Export experience (frontend checkpoint) | KNAR-601, KNAR-502 |
| KNAR-701 | planned | M7 | Frontend architecture consolidation | KNAR-302, KNAR-402, KNAR-502, KNAR-602 |
| KNAR-801 | planned | M8 | LLM planner | KNAR-701 |
| KNAR-901 | planned | M9 | Python package skeleton, contract envelope, CLI | KNAR-701 |
| KNAR-902 | planned | M9 | Node analysis contracts and process runner | KNAR-901 |
| KNAR-903 | planned | M9 | Persist validated analysis results | KNAR-902, KNAR-401 |
| KNAR-904 | planned | M9 | Shot/scene detection and StyleProfileV0 | KNAR-903 |
| KNAR-1001 | planned | M10 | Further analyzers (one task each) | KNAR-904 |

---

## M0: Repository Baseline and Planning

### KNAR-000 — Minimal Export spike

- Status: done
- Milestone: M0
- Depends on: none
- Owner/session: Mustapha (manual spike)
- Intended files: `backend/src/server.js`, `backend/ffmpeg-practice/render.js`, `backend/ffmpeg-practice/verify.js`, `frontend/src/features/editor/ProjectEditor.tsx`, `EditorToolbar.tsx`, `Editor.module.css`, `frontend/vite.config.ts`
- Goal: prove the media core end to end: one image and a trimmed video, normalized, concatenated, with faded music, rendered to MP4 and downloaded from the Export button.
- Non-goals: using project data, persistence, progress, cancellation, concurrency.
- Acceptance criteria:
  - Clicking Export downloads an 8-second 1080x1920 H.264/AAC MP4.
  - A second request while rendering returns 409.
  - A failed render returns 500 with a generic message and removes the partial output.
- Required tests: manual; `verify.js` probe of duration and dimensions.
- Verification commands: `node backend/ffmpeg-practice/verify.js`; `ffprobe` on `knarra-demo.mp4`.
- Learning checkpoint: explain each filter in the graph (`trim`, `setpts`, `scale` with `force_original_aspect_ratio`, `pad`, `setsar`, `fps`, `format`, `concat`, `atrim`, `asetpts`, `afade`) and why `+faststart` matters.
- Completion evidence:
  - Commits `e7d3fb0` and `01013eb`.
  - ffprobe of `knarra-demo.mp4`: H.264 High 1080x1920, 30/1 fps, SAR 1:1, AAC LC stereo, duration 8.000000.
  - Gaps carried forward: `render.js`/`verify.js` were gitignored and never committed, so a fresh clone failed on import (fixed by KNAR-001); frontend export wiring was uncommitted (committed in `35d97be`); output is tagged `yuvj420p`/`color_range=pc` (M2/M3); the clip's own audio is dropped (M2 decision).

### KNAR-001 — Make the spike reproducible from Git

- Status: done
- Milestone: M0
- Depends on: KNAR-000
- Owner/session: lead
- Intended files: `backend/.gitignore`, `backend/ffmpeg-practice/{render.js,verify.js,command.md,commands.txt,Knarra_Four_Hour_Minimal_Render_Spike.md}`, `backend/package.json`
- Goal: a fresh clone contains every file the Export spike needs except media.
- Note: the frontend export wiring originally in this task's scope was already committed in `35d97be`.
- Non-goals: changing render behavior, refactoring `server.js`, adding tests or dependencies, committing media.
- Acceptance criteria:
  - `backend/.gitignore` ignores only media and generated outputs in `ffmpeg-practice/` (`*.mp4`, `*.mp3`, `*.png`), not the scripts and notes.
  - `git ls-files` shows no `.mp4`/`.mp3` files.
  - `backend/package.json` `main` points to `src/server.js`.
  - In a fresh clone with no media, `npm install && npm run dev` starts the server; `POST /api/demo-render` returns a clean 500, not an import crash.
  - With media present, Export still downloads the 8-second MP4.
- Required tests: manual fresh-clone check; manual Export check.
- Verification commands: `git clone <repo> /tmp/knarra-check && cd /tmp/knarra-check/backend && npm install && npm run dev`; `curl -X POST http://localhost:3001/api/demo-render -i`.
- Learning checkpoint: explain why a passing local run did not prove the commit was reproducible.
- Completion evidence (2026-11-17, against base `af1ca7b`):
  - `backend/.gitignore` now ignores only media in `ffmpeg-practice/` (`*.mp4 *.mov *.mp3 *.wav *.m4a *.png *.jpg *.jpeg`); the extra extensions beyond the three named are a defensive addition. `render.js`, `verify.js`, `command.md`, `commands.txt`, and `Knarra_Four_Hour_Minimal_Render_Spike.md` become tracked.
  - `backend/package.json` `main` is `src/server.js`.
  - No media tracked or trackable: `git ls-files` and `git ls-files -co --exclude-standard` filtered for `mp4|mp3|mov|wav|m4a` both return nothing.
  - Fresh-clone simulation (files from `git ls-files -co --exclude-standard` copied to an empty directory, `npm ci`, port 3001 confirmed free first): `GET /` → 200; `POST /api/demo-render` → 500 `{"error":"The demo render failed"}`; the clone's log shows FFmpeg exited because the inputs were missing, with no import crash.
  - With media present: `node backend/ffmpeg-practice/verify.js` passed (8 s, 1080x1920); ffprobe shows h264 1080x1920 30/1 + aac, duration 8.000000 (still `yuvj420p`, tracked for M2/M3).
  - Frontend regression checks: `npx tsc -p tsconfig.app.json --noEmit`, `npx tsc -p tsconfig.node.json --noEmit`, `npx eslint .` all pass.
  - Manual: Mustapha clicked Export in the browser and confirmed the MP4 downloaded.

### KNAR-002 — Planning documents

- Status: done
- Milestone: M0
- Depends on: KNAR-000
- Owner/session: lead
- Intended files: `CLAUDE.md`, `docs/engineering/*.md`, `docs/decisions/0001`–`0006` (0007 and these status updates follow in a separate docs commit)
- Goal: commit the approved engineering plan.
- Non-goals: any product source, dependency, or configuration change.
- Acceptance criteria:
  - Only documentation files are added.
  - Frontend type-check and lint still pass.
- Required tests: none (documentation only).
- Verification commands: `git status`; `cd frontend && npx tsc -p tsconfig.app.json --noEmit && npx eslint .`
- Learning checkpoint: explain the 12 invariants and why M1 must be built by one session.
- Completion evidence:
  - Commit `35d97be` (`docs: establish Knarra backend architecture and execution plan`) adds `CLAUDE.md`, `docs/engineering/*.md`, and ADRs 0001–0006.
  - Before commit: `npx tsc -p tsconfig.app.json --noEmit`, `npx tsc -p tsconfig.node.json --noEmit`, and `npx eslint .` in `frontend/` all passed.
  - Deviation: the same commit also included the playbook (`Knarra_Claude_Code_Serious_Development_Playbook.md`) and the KNAR-000 frontend export wiring (`ProjectEditor.tsx`, `EditorToolbar.tsx`, `Editor.module.css`, `vite.config.ts`). Those are KNAR-000 work, not new product changes, and KNAR-001's scope was reduced accordingly.

### KNAR-003 — Add staged frontend integration checkpoints

- Status: done
- Milestone: M0
- Depends on: KNAR-002
- Owner/session: lead
- Intended files: `docs/engineering/{TASKS.md,MASTER_PLAN.md,AGENT_WORKFLOW.md,ARCHITECTURE.md,CURRENT_STATE.md,LEARNING_LOG.md}`, `docs/decisions/0008-staged-frontend-integration.md`, `CLAUDE.md` (Working Rules), `Knarra_Claude_Code_Serious_Development_Playbook.md` (precedence note only)
- Goal: the engineering roadmap and agent workflow describe staged frontend/backend integration. The existing frontend connects to each backend contract at the end of the relevant milestone (KNAR-302, KNAR-402, KNAR-502, KNAR-602), M7 becomes frontend architecture consolidation, and the task-completion workflow is recorded as permanent policy.
- Non-goals:
  - No product source changes.
  - No API implementation.
  - No frontend implementation.
  - No dependency changes.
  - No restructuring of M1.
  - No expansion of every future milestone into detailed implementation tasks.
- Acceptance criteria:
  - The index, headline list, and `MASTER_PLAN.md` contain KNAR-302, KNAR-402, KNAR-502, and KNAR-602 with purpose, exclusions, and unambiguous dependencies.
  - KNAR-701 is described as frontend architecture consolidation, not as the first frontend vertical slice.
  - The nine-step integration sequence is documented in `MASTER_PLAN.md`.
  - `AGENT_WORKFLOW.md` records agent and Mustapha responsibilities, the task completion sequence, and the automated frontend-check policy, using only commands that exist.
  - No planning document still says that frontend integration begins in M7, that the frontend must be created, that the Export spike is the final Export architecture, that Mustapha must hand-edit task evidence or learning logs, or that the agent may commit. Remaining historical wording in accepted ADRs and the playbook body is superseded explicitly (ADR 0008, playbook precedence note).
  - M1 task entries (KNAR-101 to KNAR-106) are unchanged.
  - Only Markdown documentation files change.
- Required tests: none (documentation only).
- Verification commands: `git status --short`; `git diff --stat`; `git diff --name-only` (every path ends in `.md`); `git diff docs/engineering/TASKS.md` (no hunk inside the M1 section); repository search for `vertical slice`, `M7`, `Mustapha to write`, `writes the learning log`, `commit automatically`.
- Learning checkpoint: explain why each backend milestone ends with a frontend integration checkpoint instead of connecting the frontend once in M7, and what M7 is still for.
- Completion evidence (2026-11-17, against base `93a1f3d`):
  - `git status --short`: eight modified Markdown files (`CLAUDE.md`, the playbook, and six files in `docs/engineering/`) and one new file, `docs/decisions/0008-staged-frontend-integration.md`. No path outside Markdown documentation changed, so no source, dependency, or configuration file changed.
  - Index, headline list, and `MASTER_PLAN.md` contain KNAR-302 (depends on KNAR-201, KNAR-301), KNAR-402 (KNAR-401, KNAR-302), KNAR-502 (KNAR-501, KNAR-402), and KNAR-602 (KNAR-601, KNAR-502). KNAR-701 is "Frontend architecture consolidation" and depends on all four; KNAR-801 and KNAR-901 depend on KNAR-701.
  - `MASTER_PLAN.md` has the nine-step Integration Sequence and a checkpoint gate for M3–M6.
  - `AGENT_WORKFLOW.md` has Responsibilities, the Task Completion Sequence, and Automated Frontend Checks, citing only commands from `CLAUDE.md` and reporting frontend tests as unavailable.
  - `git diff -U0 docs/engineering/TASKS.md` has no hunk in KNAR-101 to KNAR-106.
  - Stale-statement search (`vertical slice`, `M7`, `Mustapha to write`, `writes the learning log`, `commit automatically`, `Draft the learning-log`): remaining old wording is only in accepted ADRs 0001, 0006, 0007 (superseded by ADR 0008, not edited) and the playbook body (under its new precedence note).
  - Frontend checks omitted: no frontend file and no contract the frontend consumes changed.
  - Decisions by Mustapha: KNAR-302 uses a temporary request-scoped media upload until KNAR-502; the M7 timing change is recorded in a new ADR rather than by editing accepted ADRs.
  - Deviation from the request: Mustapha removed the "show the final changed files and diff summary" step during review, so the completion sequence has 12 steps and goes from the documentation updates straight to the commit message.

---

## M1: Composition Kernel

All M1 tasks run on branch `feat/composition-kernel`, one commit per task. Code lives in `backend/src/domain/composition/` and must not import Express, `fs`, `child_process`, or database code.

M1 verification command (created by KNAR-101): `cd backend && npm run typecheck && npm test`

### KNAR-101 — Backend TypeScript toolchain

- Status: done
- Milestone: M1
- Depends on: KNAR-001, KNAR-002
- Owner/session: lead
- Intended files: `backend/package.json`, `backend/package-lock.json`, `backend/tsconfig.json`, `backend/vitest.config.ts`, `backend/src/domain/composition/smoke.test.ts`, `CLAUDE.md` (Commands section)
- Goal: the backend can type-check and test TypeScript alongside the existing JavaScript.
- Non-goals: converting `server.js`; any runtime behavior change; schemas.
- Approved dependencies: `typescript`, `tsx`, `vitest`, `zod`.
- Acceptance criteria:
  - `tsconfig.json` enables `strict`, `noUncheckedIndexedAccess`, `allowJs`, ESM (`NodeNext`), `noEmit`.
  - `npm run typecheck` and `npm test` exist and pass with one smoke test.
  - `npm run dev` still serves `POST /api/demo-render` unchanged.
- Required tests: smoke test that imports `zod` and runs under Vitest.
- Verification commands: `cd backend && npm run typecheck && npm test`
- Learning checkpoint: explain what `strict` and `noUncheckedIndexedAccess` catch, and why the kernel needs a runtime schema in addition to TypeScript types.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `8696131`):
  - Installed `zod` 4.6.7 (dependency) and `typescript` 7.0.2, `tsx` 4.23.15, `vitest` 5.1.0 (dev dependencies). No other dependency added.
  - `backend/tsconfig.json` sets `strict`, `noUncheckedIndexedAccess`, `allowJs`, `module`/`moduleResolution` `NodeNext`, and `noEmit`. `checkJs` is off, so existing JavaScript is included but not type-checked.
  - `npm run typecheck` (`tsc --noEmit`): exit 0. `tsc --listFilesOnly` covers `src/server.js`, `ffmpeg-practice/render.js`, `smoke.test.ts`, and `vitest.config.ts`.
  - Negative check: a temporary file assigning `xs[0]` of a `number[]` to `number` failed with `TS2322` (`number | undefined`), proving `noUncheckedIndexedAccess` is active; the file was removed.
  - `npm test` (`vitest run`): 1 file, 2 tests passed (`src/domain/composition/smoke.test.ts` imports `zod`).
  - `npm run dev` unchanged: against the running nodemon instance (confirmed to be this repository's `src/server.js`, restarted after the `package.json` change), `GET /` returned 200 and `POST /api/demo-render` returned 200 `video/mp4`; ffprobe showed H.264 1080x1920 + AAC, duration 8.000000. `server.js` and `ffmpeg-practice/` are unmodified.
  - Frontend checks omitted: no frontend file and no contract the frontend consumes changed.
  - Manual: Mustapha ran the checklist (`npm run typecheck`, `npm test`, Export in the browser) and confirmed it works.
  - Notes carried forward: npm resolved TypeScript 7 while the frontend uses TypeScript 6; `@types/node` is not installed and needs approval in the first task whose TypeScript uses Node APIs; `tsx` is installed but unused until `server.js` is converted; `npm audit` reported findings that were not changed here.

### KNAR-102 — Structural Composition schemas v1

- Status: done
- Milestone: M1
- Depends on: KNAR-101
- Owner/session: lead
- Intended files: `backend/src/domain/composition/{schema.ts,types.ts,presets.ts,index.ts}`, `backend/src/domain/composition/__fixtures__/*.json`, `backend/src/domain/composition/schema.test.ts`
- Goal: strict Zod schemas for `AssetRef`, `ImageClip`, `VideoClip`, `AudioClip`, `VisualTrack`, `AudioTrack`, `Composition` (`schemaVersion: 1`), and `RenderPreset`, with types derived via `z.infer` and the `vertical-1080p30` preset.
- Non-goals: cross-field or cross-entity rules (KNAR-103), operations (KNAR-104), migrations (KNAR-106).
- Acceptance criteria:
  - All times are non-negative integers in milliseconds.
  - Unknown keys are rejected (strict objects).
  - `spike.composition.json` encodes KNAR-000 (3 s image, 5 s video range, 8 s music with 2 s fade-out) and parses.
  - Each invalid fixture fails with an issue at the expected path.
- Required tests: valid fixtures; invalid cases for wrong `kind`, negative and fractional times, missing fields, extra keys, wrong `schemaVersion` type.
- Verification commands: `cd backend && npm run typecheck && npm test -- schema`
- Learning checkpoint: explain the difference between a structurally valid and a semantically valid Composition.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `b2b0faa`):
  - `npm run typecheck`: exit 0. `npm test -- schema`: 42 tests passed. `npm test`: 2 files, 44 tests passed.
  - Times: every time field uses one schema, a non-negative integer of milliseconds; tests reject negative, fractional, numeric-string, `NaN`, `Infinity`, and `null` values.
  - Strictness: every object is a strict object; tests reject unknown keys on the Composition, a track, a visual clip, an audio clip, an `AssetRef`, and a `RenderPreset`.
  - `__fixtures__/spike.composition.json` encodes KNAR-000 (3000 ms image, video range 0–5000 ms, music 0–8000 ms with a 2000 ms fade-out) and parses unchanged. `spike.assets.json` holds the three spike assets with dimensions and durations read from the spike media by ffprobe.
  - Invalid fixtures, each failing at its expected path: `wrong-kind` (`tracks.0.clips.0.kind`), `negative-time` (`tracks.0.clips.0.durationMs`), `fractional-time` (`tracks.0.clips.1.sourceStartMs`), `missing-field` (`tracks.0.clips.1.sourceEndMs`), `extra-key` (`tracks.0.clips.0`, key `filePath`), `schema-version-string` (`schemaVersion`).
  - Types in `types.ts` are all `z.infer` of the schemas; `vertical-1080p30` parses with `renderPresetSchema` and is registered in `RENDER_PRESETS`.
  - Kernel boundary: no kernel file imports Express, `fs`, `child_process`, or any Node module; only `zod` and sibling modules.
  - Frontend checks omitted: the kernel is not yet imported by the server or the frontend.
  - Manual: Mustapha ran the checklist and confirmed it works.
  - Decisions made here: kernel ID format `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$` (reused by KNAR-104); `AssetRef` `durationMs`, `width`, and `height` are nullable, with per-kind requirements left to KNAR-103; `speed` and `volume` are structurally any finite number, with ranges left to KNAR-103; the spike video clip is encoded with `volume: 0` because the spike drops its audio; preset CRF is 20, provisional until M2.

### KNAR-103 — Semantic Composition validation

- Status: done
- Milestone: M1
- Depends on: KNAR-102
- Owner/session: lead
- Intended files: `backend/src/domain/composition/{validate.ts,issues.ts}`, `backend/src/domain/composition/validate.test.ts`
- Goal: `validateComposition(composition, assets)` returns every semantic issue with a stable `code`, a `path`, and an actionable `message`.
- Non-goals: mutation, migrations, FFmpeg concerns.
- Acceptance criteria: covers every rule in `ARCHITECTURE.md` › Composition v1 Model (unique IDs, asset existence, kind match, source range bounds, speed 0.25–4, video duration ±1 ms, image 100 ms–60 s, volume 0–1, no audio overlap, non-empty visual track, fades within clip).
- Required tests: one passing and one failing case per rule; a composition with several problems reports all of them.
- Verification commands: `cd backend && npm test -- validate`
- Learning checkpoint: explain why validation needs the asset catalog and cannot be done by the schema alone.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `a59abde`):
  - `npm run typecheck`: exit 0. `npm test -- validate`: 58 tests passed. `npm test`: 3 files, 102 tests passed.
  - `validateComposition(composition, assets)` returns `Issue[]`, each with a stable `code`, a `path`, and a `message` that states the fix. It is pure; a test confirms the inputs are unchanged.
  - Rule coverage, each with at least one passing and one failing test: unique IDs (`DUPLICATE_ID`, `ASSET_CATALOG_DUPLICATE_ID`), asset existence (`ASSET_NOT_FOUND`), kind match (`ASSET_KIND_MISMATCH`), source range (`SOURCE_RANGE_INVALID`, `SOURCE_RANGE_OUT_OF_BOUNDS`), speed 0.25–4 (`SPEED_OUT_OF_RANGE`), video duration within 1 ms (`DURATION_MISMATCH`), image duration 100 ms–60 s (`IMAGE_DURATION_OUT_OF_RANGE`), volume 0–1 (`VOLUME_OUT_OF_RANGE`), audio overlap (`AUDIO_CLIPS_OVERLAP`), non-empty visual track (`VISUAL_TRACK_EMPTY`), fades within the clip (`FADE_TOO_LONG`).
  - A composition with eleven problems reports all eleven, in document order.
  - Additions beyond the listed rules: `ASSET_METADATA_MISSING` when a referenced video or audio asset has no duration or a referenced image or video asset has no dimensions (needed to check ranges at all); fade-in plus fade-out together may not exceed the clip. `DURATION_MISMATCH` is checked only when the range and speed are themselves valid, to avoid a misleading second issue.
  - Not checked here: whether `presetId` names a known preset (the signature takes no preset list; the render compiler receives the preset in M2).
  - Frontend checks omitted: the kernel is not yet imported by the server or the frontend.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17, which replaced the manual-test and commit steps for that run.

### KNAR-104 — EditOperation v1 schema

- Status: done
- Milestone: M1
- Depends on: KNAR-102
- Owner/session: lead
- Intended files: `backend/src/domain/composition/operations.ts`, `backend/src/domain/composition/operations.test.ts`
- Goal: a discriminated union on `op` for `appendClip`, `insertClip`, `removeClip`, `moveClip`, `trimClip`, `setClipSpeed`, `setImageDuration`, `setClipVolume`, `setBackgroundAudio`.
- Non-goals: applying operations; `splitClip`; effects.
- Acceptance criteria:
  - Unknown `op` values and extra keys are rejected.
  - ID fields accept only the kernel ID format, so path-like or shell-like strings (`../x`, `a;rm`, `$(x)`) are rejected.
- Required tests: one valid case per op; unknown op; extra keys; malicious ID strings.
- Verification commands: `cd backend && npm test -- operations`
- Learning checkpoint: explain how this schema enforces invariant 4 before any LLM exists.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `bf514d5`):
  - `npm run typecheck`: exit 0. `npm test -- operations`: 55 tests passed. `npm test`: 4 files, 157 tests passed.
  - `editOperationSchema` is a discriminated union on `op` with exactly the nine v1 operations; a test asserts the list and that `splitClip` is absent.
  - Every operation has a valid case. Unknown `op` values (`splitClip`, `addTransition`, `runCommand`, empty, wrong case) fail at path `op`.
  - Every operation rejects an extra key (`unrecognized_keys`), and nested clips reject `path`, `src`, and `url`.
  - ID fields reuse the kernel ID schema; `../x`, `a;rm`, `$(x)`, `a/b`, a Windows path, a space, backticks, a pipe, and the empty string are rejected for `clipId`, new clip `id`, and `assetId`.
  - Decisions made here: new video clips carry no `durationMs` (the reducer derives it); `removeClip` targets a clip on either track; `setBackgroundAudio` carries one audio clip or `null` to clear the track; a batch (`editOperationsSchema`) holds 1 to 200 operations.
  - Frontend checks omitted: the kernel is not yet imported by the server or the frontend.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17.

### KNAR-105 — Pure atomic operation reducer

- Status: done
- Milestone: M1
- Depends on: KNAR-103, KNAR-104
- Owner/session: lead
- Intended files: `backend/src/domain/composition/reducer.ts`, `backend/src/domain/composition/reducer.test.ts`
- Goal: `applyOperations(composition, ops, assets)` returns `Result<Composition, Issue[]>`.
- Non-goals: persistence, undo history, frontend integration.
- Acceptance criteria:
  - The input composition is never mutated.
  - All-or-nothing: if any op or the resulting composition is invalid, no result composition is returned.
  - The result is re-validated with `validateComposition`.
  - `setClipSpeed` sets speed and recomputes duration from the source range, so repeating it is idempotent.
- Required tests: each op's effect; frozen-input test; failure midway leaves nothing applied; repeated `setClipSpeed`.
- Verification commands: `cd backend && npm test -- reducer`
- Learning checkpoint: explain why the frontend's current `setSpeed` compounds and how this reducer prevents it.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `3f494bf`):
  - `npm run typecheck`: exit 0. `npm test -- reducer`: 48 tests passed. `npm test`: 5 files, 205 tests passed.
  - `applyOperations(composition, operations, assets)` returns `Result<Composition, Issue[]>`. `operations` is typed `unknown` and parsed with `editOperationsSchema` inside the function, so callers cannot skip structural validation.
  - Never mutates input: every test runs against a deep-frozen composition and asset list (a mutation would throw), one test also freezes the operations, and the result shares no clip objects with the input.
  - All or nothing: a batch that fails at its second operation returns only `CLIP_NOT_FOUND` at `operations.1.clipId` and no composition; a batch whose final state is invalid returns only the validation issues.
  - Re-validated: the final draft is passed to `validateComposition`; a test asserts every successful result validates cleanly, and nine cases show semantic issues from the result (duplicate ID, unknown asset, kind mismatch, range, speed, volume, image duration, fade, empty visual track) rejecting the batch.
  - `setClipSpeed` sets the speed and recomputes `durationMs` from the source range: repeated in one batch, applied to its own output, and set back to 1 all give the expected clip; trim-then-speed equals speed-then-trim.
  - Each operation's effect has a test, including the three insert positions and removal from either track.
  - New issue codes: `CLIP_NOT_FOUND`, `INDEX_OUT_OF_RANGE`, `CLIP_KIND_NOT_SUPPORTED`, and `INVALID_STRUCTURE` for malformed operations, all with paths starting at `operations`.
  - Decisions made here: application stops at the first operation that cannot be applied; only the final state is validated, so a batch may pass through an invalid intermediate state.
  - Frontend checks omitted: the kernel is not yet imported by the server or the frontend.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17.

### KNAR-106 — Schema version and migration boundary

- Status: done
- Milestone: M1
- Depends on: KNAR-102
- Owner/session: lead
- Intended files: `backend/src/domain/composition/{parse.ts,migrations.ts}`, `backend/src/domain/composition/parse.test.ts`
- Goal: `parseComposition(unknown)` reads `schemaVersion`, runs registered migrations up to the current version, then performs the strict parse.
- Non-goals: real v0 data; persistence.
- Acceptance criteria: missing, unknown, and future versions are rejected with actionable messages; the registry is proven with a synthetic test-only v0 → v1 migration.
- Required tests: current-version passthrough; missing version; future version; test-only migration.
- Verification commands: `cd backend && npm test -- parse`
- Learning checkpoint: explain why saved projects need a migration path before the first project is ever persisted.
- Completion evidence (2026-11-17, branch `feat/composition-kernel`, against base `cc0eab0`):
  - `npm run typecheck`: exit 0. `npm test -- parse`: 27 tests passed. `npm test`: 6 files, 232 tests passed.
  - `parseComposition(unknown)` reads `schemaVersion`, runs registered migrations one version at a time up to the current version, then performs the strict parse, and returns `Result<Composition, Issue[]>`.
  - Missing version: `SCHEMA_VERSION_MISSING`. Future version: `SCHEMA_VERSION_TOO_NEW`, with a message to update Knarra. Older version with no migration: `SCHEMA_VERSION_UNSUPPORTED`. Wrong type (`"1"`, `1.5`, `-1`, `null`, `true`, `NaN`, `{}`): `SCHEMA_VERSION_INVALID`. Tests assert the message text of each.
  - Current-version passthrough returns the spike composition unchanged and runs no migration.
  - Registry proven with a synthetic, test-only v0 to v1 migration (separate `visualTrack`/`audioTrack` fields and `preset` renamed): migrated data parses to the spike composition; migrated data still gets the strict parse; a migration that does not advance the version or that throws is reported as `MIGRATION_FAILED` instead of throwing; the migration receives a copy, so the frozen input is untouched.
  - The production registry `COMPOSITION_MIGRATIONS` is empty, asserted by a test, because version 1 is the only version ever stored.
  - Kernel boundary re-checked: kernel modules import only `zod` and sibling modules.
  - Frontend checks omitted: the kernel is not yet imported by the server or the frontend.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17.

---

## M2: Deterministic Render Compiler

Branch `feat/render-compiler`, stacked on `feat/composition-kernel`. Code lives in `backend/src/render/compiler/` and imports only the Composition kernel: no file access and no processes.

### KNAR-201 — Deterministic render compiler

- Status: done
- Milestone: M2
- Depends on: M1 (KNAR-101 to KNAR-106)
- Owner/session: lead
- Intended files: `backend/src/render/compiler/{compile.ts,types.ts,index.ts,compile.test.ts}`, `backend/src/render/compiler/__fixtures__/spike.plan.json`, `backend/src/domain/composition/{schema.ts,presets.ts,issues.ts}` (encoder settings on `RenderPreset`, compiler issue codes), `docs/decisions/0009-video-clip-audio.md`, `docs/engineering/ARCHITECTURE.md`
- Goal: `compileRenderPlan(composition, assets, preset)` returns a `RenderPlan` (resolved inputs, filtergraph, output arguments, expected duration, safe diagnostics) or issues, as a pure function.
- Non-goals: running FFmpeg, probing media, writing files, progress, cancellation (M3); any API route; transitions or extra visual layers.
- Acceptance criteria:
  - The same input always gives an identical plan; inputs are not mutated.
  - Golden tests cover the spike as Composition JSON, paths with spaces, image/video ordering, speed math, muted audio, limited-range color normalization, and validation failures.
  - The plan emits limited-range `yuv420p` explicitly, with explicit CRF, encoder preset, sample rate, and channel count.
  - Paths appear only as their own argument-array elements, never in the filtergraph; paths that FFmpeg could read as an option or a protocol are rejected.
  - An ADR records how a video clip's own audio is handled.
  - The compiler imports nothing outside the kernel.
- Required tests: golden plan for the spike; argument order; path cases; ordering; speed and tempo cases; audio mixing, muting, and silence; color normalization; validation failures.
- Verification commands: `cd backend && npm run typecheck && npm test -- compile`
- Learning checkpoint: explain why the compiler is a pure function that returns arguments instead of running FFmpeg itself, and why paths never enter the filtergraph.
- Completion evidence (2026-11-17, branch `feat/render-compiler`, against base `2cd0f3d`):
  - `npm run typecheck`: exit 0. `npm test -- compile`: 50 tests passed. `npm test`: 7 files, 295 tests passed.
  - Golden: the spike Composition compiles to exactly `__fixtures__/spike.plan.json`, and `buildFfmpegArgs` gives a fixed, fully asserted argument array. Compiling twice gives byte-identical JSON; deep-frozen inputs are not mutated.
  - Paths: a path with spaces, quotes, `$`, backticks, `;`, and `&` is passed as one unmodified array element after `-i`; no path appears in the filtergraph. Empty, relative, option-like (`-i`), `concat:`, `http:`, and NUL-containing paths are rejected with `ASSET_PATH_INVALID`; an unsafe output path throws.
  - Ordering: one input per visual clip in track order; the same asset used twice gets two inputs; a single-clip composition compiles.
  - Speed math: source range becomes `-ss`/`-t`; `setpts` divides by the speed; speeds 0.25, 0.5, 1.5, and 4 give the expected clip lengths; clip audio is retimed with `atempo` stages kept between 0.5 and 2 (for example 0.25 becomes two 0.5 stages).
  - Muted audio: a video clip with volume 0, or whose asset has no audio, uses no `[n:a]` stream; a background clip with volume 0 is skipped and its file is not opened; with nothing audible the plan generates silence.
  - Color: every visual chain contains `in_range=auto:out_range=tv` and ends in `format=yuv420p`; output arguments set `-pix_fmt yuv420p -color_range tv`, plus explicit `-crf`, `-preset`, `-ar`, and `-ac`.
  - Validation failures: an invalid Composition, an empty visual track, a range past the asset's end, and a mismatched preset return issues and no plan.
  - Real-render sanity check, done outside the test suite with the spike media: the spike plan rendered to H.264 1080x1920, `yuv420p`, `color_range=tv`, 30 fps, AAC 48 kHz stereo, duration 8.000000. This is the spike's `yuvj420p`/full-range defect fixed. Automated real-render tests belong to M3.
  - Defect found by that real render and fixed here: with `atempo` followed by `adelay`, `amix` received timestamps running backwards and the mixed audio stream was 0.02 s long. Every audio source now ends with `asetpts=N/SR/TB`; the same render then gave 5.500000 s of audio, silent before the clip and audible during it.
  - ADR 0009 records that a video clip's own audio is mixed, scaled by its volume.
  - Boundary: `backend/src/render/compiler` imports only the kernel; no Node module.
  - Kernel changes made for M2: `RenderPreset` gains `encoderPreset` and `audioChannels` is limited to 1 or 2; issue codes `PRESET_MISMATCH` and `ASSET_PATH_INVALID`.
  - M1 review follow-up, included in this commit: an independent read-only review of the kernel found no high-severity defect and two medium ones, both fixed with tests. (1) A video clip could validate with a 0 ms duration; video clips must now last at least 100 ms (`VIDEO_DURATION_TOO_SHORT`). (2) `parseComposition` threw on very deeply nested, circular, or non-JSON input; it now returns `INVALID_STRUCTURE`, and no longer copies data that needs no migration. Also fixed: times are bounded to 24 hours so arithmetic stays exact, and `applyOperations` re-parses its result structurally, which rejects unknown keys on an unparsed input. Noted, not changed: issue messages can echo untrusted key names, so they must be escaped wherever they are displayed.
  - Frontend checks omitted: nothing the frontend builds from or consumes changed.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17.

---

## M3: FFmpeg Executor and Media Probe

Continues on branch `feat/render-compiler`. Code lives in `backend/src/media/`.

### KNAR-301 — FFmpeg executor and media probe

- Status: done
- Milestone: M3
- Depends on: KNAR-201
- Owner/session: lead
- Intended files: `backend/src/media/{process.ts,probe.ts,progress.ts,executor.ts,index.ts}`, their unit tests, `backend/src/media/render.integration.test.ts`, `backend/src/domain/composition/boundary.test.ts`, `backend/vitest.config.ts`, `backend/vitest.integration.config.ts`, `backend/tsconfig.json`, `backend/package.json`, `backend/package-lock.json`, `backend/src/render/compiler/*` (fixes found by real renders), `CLAUDE.md` (Commands)
- Goal: run a compiled `RenderPlan` with FFmpeg safely, report progress, support cancellation, clean up partial output, and read media properties with ffprobe.
- Non-goals: HTTP routes, job queue, persistence, uploads, thumbnails or proxies; connecting the frontend (KNAR-302).
- Approved dependencies: `@types/node` (development only; added under the overnight discretion grant of 2026-11-17).
- Acceptance criteria:
  - FFmpeg and ffprobe are started with `spawn` and an argument array, never through a shell.
  - ffprobe JSON is parsed and validated into a typed result that includes pixel format, color range, and audio-stream presence.
  - `-progress pipe:1` output is parsed into progress reports.
  - An `AbortSignal` stops the process; a failed or cancelled render leaves no output file.
  - Failures carry the exit code and a bounded tail of stderr.
  - An integration test generates fixtures from FFmpeg test sources, compiles a known Composition, renders it, probes it, and verifies duration, dimensions, streams, codecs, frame rate, pixel format, and range.
- Required tests: unit tests for the process runner, progress parser, and probe parser; integration tests for render, progress, failure, and cancellation.
- Verification commands: `cd backend && npm run typecheck && npm test && npm run test:integration`
- Learning checkpoint: explain why the process must have fully closed before the partial file is deleted, and why golden tests alone could not have found the defects the integration tests found.
- Completion evidence (2026-11-17, branch `feat/render-compiler`, against base `274a7fe`):
  - `npm run typecheck`: exit 0. `npm test`: 11 files, 333 tests passed. `npm run test:integration`: 14 tests passed in about 4 seconds.
  - Process runner: `spawn` with an argument array and `shell: false`. A unit test passes `a b`, `$HOME`, backticks, `x;y`, `&&`, `|`, quotes, `*`, `%PATH%`, and `>out.txt` as arguments and reads them back unchanged. Exit failures carry the exit code and a bounded stderr tail; a missing program, an abort, a timeout, and oversized stdout each reject with their own failure kind.
  - Probe: `parseProbeOutput` returns format, duration in integer milliseconds, video codec/size/pixel format/color range/color space/frame rate, and audio codec/sample rate/channels. Embedded cover art in an audio file is not reported as video. Invalid JSON and unexpected structures raise `ProbeError`; unsafe paths are refused before ffprobe starts.
  - Progress: FFmpeg progress blocks become `{ outTimeMs, ratio, frame, done }`; the ratio never decreases, stays below 1 while running, and is exactly 1 on the end block; `N/A`, negative, and malformed lines are ignored.
  - Integration (fixtures generated from `testsrc`, `testsrc2`, and `sine` into a temporary directory whose name contains spaces): a Composition of a 1 s image and a 2 s video range at 2x over music compiles, renders, and probes as MP4, duration 2000 ms within 50 ms, H.264 270x480 at 30/1 fps, `yuv420p`, `color_range=tv`, `color_space=bt709`, AAC 48 kHz stereo with an audio stream as long as the video. The source video probes as `yuvj420p`/`pc`, so the range conversion is exercised.
  - Audio placement is measured, not assumed: the window containing the video clip's audio is louder than the music-only window; a composition with nothing audible renders silence below -80 dB.
  - Failure: a missing input file rejects with the exit code and stderr, and no output file exists afterwards.
  - Cancellation: a long 1080x1920 render is aborted on its first progress report; the output file existed while FFmpeg ran, the call rejects as a cancellation, and the file is gone afterwards. An already-aborted signal starts no process.
  - Defect found by the integration tests and fixed in the compiler: the output carried no color-range tag at all for some sources, because the encoder writes the flag only when color information is present. The plan now converts to BT.709 (`out_color_matrix=bt709`) and tags range, matrix, primaries, and transfer explicitly. The golden plan fixture was regenerated for this change.
  - Added `boundary.test.ts`, which fails if the kernel or the compiler imports anything outside their allowed modules or uses Node I/O globals.
  - Dependency added under the overnight discretion grant: `@types/node` (development only). `tsconfig.json` now loads Node types; `npm test` excludes integration tests, which run with `npm run test:integration`.
  - Frontend checks omitted: nothing the frontend builds from or consumes changed. `server.js` and the demo render endpoint are untouched.
  - Manual review pending: completed and committed by the agent overnight under Mustapha's delegation of 2026-11-17.
  - Post-review fixes (2026-11-17, commit after `40b6aea`), from an independent review of `11092ad` that confirmed two high-severity defects by experiment: (1) a timeline of more than about 45–60 clips failed on Windows with `ENAMETOOLONG` because the whole filtergraph was on the command line; the executor now writes it to a file passed with `-/filter_complex`, and a synchronous `spawn` failure is now a `ProcessError("start")`. (2) Sound drifted from picture: each clip's length was rounded to whole frames on its own, so errors accumulated (10 ms per 1010 ms clip), and a video stream shorter than its file left the picture short. Picture and sound are now cut on shared whole-frame timeline boundaries, and the last frame is held if a stream runs short. Regression tests: a 150-clip render; 20 clips of 1010 ms followed by a tone that must start at 20.2 s; a 2 s picture in a 3 s file. Also: cleanup after a failed render no longer replaces the original error. `npm run test:all`: 442 unit and 73 integration tests pass.

### KNAR-302 — Project-driven synchronous Export integration

- Status: done
- Milestone: M3 (frontend integration checkpoint)
- Depends on: KNAR-201, KNAR-301
- Owner/session: lead
- Intended files: `backend/src/api/{exports.ts,exports.test.ts,exports.integration.test.ts}`, `backend/src/server.js` (mount the router), `backend/package.json` (dev script, type definitions), `frontend/src/features/editor/{composition.ts,composition.test.ts,exportProject.ts,ProjectEditor.tsx}`, `frontend/package.json` (test runner), `frontend/vite.config.ts` (comment), `CLAUDE.md` (Commands)
- Goal: the existing Export control renders the project that is on the timeline, replacing the hard-coded render spike with the first project-driven render.
- Non-goals: persistence, background jobs, progress streaming, cancellation controls in the UI, LLM planning, full migration of every editor mutation, any redesign of the editor UI.
- Approved dependencies: `@types/express` (backend, development only) and `vitest` (frontend, development only), both added under the overnight discretion grant of 2026-11-17. No upload library: files are streamed with Node and Express alone.
- Acceptance criteria:
  - A `toComposition` adapter maps the existing editor state to a Composition.
  - The Export control sends that Composition to the backend, which validates it structurally and semantically, compiles it, renders it synchronously, and returns the MP4, which the browser downloads.
  - Media reaches the backend only for the length of one export, under server-generated names; uploaded filenames are never used as paths or FFmpeg arguments; the media is deleted when the render ends, fails, or is abandoned.
  - Asset metadata is read from the files on the server, not taken from the client.
  - An invalid project is rejected with an actionable message and never reaches FFmpeg.
  - The approved UI is unchanged apart from the behavior of Export.
- Required tests: adapter unit tests; API integration tests over real HTTP with real FFmpeg; frontend type-check, lint, tests, and build; Mustapha's manual browser test.
- Verification commands: `cd backend && npm run typecheck && npm run test:all`; `cd frontend && npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.node.json --noEmit && npm run lint && npm test && npm run build`
- Learning checkpoint: explain why the server probes the uploaded files instead of trusting the browser's metadata, and why the browser never sends a filename.
- Completion evidence (2026-11-17, branch `feat/render-compiler`, against base `572f6df`). Status is `review`, not `done`: every automated check passes, but the manual browser test has not been performed by anyone.
  - Backend: `npm run typecheck` exit 0; `npm test` 12 files, 347 tests passed; `npm run test:integration` 2 files, 40 tests passed.
  - Frontend: `npx tsc -p tsconfig.app.json --noEmit` and `-p tsconfig.node.json` exit 0; `npm run lint` 0 problems; `npm test` 20 tests passed; `npm run build` succeeded.
  - Adapter (`toComposition`, 15 tests): Video and Images lanes merge into one sequence ordered by timeline start; a video clip's duration is recomputed from its range and speed; a changed clip value wins over the asset slider value; clips whose asset is missing or of the wrong kind are skipped and listed; the output contains no URLs, filenames, or canvas state; the project is not mutated.
  - API over real HTTP with real FFmpeg (26 tests): upload three generated files, send a Composition, receive an MP4 that probes as H.264 270x480, `yuv420p`, `tv`, 30 fps, AAC 48 kHz stereo, 2000 ms; the export directory is gone afterwards.
  - Untrusted input: stored names match `asset-<uuid>` only; asset IDs such as `..%2F..%2Fetc`, `a.b`, and `-x` are rejected with nothing written; unknown or malformed export IDs answer 404; a file over the limit answers 413 and is removed; a non-media file answers 422; a client that uploads audio into an image slot gets `ASSET_KIND_MISMATCH`, proving the kind comes from the file.
  - Validation: speed 100 answers 422 with `SPEED_OUT_OF_RANGE` at `tracks.0.clips.1.speed`, with no server path in the body; a future schema version, an unknown key, an unknown preset, and a missing body all answer 422; a clip whose media was not uploaded gives `ASSET_NOT_FOUND`.
  - Browser-measured durations: a range ending 40 ms past the file renders; one ending 1000 ms past it is rejected with `SOURCE_RANGE_OUT_OF_BOUNDS`.
  - One render at a time: a second render answers 409 while the first runs; when the first client disconnects, FFmpeg stops and its directory is deleted; the second export then renders.
  - Real server check performed by the agent with `curl` (not a browser): started `src/server.js` through `tsx`, uploaded the spike media, posted `spike.composition.json`, and received a 1080x1920 `yuv420p`/`tv` MP4 of 8.000000 s in about 5 s; `POST /api/demo-render` still answered 200; no export directory remained.
  - Deviations from the headline: media is sent as one upload request per file before the render request, not inside a single request, so no multipart library was needed; `/api/demo-render` and `ffmpeg-practice/render.js` are left in place, unused by the frontend, until Mustapha confirms the new Export.
  - `npm run dev` now runs the server through `tsx`. A dev server that was already running must be restarted once.
  - Not done, by design: no persistence, jobs, progress UI, or cancel button; open CORS is unchanged (M6).
  - Manual browser test (2026-12-09): performed by Mustapha, who reported that it passes. Checklist used: (1) restart `npm run dev` in `backend/` and start the frontend; (2) import an image, a video, and an audio file; (3) add each to the timeline; (4) click Export and confirm an MP4 named after the project downloads and plays in the timeline order with the music; (5) drag a clip to reorder, export again, and confirm the order changed; (6) with an empty timeline, click Export and confirm the toast asks for a clip; (7) stop the backend, click Export, and confirm the failure toast.
  - Status changed to `done` on 2026-12-09 after Mustapha's confirmation, at commit `6460e2e`, which includes the post-review render fixes. Backend checks rerun on 2026-12-09: `npm run typecheck` exit 0; `npm test` 15 files, 442 tests passed; `npm run test:integration` 3 files, 73 tests passed.
  - Follow-up, not in this task: `/api/demo-render` and `ffmpeg-practice/render.js` are still in place and unused by the frontend; removing them needs its own approved task.


### KNAR-303 — Remove the demo render endpoint

- Status: done
- Milestone: M3 (cleanup)
- Depends on: KNAR-302
- Owner/session: lead
- Intended files: `backend/src/server.js`, `backend/src/server.test.ts` (new), `docs/engineering/{TASKS.md,CURRENT_STATE.md,LEARNING_LOG.md}`
- Goal: the server no longer exposes the unused spike render or loads the spike code. Since KNAR-302 the editor's Export uses the project-driven pipeline, and `/api/demo-render` was a CPU-heavy route that any web page could trigger (open CORS, Known Defect 5).
- Non-goals: removing or changing anything in `backend/ffmpeg-practice/` (the scripts stay as the standalone, reproducible spike from KNAR-001 and the example in ADR 0002; the media must never be modified); CORS and the listen address (M6, KNAR-601); any frontend change.
- Approved by Mustapha on 2026-12-09.
- Acceptance criteria:
  - `POST /api/demo-render` answers 404 with a JSON body.
  - `server.js` imports nothing from `ffmpeg-practice`.
  - The spike still works on its own.
  - The backend type-check and all tests pass.
- Required tests: a static test of `server.js` (it starts listening when imported, so it cannot be loaded in a test); a smoke test against a running server.
- Verification commands: `cd backend && npm run typecheck && npm run test:all`; with the server running, `curl -i -X POST http://localhost:3001/api/demo-render`.
- Learning checkpoint: explain why an unused route is still a risk, and why the test reads the server's source instead of importing it.
- Completion evidence (2026-12-09, branch `feat/media-ingestion`, against base `2a152fe`):
  - `server.js`: the `/api/demo-render` route, its `rendering` flag, and the `renderMinimalDemo` import are removed; a final `app.use(jsonNotFound)` (the existing handler from `api/errors.ts`) answers every unmatched request with 404 and `{"error":"Not found."}` instead of Express's HTML page.
  - `server.test.ts` (3 tests): `server.js` imports nothing from `ffmpeg-practice`; it no longer defines the demo route or names `renderMinimalDemo`; `jsonNotFound` is mounted after every route and before `listen`. Run against the previous `server.js`, all three fail; against the new one, all three pass.
  - `npm run typecheck`: exit 0. `npm test`: 16 files, 445 tests passed. `npm run test:integration`: 3 files, 73 tests passed.
  - Smoke test by the agent against a running server connected to the real database: `POST` and `GET /api/demo-render` and `GET /nope` answer 404 with a JSON body; `GET /` and `GET /api/projects` answer 200.
  - Spike standalone: `import("./ffmpeg-practice/render.js")` loads and exports `renderMinimalDemo` without rendering. The agent did not run `verify.js`, because it rewrites `ffmpeg-practice/knarra-demo.mp4`; that file's timestamp was unchanged.
  - Frontend checks omitted: no frontend file changed, and the frontend no longer called this route (since KNAR-302).
  - Manual test (2026-12-09): Mustapha ran the checklist (start the dev server; `curl -i -X POST http://localhost:3001/api/demo-render` answers 404 with JSON; Export from the editor still downloads a playable MP4; optionally `node verify.js` in `ffmpeg-practice/`) and reported that it passes.
  - Still open: open CORS and the all-interface bind (Known Defect 5) remain until KNAR-601; `/api/exports` is still a CPU-heavy route any page can call.

---

## M4: Project Persistence and Versions

Branch `feat/project-persistence`, stacked on `feat/render-compiler`. Code lives in `backend/src/persistence/`, `backend/src/projects/`, and `backend/src/api/projects.ts`.

### KNAR-401 — Project persistence and versions

- Status: done
- Milestone: M4
- Depends on: M1
- Owner/session: lead
- Intended files: `backend/src/persistence/{db.ts,migrate.ts,cli.ts,projectRepository.ts,persistence.test.ts}`, `backend/src/persistence/migrations/0001_initial.sql`, `backend/src/persistence/testing/pglite.ts`, `backend/src/projects/service.ts`, `backend/src/api/{projects.ts,projects.test.ts,errors.ts,exports.ts}`, `backend/src/server.js`, `backend/package.json`, `backend/package-lock.json`, `backend/.env.example`, `docs/decisions/0010-project-persistence-model.md`, `docs/engineering/ARCHITECTURE.md`, `CLAUDE.md` (Commands)
- Goal: projects are stored in PostgreSQL and can be created, saved, reopened, versioned, and protected from a stale update.
- Non-goals: uploads or media storage (M5); render-job behavior (M6; only its table is created); authentication or per-user ownership; connecting the frontend (KNAR-402).
- Approved dependencies: `pg` (runtime), `@types/pg` and `@electric-sql/pglite` (development only), and `dotenv` moved to a runtime dependency; added under the overnight discretion grant of 2026-11-17.
- Acceptance criteria:
  - Migrations create tables for projects, assets, immutable project versions, and render jobs, and are applied in order, once, each in a transaction.
  - Repository and service boundaries: SQL only in the repository; validation only in the service; routes contain neither.
  - Save and reopen APIs exist.
  - A save names the numeric revision it was based on; a save based on an older revision is refused and writes nothing.
  - Versions are created explicitly and cannot be changed afterwards.
  - Canvas and other editor state is stored separately from the Composition.
  - Gate: a project can be saved, reopened, modified, versioned, and protected from a stale update.
- Required tests: migration tests; repository tests including the stale-write test and concurrent saves; API tests for the gate, validation, and error responses.
- Verification commands: `cd backend && npm run typecheck && npm run test:all`
- Learning checkpoint: explain how the revision number prevents one editor from silently overwriting another, and why a version must be valid when a working save need not be.
- Completion evidence (2026-11-17, branch `feat/project-persistence`, against base `11092ad`). Status is `review`, not `done`: all automated tests pass on an embedded PostgreSQL, but the connection to a real PostgreSQL server has not been exercised, because the local server requires a password the agent did not have and did not look for.
  - `npm run typecheck`: exit 0. `npm test`: 14 files, 418 tests passed. `npm run test:integration`: 2 files, 40 tests passed.
  - Migrations (5 tests): `0001_initial.sql` creates `projects`, `assets`, `project_versions`, `render_jobs`; a second run applies nothing; only new migrations run, in name order; a failing migration is rolled back completely and not recorded; a database with an unknown migration is refused.
  - Repository (28 tests): create, read, list, delete with cascade; save stores composition, editor state, title, and ordered assets and bumps the revision; awkward text (quotes, `DROP TABLE`, backslashes, non-Latin text) round-trips as data.
  - Stale-write protection: a save based on revision 1 after another save is refused with `currentRevision: 2` and changes nothing, including the asset list; of two concurrent saves from the same revision exactly one is saved.
  - Versions: numbered 1, 2, ... per project; unchanged after later saves; a direct SQL `UPDATE` of a version fails with "project versions are immutable"; a snapshot of an outdated revision is refused; five concurrent snapshots get numbers 1 to 5.
  - Constraints: a path-like project ID, an empty title, an unknown asset kind, a negative duration, an asset or render job with a missing parent, and an unknown job status are rejected by the database itself.
  - API gate (37 tests, real HTTP): one test walks create, save, reopen (equal to what was saved), version, modify, version unchanged, stale save refused with 409 and nothing written, and list.
  - Validation: a working save accepts an empty timeline and a not-yet-renderable composition; it rejects a structurally invalid composition, a future schema version, another project's composition, an asset with a path, an asset claiming `verified`, duplicate asset IDs, non-object editor state, and unknown fields, each with 422 and no write. A version of a project with an empty timeline is refused with `VISUAL_TRACK_EMPTY`.
  - Error responses: malformed JSON answers 400 as JSON with no stack trace; an oversized body answers 413 as JSON; unknown routes answer 404 as JSON; without a database every route answers 503 naming `DATABASE_URL`.
  - Server smoke test by the agent: started without `DATABASE_URL`; the log says project storage is disabled, `GET /` 200, `GET /api/projects` 503, `POST /api/exports` 201.
  - Fix to KNAR-302 found here: the export and project routers are now mounted before the general body parser, whose 100 kB limit would otherwise have rejected a larger Composition before the router's own 2 MB limit applied; both routers now answer unknown routes and parser errors as JSON.
  - Dependencies added under the overnight discretion grant: `pg` (runtime), `dotenv` (moved to runtime), `@types/pg` and `@electric-sql/pglite` (development). ADR 0010 records the persistence model and the choice to test on PGlite.
  - Not verified: the `pg` pool adapter, and true multi-connection concurrency, against a PostgreSQL server. To verify: create an empty scratch database, set `TEST_DATABASE_URL`, and run `npm test -- persistence`; the same suite then runs on both engines.
  - Not done, by design: no authentication or ownership; `assets` rows are client-reported and unverified until M5; `render_jobs` has no behavior until M6.
  - Frontend checks omitted: no frontend file changed and the frontend does not call these routes yet (KNAR-402).
  - Manual steps for Mustapha: (1) create a database, for example `createdb -U postgres knarra`; (2) copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`; (3) `npm run migrate` and confirm it reports `0001_initial.sql`; (4) set `TEST_DATABASE_URL` to an empty scratch database and run `npm test -- persistence`.
  - Manual verification (2026-12-09): Mustapha created the `knarra` database, set `DATABASE_URL` and `TEST_DATABASE_URL` in `backend/.env`, and ran `npm run migrate`, which reported `Applied: 0001_initial.sql, 0002_asset_ingestion.sql`. He reported that it passes.
  - Real-server test run (2026-12-09, by the agent, with `TEST_DATABASE_URL` exported from `backend/.env`; the tests do not read `.env` themselves, so a plain `npm test -- persistence` runs only the embedded engine): the first run had 66 of 67 tests passing. "Rolls a failed migration back completely" failed on the server because tables `a` and `b` from the previous test were still there. The rollback itself worked (`half_done` was gone). The shared `RESET` dropped only the schema's own tables, and the embedded engine hid this by starting every test with a fresh database.
  - Fix (test only, `backend/src/persistence/persistence.test.ts`): `RESET` also drops the scratch tables `a`, `b`, `half_done`, and `future`; each migration test now closes its own `pg` pool (`afterEach`), where before only the last pool was closed. Result: 67 tests passed (34 embedded, 33 on the PostgreSQL server); `npm run typecheck` exit 0; `npm run test:all` 442 unit and 73 integration tests passed.

### KNAR-402 — Project save and reopen integration

- Status: done
- Milestone: M4 (frontend integration checkpoint)
- Depends on: KNAR-401, KNAR-302
- Owner/session: lead
- Branch: `feat/project-save-reopen`, stacked on `feat/media-ingestion`.
- Intended files: `backend/src/persistence/{projectRepository.ts,persistence.test.ts}`, `backend/src/projects/service.ts`, `backend/src/api/projects.test.ts`; `frontend/src/App.tsx`, `frontend/src/features/projects/{api.ts,api.test.ts}` (new), `frontend/src/features/editor/{persistence.ts,persistence.test.ts,ProjectEditor.tsx,OpenProject.tsx,useAutosave.ts,types.ts,CanvasNode.tsx,StudioPanel.tsx,Editor.module.css}`, `frontend/src/features/workspace/{WorkspacePage.tsx,data.ts}`
- Goal: the Dashboard and Editor stop relying on in-memory project data. Projects are created, listed, renamed, and deleted on the backend; the editor saves the current project and its Composition and reopens a saved project.
- Non-goals: uploading media or reconnecting media after reopening (KNAR-502); render jobs (KNAR-602); a control for creating versions (versions appear with KNAR-602, where render jobs bind to them); duplicate and archive on the backend; per-project aspect ratio (only the `vertical-1080p30` preset exists); routing every editor mutation through `EditOperation`s (M7).
- Decisions by Mustapha (2026-12-09): reopened media appear as offline placeholders, without relinking; the project list API is extended with asset count and timeline duration; Rename and Trash use the backend, Trash deletes only after the Undo toast expires, and Duplicate and Archive say they are not available yet; no version control in the UI.
- Acceptance criteria:
  - Creating a project on the Dashboard creates a backend record and opens it in the editor; the Dashboard lists backend projects (no seeded projects), with real title, dates, asset count, and duration.
  - The editor autosaves the Composition (from `toComposition`) and the editor state (canvas, folders, segments, timeline, commands) shortly after each change, including undo and redo; the save indicator shows the real result.
  - Every save names the revision it was based on. A 409 stops autosave and tells the user to reload; nothing is overwritten silently.
  - Opening a saved project, including by reloading `#/projects/<id>`, restores the canvas, folders, timeline, segments, and title. Media whose browser URL no longer exists is shown as missing, and Export names the missing media instead of failing obscurely.
  - The saved editor state contains no `blob:` or `data:` URLs; untrusted saved state is checked structurally when it is read back, and invalid entries are dropped.
  - Rename and Trash change the backend; Undo after Trash keeps the project.
  - Without a database, the Dashboard and editor show the backend's explanation instead of failing silently.
- Required tests: repository and API tests for the list fields (embedded and real PostgreSQL); frontend unit tests for the API client and the save/reopen mapping; frontend type-check, lint, tests, and build; backend type-check and all tests; Mustapha's manual browser test.
- Verification commands: `cd backend && npm run typecheck && npm run test:all`; `cd frontend && npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.node.json --noEmit && npm run lint && npm test && npm run build`
- Learning checkpoint: explain why the editor state is saved separately from the Composition, and what the revision number protects when two tabs edit one project.
- Completion evidence (2026-12-10, branch `feat/project-save-reopen`, against base `f992baa`):
  - Backend: `GET /api/projects` items also carry `assetCount` (asset rows of the project) and `durationMs` (sum of the visual track's clip durations, read in SQL with a lax JSON path that skips non-numbers, so the list never loads whole compositions). New type `ProjectListItem`; `ProjectSummary` and the other routes are unchanged. Two new repository tests (spike Composition lists 8000 ms and the asset count; an empty timeline lists 0; non-number durations and a composition without tracks are skipped) pass on the embedded engine and on the PostgreSQL server; the API gate test checks the new fields.
  - Frontend, new modules: `features/projects/api.ts` (list, create, open, save, rename, delete; safe error messages; 409 reported as stale with `currentRevision`); `editor/persistence.ts` (`toSaveRequest`, `toEditorState`, `fromSavedProject`, `referenceCounters`, `missingTimelineMedia`); `editor/useAutosave.ts` (1.2 s debounce, one save at a time, stops for good on 409, saves pending work when the editor closes, warns before the tab closes with unsaved changes); `editor/OpenProject.tsx` (loads the project before mounting the editor; loading and error states).
  - Frontend, changed: `App.tsx` routes by `#/projects/<id>` (reload reopens); the Dashboard lists backend projects (seeded projects removed), creates on the backend, renames through a save based on the revision just read, deletes on Trash after the 6 s Undo window (or at once when the page closes), and says Duplicate and Archive are not built yet; the editor's save label shows real save results; missing media shows "Missing" on the canvas, a message in the preview, and a named list on Export. `AssetStatus` gains `missing`.
  - Tests: frontend 45 (20 existing, 14 save/reopen mapping, 11 API client and Dashboard cards): no `blob:`/`data:` URL is saved or restored; bundled media survives; a reopened project saves the same Composition and is unchanged by a second save and reopen; malformed entries and everything referring to them are dropped; an unknown editor-state version opens empty; reference numbering continues after reopening; uploaded (verified) assets are not sent back on rename.
  - Checks: backend `npm run typecheck` exit 0, `npm run test:all` 447 unit and 73 integration tests passed; persistence and project tests with `TEST_DATABASE_URL`: 108 passed. Frontend: both `tsc` projects exit 0, `npm run lint` 0 problems, `npm test` 45 passed, `npm run build` succeeded.
  - Smoke test by the agent through the Vite dev proxy against the real database: create, save, a repeated save from the old revision refused with 409 and `currentRevision: 2`, the list showing `assetCount: 1, durationMs: 2500`, delete 204.
  - Manual browser test (2026-12-10): Mustapha ran the 12-step checklist (create and open; import and autosave; reload restores title, canvas, timeline and shows media as missing; Export names missing media; undo and redo save; a second tab's change makes the first tab stop with "Not saved"; Dashboard card figures; rename; Duplicate and Archive messages; Trash with Undo and real deletion; backend stopped) and reported that it passes.
  - Remaining risks: the autosave hook has no unit test (a React test renderer would be a new dependency; the manual test covers it); closing the tab within 6 s of Trash leaves the project; re-imported media becomes a new asset rather than reconnecting (KNAR-502); videos are saved with `hasAudio: true` because the browser cannot tell; the create dialog's aspect ratio and the workspace autosave setting are not stored.

---

## M5: Asset Ingestion and Proxies

Branch `feat/media-ingestion`, stacked on `feat/project-persistence`.

### KNAR-501 — Asset ingestion and proxies

- Status: done
- Milestone: M5
- Depends on: KNAR-301, KNAR-401
- Owner/session: lead
- Intended files: `backend/src/storage/{localStorage.ts,localStorage.test.ts}`, `backend/src/media/derive.ts`, `backend/src/persistence/{assetRepository.ts,projectRepository.ts,persistence.test.ts}`, `backend/src/persistence/migrations/0002_asset_ingestion.sql`, `backend/src/assets/service.ts`, `backend/src/api/{assets.ts,assets.integration.test.ts,projects.ts}`, `backend/src/server.js`, `backend/.gitignore`
- Goal: uploads become immutable originals with server-read metadata, plus thumbnails and editing proxies, under a storage layout built only from IDs.
- Non-goals: connecting the frontend (KNAR-502); using stored originals for Export (KNAR-602); cloud storage; analysis (M9).
- Acceptance criteria:
  - A local-filesystem storage adapter builds every path from IDs and fixed names and proves it stays under the root.
  - Uploads are streamed to disk, size-limited, hashed, and stored read-only; a failed upload leaves no file and no record.
  - Metadata is read from the stored file with ffprobe and persisted; the uploaded filename is display text only.
  - Thumbnails (images, video) and proxies (video) are generated as derived artifacts with tracked state (`pending`, `ready`, `failed`).
  - Gate: originals remain unchanged; regenerated proxies do not create duplicate asset records; filenames cannot escape the storage root.
- Required tests: storage path-escape and failure tests; API tests over real HTTP with real FFmpeg for upload, classification, rejection, derivatives, regeneration idempotency, checksum, deletion.
- Verification commands: `cd backend && npm run typecheck && npm run test:all`
- Learning checkpoint: explain why the file is stored and probed before any database row exists, and why there is no route that serves an original.
- Completion evidence (2026-11-17, branch `feat/media-ingestion`, against base `9498d18`). Status is `review`: all automated tests pass on an embedded PostgreSQL with real FFmpeg; like KNAR-401, it has not been run against a real PostgreSQL server or used from a browser.
  - `npm run typecheck`: exit 0. `npm test`: 15 files, 441 tests passed. `npm run test:integration`: 3 files, 70 tests passed.
  - Storage (23 tests): paths are built from IDs and fixed names only; IDs such as `..`, `../x`, `a\\b`, `C:\\x`, `/etc`, `.hidden`, and NUL-containing strings are refused by every operation; originals are stored read-only with size and SHA-256, never overwritten; too-large, empty, and broken uploads leave nothing behind; read-only originals can still be removed on Windows.
  - Upload API (30 tests, real HTTP, real FFmpeg, embedded PostgreSQL): a 1920x1080 video with audio is recorded with duration 3000 ms, size, and hash read by the server; PNG and MP3 are classified from content; an audio file named `.mp4` is still audio; text, a shell script, an empty body, and an oversized file are rejected (415, 415, 400, 413) with no file and no record left.
  - Gate, filenames: names such as `../../../../escape.png`, `C:\\Windows\\escape.png`, `/etc/passwd`, `$(rm -rf ~).png`, and one with a NUL byte are stored only as display text; no file outside the storage root is created; path-like project and asset IDs answer 404; there is no route that serves an original.
  - Derivatives: a video gets a JPEG thumbnail no larger than 480 px and an H.264/AAC 960x540 proxy of the right length.
  - Gate, idempotency and originals: after regenerating three times (two concurrently) there is still one asset row, two derivative rows, and two derived files; the original's SHA-256 still equals the uploaded bytes and the stored hash.
  - Failure: when derived storage is unusable the asset survives and failure records contain no path or stderr.
  - Deletion: deleting an asset, or its whole project, removes the original and derived files.
  - Interaction with KNAR-401 found and fixed here: a project save replaced the whole asset list, which would have deleted uploaded assets and their derivatives. Saves now replace only browser-reported rows and cannot overwrite a verified asset's metadata (tested).
  - Fix found here: `backend/.gitignore` ignores `/storage/` anchored, so it does not hide `src/storage/`.
  - No new dependencies.
  - Frontend checks omitted: no frontend file changed (KNAR-502 connects the editor).
  - Manual steps for Mustapha: with `DATABASE_URL` set, upload a file with `curl -X POST -H "X-File-Name: test.mp4" --data-binary @some.mp4 http://localhost:3001/api/projects/<id>/assets`, then fetch `/assets/<assetId>/thumbnail` and `/proxy`, and confirm `backend/storage/` holds the original, thumbnail, and proxy.
  - Manual verification (2026-12-09, performed by the agent at Mustapha's request, with the dev server connected to the real PostgreSQL database): created a project, uploaded `ffmpeg-practice/vid.mp4` (read only) with the header `X-File-Name: ../../evil name.mp4`. Response: `kind: video`, 1280x720, audio, `durationMs: 229005`, and a SHA-256 equal to the source file's. The name appeared only as display text; files were stored as `storage/originals/<assetId>/original`, `storage/derived/<assetId>/thumbnail.jpg`, and `storage/derived/<assetId>/proxy.mp4`; no file named after the upload existed. Both derivatives went from `pending` to `ready`; the thumbnail probes as 480x270 MJPEG and the proxy as H.264 960x540 with AAC, 229.0 s. The stored original's SHA-256 still equals the source. `/original` answers 404. Deleting the project answered 204 and left `storage/` empty. Mustapha approved marking the task done.

---

## M3–M9: Headline Tasks

Expand each into full task entries (and split as needed) at the start of its milestone.

Frontend integration checkpoints (KNAR-302, KNAR-402, KNAR-502, KNAR-602) connect the existing React frontend to the backend contract its milestone has just stabilized. Each is tested in the browser before the next milestone starts. They do not redesign the approved UI (ADR 0008).

- **KNAR-402 (M4, frontend checkpoint) — Project save and reopen integration.** Depends on KNAR-401 and KNAR-302. The Dashboard and Editor first stop relying entirely on in-memory project data:
  - Dashboard project creation creates backend project records.
  - The current project and its Composition are saved.
  - A saved project reopens in the existing editor.
  - Revision and version behavior follows M4 (numeric-revision stale-write protection, explicit immutable versions).
  - Out of scope: uploaded media (KNAR-502), render jobs (KNAR-602).
- **KNAR-502 (M5, frontend checkpoint) — Asset ingestion and proxy integration.** Depends on KNAR-501 and KNAR-402:
  - The existing media-import interface uploads to the backend.
  - The editor stores and uses backend asset identifiers.
  - The editor displays persisted metadata, thumbnails, and editing proxies.
  - Originals are preserved and used for final rendering; the temporary Export upload from KNAR-302 is removed.
  - Out of scope: redesigning the media-import UI.
- **KNAR-601 (M6):** in-process job queue, state machine, SSE progress, cancel/retry, authorized download, restricted CORS.
- **KNAR-602 (M6, frontend checkpoint) — Asynchronous Export experience.** Depends on KNAR-601 and KNAR-502:
  - Export creates a render job bound to an immutable project version instead of holding a synchronous request.
  - The UI displays real render progress.
  - The UI supports cancellation and retry, and downloads completed exports.
  - The UI represents the queued, rendering, completed, failed, and cancelled states.
- **KNAR-701 (M7) — Frontend architecture consolidation.** Depends on KNAR-302, KNAR-402, KNAR-502, and KNAR-602. Consolidates and hardens the staged integrations; it does not begin frontend development:
  - Route editor mutations through validated `EditOperation`s.
  - Remove duplicated or obsolete prototype domain logic.
  - Reconcile frontend types with the committed backend contracts (including the `Editor*` renames).
  - Complete end-to-end browser acceptance coverage.
  - Harden error, loading, stale-revision, and recovery states.
  - Preserve the approved UI unless integration requires a justified change.
- **KNAR-801 (M8):** `EditPlanner` interface, provider structured output, 20+ fixed evaluation prompts, adversarial output tests.
- **KNAR-901 (M9):** `media-intelligence/` package (`knarra_mi`): `pyproject.toml`, contract envelope models, `dispatch`, CLI `run --request --result`, exit codes, a trivial `probe` analysis kind, golden contract fixtures, Python tests.
- **KNAR-902 (M9):** `backend/src/domain/analysis` Zod schemas; `AnalysisRunner` + `ProcessAnalysisRunner` (`spawn`, working directory, `AbortSignal`, timeout, cleanup); Node tests against the shared golden fixtures, plus malformed/wrong-version/mismatched-ID rejection.
- **KNAR-903 (M9):** analysis-record migration and repository keyed by asset, kind, schema version, analyzer version, and input fingerprint; only validated results persist.
- **KNAR-904 (M9):** shot/scene detection analyzer and `StyleProfileV0`; source-media checksum test; StyleProfile shown in the UI as analysis only.
- **KNAR-1001 (M10):** beat/tempo, transcription, motion/color, visual embeddings, similarity/ranking. Split into one task per analyzer when M10 starts.
