# Third-party software and asset notices

Inventory based on the checked-in source and package lockfile. Recheck this list when dependencies or assets change.

## Application dependencies

The project uses Supabase JavaScript packages (`@supabase/supabase-js` and its `@supabase/*` packages), Vite, TypeScript, esbuild, Rollup, PostCSS, and their locked transitive packages. The checked lockfile identifies these package licenses as MIT, Apache-2.0, ISC, BSD-3-Clause, or 0BSD. See each package's `LICENSE` file in `node_modules` or its upstream repository for exact notices and terms. This summary is not a substitute for distributing any required license text.

## Fonts

- Hanken Grotesk — SIL Open Font License 1.1.
- DM Mono — SIL Open Font License 1.1.
- Gabarito — SIL Open Font License 1.1.

The app requests these families from Google Fonts. Keep the relevant OFL notices with distributed font files if self-hosting or bundling them, and follow the OFL reserved-name terms where applicable.

## Icons and other media

The source includes project SVG icon markup and tech-stack logo SVGs. The codebase review did not find audio/music assets. Verify the origin, exact license, attribution requirements, and trademark rules for each externally sourced logo before redistribution; a logo's source-code license does not grant rights to use its trademark as an endorsement.

## Runtime service providers

Supabase provides Auth, Postgres, and Storage. Vercel hosts the site. Google Fonts serves fonts. Provider services are governed by their separate terms and privacy notices; these are not bundled open-source packages.
