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

Locally, `scripts/sync-resume.mjs` copies the latest Word document, PDF and preview image from `../../传统简历` into `public/resume/` during development and builds. The editable source is saved as `June-Resume.docx`. GitHub Actions builds the site using the committed files.
