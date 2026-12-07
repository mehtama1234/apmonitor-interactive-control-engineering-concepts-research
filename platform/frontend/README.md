# Control OS Studio frontend

This Next.js app exports a static, browser-run studio. It connects to the FastAPI service through `src/lib/api.ts` and `NEXT_PUBLIC_API_URL`. The catalog badge reports whether the current session received its catalog from the API or used the bundled browser snapshot. Diagnosis workspaces call the API only within the per-origin transport and consent rules in the data-flow inventory; the browser kernels and bundled replays remain available offline.

The visual foundation uses the generated static kit from Signal Desk UI. The root `scripts/build_site_from_kit.sh` workflow copies the generated CSS and fonts into `src/app/` so the Next.js and Docker builds use the same pinned assets. The matching kit source commit is recorded in [`site/site.json`](../../site/site.json). `src/app/studio.css` is the app-specific adapter; it uses the kit's theme tokens and component classes while keeping Control OS behavior in this app.

Build the static site from this directory with:

```sh
npm ci
npm run build
```

For a remote API, set `NEXT_PUBLIC_API_URL` to the site-approved HTTPS endpoint at build time. The app keeps remote synthetic catalog/simulator traffic and parsed diagnosis inputs under separate, explicit per-origin browser preferences.
