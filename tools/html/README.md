# Production HTML

Run bash tools/html/build.sh /tmp/mazar-build in an isolated cloud build from the repository root. Keep output outside the checkout. The release workflow overlays these five files on a pulled version only during candidate staging. Never push the build directory alone.

Source pages retain their offline fixtures and readable scripts. The production dashboard drops the local mock database. Terser preserves function names and avoids optimizer rewrites. CSS and RTL text spacing remain untouched. Only large embedded PNGs that decode to identical RGBA pixels qualify for lossless WebP. Test official print paths in target browsers before promotion. Console columns show source, stripped/minified and final bytes, then the same three sizes with gzip. These are build estimates before Apps Script adds wrappers and themes.

The editor-only mzRepairLiveBackup_ helper checks the owner, live book and old folder before creating a fresh snapshot and validating its table counts and manifest. Run only after verifying the project, destination and recovery policy. It does not configure schedules or remove old backups. Check failed trigger history and verify a restore in isolation. Never share the raw database to work around staff identity checks.
