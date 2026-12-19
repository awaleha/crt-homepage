# awalehassan.com

Personal site, v3 ("Machine Room"). Next.js 16, static export, deployed to Cloudflare Pages.

Live at [awalehassan.com](https://awalehassan.com).

## Stack

- **Next.js 16** (app router, `output: "export"`) + **Tailwind CSS v4**
- Type: Space Grotesk (display) / Geist (body) / JetBrains Mono (machine data only)
- Case studies: MDX via `next-mdx-remote`, with inline SVG diagrams
- No component library; design tokens live in `src/app/globals.css`

## The homepage

The root is a CRT tv in the machine room. The tv starts unplugged; drag or click the
plug into a surge-protector outlet to tune in:

- **home** - live system stories from the stygai-status ticker (the status ladder below)
- **work** - one channel per project, 3 screens per project, with case-study links
- **about** - scrolling about/skills, resume, contact
- **friends** - taped off, keep out
- **gallery** - one photo per channel

Keyboard: `1`-`5` switch outlets, `s` slaps the tv, `space` / arrows change channel or
stat, `m` mutes sound.

## Status ladder

The status data comes from [stygai-status](https://github.com/awaleha/stygai-status)
via Cloudflare KV and a Worker on this zone:

- **live** - `GET /api/status-live` (Worker `worker/status-live/` over KV key
  `status`, `cache-control: public, max-age=30`). A fresh load fetches this first and
  shows `live · <age>`.
- **static** - `GET /api/status`, baked from the Worker at build time by
  `src/app/api/status/route.ts`. Shown as `snapshot · <date>` when the live rung
  fails.
- **offline** - both fetches failed: `status unreachable: no live link, no snapshot`.

`public/status.json` is the build bootstrap only; a build whose Worker fetch fails
bakes it with `bootstrap: true` and logs a warning. `ALLOW_STALE_BUILD=1`
acknowledges a deliberate stale build. `npm run status` refreshes the bootstrap from
the Worker. In dev, `src/app/api/status-live/route.ts` proxies
`STATUS_API_URL` (default `http://stygai-status:9798`); in production it exports a
404 and the Worker owns the path at the edge.

One validator, `src/lib/status-contract.mjs` (`isStatusPayload`), is shared by both
routes, the client, and `scripts/fetch-status.mjs`. `npm run check:contract` tests
the golden fixture (`src/lib/status-fixture.json`) and the bootstrap.

The Worker deploys on `worker/status-live/**` changes to `main` via
`.github/workflows/worker.yml` (secrets `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`). Homepage reads the internal flat view at
`http://stygai-status:9798/api/homepage`; the site never talks to KV directly.

## Resume

`public/resume.html` is generated from career-ops (`~/career-ops/cv.md`,
`config/profile.yml`, and the Machine Room CV template):

```sh
npm run resume
```

## Development

No node on the host - everything runs in the dev container:

```sh
docker run -d --name site-dev --network traefik_proxy \
  -p 127.0.0.1:3050:3000 \
  -v "$(pwd)":/app -w /app node:22 sleep infinity
docker exec site-dev npm install
docker exec site-dev npm run dev   # http://127.0.0.1:3050
```

Tailnet preview: `tailscale serve --bg --https=8443 http://127.0.0.1:3050`, then open
the tailnet URL it prints.

## Build

```sh
docker exec site-dev sh -c "npm run build"
```

Content lives in `src/resources/content.ts` and `src/app/work/projects/*.mdx`.

## License

The source code is licensed under the MIT License. See [LICENSE](LICENSE).

Photographs, gallery images, and written content are © 2026 Awale Hassan and may not
be reused without permission.

## Private assets

Gallery photos and the power-up videos are not stored in this repo. They live in the
private `awaleha/crt-assets` repo (`images/gallery/` and `mock/videos/`). The Cloudflare
Pages build clones it with a read-only deploy key (`ASSETS_DEPLOY_KEY_B64` secret) and
overlays both trees into `public/` before `npx next build`; paths stay
`/images/gallery/*` and `/mock/videos/*`.

Local dev needs the overlay once:

```sh
git clone git@github.com:awaleha/crt-assets.git /tmp/crt-assets
mkdir -p public/images public/mock
cp -r /tmp/crt-assets/images/. public/images/
cp -r /tmp/crt-assets/mock/. public/mock/
```
