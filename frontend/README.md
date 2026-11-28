# RepoReady Frontend

React + Vite + JavaScript (JSX) + Tailwind CSS v4 client for RepoReady.

- **Setup / script docs:** see the root [README.md](../README.md)
- **Architecture:** see [ARCHITECTURE.md](../ARCHITECTURE.md)
- **Progress:** see [PROJECT_STATUS.md](../PROJECT_STATUS.md)

## Scripts

```bash
npm run dev      # start the Vite dev server
npm run build    # production build (vite build)
npm run lint     # oxlint
npm run preview  # serve the production build locally
```

## Notes

- Tailwind v4 is configured CSS-first in `src/index.css` via the `@tailwindcss/vite` plugin — there is no separate CSS compilation step.
- `src/mocks/` contains **development-only** mock data and must never be imported by production services.