import json
from app.adapters.lab_sandbox_adapter import LABS, ROOT, run
from app.routers.catalog import overview
from app.routers.diagnose import fleet_demo

if __name__ == "__main__":
    out = ROOT / "platform/frontend/public/demo"
    out.mkdir(parents=True, exist_ok=True)
    for name, data in [("catalog", overview()), ("fleet", fleet_demo()), *((lab, run(lab, {})) for lab in LABS)]:
        (out / f"{name}.json").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
