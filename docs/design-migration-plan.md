# Design migration plan: TT Tracker app to the new design system

## Status

| Phase | State |
| --- | --- |
| 0 Setup (baseline, version 1.1.0) | done |
| 1 Theme foundation (tokens, colors, accent, type) | done, see "Phase 1 as built" |
| 2 Core components | done, see "Phase 2 as built" |
| 3 Screens, feature by feature | done: batches 1 (Home), 2 (Player), 3 (Compare), 4 (Calculator), 5 (Rankings), 6 (Search, Leagues, Region, Favorites), 7 (Club), 8 (Team, League), 9 (Match), 10 (Settings), 11 (Onboarding) and 12 (What's new, Changelog), 13 (Events, Legal) and 14 (Account flows) done |
| 4 States and motion pass | done, see "Phase 4 as built" |
| 5 Cleanup | done, see "Phase 5 as built" |
| 6 Widgets | done, see "Phase 6 as built" |

## Context

The TT Tracker app (`TTRTracker/`, Expo SDK 54, RN 0.81) gets a new visual design. A design system
and mockups of every screen were made and approved step by step:

- **Design system** (source of truth for tokens and components): TT Tracker Design System,
  slug `eb26a07b-9dd3-4d17-8284-eb167cab4843`. Read `project/README.md` (brand book) and
  `project/tokens.json` with the artifact `read_file` tool; component guidelines are in
  `project/components/<Name>/README.md`, styles in `project/components/bundle.css`.
- **Screen mockups** (target layout per screen): TT Tracker Screens,
  slug `08a943b7-7df8-4018-8508-3a9ce784fc0c`. One artboard per screen, e.g.
  `project/Main.dc.html` (Start), `project/Player.dc.html`, `project/Settings.dc.html`.
  Each has a Theme tweak (light/dark). The artifacts are the only copy.

### Decisions already made (do not ask again)

| Topic | Decision |
| --- | --- |
| Type | Option A: **Barlow Semi Condensed** (`display`: headings, all numbers) + **Barlow** (`text`) |
| Scoreboard | Faint accent tint (`getTintSurface`, 4.5 % light / 7 % dark, lighter than `accentSoft` since 2026-12-15) in both themes (own TTR hero, live match report, calculator total, TTR, combo and season widgets). Replaced the dark navy `board` on 2026-12-15. Other players' TTR uses a normal `surface` card |
| Accent | 7 tuned presets **plus** the free color picker ("Eigene"). No feature is removed |
| Presets | Tischblau `#1a5cd6`/`#5b9bff`, Hallengrün `#11753a`/`#4fd987`, Pink `#b8216b`/`#ff7ab8`, Violett `#6d3fd1`/`#a98bff`, Petrol `#0b6f7c`/`#4cc7d6`, Graphit `#3d4a5f`/`#a9b6cb`, Orange `#c2410c`/`#ff8f5a` (light/dark) |
| Old accents | Only exact old preset values are migrated: `#2563eb`→Tischblau, `#0f766e`→Petrol, `#7c3aed`→Violett, `#ea580c`→Orange, legacy `green #16a34a`→Hallengrün, `pink #db2777`→Pink. Every other saved custom color stays unchanged |
| Kept features | Free accent picker, background image, light/dark/system, events widget, rank badges, all notification settings, debug section |
| Widgets | Not part of the app migration; separate last phase (Phase 6) |
| Version | **1.1.0** (MINOR, approved). New entry in `src/features/changelog/data.ts`, type `design` |

Note: the design system's AccentPresets README says saved custom colors are never mapped to a
preset. The decision above wins (exact old preset values are mapped), the README needs a fix.

## Ground rules for every phase (from `AGENTS.md`)

- Never commit, stage or push. End each phase with a commit message (English, title + 1 to 3 bullets).
- Ask before new dependencies other than the font swap (implied by option A, but name it).
- English for comments and docs; rewrite German comments in code you touch.
- Files under ~300 lines; split large files you touch (`app/(tabs)/settings.tsx` is 713 lines).
- No dead code: when a token or component is replaced, delete the old one in the same phase
  or, for aliases, at the latest in Phase 5.
- After each phase: `npx tsc --noEmit`, `npm run lint`, `npm test` must pass; report results.
- Use `AppDialog`, never system alerts.

## Phase 0: Setup

1. Read both artifacts (README, tokens.json, the artboards of the screens in the next phase).
2. Baseline: run typecheck, lint, tests; note results.
3. Bump to **1.1.0**: `package.json`, `package-lock.json` (`version` and `packages[""].version`),
   `app.config.js` `expo.version`, and a new newest entry in `src/features/changelog/data.ts`
   (`version: '1.1.0'`, `date: ''`, item type `design`).

## Phase 1: Theme foundation (tokens, colors, accent, type)

Goal: the full token set in code, with the old API still working, so screens can move one by one.

**Colors** (`src/theme/`):

- `tokens.ts`: light and dark palettes with the design system names in camelCase.
- Accent dependent tokens `accent, onAccent, accentSoft, accentInk, focus`, derived per theme:
  presets use the tuned light/dark pair; custom colors keep the pick in light and use a lightened
  variant in dark; `onAccent` is white or dark ink; `accentInk` is adjusted until it reads well on
  `surface` and `accentSoft`; `accentSoft` is a mix with `surface`.
- One color utility module: `colorUtils.ts`. Copies in `ThemeProvider.tsx` and
  `features/settings/utils.ts` are deleted.
- `accents.ts`: the 7 presets and `migrateLegacyAccent`. `DEFAULT_ACCENT` is Tischblau.
- `ThemeProvider`: migrates the saved accent once, exposes `colors` with the new keys and the old
  keys as aliases (removed in Phase 5).

**Typography** (`typography.ts`): Barlow (400 to 700) and Barlow Semi Condensed (500 to 700),
design system style names (`h1` to `h6`, `bodyLg`, `body`, `bodyStrong`, `bodySm`, `label`,
`caption`, `overline`, `numDisplay`, `numXl`, `numLg`, `numMd`, `numRow`), `font()` and
`displayFont()`. Old `typography` / `numeric` keys stay as aliases until Phase 5.

**Spacing, radius, sizes, elevation** (`spacing.ts`): `space`, `radius`, `size`, `getElevation`;
old `spacing` keys stay as aliases until Phase 5.

**Tests**: accent derivation contrast for all presets and random custom colors in both themes,
legacy migration table, palette contrast, ThemeProvider migration.

Done when: app looks almost unchanged (aliases), tokens exist, tests pass.

### Phase 1 as built

- New: `tokens.ts`, `accents.ts`, `accentTokens.ts` (derivation), `colors.ts` (`createColors`,
  `AppColors`, legacy alias block), tests `accents.test.ts`, `ThemeProvider.test.tsx`.
- `useTheme()` also returns `elevation` (`raised`, `overlay` styles for the current theme).
- The accent migration runs once, guarded by the storage key `tttracker.accentMigrated.v2`, so a
  custom pick of an old preset value later is not remapped on the next start.
- `accentInk` aims for 6:1 on `surface` and `accentSoft` (minimum 4.5:1 is tested); with that,
  Tischblau lands close to, not exactly on, the reference values `#174fb5` / `#8fb8ff`.
- `@expo-google-fonts/inter` was removed together with the font swap, because nothing uses it any
  more.
- Settings and onboarding still show the old swatch list; the preset UI comes in Phase 3, batches
  10 and 11.

## Phase 2: Core components (`src/components/`)

Restyle every shared component to its design system counterpart (README in the artifact under
`project/components/<Name>/README.md`). Only tokens, no literals. Keep props stable where
possible so screens keep compiling.

| Code component | Design system reference | Notes |
| --- | --- | --- |
| `Button.tsx`, `ActionButton.tsx` | Button | primary/secondary/outline/ghost/destructive, 44 px, `radius.sm`, pressed scale .98 + 86% opacity, loading spinner. Merge ActionButton into Button if it is a variant |
| `Card.tsx`, `ListGroup.tsx`, `ListRow.tsx` | Card, ListRow | hairline `line`, no shadow; row min 60 px with subtitle; divider inset 72 px with leading |
| `ScreenHeader.tsx` | ScreenHeader | large (h1, tab roots) and compact (title 17/22, back + actions) |
| `AppTabBar.tsx` | TabBar | floating pill bar, `surface`, `radius.lg`, `elevation.raised`, active pill `accentSoft` + filled icon |
| `SegmentedTabs.tsx` | SegmentedControl | `surfaceSunken` track, selected `surface` |
| `Chip.tsx`, `Badge.tsx` | Chip, Badge | badge tones accent/pos/neg/warn/live; live badge with pulsing dot |
| `Avatar.tsx`, `ClubLogo.tsx` | Avatar | `accentSoft`/neutral; club variant rounded square |
| `SearchInput.tsx` | SearchField | |
| `BottomSheet.tsx`, `AppDialog.tsx`, `ContactActionSheet.tsx`, pickers | BottomSheet, Dialog, ActionMenu | `radius.xl` top, `scrim`, `elevation.overlay` |
| `EmptyState.tsx`, `SkeletonRow.tsx` | EmptyState, ErrorState, Skeleton | |
| `DataFreshness.tsx`, `Delta.tsx`, `Sparkline.tsx`, `StatStrip.tsx`, `DateBlock.tsx`, `MatchRow.tsx`, `MatchHighlightCard.tsx` | DataFreshness, DeltaPill, Sparkline, StatStrip, DateBlock, MatchRow, LiveScore | delta always with sign or arrow, real minus `−` |
| `SectionHeader.tsx`, `Breadcrumb.tsx`, `StarButton.tsx`, `Screen.tsx` | SectionHeader, Breadcrumb, IconButton | `Screen` keeps the background image overlay; overlay color from `canvas` at 78% |

New components (only those the screens need): `ScoreboardCard` (the `board` surface with label,
big number, delta, sparkline, stat row, freshness; used by Home hero, Match hero, Calculator
total), `Banner` (info/warn/error/ok), `TextField` (label, helper, error), `Switch` row
(today's switches), `LeagueTable` (zones with legend). Each new component gets a render test
like `Delta.test.tsx`.

Done when: all components use tokens only; the drift check below shows no literals in
`src/components`.

### Phase 2 as built

- All shared components in `src/components` use tokens only: the drift check finds no `fontSize:`, hex or
  `rgba()` literal there. Sizes that come from layout (avatar initials, `DeltaText size`) go through
  `displayText()` and `numeralText()` in `src/theme/typography.ts`.
- New: `ScoreboardCard`, `Banner`, `TextField`, `SwitchRow`, `LeagueTable`, `ErrorState`, `IconButton`
  (moved out of `Button.tsx`, label now required), `LiveDot`, `Skeleton` (exported from `SkeletonRow.tsx`),
  hook `useReduceMotion`. Each new component has a render test; `test/renderWithProviders.tsx` wraps them.
- `ActionButton` stays a separate component (stacked icon button, no design system counterpart), restyled.
- Prop changes screens will see: `onPrimary` is `onBoard` (`DeltaPill`, `DataFreshness`); `Badge` tones are
  `neutral | accent | pos | neg | warn | live` plus `onBoard`; `Avatar` has a `club` tone; `ScreenHeader` has
  `variant` (large for tab roots, compact with back button); `MatchRow` shows result marker S/N/U and stacked
  scores, takes an optional `date`, and computes the marker from `highlightTeam`; `ListGroup` insets the divider
  by 72 px for rows with `leading`; `ListRow` has `selected`.
- Reduce motion is already respected by `LiveDot` and `Skeleton`; the rest of the motion pass stays in Phase 4.
- Components that still need a screen to use them: `SwitchRow` (Settings), `LeagueTable` (League, Team),
  `TextField` (Account flows), `ErrorState` (Phase 4).
- The design system artifact was not changed.

## Phase 3: Screens, feature by feature

Order (one batch each, typecheck/lint/test after each, commit message per batch). For each
screen: open its artboard in the Screens canvas, match layout, spacing, type and states
(loading Skeleton, EmptyState, ErrorState/Banner), remove `fontSize`/hex literals in its
`styles.ts`, switch to new color keys.

1. **Home** `app/(tabs)/index.tsx`, `src/features/home/**` → `Main.dc.html`
   (ScoreboardCard hero, recent TTR events, Mein Verein card with live first, events card).
   **Done.** Header is date line plus tonal settings button (replaces the avatar button) and the
   greeting as h1; the hero is `ScoreboardCard`; the club section is one card (club row, next
   matches with date block, last results); expired login uses `Banner` plus a button;
   `MyttConnectNotice` moved to tokens (shared with other screens); `useHome` no longer returns
   `displayName`.
2. **Player** `app/(tabs)/player/[nuid].tsx`, `src/features/player-details/**` → `Player.dc.html`
   (own profile uses ScoreboardCard; others a surface TTR card with source badge).
   **Done.** Header is back, share and star; the identity block has rank badges (Germany place,
   place in club) with the existing rank panel; `PlayerTtrCard` (new) is the scoreboard for the own
   profile and a surface card otherwise, with the source badge (Offiziell / Öffentlicher Wert /
   Geschätzt) and the compare button (moved from the header). History rows are `ListRow`s with
   `DateBlock`, expanded matches show the S/N/U marker; the league filter is a `Chip`. The chart
   lost its value bubble and area fill (the TTR is on the card above). Not taken from the mockup:
   the TTR-Rechner button (the calculator needs both ratings, it stays reachable from the compare
   screen) and the always visible search field (the existing search toggle stays).
3. **Compare** `player/player-compare.tsx`, `src/features/player-compare/**` → `Compare.dc.html`
   (user side `accent`, opponent `rival`).
   **Done.** Two side cards with a 3 px accent / rival top edge replace the single VS card; the swap
   action moved into the header (next to the calculator); win chance shows both percentages above a
   two color bar; key figures are a table with first names as column headers, the better value keeps
   its side color and a dot; head to head shows the record in side colors. The list of single duels
   from the mockup is not shown because the backend returns only the aggregate stats.
4. **Calculator** `player/ttr-calculator.tsx`, `src/features/ttr-calculator/**` → `Calculator.dc.html`.
   **Done.** Split into `OwnCard`, `OpponentCard`, `ResultCard` (scoreboard with "1587 → 1584") and
   `reasons.ts`; inputs are `TextField` (the settings `SettingsInput` stays until batch 10); the
   opponent card shows chance, win points and loss points as three tiles (hook now returns
   `winPoints` and `lossPoints` instead of `points`). The factor stays a chip row instead of the
   mockup's single dropdown chip, so no extra tap is needed for the own factor.
5. **Rankings** `rankings.tsx`, `src/features/rankings/**` → `Rankings.dc.html`.
   **Done.** The header filter button is gone: the filter is now the first chip of the chip row
   ("Filter · 2") followed by removable accent soft chips (`FilterButton.tsx` deleted). The placement
   card is accent soft without border, shows the place at 36 px and the Q-TTR on the right; its
   error and the list errors are `Banner`s with a retry action. The table header is a plain
   overline row on the surface, rows highlight the own player with accent soft, and the filter
   sheet uses `TextField` for the birth years. The mockup's share button is not added (no share
   feature for rankings exists).
6. **Search** `search.tsx` → `Search.dc.html`; **Leagues** `leagues.tsx` → `Leagues.dc.html`;
   **Region** `region/[region].tsx` → `Region.dc.html`; **Favorites** `favorites.tsx` → `Favorites.dc.html`.
   **Done.** All four screens use the large `ScreenHeader` (compact with the breadcrumb for
   Region) and `Banner` errors with retry. Search rows show an initials `Avatar`, the TTR as
   `numRow` and the favorite star; the Andro ranking on Leagues is a `Card` with one row and the
   four places as a figure strip below it (no accent block any more); associations are rows in
   two groups ("Dein Verband", "Weitere Verbände") instead of the tile grid; the season switch is
   a `Chip` in the header. Favorites edit mode uses `IconButton` for removing. The shared
   `TAB_BAR_CLEARANCE` moved to `spacing.ts` (was copied five times). The Region "Kreis/Bezirk"
   row with "Ändern" and the Favorites TTR delta are not added: the screens have no such data
   or action today.
7. **Club** `club/[clubKey].tsx`, `src/features/club-details/**` → `Club.dc.html`
   (hex literals in `club-details/styles.ts` and `CalendarPickerModal.tsx`).
   **Done.** Compact header with share, info, my club and favorite buttons. `ClubHeader` shows logo,
   name (28 px display), a meta line (club number, district), badges "Mein Verein" and "Gegründet
   <year>" and the venue as a `ListRow`; the "play here?" hint is an info `Banner`. Team rows got a
   team `Avatar`, player rows keep the club place tile on accent soft, errors are `Banner`s. The
   calendar dialog uses `IconButton`/`Button`, `scrim` and accent tokens (hex literals gone, its
   styles moved to `calendarStyles.ts`), and `DateFilterButton` is a token styled field. The
   next-match card stays the shared `MatchHighlightCard` (as on Home) instead of the mockup's
   own card; the key `club.sinceValue` became unused and was removed.
8. **Team** `team/[teamId].tsx` → `Team.dc.html`; **League** `league/[leagueKey].tsx` → `League.dc.html`.
   **Done.** The team route was 668 lines and is now a 142 line view: loading and refresh moved to
   `useTeamDetails`, the TTR enrichment of the lineup to `useTeamLineupTtr`, the balances per round to
   `useTeamBalances`, share and navigation to `actions.ts`. `TeamHeader` shows logo, name (28 px) and
   two links (league table, club) instead of the action buttons; the 4 tabs are text only like in the
   mockup; warnings and errors are `Banner`s. The league table is the shared `LeagueTable` (own
   feature table deleted, `LeagueStandings` maps the data): it got a playoff zone, a diff column, a
   leading slot for the club logo and text values. The "own team" legend entry is gone, the own row
   is highlighted instead, as in the mockup; the keys `league.ownTeam` and `league.rankShort` were
   removed.
9. **Match** `match/[meetingId].tsx`, `src/features/match-details/**` → `Match.dc.html`
   (ScoreboardCard live hero with `boardLive`, running game tinted `liveSoft`).
   **Done.** `MatchHero` is a `ScoreboardCard`: league as label, live or status `Badge` on the board,
   both teams (club logo or initials tile, loser dimmed) around a 56 px score, the line "10 von 16
   gespielt · 1 laufend" (new `progress.ts`, with tests), sets and balls as the stat strip and the
   data freshness inside the card. Date is a `Badge`, the venue an `InfoPill` (hairline chip with
   chevron). Match rows show a number (D1, D2 for doubles), both sides stacked with the sets below and
   the result on the right; a running match is tinted `liveSoft` and says "läuft" in words, an unplayed
   one says "offen". The strength preview is token styled (home accent, guest `rival`). Errors are a
   `Banner` with retry. `useMatchDetails` was 492 lines: the team link logic moved to
   `useMatchSideLinks` (373 lines now). Removed unused `MatchRow.games` and `match.winner` (the trophy
   is gone, the winner is semibold). Kept from the old screen although the mockup omits it: the
   running score after each match ("Stand 3:1") under the result.
10. **Settings** `app/(tabs)/settings.tsx` (split: 713 lines) + `src/features/settings/**` →
    `Settings.dc.html` and `AccentSheet.dc.html`: accent row opens a sheet with the 7 presets
    plus "Eigene" (today's swatch grid and picker stay inside); background image, theme,
    language, widgets toggles, notifications, debug unchanged in function.
    **Done.** The 713 line route is now a 112 line shell that holds the open sheet; the content moved to
    sections (`ProfileSection`, `ConnectionsSection`, `AppearanceSection`, `NotificationsSection`,
    `SystemSection`, `AboutSection`, `DebugSection`) and `OptionSheets` (language, reminder times). Rows
    are `ListRow`/`SwitchRow` with a neutral `Avatar` icon, group titles are h4, states are `Badge`s
    (connected, online, live updates) instead of colored dots, the theme switch sits in its own row at
    full width. `ListRow` subtitles may wrap to two lines (blocked switches explain why), `SwitchRow` got
    a `leading` slot. The accent row shows name and dot and opens the new `AccentSheet`: `AccentPresets`
    (seven tuned colors in the current theme's shade plus "Eigene"), "Eigene" opens the color wheel and the
    16 quick swatches (now `CUSTOM_ACCENT_SWATCHES` in `theme/accents.ts`), "Standardfarbe" and "Akzent
    übernehmen" as before. All sheets use tokens, the inputs are `TextField` (`SettingsInput` deleted,
    `maxLength` added to `TextField`), the birth year and goal errors show inside the field. Deleted
    dead `SettingSegment`, `settings.accentBlue` and `settings.theme`. The profile card of the old screen
    became the first row of the "Profil" group (as in the mockup); the logout button is an outline
    `Button`. Not done: `hooks/useSettings.ts` is still 980 lines (not touched in this batch, split it in
    its own change) and `AccountSheet`, `DebugSheet`, `MeClubSheet` keep their layout (only tokens).
11. **Onboarding** `src/features/onboarding/**` → `Onboarding.dc.html` (accent swatches reuse
    the presets component; hex in `useOnboarding.ts`).
    **Done.** `AccentPresets` moved from the settings feature to `src/components` and is shared; without
    `onSelectCustom` it has no "Eigene" tile (the color wheel stays in the settings), so the welcome page
    offers the seven presets and saves a preset's light color. The eight old hex swatches in
    `useOnboarding.ts` are gone. The screen has the app icon, "Willkommen bei" and the 36 px app name, h4
    section titles, the profile rows as `Avatar` rows with a green "Ausgewählt" `Badge` once chosen, the
    myTischtennis card with a tonal `Button` (connected: badge instead of the button) and a sticky
    footer with the primary button, "Überspringen" (only while nothing is chosen) and the disclaimer
    with the privacy link. Tests render the screen with a mocked hook.
12. **What's new / Changelog** `src/features/changelog/**`, `changelog.tsx` →
    `WhatsNew.dc.html`, `Changelog.dc.html`.
    **Done.** Both screens share `ChangeGroups` (the grouped layout of the old design, in the new tokens):
    one heading per kind with an icon and a count (Neu, Verbessert, Bug Fixes), the changes as bullets below it.
    Design changes count as improvements, so there are three groups. `ReleaseCard` is a `Card` with the version
    as h3, a green "Installiert" badge and the date below. The what's new window is a `BottomSheet` (was a
    centered dialog with a hand made backdrop) with "Alles klar" and "Alle Änderungen" as buttons; the version
    overline of the mockup is left out because the title already names it.
13. **Events** `events.tsx`, `event/[id].tsx` → `Events.dc.html`, `EventDetail.dc.html`;
    **Legal** `legal.tsx` → `Legal.dc.html`.
    **Done.** Events: day sections use the h4 `SectionHeader`, rows have a 44 px flyer thumb (sunken tile
    with a note icon as placeholder) and a chevron, load errors are a `Banner` with retry. Event detail:
    optional hero image, 30 px display title, calendar line, full width `Button`s (the reservation leads,
    a lone U18 form is primary, with both it is secondary), prices as a `ListGroup` with tabular numerals,
    description as plain muted text without a card; the header has no title like in the mockup. Legal:
    h4 headings and muted paragraphs under the segmented tabs. Tests cover the row, the detail screen and
    the tab switch.
14. **Account flows** `app/mytt-connect.tsx`, `app/request-password-reset.tsx`,
    `app/reset-password.tsx` → `MyttConnect.dc.html`, `RequestPasswordReset.dc.html`,
    `ResetPassword.dc.html`. `widget-preview.tsx` only gets the new screen chrome here.
    **Done.** The two reset screens moved into the new `src/features/account` (routes are thin now): hooks
    for state and validation, `AccountFormLayout` (back header, 30 px title, muted description), `TextField`s
    with field errors (empty or invalid email, missing token, short password, mismatch) and `Banner`s for
    request errors and the success notice. `extractToken` has unit tests. The myTischtennis connect screen
    has an info `Banner` with the hint, the WebView in a bordered `radius.lg` frame, "Ich bin angemeldet" as
    primary and "Neu laden" as ghost button. `MyttConnectPrompt` uses tokens. The widget preview only got the
    new chrome (canvas, ink, h3, secondary buttons); its wallpaper colors stay as widget simulation.

## Phase 4: States and motion pass

- Every data screen has loading (Skeleton in content shape), empty, error and success states.
- Motion: 150 ms press/toggle, 250 ms sheets/segments, 400 ms entrance, easing
  `cubic-bezier(0.2, 0, 0, 1)` (Reanimated `Easing.bezier`), spring for the tab pill, respect
  reduced motion (`AccessibilityInfo.isReduceMotionEnabled`), haptic selection on tab and
  segment changes (expo-haptics is installed).

### Phase 4 as built

- States: audited every route. Loading (`SkeletonList`), empty (`EmptyState`) and error (`Banner` with a
  retry action) exist on all data screens since Phase 3; the one gap was the player screen, whose error
  banner had no retry (added). Pure forms and static pages (settings, legal, changelog, calculator) have no
  data states by design.
- Tokens: `src/theme/motion.ts` (150 / 250 / 400 ms, easing `cubic-bezier(0.2, 0, 0, 1)`, tab pill spring).
  Reanimated animations (`withTiming`, `withSpring`, `entering`) follow the system "reduce motion" setting on
  their own, so no manual check is needed there; `useReduceMotion` stays for the RN `Animated` loops
  (`LiveDot`, `Skeleton`).
- Press: `usePressTransition` eases `Button` into its pressed look in 150 ms (scale 0.98, opacity 0.86).
- Segments: `SegmentedTabs` has one raised indicator that slides to the selected segment in 250 ms (it is
  placed without gliding on the first layout).
- Entrance: `Entrance` (400 ms fade) wraps `ListGroup`, so every list fades in when its data arrives.
- Sheets keep the native `Modal` slide (about 250 ms); haptic selection on tabs and segments was already in
  place.
- Not done: press transitions on rows and chips (they keep the instant pressed opacity) and entrance motion
  beyond `ListGroup`; both are cheap to add if wanted.

## Phase 5: Cleanup

- Remove the color, typography and spacing aliases (`LegacyColors` in `src/theme/colors.ts`,
  `typography` and `numeric` in `typography.ts`, `spacing` in `spacing.ts`); fix every remaining use.
- Drift check returns nothing (see Verification).
- Update `AGENTS.md` design section: status "migrated", token module paths, the rule
  "screens use tokens only"; finish the 1.1.0 changelog entry.

### Phase 5 as built

- The last users of the old names moved over (calendar sync, the club and league dark check, both root
  layouts, the widget config screen); then `LegacyColors`, `typography`, `numeric` and `spacing` were deleted.
  `colors.shadow` stays as a real token (base color of plain view shadows).
- Drift check (Grep) is empty: no `fontSize:`, hex or `rgba(` literals outside `src/theme` and
  `src/features/widget`. The widget config screen still has literal font sizes; it moves with Phase 6.
- `AGENTS.md` design section says "migrated" and lists the token modules, the color names and the motion
  rules. The 1.1.0 changelog entry has its final items (design, accent colors, settings, motion).
- Open: the Design System artifact still needs the motion tokens (`motion.ts`) and the shared components
  added after it was approved (`AccentPresets`, `Entrance`, `ChangeGroups`).

## Phase 6: Widgets (separate, after the app)

`src/features/widget/ui/theme.ts` has its own palette (`NEUTRAL`, accent surface). Map it to the
design system: TTR and season widgets on `board`, the others on `surface`; Barlow in widgets
only if `react-native-android-widget` supports custom fonts, else keep the system font. Preview
via the debug Widget-Vorschau (`WidgetPreview.dc.html`).

### Phase 6 as built

- `src/features/widget/ui/theme.ts` no longer has a palette of its own. `getSurface(kind, dark, accent)` has two
  kinds: `board` (TTR, combo and season widgets, scoreboard tokens `board`, `onBoard`, `boardMuted`, `boardLine`,
  `boardAccent`, `boardPositive`, `boardNegative`, `boardLive`) and `surface` (next match, table, favorites,
  shortcuts and the goal widget: `surface`, `ink`, `inkMuted`, `line`, accent tokens derived with
  `deriveAccentTokens`, `positive`, `negative`, `live`). The old accent colored widget background is gone: the
  user's accent now only appears as text, buttons and bars on the plain surface.
- Every widget has a light and a dark version (`renderWidget` builds both for all eight; the board differs
  between the themes). `WidgetEnv.foreground` was removed.
- Font: the widget library takes a system font, so the widgets keep it (sizes come from `FONT`). Barlow is not
  used in widgets.
- The widget config screen uses `typeStyles`; the dev preview keeps its wallpaper colors as simulation.
- Tests: `ui/theme.test.ts` checks the token mapping and the contrast of text and accent text on both surfaces for
  a preset, a very light and a very dark accent.
- Not verified on a device or launcher: please check each widget in light and dark on the home screen (the debug
  Widget-Vorschau shows all sizes).

## Verification

- Per phase: `npx tsc --noEmit` (0 errors), `npm run lint` (0 problems), `npm test` (all pass).
- Drift check (Python is not installed; use Grep): no `fontSize:` and no `'#rrggbb'` literals
  outside `src/theme` and `src/features/widget` (baseline before Phase 1: 34 files with
  `fontSize`, 8 files with hex: `ActionButton, Badge, ClubLogo, CalendarPickerModal,
  club-details/styles, useOnboarding, settings/utils, app/(tabs)/settings.tsx`).
- Run the app (`npx expo start`, dev client on Android) after Phase 1, 2 and each screen batch:
  compare each screen with its artboard in light and dark (Theme tweak), with a preset accent
  and an extreme custom accent (e.g. `#facc15`, `#111827`), and with a background image set.
- Contrast: unit tests from Phase 1; spot-check text on `board`, `accentSoft`, `liveSoft`.
- Accessibility: touch targets ≥44 px, labels on icon buttons, live state never by color alone.
