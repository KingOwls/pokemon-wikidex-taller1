#!/usr/bin/env sh
set -eu

docker compose --profile verify run --rm verifier
