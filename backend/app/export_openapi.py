"""Write the OpenAPI schema to `openapi.json`, for `npm run gen:api`."""

from __future__ import annotations

import json
from pathlib import Path

from .main import app

OUT = Path(__file__).resolve().parents[2] / "openapi.json"


def main() -> None:
    OUT.write_text(json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"wrote {OUT.name}")


if __name__ == "__main__":
    main()
