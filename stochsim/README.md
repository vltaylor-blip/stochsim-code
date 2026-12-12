# StochSim
Stochastic simulation (Gillespie direct method) for biologists. Runs entirely in the browser.

**Use:** open the GitHub Pages URL. **Run locally:** `python -m http.server` in this folder, then open http://localhost:8000
(opening index.html directly will not work because browsers block module workers on `file://`).

**Deploy:** push to GitHub, then Settings → Pages → deploy from the `main` branch root.

**Tests:** `npm test` (Node 20+, no dependencies). CI runs them on every push.

**V2 reference data:** `pip install tellurium numpy`, then `python tools/make_v2_reference.py` once, and commit
`reference/v2_tellurium.csv`. `reference/v2.ant` is the exported V2 model that Tellurium simulates
(regenerate with `node tools/export-v2.mjs`).
