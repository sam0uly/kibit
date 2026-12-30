# kibit Repository Rules

## Code Quality

- Zero code comments in source files (`packages/kibit/src`, `packages/kibit/scripts`, `web/src`, `web/scripts`, `web/index.html`, CSS). Keep code self-explanatory through clear naming and small functions.
- Strict TypeScript with zero unused locals, parameters, or dead modules applies to `packages/kibit` and the active React website in `web/src`.
- Keep `packages/kibit` zero-dependency at runtime.
- No unused assets, stale lockfiles, or orphaned routes.

## Pixel Art and Worlds

- Every dude grid must be an exact `16x16` matrix using only `.`, `P`, `S`, `H`, `A`, `B`, `E`, `M`.
- Every dude must have at least 2 eye pixels (`E`) for cursor eye-tracking.
- Every world must be registered in `AGENT_CATEGORIES` (`packages/kibit/src/core/types.ts`), exported from its own pack file under `packages/kibit/src/core/packs/<world>.ts`, and wired into `packages/kibit/src/core/icons.ts`.
- Explicit `shade` and `highlight` colors on a dude palette are preserved in `2d` mode; dudes without explicit overrides collapse to `primary` in `2d` mode.
- Every dude should have a lowercase natural name entry in `web/src/data/dudeNames.ts`.
- Update dude/world counts across `packages/kibit/tests/kibit.test.mjs`, `packages/kibit/package.json`, `packages/kibit/README.md`, `README.md`, and `web/index.html` whenever worlds or dudes change.

## Studio Architecture (React + TypeScript)

- The active studio is the React implementation in `web/src/`, built by `web/vite.config.ts` with the React plugin.
- Stage sprite sizes must snap to whole multiples of `16px` with image smoothing disabled and pixelated rendering.
- World selection must stay synced with the URL (`/?world=<id>`, omitted for `all`) and respond to browser back/forward navigation.
- The 16x16 pixel hack grid must use exact integer cell dimensions (`box-sizing: content-box`, `14px` cells) with border-compensated pointer hit-testing.
- Keep `web/public/llms.txt` and `web/public/llms-full.txt` auto-generated from compiled `packages/kibit/dist/core/index.js` on every `dev` and `build`.
- OG images (`web/public/og.png`) use the **Jersey 15** display font at `1200x630`.
- Preserve the original canvas rendering, cached sprites, pointer capture, Web Audio, and clipboard behavior. Do not replace them with a simplified renderer.

## Verification

Run before committing or deploying:

```bash
bun run test
bun run build
bunx tsc -p packages/kibit/tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters
bunx tsc -p web/tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters
```

## Git and Commits

- Use Conventional Commits: `type(scope): imperative lowercase subject` under 72 characters, no trailing period.
- Valid types: `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `chore`, `build`, `ci`, `style`.
- Never use em dashes in commit messages or PR descriptions. Use commas, parentheses, or periods instead.
- Never add attribution trailers (`Co-authored-by`, `Generated with`, model names, or agent names).
- Keep commits isolated to one concern per commit and always keep the tree buildable at the tip.
- Never commit or push unless explicitly requested.

## Publishing and Deployment

- Source repository is hosted privately on Tangled (`samouly.dev/kibit`).
- Use Bun 1.4.4 and `bun.lock` for all installs, scripts, tests, packing, and publishing. Do not use npm, npx, or `package-lock.json`.
- The `kibit` package is published publicly to the npm registry via `bun run publish:pkg` (requires registry credentials and possibly a 2FA OTP).
- Production studio is hosted on Fly.io (`kibitars` at `https://kibitars.fly.dev/`) via `flyctl deploy --app kibitars --config fly.toml`.
