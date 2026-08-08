FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app
RUN groupadd --system appgroup && useradd --system --gid appgroup --create-home appuser
COPY requirements.txt ./
RUN pip install --no-cache-dir --requirement requirements.txt
COPY scraper.py scheduler.py verify_stack.py ./
RUN mkdir -p /app/output && chown -R appuser:appgroup /app
USER appuser
VOLUME ["/app/output"]
ENTRYPOINT ["python", "scraper.py"]
