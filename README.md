# Grace Bible Ministries — gracebibleministries.org

Static website built with [Astro](https://astro.build) and hosted on Netlify.

- **Staff editing guide:** [EDITING.md](EDITING.md)
- **Instructions for Claude / developers:** [CLAUDE.md](CLAUDE.md)

```bash
npm install
npm run dev            # http://localhost:4321
npm run build          # type-check + production build to dist/
npm run placeholders   # content still needed from the church
```

Content lives in `src/content/` (Markdown) and `src/data/` (site settings). Pushes to `main` deploy
automatically; pull requests get a Netlify Deploy Preview.
