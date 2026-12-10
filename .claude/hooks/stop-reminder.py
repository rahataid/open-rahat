#!/usr/bin/env python3
"""Advisory only: never falsely attest test execution or trap planning turns."""
import json, sys
try:
    payload = json.load(sys.stdin)
except (ValueError, OSError):
    payload = {}
# Stop hooks can receive repeated calls. No blocking or side effects.
print(json.dumps({"systemMessage": "OpenRahat: before declaring implementation complete, check developer feedback, actual verification logs, required UI E2E evidence and STATUS.md. Planning-only or blocked work must be labelled honestly."}))
