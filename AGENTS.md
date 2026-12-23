# TTRTracker (TT Tracker mobile app)

React Native + Expo app for German table tennis players: follow your own TTR rating, your
teams, clubs, leagues and live matches, with widgets and notifications. Data comes from the
`kiranfin/tt-tracker-backend` API. Direct myTischtennis calls exist **only** in
`src/api/myttDirect.ts` (login data) and `src/api/relay.ts` (device relay: requests the
backend describes, fetched by the phone and uploaded; the app builds no URLs and parses no
data). Never add other direct myTischtennis calls.

## Stack and commands

- Stack: Expo SDK 54, React Native 0.81 (new architecture), React 19, TypeScript `strict`,
  expo-router (file-based, `typedRoutes`), expo-secure-store (auth token), async-storage
  (prefs, favorites), reanimated, react-native-svg, react-native-webview (myTischtennis
  connect), expo-notifications + background tasks, react-native-android-widget.
- Install: `npm install` (run it after every pull that changes `package.json`; missing
  packages show up as dozens of typecheck and lint errors)
- Run: `npx expo start` (dev client: `npm run android` / `npm run ios`)
- Typecheck: `npm run typecheck` (route types in `.expo/types` regenerate on `npx expo start`)
- Lint: `npm run lint` (ESLint, `eslint-config-expo`)
- Unit and component tests: `npm test` (Jest via `jest-expo` + React Native Testing Library,
  tests next to the code as `*.test.ts(x)`); CI runs `npm run test:ci`
- UI / e2e tests: none yet
- Builds: the released APK comes from the GitHub release workflow (below). EAS (`eas.json`) keeps the
  `development`, `preview` and `production` profiles.

## Environment

- `EXPO_PUBLIC_API_BASE_URL`: backend base URL (`.env` locally, EAS env var per environment).
  Read in `src/api/client.ts`. `EXPO_PUBLIC_` vars are inlined into the bundle: **never** put
  secrets there.
- `EXPO_PUBLIC_RELAY_ENABLED`: `false` switches the device relay off. Default is on.
- `app.config.js` reads `APP_VARIANT=development` to switch to the dev app id/scheme.

## Layout

- `app/`: routes only (screens). `(tabs)/` holds the tab navigator; dynamic routes like
  `player/[nuid].tsx`, `club/[clubKey].tsx`. Providers are composed in `app/_layout.tsx`:
  `ThemeProvider -> I18nProvider -> AuthProvider`. Route files stay thin and delegate to a
  feature hook (e.g. `useHome`, `useSearch`, `useMatchDetails`).
- `src/features/<feature>/`: the real work, one folder per feature, typically with
  `components/`, `hooks/`, `styles.ts`, `types.ts`, `utils.ts`.
- `src/api/`: network layer. `client.ts` (fetch wrapper, `ApiError`, auth header),
  `tttracker/` (`ttApi.*` typed endpoint helpers, one file per area: player, club, league,
  meeting, team), `auth.ts`, `mytt.ts`, `responseCache/` (stale-while-revalidate cache for GET
  responses). Add endpoints here, never inline. Response normalizers (`findFirstArray`,
  `normalizeList`, ...) live in `src/utils/normalizers/`.
- `src/components/`: shared UI components (the component library). `src/theme/`: tokens
  and `ThemeProvider`.
- `src/i18n/` (de/en, German default), `src/storage/`, `src/types/tttracker/`,
  `src/utils/` (`teamKey.ts` holds the one shared team key normalizer, `guards.ts`, `rowValues.ts`, `ttrHistory.ts` and `dates.ts` the shared row and date helpers: reuse them instead of writing a local copy).
- Path alias `@/*` maps to the project root.

## Conventions

- UI strings go through i18n (`useI18n().t(...)`), German default, English second.
- Handle backend error codes (`RATE_LIMITED`, `MYTT_ACCOUNT_REQUIRED`, `MYTT_AUTH_EXPIRED`,
  `INVALID_TOKEN`, ...) via `ApiError.code`, with a human message.
- Backend responses are loosely shaped: reuse the normalizers instead of assuming shapes.

## GitHub workflows

- CI: `.github/workflows/ci.yml` runs typecheck, lint and all tests on every push to `main` /
  `dev` and on pull requests. A new check is added there too.
- Releases: `.github/workflows/release.yml` builds an arm64 APK on every push to `main` and
  publishes it as a GitHub release tagged `v<version>` (`-2`, `-3` if the tag exists), so the
  version has to be right before a merge to `main`. It is signed with the debug key of the Expo
  template, like the builds installed so far. A new required build variable (`EXPO_PUBLIC_*`)
  has to be added to the workflow (`env` and "Check the secrets") and to the repository secrets.

## Language

- All planning, plans, markdown files, code comments, documentation, commit messages and
  identifiers are in English, unless the user explicitly asks otherwise. Older code still
  has German comments: rewrite them in English when you touch that code.
- User-facing UI strings are German and English via i18n; the in-app changelog has `de` and
  `en` text (product content).
- Conversation with the user follows the user's language.

## Commit messages

The user always commits themselves. Never run `git commit`, `git push`, `git tag` or stage
changes. At the end of every answer that changes code, provide a pasteable commit message in
a code block:

    Short imperative title (about 50 chars, no period)

    - 1 to 3 short bullets: what changed and why
    - English only, no em dashes

Also state the proposed tag (`vX.Y.Z`) when the version changed, so the user can tag after
committing.

## Versioning

Semantic versioning `MAJOR.MINOR.PATCH`, independent of the backend. The app is released
(1.x). Version lives in: `package.json` `version`, `package-lock.json` (top-level `version`
and `packages[""].version`), `expo.version` in `app.config.js`, and the newest entry in
`src/features/changelog/data.ts`. Keep all four in sync (use
`npm version <x.y.z> --no-git-tag-version`, edit the other two by hand; in `app.config.js` it is
the `VERSION` constant). The Android version code is derived from it (1.1.1 is 1001001), so never
set it by hand. EAS builds still use their own remote build numbers (`appVersionSource: remote`),
which are lower, so an EAS APK cannot be installed over a released one.
Git tags may lag behind; the version files + changelog are the source of truth.

The in-app changelog `src/features/changelog/data.ts` is the changelog: it records which
work each version covers and is shown to users in "What's new". Entries are short bullet
items with `type` (`new` / `improved` / `fixed` / `design`) and `de` + `en` text; `date`
stays empty until the version is released. Each time you write a commit message:
1. Read the newest entry and decide: does the current change still belong to the work that
   version already covers (same feature, follow-up fix, more of the same task)? Then do not
   bump; add an item to that entry if it is user-visible and notable.
2. Is it new work that is not covered yet (or is the newest entry already released, i.e. has
   a `date`)? Then bump:
   - PATCH (1.0.2 -> 1.0.3): bug fixes, small improvements, UI polish. Do it yourself.
   - MINOR (1.0.x -> 1.1.0): a new feature, screen or area. Ask first ("This is a new
     feature. Bump to 1.1.0?"); if the user says no, bump PATCH.
   - MAJOR: only when the user asks.
   Add a new entry at the top of `data.ts`.
3. No bump for changes that do not ship (docs only, tests only, CI, tooling).

Mention the result in the answer ("Version: 1.0.3 (new)" or "Version: 1.0.2 (unchanged, same work)").

## Code rules

- **Clean code**: clear names, single responsibility, small units. Guideline: files under
  ~300 lines, functions under ~40 lines, components with one job. Split before they grow.
  A module that outgrows that becomes a folder `x/` with an `index.ts` that re-exports the
  public names, so import paths stay unchanged (done for the `utils` of club, team, home,
  league and player details, `api/tttracker`, `api/responseCache`, `types/tttracker`,
  `utils/normalizers`, the notification match checks, the widget and live follow state
  modules and the widget preview samples). Big screen hooks are composers of small section
  hooks (`useSettings`, `usePlayerDetails`, `useHome`, `useClubDetails`, `useMatchDetails`
  each call hooks like `useAppearanceSettings`, `usePlayerEventList`, `useHomeMe`,
  `useClubSchedule`, `useMeetingLive` and return the same object as before); big widget
  components pick a variant from a folder (`nextMatch/`, `combo/`). Only the i18n
  dictionaries (`de.ts`, `en.ts`) are still above the guideline: they are flat key lists, keep
  them whole. Split other files when you work in them.
- **Comments**: English only. German text only appears in i18n dictionaries, UI strings and
  quoted data.
- **No dead code**: no unused files, exports, imports, variables, dependencies, feature flags
  or commented-out code. When you replace something, delete the old version.
- **Types**: TypeScript `strict`, no `any`, no non-null assertions without reason.
  `npx tsc --noEmit` must pass with zero errors.
- **Documentation in English**: exported functions, hooks and components get a short doc
  comment. Comments explain why, not what. Keep README and AGENTS.md current.
- **Tests**: unit tests for utils, normalizers, hooks and state; component tests for shared
  components and critical flows. Every bug fix gets a regression test. New features ship
  with tests.
- **Efficiency**: no unnecessary re-renders or network calls (use `responseCache`, memoize
  list rows, virtualize long lists); respect the backend's rate limits.
- **Errors**: no silent catches. Show a human message (themed `AppDialog` / inline state),
  log the technical detail.
- **No magic values**: constants and design tokens instead of literals.
- **Dependencies**: prefer the platform and existing dependencies; ask before adding a new one.
- **Security**: no secrets in code, logs or `EXPO_PUBLIC_` vars; tokens only in secure-store.
- **Consistency**: follow existing patterns; if a pattern is bad, fix it everywhere or not at all.
- **Accessibility**: labels, contrast, focus order and touch targets (min 44 pt, `MIN_TOUCH`)
  are part of done.

## Design system and UI

- Design system: [TT Tracker Design System](https://claude.ai/artifact/W3Avp2M7NwaGTem4gsz9TQ)
  (Claude Design System artifact). It is the source of truth for tokens and component design.
  Status: migrated (app and widgets). Decided: type
  font Inter (one family, the font of the old design, replaced Barlow on 2026-12-15); seven accent presets **in addition to** the free color
  picker; every scoreboard (home, own profile, match report, calculator) and the
  TTR, combo and season widgets use a faint accent tint (`getTintSurface`, 4.5 % light / 7 % dark, lighter than
  `accentSoft` so the card stays nearly neutral and the green / red change pill reads with every accent; colors from
  `useScoreboardColors`, widget surface `tint`); the navy board and its tokens are gone since 2026-12-15; `ink` is softened (light `#222b3a`, dark `#d5dce6`) so text does not glare; switches are the Material 3 look (`SwitchControl`). Plan and per-phase status:
  [docs/design-migration-plan.md](docs/design-migration-plan.md). All screens and shared components
  use tokens only; the old color, typography and spacing aliases are gone.
- Screen mockups: [TT Tracker Screens](https://claude.ai/artifact/252sJg7BvY5GhJeKNx7Dpw)
  (Claude Design canvas, one artboard per app screen, light/dark via the Theme tweak). It is
  the target layout for the migration.
- Never remove a user-facing feature during design work (free accent picker, background
  image, light/dark/system mode stay); the design system only adds options.
- Tokens in code: `src/theme/` (`tokens.ts` palettes, `accents.ts` presets and legacy accent
  migration, `accentTokens.ts` accent derivation, `colors.ts` `createColors`,
  `ThemeProvider.tsx`, `typography.ts` (`typeStyles`, `displayText`, `numeralText`), `spacing.ts` (`space`,
  `radius`, `size`, `TAB_BAR_CLEARANCE`), `motion.ts` (durations, easing, spring), `colorUtils.ts` as the
  only color math).
  Components: `src/components/`. Showcase: none yet.
- Font: Inter (`@expo-google-fonts/inter`, 400 to 800), the same font as before the redesign. `displayFont` (headings and numbers) and `font` (text)
  both use it; keep calling the right one so the two roles stay apart. Results use `ScorePair`.
- Color keys are the design system names (`canvas`, `surface`, `ink`, `inkMuted`, `line`, `accent`,
  `accentSoft`, `negative`, ...). Use `typeStyles` for text and `space` / `radius` for layout; never
  reintroduce the old names (`colors.background/card/text/primary`, `typography`, `numeric`, `spacing`).
- Motion: use `motion` tokens (150 ms press, 250 ms sheets and segments, 400 ms entrance). Reanimated
  animations follow the system "reduce motion" setting by themselves; `Entrance` fades a list in,
  `usePressTransition` eases a pressed control.
- Base library: none; components are custom on React Native primitives (Pressable, Text,
  View, reanimated). Screens import shared UI from `src/components/`, never re-create it.
  Loading indicators use `Spinner`, never a raw `ActivityIndicator`.
- Design skills: before handing back UI work, follow Impeccable (audit, then typeset /
  layout / polish), Baseline UI, Web Design Guidelines and a screenshot check at phone size.
  They are not installed: follow their process manually (see the `/appinit` skill's
  design-skills reference). For new screens or a restyle, start from the design system.
- Always build UI from these components and tokens. No hardcoded colors, font sizes, spacing,
  radii or shadows; no one-off variants of existing components.
- Missing component? Add it to `src/components/` with all states (default, pressed, focus,
  disabled, loading, error where relevant), then use it.
- Every data-driven screen has loading, empty, error and success states.
- When tokens or components change, update the design system artifact too.

## UX conventions

- Confirmations and errors use the themed `AppDialog`, never system alerts.

## Definition of done

Before handing work back: `npx tsc --noEmit`, `npm run lint` and `npm test` pass (report the
results), no dead code left, docs and AGENTS.md updated if conventions changed, version
bumped per the rules above, commit message provided.
