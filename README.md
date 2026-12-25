# StaffKhata

Staff attendance, advances, payments and wage hisab for small shops — built with **React Native + Expo (SDK 55)**, **Expo Router**, **Reanimated** and **Firebase Auth + Cloud Firestore**. The app ships pointed at the **StaffKhata** Firebase project (`staff-khata-6ee91`) and is also usable fully offline in **Local Demo mode**.

🌐 **Live web app:** https://staff-khata-6ee91.web.app (Firebase Hosting, same codebase)

Owners track staff daily attendance (Full / Half / Absent), record advances (`Liya` / `Jama`) and cash/bank payments, and see each worker's remaining balance (`Baki`) for a Part 1, Part 2, Full Month or All-time scope. Staff can open a read-only phone portal that shows only the months the owner has published.

---

## Features

- **Owner login** (Shop code + Username + Password) and **Staff login** (Shop code + Phone).
- **Attendance** — Part 1 (days 1–15) / Part 2 (days 16–end) and Full Month Matrix, tap-to-cycle Full → Half → Absent, `Mark All Present`, per-day marking.
- **Hisab** — per-staff wage, advances taken/repaid, cash/bank payments, and `Baki` for the selected scope (Part / Month / All).
- **Payments** — record cash or bank payments, filter by `All / Cash / Bank`, delete entries with confirmation.
- **Staff directory** — add/edit/remove staff, quick roles, phone and daily rate, staff detail page, reset phone login.
- **Advance / Jama dialog** and **Payment dialog** with quick reasons/notes chips.
- **Staff phone views sync** — publishes each active staff member's monthly snapshots to `staffDirectory` so the staff portal can show the same numbers; reset/delete the published login when needed.
- **Shop details** — edit shop name in both modes; shop code is editable only in Local Demo mode (permanent in Firebase mode so logins keep working).
- **Light / dark theme** (follows system) and **responsive layout** — bottom tab bar on phones; a left navigation rail replaces it at ≥ 700 dp; content is capped at 760 dp (owner) / 720 dp (staff portal); touch targets are at least 48 dp.
- **Typefaces** — Plus Jakarta Sans (display), DM Sans (body), JetBrains Mono (numbers).
- **Motion** — auth backdrop orbs/dots and ripples, logo spin/burst, shimmer, sliding owner/staff toggle, error shake, spring presses, animated tab switches and dialog sheets (Reanimated).
- **Firebase Cloud mode on by default** — owner khata syncs in real time through Firestore and staff phones read the owner-published directory from any device.
- **Local Demo mode** — set `EXPO_PUBLIC_LOCAL_MODE=1` to run with no backend at all; data is stored on-device with AsyncStorage and the full owner + staff flow works (including a read-only staff portal).

---

## Quick start (Expo Go)

Requirements: Node.js LTS (Node 24+ recommended) and the **Expo Go** app on your phone (Android / iOS).

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). For a phone on a different network:

```bash
npx expo start --tunnel
```

The app starts in **Firebase Cloud mode** connected to `staff-khata-6ee91` — create an owner account (any shop code 4–10 letters/numbers, username, password), add staff, and everything syncs to Cloud Firestore. No `.env` or `google-services.json` is required for Expo Go. Prefer a purely local run? Start with `EXPO_PUBLIC_LOCAL_MODE=1 npx expo start` (or put `EXPO_PUBLIC_LOCAL_MODE=1` in `.env`).

### Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server (QR code for Expo Go) |
| `npm run android` / `npm run ios` / `npm run web` | Start on Android device/emulator, iOS simulator, or browser |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run export:web` | Static web export into `dist/` (used for browser testing / hosting) |
| `npm run assets` | Regenerate the icon / splash / adaptive-icon JPG/PNG assets from SVG with `sharp` |
| `npm run deploy:rules` | Deploy `firestore.rules` + indexes to `staff-khata-6ee91` (needs `npx firebase-tools login`) |
| `npm run deploy:hosting` | Export the web build and deploy it to https://staff-khata-6ee91.web.app (needs login) |

### Build an installable Android APK (EAS)

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

`eas.json` defines the `preview` profile with `buildType: "apk"`. The built-in Firebase web config (public client keys) is compiled in, so the APK connects to `staff-khata-6ee91` without extra EAS environment variables.

---

## Backend modes

### 1. Firebase Cloud mode (default)

`src/firebase/config.ts` carries the public web-app config for the **StaffKhata** project (`staff-khata-6ee91`, web app "StaffKhata", App ID `1:380112993829:web:5cb2117316b147f33949cc`) and targets the `(default)` Firestore database, so **no `.env` is needed**. To point at a different project or web app, copy `.env.example` to `.env` and override the `EXPO_PUBLIC_*` values, then restart the dev server (`npx expo start --clear`).

Project checklist (already provisioned for `staff-khata-6ee91`):

1. **Authentication → Sign-in method → Email/Password**: enabled (one-time console toggle — the free Spark plan only allows initializing Authentication from the Firebase Console).
2. **Firestore Database**: `(default)` database created in `asia-south1`; **security rules and indexes deployed** with `npm run deploy:rules` (which runs `firebase deploy --only firestore --project staff-khata-6ee91`). No composite indexes are required.
3. **Hosting**: site `staff-khata-6ee91` serves the web export at https://staff-khata-6ee91.web.app with SPA rewrites from `firebase.json`; deploy with `npm run deploy:hosting`. (Firebase CLI needs a one-time `npx firebase-tools login`.)
4. **Web app**: registered under Project settings → Your apps. For Expo Go on a physical device no SHA-1 / `google-services.json` is needed for Email/Password Auth (Google Sign-In is not used).

To use a different project: override the env values, enable Email/Password in that project's console, create its Firestore database, update the project ID in the deploy scripts (or run `firebase deploy` with `--project <id>`), and deploy the rules. For a named (non-default) database, also set `EXPO_PUBLIC_FIRESTORE_DATABASE_ID`.

### 2. Local Demo mode

Set `EXPO_PUBLIC_LOCAL_MODE=1` (or leave the API key / App ID empty) to bypass Firebase entirely. The app never touches the Firebase SDK; everything is stored in AsyncStorage under `@staffkhata/...` keys:

- Owner registration and sign-in are verified locally (username + shop code + password). This is a **local convenience lock, not real authentication**.
- Staff sign in with shop code + phone against the local staff list; the portal reads the same on-device data, read-only.
- Data stays on that device/browser profile. To reset, sign out and clear the app's storage (or create a new shop code).
- In this mode only, the shop code can be changed later in **Shop details**.

#### How cloud identities work

| Role | Auth email | Password |
| --- | --- | --- |
| Owner | `<username-slug>.<shopcode>@staffkhata.app` (lowercase; slug = `a-z0-9._-`) | Chosen by the owner at first sign-in (≥ 6 chars) |
| Staff | `staff.<normalized-phone>.<shopcode>@staffkhata.app` | Deterministic companion password derived from shop code + phone (`staffAuthPassword` in `src/utils/keys.ts`) |

- **Owner first sign-in** tries `signInWithEmailAndPassword`; if the account doesn't exist yet it creates it and then runs a transaction that atomically reserves `shopCodes/{shopCode}` (`ownerUid = auth.uid`) and creates `users/{uid}` (`shopCode`, `shopName`, timestamps). A shop code already claimed by a different owner is rejected with a clear message. Signing in again with the same username + shop code + password loads the same khata; wrong password shows an error and signs the temporary session out.
- **Staff sign-in** creates or signs in the deterministic staff account, reads `staffDirectory/{lookupKey}` (must exist, be active, and match shop code + phone), writes its UID binding (`boundUid`, `lastLoginAt`) onto that entry, and saves `staffLinks/{uid}`.
- **Sync Staff Phone Views** (FAB or Staff tab): owner reads each existing `staffDirectory/{lookupKey}` to preserve any `boundUid`, then batch-writes the directory entry and one `months/{monthKey}` snapshot per collected month (attendance, advances, payments, shop/staff info). Changing a staff member's phone or deleting the staff member removes the old published login entry in the background; use **Reset Phone Login** to revoke a login directly.
- **Reset Phone Login** clears the published directory entry (`staffDirectory/{lookupKey}` + its `months`). The old staff login can no longer read month snapshots; the owner must tap **Sync Staff Phone Views** again to re-publish the entry, after which the staff member signs in again to re-bind.
- **Shop code** is permanent in Firebase mode (it is encoded in both login emails); only the shop name can be edited. In Local Demo mode the shop code can be renamed and local data is moved to the new code.

---

## Data model (Firestore)

```
users/{uid}                                  owner profile: shopCode, shopName, createdAt, updatedAt
users/{uid}/staff/{staffId}                  staff member: name, role, phone, dailyRate, active
users/{uid}/attendance/{staffId}_{monthKey}  { staffId, monthKey, days: { "1": "P"|"H"|"A", ... } }
users/{uid}/advances/{advanceId}             { staffId, monthKey, halfKey, dateKey, type: TAKEN|REPAID, amount, reason }
users/{uid}/payments/{paymentId}             { staffId, monthKey, halfKey, dateKey, mode: CASH|BANK, amount, note }
shopCodes/{shopCode}                         { ownerUid, shopName, updatedAt }   permanent reservation
staffDirectory/{lookupKey}                   { lookupKey, shopCode, shopName, staffId, staffName, role, phone,
                                               dailyRate, active, boundUid, lastLoginAt?, updatedAt }
staffDirectory/{lookupKey}/months/{monthKey} { ...published month snapshot: days, advances, payments, info, updatedAt }
staffLinks/{staffUid}                        { lookupKey, shopCode, phone, staffName?, updatedAt }
```

- `lookupKey = <SHOPCODE>_<normalizedPhone>`; phone input accepts 7–15 digits and is normalized to its last 10 digits (so keys carry 7–10 digits). `shopCode` is uppercase A–Z/0–9, 4–10 chars.
- `halfKey = <monthKey>_H1|H2` and `monthKey = YYYY-MM`; attendance doc IDs are `${staffId}_${monthKey}`.

### Security rules overview (`firestore.rules`)

- `/users/{uid}` and its subcollections: readable/writable only by `request.auth.uid == uid`. Owner profile creation is validated and must be paired with the `shopCodes` reservation in the same transaction; updates may change only `shopName`/`updatedAt`.
- `/shopCodes/{shopCode}`: any signed-in user can `get` a single code (needed by the sign-in transaction), never list. Creation requires the matching owner profile write in the same transaction (`getAfter`) and no updates/deletes are allowed.
- `/staffDirectory/{lookupKey}`: any signed-in account can `get` one entry by its exact key, never list. Only the owner whose `users/{uid}.shopCode` matches the key prefix can create/replace/delete; middleware batch writes are kept at 8 operations so rule access-call budgets (20 per batch) are never exceeded. A staff account may update only `boundUid` + `lastLoginAt`, only on its own matching entry (matching deterministic staff email, active entry, previously unbound or bound to itself, `boundUid` set to its own UID).
- `/staffDirectory/{lookupKey}/months/{monthKey}`: reads (`get`/`list`) allowed only to the owning shop's owner or to a staff account whose `staffLinks/{uid}.lookupKey` matches **and** whose directory entry is still bound to its UID; writes are owner-only.
- `/staffLinks/{staffUid}`: self-only, never listable; the record must match the caller's deterministic staff email (`staff.<phone>.<shopcode>@staffkhata.app`).
- Everything else is denied. Rules access-call limits: 10 per single-document read/query and 20 per transaction/batched write.

---

## Formulas

- **Gross wage**: `Math.floor((totalHalves * dailyRate + 1) / 2)`, where each Full day = 2 halves, Half day = 1 half, Absent = 0. This is exact for any integer rate/halves and avoids floating-point `.5` issues (equivalent to `Math.round(totalHalves * dailyRate / 2)`).
- **Baki (balance)**: `gross - advanceTaken + advanceRepaid - cashPaid - bankPaid`.
  - `Liya` = advance taken by staff (negative to Baki); `Jama` = advance repaid by staff (positive to Baki).
  - Negative Baki means the owner has paid/advanced more than earned so far; positive means the shop still owes the staff member.
- **Scope**: `Part` = days of the active part + entries whose `halfKey` belongs to that part; `Month` = all days in the month + entries with that `monthKey`; `All` = every attendance month + every entry.
- **Currency**: `Intl.NumberFormat('en-IN')` → `₹1,23,456` style grouping.

---

## Project structure

```
app/                                  Expo Router routes
  _layout.tsx                         Providers, fonts, theme, splash
  index.tsx                           Auth screen (owner/staff toggle)
  (owner)/_layout.tsx                 Owner guard + OwnerDataProvider
  (owner)/(tabs)/_layout.tsx          Tabs on phones, navigation rail at ≥700dp
  (owner)/(tabs)/attendance.tsx       Attendance screen
  (owner)/(tabs)/hisab.tsx            Hisab screen
  (owner)/(tabs)/payments.tsx         Payments screen
  (owner)/(tabs)/staff.tsx            Staff directory screen
  (owner)/staff/[id].tsx              Staff detail screen
  portal.tsx                          Read-only staff portal
  +not-found.tsx                      Fallback route
src/
  components/                         UI primitives, shared components, owner shell, auth visuals
  components/dialogs/                 Staff, Advance/Jama, Payment, Shop Details, Confirm + AppDialog
  screens/                            Screen implementations used by the route files
  providers/                          AuthProvider, OwnerDataProvider, CycleProvider, ToastProvider, DialogProvider
  storage/localStore.ts               AsyncStorage persistence for Local Demo mode
  firebase/                           Lazy client init, env config, friendly error mapping
  theme/                              Light/dark palettes, typography, spacing
  utils/                              Key/date helpers, wage/balance math, haptics
  types/khata.ts                      Shared types
firestore.rules / firebase.json / firestore.indexes.json
assets/images/                        icon, splash, adaptive-icon
scripts/generate-assets.mjs           Rebuilds image assets with sharp (devDependency)
.env.example                          Firebase env template
```

---

## Notes and limitations

- **Local Demo mode is not secure**: credentials are verified on-device and the staff portal reads local data. Use Firebase mode for real multi-device payroll.
- **Firebase mode staff login is phone-only by design** (shop code + phone). Its deterministic companion password is derived from the shop code and phone (not a secret); the rules bind each staff entry to its deterministic principal so one staff account cannot read another's month snapshots, and owners can revoke a phone login with **Reset Phone Login**. If you need stronger staff authentication, replace the deterministic password with an owner-set PIN/password and adjust the staffLink rules accordingly. Keep shop codes and phone numbers reasonably private.
- Any signed-in account can fetch a single `staffDirectory/{lookupKey}` document by exact key (required before a staff account has a link), but cannot list the collection. The directory only contains the minimal details needed by the read-only portal.
- The owner's `shopCodes` reservation and `/users/{uid}` profile are created atomically on first sign-in; the shop code cannot be changed afterwards in cloud mode.
- The Firebase web config in `src/firebase/config.ts` is a **public client config** (safe to ship; access is controlled by `firestore.rules`). Never put a service-account key in the app.
- `sharp` is a dev dependency used only by `npm run assets`; it is not bundled into the app.
- The staff portal is read-only and only shows months the owner has published with **Sync Staff Phone Views**.
- Firestore database region `asia-south1` (Mumbai) is permanent for this project.

---

## Troubleshooting

- **App unexpectedly runs in Local Demo mode** — `.env` sets `EXPO_PUBLIC_LOCAL_MODE=1` or empties `EXPO_PUBLIC_FIREBASE_API_KEY` / `EXPO_PUBLIC_FIREBASE_APP_ID`, or the dev server cached old env. Restart with `npx expo start --clear`.
- **"Firebase Authentication is not configured for this project"** — Email/Password sign-in isn't enabled yet. Open Firebase Console → Authentication → Get started, then Sign-in method → Email/Password → Enable → Save.
- **`Missing or insufficient permissions` in Firebase mode** — rules weren't deployed to the `(default)` database (`npm run deploy:rules`), Email/Password isn't enabled, or `EXPO_PUBLIC_FIRESTORE_DATABASE_ID` doesn't match `firebase.json`. A newly created owner may also need a fresh sign-in after a rules deploy.
- **Staff login says "Sync Staff Phone Views"** — the owner must add the staff member with a valid 7–15 digit phone, then tap **Sync Staff Phone Views** (FAB or Staff tab) before the phone can sign in.
- **Shop code already used** — another owner account already reserved that code in `shopCodes`; choose a different code (or sign in with the original username + password). Both the username and shop code must match the account created on first sign-in — a new username on an already-claimed shop code cannot take it over, and a failed first-time sign-in rolls back the fresh Auth account instead of leaving an orphan login behind.
- **Web export is stale** — Expo bakes `EXPO_PUBLIC_*` values in at export time, so `npm run export:web` always clears the Metro cache (`--clear`) and rebuilds `dist/`. Redeploy with `npm run deploy:hosting`.
- **Icons or fonts show as boxes on Firebase Hosting** — Expo exports font files under `dist/assets/node_modules/...`. Never add `**/node_modules/**` to `hosting.ignore` in `firebase.json`; doing so excludes the fonts from the deploy and the SPA rewrite then answers font requests with `index.html` (`text/html`). Keep the current ignore list (`firebase.json`, `**/.*`).
- **`[Reanimated] Reading from value during component render` warnings** — do not pass a `SharedValue` directly in an inline style (e.g. `style={{ transform: [{ scale: entranceScale }] }}`) and don't read `.value` or call `.get()` inside a component body. Create an animated style with `useAnimatedStyle(() => ({ transform: [{ scale: entranceScale.value }] }))` and pass that instead. Don't silence strict mode to hide these; fix the read site.
