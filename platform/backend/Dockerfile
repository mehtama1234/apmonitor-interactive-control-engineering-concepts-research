FROM python:3.12-slim
WORKDIR /repo/platform/backend
COPY platform/backend/pyproject.toml .
RUN python -c "import tomllib,subprocess; subprocess.check_call(['pip','install',*tomllib.load(open('pyproject.toml','rb'))['project']['dependencies']])"
COPY platform/backend/app app
COPY labs /repo/labs
COPY mml /repo/mml
COPY analysis/findings /repo/analysis/findings
COPY data/exports/lab-verification-results.json /repo/data/exports/
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
