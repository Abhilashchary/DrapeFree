# Contributing to DrapeFree

Keep the basic fitting room free, local and usable without a dedicated GPU. Check [architecture](ARCHITECTURE.md), [current priorities](ROADMAP.md) and [known limitations](CONTINUATION.md) first.

1. Start a focused branch from the current project head. While the first pull request is open, base contributions on feature/local-fitting-room.
2. Use Node 24, run npm run setup, then npm start. Follow [testing](docs/TESTING.md) for all browser engines. Rebuild after changing TypeScript or static files. Do not check in dist, test results or browser downloads.
3. Include a regression test for a bug. Use synthetic streams, original artwork or a checksum-verified optional fixture with documented rights. Never put personal photos, backups, model binaries, credentials or signed URLs in commits, screenshots, logs or issue reports.
4. For model or dependency changes, include source, exact revision, checksum, license, redistribution constraints, resource measurements and offline behavior. Review training-data permissions separately. Keep optional runtimes out of the core. Recheck the installer patch when upstream code changes.
5. Run type checking, linting, build, tests and audits. Record actual device or emulated environment, hardware and unverified cases. Update the changelog and affected instructions. Make independent changes in small commits with a clear review summary.

Use only publicly documented behavior when considering other products. Do not copy code, branding or private interface details. Submit work you have the right to contribute under the [Apache 2.0 license](LICENSE). Follow [security reporting](SECURITY.md) for sensitive issues.
