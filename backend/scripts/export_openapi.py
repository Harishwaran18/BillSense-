"""Export the FastAPI contract so the TypeScript client is generated, never hand-written."""
import json
import os
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./openapi-export.db")
os.environ.setdefault("SEED_ON_STARTUP", "false")

from app.main import app  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
target = ROOT / "frontend" / "openapi.json"
target.parent.mkdir(parents=True, exist_ok=True)


def main() -> None:
    spec = app.openapi()
    target.write_text(json.dumps(spec, indent=2) + "\n")
    print(f"wrote {target} ({len(spec['paths'])} paths)")


if __name__ == "__main__":
    main()
