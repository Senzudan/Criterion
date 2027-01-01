# Criterion site

A dependency-free static site for the Criterion project portal.

## Sections

- Overview
- Projects directory
- Wiki / knowledge base
- Research and evaluation
- Mission and product standards

## Preview locally

From the repository root:

```bash
python -m http.server 8000 --directory site
```

Open `http://localhost:8000`.

The repository currently has GitHub Pages disabled. The site files are ready for static hosting, but public deployment requires enabling Pages in repository settings and selecting a deployment workflow. The site does not make network requests except links opened by the reader to GitHub and the cited policy/dataset pages.
