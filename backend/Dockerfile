FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN groupadd --system billsense && useradd --system --gid billsense --create-home billsense

COPY pyproject.toml ./
COPY app ./app
COPY data ./data

RUN pip install --upgrade pip && pip install ".[workers]"

RUN mkdir -p /app/var/uploads && chown -R billsense:billsense /app/var

USER billsense

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
