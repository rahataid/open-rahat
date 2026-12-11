# Verification image. Every development change must be reflected here (toolchain, dependencies)
# and in compose.yaml, and tested through `docker compose run --rm --build verify`.
# Pin the base image by digest once the project settles (docker buildx imagetools inspect <tag>).
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    VERIFY_IN_CONTAINER=1

# git is needed for the source fingerprint and branch checks. Add the project's own toolchain
# below (for example Node via the official node image or a pinned installer) and keep it minimal.
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && git config --system --add safe.directory /workspace

WORKDIR /workspace
# Sources are bind-mounted by compose.yaml so evidence in .artifacts/ lands on the host.
# CI and releases that need a self-contained image should COPY the sources here instead.
CMD ["python3", "scripts/verify.py", "--task", "LOCAL"]
