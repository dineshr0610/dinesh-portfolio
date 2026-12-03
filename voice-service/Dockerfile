# Chitti Voice service: one image for every host (linux/amd64 and linux/arm64).
# The host must provide VOICE_API_TOKEN; PORT defaults to 7860 (hosts that set $PORT are respected).
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 \
    MODEL_DIR=/app/models PORT=7860

RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements.txt .
RUN pip install --only-binary=:all: -r requirements.txt

# Model weights baked into the image (verified by SHA-256) so restarts never download anything.
COPY fetch_models.py .
RUN python fetch_models.py /app/models

COPY app.py robotize.py ./
USER user
EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/health' % os.environ.get('PORT','7860'), timeout=4)"

# One worker on purpose: limits, cache and the synthesis queue live in this process.
CMD ["sh", "-c", "exec uvicorn app:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1 --limit-concurrency 32 --timeout-keep-alive 5 --no-server-header"]
