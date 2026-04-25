# Codex Repo Rules

## UI QA

- After UI edits, run `npm run build` or `npm run dev`.
- Open the site in the browser.
- Verify at `390x844`, `768x1024`, and `1440x900`.
- Open the detail modal and check:
- the photo frame box is centered in the left panel
- there is no extra border/ring/outline
- there is no stray background image at the bottom right
- the carousel stays flat and does not use `perspective` / `rotateY` / `translateZ` / heavy scale
- If any check fails, fix the code and verify again.
- Leave a short diff summary when done.
