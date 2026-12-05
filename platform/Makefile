PYTHON ?= python3
.PHONY: dev test test-browser test-evidence test-compose test-dependencies verify-platform check-python-lock update-python-lock build export-static release-manifest verify-release-manifest release-artifact attest-release verify-release-attestation
dev:
	docker compose up --build

test:
	cd backend && $(PYTHON) -m pytest -v
	cd frontend && node --experimental-strip-types --test tests/*.test.mjs && npx tsc --noEmit
	cd frontend && $(PYTHON) -m unittest discover -s tests -p 'test*.py'
	cd .. && $(PYTHON) labs/run_all_labs.py --no-write

test-browser:
	cd frontend && CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} NEXT_PUBLIC_CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} npm run build
	cd frontend && CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} $(PYTHON) tests/studio_browser.py
	cd frontend && CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} $(PYTHON) tests/shadow_review_browser.py
	cd frontend && CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} $(PYTHON) tests/shadow_review_browser.py --pilot
	cd frontend && CONTROL_OS_BUILD_REVISION=$${CONTROL_OS_BUILD_REVISION:-test-only} $(PYTHON) tests/shadow_study_browser.py

test-evidence:
	cd frontend && $(PYTHON) -m unittest discover -s tests -p 'test_audit_postfreeze_replays.py'
	cd frontend && $(PYTHON) -m unittest discover -s tests -p 'test_score_sparse_trial.py'
	cd frontend && $(PYTHON) -m unittest discover -s tests -p 'test_replay_public_cases.py'
	cd frontend && $(PYTHON) tests/replay_public_cases.py
	cd frontend && $(PYTHON) tests/replay_investigation.py
	cd frontend && $(PYTHON) tests/replay_sparse_trial.py
	cd frontend && $(PYTHON) tests/replay_power_mining.py
	cd frontend && $(PYTHON) tests/audit_postfreeze_replays.py
	cd frontend && $(PYTHON) tests/reveal_sparse_trial.py >/dev/null
	cd frontend && node --experimental-strip-types tests/replay_casebook.mjs
	cd frontend && $(PYTHON) tests/score_sparse_trial.py

test-compose:
	bash scripts/verify-compose.sh

test-dependencies:
	$(MAKE) check-python-lock
	cd backend && uv run --locked --extra audit pip-audit --requirement requirements-runtime.txt --strict
	cd frontend && npm audit --audit-level=high

verify-platform:
	$(PYTHON) scripts/verify_platform.py

release-manifest:
	cd frontend && $(PYTHON) ../scripts/offline_release_manifest.py create --artifact-dir out --repository-root ../.. --revision "$${CONTROL_OS_BUILD_REVISION:-unreleased}"

verify-release-manifest:
	cd frontend && $(PYTHON) ../scripts/offline_release_manifest.py verify --artifact-dir out --repository-root ../..

check-python-lock:
	@set -eu; tmp="$$(mktemp -d)"; trap 'rm -rf "$$tmp"' EXIT; \
		uv lock --project backend --check; \
		uv export --project backend --no-dev --no-emit-project --format requirements-txt --locked --output-file "$$tmp/runtime.txt" > /dev/null; \
		tail -n +3 backend/requirements-runtime.txt > "$$tmp/expected.txt"; \
		tail -n +3 "$$tmp/runtime.txt" > "$$tmp/actual.txt"; \
		diff -u "$$tmp/expected.txt" "$$tmp/actual.txt"

update-python-lock:
	uv lock --project backend
	uv export --project backend --no-dev --no-emit-project --format requirements-txt --locked --output-file backend/requirements-runtime.txt > /dev/null

build:
	cd frontend && CONTROL_OS_BUILD_REVISION="$${CONTROL_OS_BUILD_REVISION:-unreleased}" NEXT_PUBLIC_CONTROL_OS_BUILD_REVISION="$${CONTROL_OS_BUILD_REVISION:-unreleased}" npm run build

export-static:
	cd backend && $(PYTHON) export_static.py
	$(MAKE) build

release-artifact:
	$(MAKE) export-static
	$(MAKE) release-manifest
	$(MAKE) verify-release-manifest

attest-release:
	@test -n "$(CONTROL_OS_SIGNING_PRIVATE_KEY_FILE)" || (echo 'Set CONTROL_OS_SIGNING_PRIVATE_KEY_FILE to an encrypted Ed25519 PEM key.' >&2; exit 2)
	@test -n "$(CONTROL_OS_SIGNING_PASSPHRASE_ENV)" || (echo 'Set CONTROL_OS_SIGNING_PASSPHRASE_ENV to the name of its passphrase environment variable.' >&2; exit 2)
	cd frontend && node --experimental-strip-types tools/artifact-attestation.mjs sign --artifact out/control-os-release-manifest.json --artifact-kind offline-release-manifest --private-key "$(CONTROL_OS_SIGNING_PRIVATE_KEY_FILE)" --passphrase-env "$(CONTROL_OS_SIGNING_PASSPHRASE_ENV)"

verify-release-attestation:
	@test -n "$(CONTROL_OS_TRUSTED_PUBLIC_KEY_FILE)" || (echo 'Set CONTROL_OS_TRUSTED_PUBLIC_KEY_FILE to the independently trusted Ed25519 public key.' >&2; exit 2)
	@test -n "$(CONTROL_OS_TRUSTED_KEY_FINGERPRINT)" || (echo 'Set CONTROL_OS_TRUSTED_KEY_FINGERPRINT to its independently pinned SHA-256 fingerprint.' >&2; exit 2)
	cd frontend && node --experimental-strip-types tools/artifact-attestation.mjs verify --artifact out/control-os-release-manifest.json --artifact-kind offline-release-manifest --trusted-public-key "$(CONTROL_OS_TRUSTED_PUBLIC_KEY_FILE)" --expected-key-fingerprint "$(CONTROL_OS_TRUSTED_KEY_FINGERPRINT)"
