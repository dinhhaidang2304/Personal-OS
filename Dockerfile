# syntax=docker/dockerfile:1
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8080 \
    TZ=ICT-7 \
    APP_TIMEZONE=Asia/Ho_Chi_Minh \
    APP_MODE=cloud \
    STORAGE_BACKEND=firestore

WORKDIR /app

# Install Cloud Run Python dependencies first for layer caching
COPY requirements-cloud.txt ./
RUN pip install --no-cache-dir -r requirements-cloud.txt

# Copy only runtime backend modules and static PWA frontend
COPY server.py \
     wsgi_app.py \
     demo_sessions.py \
     storage_backend.py \
     firestore_store.py \
     gcs_assets.py \
     cloud_auth.py \
     diary_store.py \
     diary_migrator.py \
     reviews_service.py \
     cover_search.py \
     updater.py \
     version.py \
     ./
COPY public/ ./public/

# Run as non-root user
RUN useradd --create-home --uid 10001 --shell /usr/sbin/nologin appuser \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8080

# 1 worker x 8 threads keeps memory well within 512Mi and minimizes cold start
CMD ["sh", "-c", "exec gunicorn --bind 0.0.0.0:${PORT:-8080} --workers 1 --threads 8 --timeout 120 --graceful-timeout 30 wsgi_app:app"]
