# Hylo server with the embedded Axle agent.
# Persistent state lives in /data (HOME): server config and key, vault, and Axle sessions.

FROM golang:1.26-alpine AS build
RUN apk add --no-cache g++ musl-dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG VERSION=dev COMMIT=unknown BUILD_DATE=unknown
ARG MODULE=github.com/hardhacker/hylo
RUN CGO_ENABLED=1 GOWORK=off go build -trimpath -buildvcs=false \
      -ldflags "-s -w -linkmode external -extldflags -static \
        -X $MODULE/internal/build.Version=$VERSION \
        -X $MODULE/internal/build.Commit=$COMMIT \
        -X $MODULE/internal/build.BuildDate=$BUILD_DATE" \
      -o /out/hylo ./cmd/hylo

FROM debian:bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
       bash ca-certificates git openssh-client ripgrep fd-find tini \
  && ln -s /usr/bin/fdfind /usr/local/bin/fd \
  && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --home-dir /data --uid 1000 --shell /bin/bash hylo \
  && mkdir -p /data && chown hylo:hylo /data

COPY --from=build /out/hylo /usr/local/bin/hylo
COPY scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

USER hylo
ENV HOME=/data SHELL=/bin/bash
WORKDIR /data
VOLUME /data
EXPOSE 54321

ENTRYPOINT ["tini", "--", "docker-entrypoint.sh"]
CMD ["hylo", "start", "server", "--pid-file", ""]
