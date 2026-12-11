# Quality

Run actual checks, do not claim success from review. UI changes require the UI profile; security- or data-sensitive changes require the matching configured profile. Capture logs, exit codes and final diff fingerprint; rerun after fixes. Missing suite is BLOCKED except documented bootstrap scope. Developer acceptance distinct from automated pass. Once the project has started (`docker_required` true), everything runs and is tested in Docker: reflect each change in `Dockerfile`/`compose.yaml` and run `python3 scripts/verify.py`; host-only runs are not evidence.
