FROM ruby:3.4-slim

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    BUNDLE_PATH=/usr/local/bundle

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    git \
    inotify-tools \
    libffi-dev \
    libssl-dev \
    libyaml-dev \
    pkg-config \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

# Avoid git "dubious ownership" errors with bind-mounted workspace
RUN git config --global --add safe.directory /srv/jekyll

WORKDIR /srv/jekyll

# Pre-install gems in the image layer for fast startup
COPY Gemfile* ./
RUN gem install bundler -v 4.0.3 && bundle install

# Copy entrypoint script into the image and ensure Unix line endings + executable bit
COPY bin/entry_point.sh /usr/local/bin/entry_point.sh
RUN sed -i 's/\r$//' /usr/local/bin/entry_point.sh \
    && chmod +x /usr/local/bin/entry_point.sh

EXPOSE 4000 35729

CMD ["/usr/local/bin/entry_point.sh"]
