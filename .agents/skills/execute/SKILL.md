---
name: execute
description: >-
  How to implement a task in Rondhe (React Native + Expo): scoping, worktree workflow,
  Expo-specific rules, verification and commits. The order's prompt says what to build;
  this skill says how. Triggers: "execute", "implement", "build this".
schedule: "When open backlog items, or unchecked phases of a linked plan, are ready for implementation"
---

# Execute

The order's `prompt` or `extra_prompt` is the task. This skill is the process. Work autonomously; never stop to ask the user. Finish the whole task or report exactly why you couldn't.

## 1. Load context

1. Read `AGENTS.md`. Its rules apply to every change (Expo docs first, `npx expo install`, no hand-edited `ios/` or `android/`).
2. Read `brain/index.md` and the brain notes relevant to the task.
3. If the order links a plan, read its overview and the phase you were given.
4. Read the files you will change before changing them.

Write down, in one or two sentences, what will change and what won't. That is your scope.

## 2. Work in a worktree

Never edit files on `main`. Other agents may be running.

- If your working directory is already inside `.worktrees/`, use it.
- Otherwise: `noodle worktree create <short-task-name>`.
- Use absolute paths, or `noodle worktree exec <name> <command...>` for commands. Don't `cd` into the worktree: if it is removed while your shell is inside it, the session dies.
- `node_modules/` is not shared with a new worktree. Run `npm install` inside it (via `noodle worktree exec`) before anything that needs dependencies.

## 3. Implement

Rondhe is an Expo app. Expo changes every SDK, so don't trust memory for any Expo, EAS or React Native API:

- Read the `expo` major version from `package.json`, then fetch `https://docs.expo.dev/versions/v<major>.0.0/` and the page for the API you're using. `https://docs.expo.dev/llms.txt` indexes everything else.
- Add packages with `npx expo install <package>`, never `npm install <package>`.
- Configure native behaviour in `app.json`, `app.config.ts` or config plugins. `ios/` and `android/` are generated; never create or edit them.
- A library with native code won't run in Expo Go. Say so in your yield message when you add one.
- Follow the layout in `AGENTS.md`: screens in `src/app/` (Expo Router), I/O in `src/services/`, pure logic in `src/lib/`, lettering and icons in `src/brand/` and `src/components/`.
- Logic that has a Rust twin (anything reached through `src/lib/core.ts`) changes fixture-first: add the case to `fixtures/`, then change both the Rust code in `rust/` and the TypeScript twin in `src/lib/`. App code imports `src/lib/core.ts`, never `modules/rondhe-core` directly.
- Keep `rondhe-ffi` status codes in step across Rust, `include/rondhe_ffi.h` and the native modules.
- Network services are free OpenStreetMap endpoints listed in `src/services/endpoints.ts`. Respect their fair-use limits; don't add new endpoints elsewhere.
- `README.md` is the Rondhe banner only. Don't add sections to it.
- Secrets (like `GOOGLE_MAPS_ANDROID_API_KEY`) come from `.env`, which is gitignored. Document new variables in `.env.example`; never commit real values.

Stay in scope. No speculative features, compatibility shims or drive-by refactors. Note out-of-scope problems in your yield message instead of fixing them. If the task as written is wrong or impossible, say so rather than quietly building something else.

## 4. Verify

Run these inside the worktree and fix every failure before committing:

| Check | Command | When |
|-------|---------|------|
| Lint, types, tests | `npm run check` | Always (the same as the CI job) |
| Rust | `cargo fmt --all --check`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --workspace --locked` (run in `rust/`) | When `rust/` or `fixtures/` changed |
| Native ABI | `rust/scripts/test-native-abi.sh` | When `rondhe-ffi` or its header changed |
| Dependencies | `npx expo-doctor` | When `package.json` or app config changed |
| Bundle | `npx expo export --platform android --output-dir <temp dir outside the repo>` | When imports, dependencies or config changed |

Add or update Jest tests (`__tests__/` next to the code) for any change to `src/lib/`, `src/services/`, `src/hooks/` or `src/brand/`. If a Rust tool is missing on this machine, say which check you skipped in the yield message; CI runs it.

You can't open the app on a device from here. In the yield message, say what still needs checking by hand (for example "check the permission prompt on iOS").

## 5. Commit

- One commit per logical change, made in the worktree.
- Subject: imperative sentence in plain English, matching the repo history, for example `Add map screen with Apple Maps on iOS and Google Maps on Android`. No `feat:`-style prefixes.
- Body (optional): why, and anything a reviewer must check by hand.
- Never commit `.env`, `node_modules/` or `.noodle/`.

## 6. Merge and yield

1. `noodle worktree merge <name>`. In supervised mode a human approves the merge. Don't push or open pull requests; those are the user's call (and Rondhe PR bodies use the `mattpocock-skills:pr` skill).
2. Emit the yield so the stage completes:

```bash
noodle event emit stage_yield --session "$NOODLE_SESSION_ID" --payload '{"message": "Implemented: <summary>. Verified: <checks run>. Check by hand: <what>."}'
```
