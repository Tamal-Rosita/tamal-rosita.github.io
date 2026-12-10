# Tamal Rosita — Dev Tools & Local Preview

Dev-only scripts and dependencies live in `tools/`. This directory is excluded from Jekyll builds (`_config.yml`) and Docker images (`.dockerignore`), so nothing here is ever deployed to GitHub Pages.

## 1. Node Tooling Setup

Install dev-only dependencies (`sharp`, `js-yaml`) inside `tools/`:

```bash
npm --prefix tools install
```

Available verification scripts (populated by Wave 1+ issues):

```bash
npm --prefix tools run check:i18n     # TR-H2: validate _data/i18n/{en,es}.yml parity
npm --prefix tools run check:games    # TR-D1: validate _projects/*.md schema & covers
npm --prefix tools run check:images   # TR-F6: verify asset manifest & byte budgets
```

## 2. Native Jekyll Build & Live Preview (Ruby 3.4+)

If Ruby and Bundler are installed natively on the host with gems vendored under `vendor/bundle`:

```bash
# Install / update bundled gems (includes erb, webrick, csv for Ruby 3.4+)
BUNDLE_PATH=vendor/bundle bundle install

# Clean one-shot build check
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site

# Local live-reload server (http://localhost:4000)
BUNDLE_PATH=vendor/bundle bundle exec jekyll serve --livereload
```

## 3. Docker Preview Workflow

Alternatively, run Jekyll inside Docker (`Dockerfile` + `docker-compose.yml`):

```bash
# Live-reload dev server at http://localhost:4000 (livereload on port 35729)
docker compose up

# Rebuild image if Gemfile or Dockerfile changes
docker compose up --build

# Clean one-shot build check
docker compose run --rm jekyll bundle exec jekyll build --destination /tmp/_site
```

> **Artix Linux (runit) note:** The runit service name for Docker is `docker` (not `dockerd`):
> ```bash
> sudo sv status docker
> sudo sv up docker
> ```
> Ensure your user belongs to the `docker` group (`sudo usermod -aG docker "$USER"`) if `/var/run/docker.sock` permission is denied.
