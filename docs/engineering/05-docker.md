# Docker: all services run in Docker once the project starts

There are no Dockerfile, compose file or `.dockerignore` in this setup, and none should be added before there is a project. The rule below switches on in the task that scaffolds the project.

## When the project starts
The scaffold task (planned with `/dev-start`, approved by the developer) must, in the same change:
1. create `Dockerfile`, `compose.yaml` and `.dockerignore`,
2. define a `verify` service in `compose.yaml` that runs `python3 scripts/verify.py --task <ID>` with the repository mounted at `/workspace` and `VERIFY_IN_CONTAINER=1`,
3. define every application service and dependency (database, queue, the app) as a compose service with a healthcheck, and make `verify` wait for them,
4. set `"docker_required": true` in `scripts/verify.config.json`.

From then on `check-starter.py` fails if those files are missing, preflight requires Docker and a reachable daemon, and `verify.py` runs the gates only through `docker compose run --rm --build verify`. A `--host-only` run, or Docker being unavailable, is BLOCKED.

## Every change after that
A new service, dependency, runtime, port, environment variable or healthcheck is reflected in `Dockerfile`, `compose.yaml` and `.dockerignore` in the same change, and tested with `python3 scripts/verify.py`. Services are started and tested only through Docker, never installed or run directly on the host. Keep secrets out of these files: reference host variables or an untracked `.env`, and use `:?` to fail fast when one is unset.

## Reference skeleton
Adapt to the project's stack; pin base images by digest once the project settles.

```dockerfile
FROM python:3.12-slim-bookworm            # replace with the project's runtime image
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VERIFY_IN_CONTAINER=1
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/* && git config --system --add safe.directory /workspace
WORKDIR /workspace
CMD ["python3", "scripts/verify.py", "--task", "LOCAL"]
```

```yaml
name: project
services:
  verify:
    build: { context: ., dockerfile: Dockerfile }
    working_dir: /workspace
    volumes: [".:/workspace"]
    environment: { VERIFY_IN_CONTAINER: "1", TASK: "${TASK:-LOCAL}" }
    user: "${LOCAL_UID:-0}:${LOCAL_GID:-0}"      # on Linux: LOCAL_UID=$(id -u) LOCAL_GID=$(id -g)
    command: ["python3", "scripts/verify.py", "--task", "${TASK:-LOCAL}"]
    # depends_on: { app: { condition: service_healthy } }
  # db:  image with a healthcheck, password from ${DB_PASSWORD:?set it}
  # app: build: ., depends_on db healthy, ports bound to 127.0.0.1
```

A working version of these files (verified end to end) is in git history at commit `3501e19`.
