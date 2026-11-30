#!/usr/bin/env python3
"""Build the React frontend (if needed) and serve Humsafar on a single port."""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
DIST = FRONTEND / "dist"


def run(cmd: list[str], cwd: Path | None = None) -> None:
    print(f"> {' '.join(cmd)}")
    kwargs: dict = {"cwd": str(cwd or ROOT)}
    if sys.platform == "win32":
        kwargs["shell"] = True
        subprocess.check_call(" ".join(cmd), **kwargs)
    else:
        subprocess.check_call(cmd, **kwargs)


def ensure_frontend(force: bool = False) -> None:
    if force or not (DIST / "index.html").exists():
        print("Building frontend…")
        if not (FRONTEND / "node_modules").exists():
            run(["npm", "install"], cwd=FRONTEND)
        run(["npm", "run", "build"], cwd=FRONTEND)
    else:
        print("Frontend build found. Use --rebuild to refresh.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Humsafar on a single port")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8010)
    parser.add_argument("--rebuild", action="store_true")
    parser.add_argument("--skip-build", action="store_true")
    args = parser.parse_args()

    os.chdir(ROOT)
    if not args.skip_build:
        ensure_frontend(force=args.rebuild)

    import uvicorn

    print(f"\nHumsafar is live -> http://{args.host}:{args.port}\n")
    print("   Setup / admin  -> add /setup to the URL")
    print("   The surprise   -> add /experience to the URL\n")
    uvicorn.run("backend.main:app", host=args.host, port=args.port, reload=False)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        print("Build failed:", exc, file=sys.stderr)
        sys.exit(exc.returncode)
