import json
import re
from fastapi import APIRouter
from ..adapters.lab_sandbox_adapter import ROOT
from ..schemas import CatalogOverviewResponse

router = APIRouter()


@router.get("/catalog/overview", response_model=CatalogOverviewResponse)
def overview():
    def read(path):
        return json.loads(path.read_text(encoding="utf-8"))

    index = (ROOT / "analysis/findings/INDEX.md").read_text(encoding="utf-8")
    papers = []
    for line in index.splitlines():
        match = re.match(
            r"\| \[(.*?)\]\((by-paper/[^)]+)\).*?`([0-9a-f]{10})` \|$", line
        )
        if match:
            papers.append(
                dict(
                    title=match[1],
                    pin=match[3],
                    url="https://github.com/mehtama1234/apmonitor-interactive-control-engineering-concepts-research/blob/main/analysis/findings/"
                    + match[2],
                )
            )
    return dict(
        papers=papers,
        cards=[read(p) for p in sorted((ROOT / "mml").glob("*.json"))],
        labs=read(ROOT / "data/exports/lab-verification-results.json")["labs"],
    )
