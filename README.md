# kibit

725 hackable pixel dudes across 37 worlds — packaged as a zero-dependency multi-framework JavaScript library (`packages/kibit`) plus the interactive full-viewport pixel constellation studio (`web`).

## Structure

- `packages/kibit` — Publish-ready `kibit` package with `2d`, `3d`, and `dither` flavors, live mouse/click/hover/eye-track interactions, Web Audio chiptune sound effects, and React, Vue 3, Svelte, and Elm adapters/generators (0 font coupling).
- `web/src` — Active React 19 + TypeScript studio with the full-viewport canvas constellation, live inspector, search, framework code panels, and 16×16 pixel hack editor.
- `web/reference` — Reference manifests and configuration for the React website.

The active website is the preserved React implementation. The Elm experiment and its generated assets have been removed.

## Quick Start

```bash
bun install
bun run dev
```

## Scripts

```bash
bun run build
bun run test
bun run pack:check
```

## Publishing to the npm Registry

The Tangled source repository is private; the package is public on the npm registry. Bun uses your saved registry credentials and may prompt for a 2FA OTP.

```bash
bun run publish:pkg
```

## LLM Endpoints

- `/llms.txt` provides the generated summary index.
- `/llms-full.txt` provides the complete catalog and usage examples.
