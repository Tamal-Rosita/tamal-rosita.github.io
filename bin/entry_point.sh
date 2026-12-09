#!/bin/bash
set -e

CONFIG_FILE=_config.yml

cleanup() {
  echo "Stopping Jekyll..."
  kill "$jekyll_pid" 2>/dev/null || true
  kill "$inotify_pid" 2>/dev/null || true
  wait "$jekyll_pid" 2>/dev/null || true
  exit 0
}

trap cleanup INT TERM

# Ensure gems match Gemfile (only installs if Gemfile changed since image build)
bundle check || bundle install

start_jekyll() {
  bundle exec jekyll serve \
    --watch \
    --port=4000 \
    --host=0.0.0.0 \
    --livereload \
    --livereload-port=35729 \
    --force_polling \
    --destination /tmp/_site \
    --trace &
  jekyll_pid=$!
}

start_jekyll

while true; do
  inotifywait -q -e modify,move,create,delete,move_self,delete_self "$CONFIG_FILE" &
  inotify_pid=$!
  wait "$inotify_pid" || true

  # Allow atomic editor saves to settle before restarting Jekyll
  sleep 0.2
  echo "Change detected in $CONFIG_FILE, restarting Jekyll..."
  kill "$jekyll_pid" 2>/dev/null || true
  wait "$jekyll_pid" 2>/dev/null || true
  start_jekyll
done
