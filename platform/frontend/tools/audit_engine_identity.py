"""Identify and compare the implementation used to create offline audit reports."""

from __future__ import annotations

import hashlib
from pathlib import Path
import subprocess
import sys
import zlib


ENGINE_SCHEMA = "control-os.audit-engine.v1"
CHUNK_BYTES = 1024 * 1024


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(CHUNK_BYTES), b""):
            digest.update(chunk)
    return digest.hexdigest()


def identify_audit_engine(root: Path, files: tuple[str, ...]) -> dict:
    node = subprocess.run(["node", "--version"], capture_output=True, text=True, check=True).stdout.strip()
    return {
        "schema": ENGINE_SCHEMA,
        "pythonVersion": sys.version.split()[0],
        "nodeVersion": node,
        "zlibVersion": zlib.ZLIB_VERSION,
        "zlibRuntimeVersion": zlib.ZLIB_RUNTIME_VERSION,
        "files": [{"path": relative, "sha256": sha256_file(root / relative)} for relative in files],
    }


def require_matching_audit_engine(recorded: object, current: dict) -> None:
    if not isinstance(recorded, dict) or recorded.get("schema") != ENGINE_SCHEMA:
        raise ValueError("Audit package is missing its verifier identity (schema v2 required).")
    for key in ("pythonVersion", "nodeVersion", "zlibVersion", "zlibRuntimeVersion"):
        if not isinstance(recorded.get(key), str) or not recorded[key]:
            raise ValueError("Audit package verifier runtime identity is malformed.")
    if recorded.get("files") != current["files"]:
        raise ValueError("Audit verifier implementation differs from the package; verify with the recorded repository revision.")
    recorded_python = recorded["pythonVersion"].split(".", 1)[0]
    current_python = current["pythonVersion"].split(".", 1)[0]
    recorded_node = recorded["nodeVersion"].lstrip("v").split(".", 1)[0]
    current_node = current["nodeVersion"].lstrip("v").split(".", 1)[0]
    recorded_zlib = recorded["zlibRuntimeVersion"].split(".", 1)[0]
    current_zlib = current["zlibRuntimeVersion"].split(".", 1)[0]
    if recorded_python != current_python or recorded_node != current_node or recorded_zlib != current_zlib:
        raise ValueError("Audit verifier Python, Node, or zlib runtime major version differs from the package.")
