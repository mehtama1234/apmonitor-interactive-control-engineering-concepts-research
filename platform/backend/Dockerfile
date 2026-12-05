# syntax=docker/dockerfile:1.7@sha256:a57df69d0ea827fb7266491f2813635de6f17269be881f696fbfdf2d83dda33e
FROM python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
WORKDIR /repo/platform/backend
ARG CONTROL_OS_BUILD_REVISION=unreleased
ENV CONTROL_OS_BUILD_REVISION=$CONTROL_OS_BUILD_REVISION
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY platform/backend/requirements-runtime.txt .
COPY platform/backend/pyproject.toml .
RUN --mount=type=secret,id=build_ca_bundle,target=/run/secrets/build-ca.pem,required=false \
    if [ -s /run/secrets/build-ca.pem ]; then \
      PIP_CERT=/run/secrets/build-ca.pem python -m pip install --no-cache-dir --require-hashes -r requirements-runtime.txt; \
    else \
      python -m pip install --no-cache-dir --require-hashes -r requirements-runtime.txt; \
    fi \
    && groupadd --system --gid 10001 controlos \
    && useradd --system --uid 10001 --gid controlos --no-create-home --shell /usr/sbin/nologin controlos
COPY . /repo
RUN chmod 0644 /repo/platform/backend/pyproject.toml \
    && chmod -R a+rX /repo/platform/backend /repo/labs /repo/mml /repo/analysis/findings /repo/data/exports
USER 10001:10001
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
