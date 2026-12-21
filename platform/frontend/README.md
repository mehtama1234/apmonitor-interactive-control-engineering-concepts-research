# Control OS Studio Frontend

This Next.js application exports the public platform pages and the browser-run operator studio at `/studio`.
Public routes include `/`, `/platform`, `/workspaces`, `/trust`, `/learn`, `/projects`, `/atlas`, `/whitepaper`, `/deck`, `/assessment`, and `/api-reference`.

The studio connects to FastAPI through `src/lib/api.ts` and `NEXT_PUBLIC_API_URL`.
Workspace cards link directly into the six diagnostic workspaces.
The catalog badge shows whether the session loaded live data from the API or used the bundled browser snapshot.

Diagnosis workspaces call the API only when site-origin transport and browser consent allow it.
All eight diagnosis flows run parity-tested browser engines with strict response checks.
They attach every result to a Plant Case record even when offline or when remote API consent is off.

Loop Doctor includes a read-only, site-scoped Reliability Memory panel.
It indexes local ordinary Plant Cases or verified casebooks and excludes sealed evaluation cases.
It keeps contradicting examples visible and abstains whenever support is weak or based only on simulated data.

## Visual Kit and Tokens

The visual system uses the generated static Coffee-Cream kit from Signal Desk UI.
The root `scripts/build_site_from_kit.sh` script copies the CSS and fonts into `src/app/` so local and Docker builds share identical assets.
The matching kit commit is pinned in [`site/site.json`](../../site/site.json).
`src/app/studio.css` adapts those tokens and classes for Control OS without breaking the shared theme.

## Build and Offline CLI

Build the static site from this directory:

```sh
npm ci
npm run build
```

For a remote backend, set `NEXT_PUBLIC_API_URL` to the site-approved HTTPS address at build time.
Remote catalog traffic and parsed diagnosis uploads use separate per-origin browser consent toggles.

To query verified Plant Case bundles offline from the command line, run:

```sh
node --experimental-strip-types tools/query-reliability-memory.mjs path/to/plant-casebook.json --tag LC-102 --format text
```

The command verifies canonical SHA-256 digests before indexing.
It exits `0` when evidence supports a match, `2` when it abstains, and `1` on a verification error.
