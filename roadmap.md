# Import roadmap

- [x] Confirm permission and inspect the GitHub repository safely.
- [x] Record detected capabilities and migration requirements.
- [x] Copy the app source, assets, export scripts, and required dependencies.
- [x] Run the build, typecheck, and repository tests; repair migration errors.
- [x] Verify the library, document, search, and Freshflix flows on desktop and phone.
- [x] Request the TMDB key securely and verify live movie data.
- [x] Report verified results and the remaining publication step.

# Thumbnail repair

- [ ] Normalize catalog artwork URLs and reuse sibling-release thumbnails.
- [ ] Add cached TMDB artwork fallback for missing or failed local images.
- [ ] Add regression tests and verify cards and movie details on phone and desktop.

# FreshFlix header search

- [x] Fix filter persistence, route header search and shortcuts to the dedicated page, retain local results, and provide online retry; 25 focused tests passed and desktop/phone preview verified.

# English movie import

- [x] Reuse the offline pipeline for category 2 with English title parsing and strict stream validation.
- [x] Crawl all 18 category pages (1,099 releases) and produce an audit report plus a separate link export.
- [x] Inspect the supplied authorized purchase page privately and attempt stream validation without reusing its purchase reference for other movies.
- [ ] Complete stream validation, merge verified movies, and verify playback — blocked by stream HEAD timeouts and source identity/directory review: the supplied page identifies The Get Out (2026), but links to a root-level Bear.Country.2026 MP4 outside the English allowlist; no movie was merged.
