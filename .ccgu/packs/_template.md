# Pack f07 · settings screens

Risk: normal

## Context

- Read first: `.ccgu/plan/frontend.md` (section "Settings"), `.ccgu/memory/sdk/motionfoundry.md`
- Contracts (frozen): `src/types/settings.ts`, `src/api/schema.ts`
- Patterns: `src/components/Form.tsx` (forms), `src/api/client.ts` (data access)
- Decisions: settings save on blur, not on a Save button; validation errors show under the field

## Unit f07.1 · profile form

Worker: worker-build
Owns: `src/settings/Profile.tsx`, `src/settings/Profile.test.tsx`
Depends on: f01.1, b02.1
Do: Build the profile form (name, email, avatar) on the form pattern. Save on blur. Tests first.
Done when: `pnpm test src/settings/Profile.test.tsx` passes

## Unit f07.2 · notification toggles

Worker: worker-build
Owns: `src/settings/Notifications.tsx`, `src/settings/Notifications.test.tsx`
Depends on: b02.1
Do: Build the three notification toggles. Each saves on change through `api.settings.update`.
Done when: `pnpm test src/settings/Notifications.test.tsx` passes

## Unit f07.3 · settings copy

Worker: worker-small
Owns: `src/settings/copy.ts`
Depends on: none
Do: Write the user-facing strings for the settings screens into `copy.ts`, one export per screen. Do not edit the screens.
Done when: `pnpm lint src/settings` passes

---

Rules: 2 to 5 units per pack, one agent each. Every unit has the five lines above; a unit that builds a contract adds `Contract: yes`. A file is owned once in the whole run. "Do" is 1 to 3 sentences; more means split. "Done when" is a command. "Risk: high" for auth, payments, data migrations or a public API. Ids keep the `b`/`f` prefix: pack `f07`, unit `f07.1`, finding `f07-A1`.
