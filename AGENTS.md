This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npm test                    # unit tests (jest-expo)
npm run check               # lint + typecheck + tests, the same as CI
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Rust core

Platform-independent logic lives in the Rust workspace in `rust/`. Each function there has a TypeScript twin in `src/lib/`, and both run the same cases from `fixtures/`. To change a behaviour, add the case to the fixture first, then change both implementations.

```bash
cd rust
cargo fmt --all            # format
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace     # unit tests + shared fixtures
scripts/test-native-abi.sh # call the library from C and from Java (JNI)
scripts/build-android.sh <out>  # librondhe_ffi.so per ABI (needs NDK + cargo-ndk)
scripts/build-ios.sh <out>      # RondheFFI.xcframework (macOS + Xcode)
```

`rondhe-core` is safe Rust only. `rondhe-ffi` is the native boundary: a C ABI for Swift (`include/rondhe_ffi.h`, hand-written and checked by the C test) and JNI entry points for Kotlin. Its status codes must stay in step across Rust, the header, and the native modules.

The app reaches Rust through the local Expo module in `modules/rondhe-core` (autolinked from `modules/`). App code imports `src/lib/core.ts`, never the module directly: it uses Rust when the module is linked and falls back to the TypeScript twin in Expo Go. Native builds compile the Rust library from source, so no binaries are committed:
- **Android**: a Gradle task. Needs `rustup`, the Android Rust targets and `cargo-ndk` (see `rust/scripts/build-android.sh`). Without them the build carries on, and the app falls back to TypeScript.
- **iOS**: a CocoaPods script phase. Needs `rustup` and the iOS Rust targets (see `rust/scripts/build-ios-xcode.sh`). Without them the build fails, because the library is linked statically.
- **EAS Build**: `scripts/eas-build-pre-install.sh` runs first, through the `eas-build-pre-install` script in `package.json`. It installs rustup, the targets for `EAS_BUILD_PLATFORM`, and cargo-ndk on Android.

## App layout

- `src/app/`: screens. `index` plans a walk (search, "wander" toggle, route preview), `walk` guides it turn by turn, `suggest` (a modal) saves a place someone recommends.
- `src/services/`: I/O. Place search (Photon), interesting places (Overpass), walking directions (OSRM foot), and suggestions stored on the device with `expo-file-system`. Endpoints are in `src/services/endpoints.ts`; they are free OpenStreetMap services with fair-use limits, so move to a paid or self-hosted instance before a public release.
- `src/lib/`: pure logic. `wander.ts` (which stops to visit) and `route.ts` (where the walker is on the line) are twins of the Rust core; reach `planWander` through `src/lib/core.ts`.
- `src/brand/` and `src/components/`: the Rondhe Hand lettering (ported from `brand/rondhe-hand.html`), hand-drawn icons, and the ink pill button.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

Profiles in `eas.json`: `development` (with the dev client, for devices), `preview` (internal distribution, no dev tools), `production` (for the stores; the build number is kept and increased on Expo's servers), and `development-simulator` / `preview-simulator` for the iOS Simulator. Before the first iOS build for a device or the App Store, set `ios.bundleIdentifier` in `app.json` to an identifier you own.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Brain

The `brain/` directory is an Obsidian vault — persistent memory across sessions.

- **Read first.** Read brain files relevant to your task before acting.
- **Write** after mistakes, corrections, or notable codebase learnings.
- **Structure:** One topic per file. Directories with `[[wikilink]]` indexes — no inlined content.
- **Maintain:** Delete outdated notes and stale artifacts.
