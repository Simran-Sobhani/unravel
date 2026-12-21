"""
Trace every program in runner/examples/ and save the results for the app.

Writes:
  client/public/traces/<name>.json   one trace per program
  client/public/traces/index.json    the list the app's Example dropdown reads

Run it directly:      python3 runner/build_traces.py
It also runs automatically before `npm run dev` (see client/package.json).

Tip: give a program a nice dropdown name with a first-line comment, e.g.
    # Bubble sort
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from tracer import trace  # noqa: E402

EXAMPLES_DIR = os.path.join(HERE, "examples")
OUT_DIR = os.path.join(HERE, "..", "client", "public", "traces")


def display_name(file_name, code):
    """Use a '# Title' first-line comment if there is one, else the file name."""
    first_line = code.lstrip().splitlines()[0] if code.strip() else ""
    if first_line.startswith("#"):
        return first_line.lstrip("#").strip()
    return file_name[:-3].replace("_", " ").capitalize()


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    # remove old traces, so deleted examples disappear from the app
    for old in os.listdir(OUT_DIR):
        if old.endswith(".json"):
            os.remove(os.path.join(OUT_DIR, old))

    index = []
    for file_name in sorted(os.listdir(EXAMPLES_DIR)):
        if not file_name.endswith(".py"):
            continue
        with open(os.path.join(EXAMPLES_DIR, file_name), encoding="utf-8") as f:
            code = f.read()

        result = trace(code)
        trace_id = file_name[:-3]
        with open(os.path.join(OUT_DIR, f"{trace_id}.json"), "w", encoding="utf-8") as f:
            json.dump(result, f)

        index.append({"id": trace_id, "name": display_name(file_name, code), "file": file_name})
        status = f"error: {result['error']['type']}" if result["error"] else f"{len(result['steps'])} steps"
        print(f"  traced {file_name:<24} {status}")

    with open(os.path.join(OUT_DIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=2)
    print(f"Saved {len(index)} traces to client/public/traces/")


if __name__ == "__main__":
    main()
