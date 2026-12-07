# Control OS Studio frontend

This Next.js app exports public product pages at `/`, `/platform`, `/workspaces`, and `/trust`, plus the browser-run operator studio at `/studio`. The studio connects to FastAPI through `src/lib/api.ts` and `NEXT_PUBLIC_API_URL`; workspace directory entries deep-link into its six workspaces. The catalog badge reports whether the current session received its catalog from the API or used the bundled browser snapshot. Diagnosis workspaces call the API only within the per-origin transport and consent rules in the data-flow inventory; all eight diagnosis paths (including Loop Doctor LPM and excitation characterization) have parity-tested browser kernels, strict response validators, and Plant Case event attachment when offline or when API consent is disabled. Loop Doctor also includes a read-only, site-scoped Reliability Memory panel that indexes local ordinary Plant Cases or verified casebooks, excludes sealed shadow cases, keeps counterexamples visible, and abstains on low-support or simulated-only matches.

The visual foundation uses the generated static kit from Signal Desk UI. The root `scripts/build_site_from_kit.sh` workflow copies the generated CSS and fonts into `src/app/` so the Next.js and Docker builds use the same pinned assets. The matching kit source commit is recorded in [`site/site.json`](../../site/site.json). `src/app/studio.css` is the app-specific adapter; it uses the kit's theme tokens and component classes while keeping Control OS behavior in this app.

Build the static site from this directory with:

```sh
npm ci
npm run build
```

For a remote API, set `NEXT_PUBLIC_API_URL` to the site-approved HTTPS endpoint at build time. The app keeps remote synthetic catalog/simulator traffic and parsed diagnosis inputs under separate, explicit per-origin browser preferences.

To query verified Plant Case bundles or Casebooks offline from the command line (verifying canonical SHA-256 digests before indexing; exit `0` supported, `2` abstained, `1` verification failure):

```sh
node --experimental-strip-types tools/query-reliability-memory.mjs path/to/plant-casebook.json --tag LC-102 --format text
```
