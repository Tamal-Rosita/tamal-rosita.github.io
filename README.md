# Tamal Rosita webpage

## Local Development with Docker

Run the Jekyll development server without installing Ruby or Jekyll locally:

```bash
docker compose up
```

Then open [http://localhost:4000](http://localhost:4000) in your browser. Edits to pages, styles, data files, and `_config.yml` reload automatically.

If you update `Gemfile` or `Dockerfile`, rebuild the container image with:

```bash
docker compose up --build
```
