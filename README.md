# wdfuare.com — June's Portfolio

Personal portfolio website for **June (UI/UX Designer & Engineer)**, deployed to [wdfuare.com](https://wdfuare.com) via GitHub Pages.

## Routes Preserved

- `/` — Main portfolio (Hero, Motion Gallery, About Me & Resume Dialog, Capabilities, Projects, Contact)
- `/quota/` — Quota Board interactive product showcase & live demo (`public/quota/`, preserved byte-for-byte)

## Development

```bash
npm install
npm run dev      # http://127.0.0.1:5185/
npm run build    # Type-checks and outputs to dist/
npm run preview  # http://127.0.0.1:5186/
```

## Traditional Resume Sync

Locally, `scripts/sync-resume.mjs` automatically syncs the latest PDF or image from `../../传统简历` (`作品集/传统简历`) into `public/resume/` during `dev` and `build`. In CI environments (GitHub Actions), it detects any resume assets committed inside `public/resume/` without modifying the repository outside the workspace.
