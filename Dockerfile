# Ollie, deployed: one container with the FastAPI backend + the built React dashboard.
# Works on Render (free), and on any host that runs Docker.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PUBLIC_MODE=1 \
    HOST=0.0.0.0 \
    PORT=10000 \
    ATTACKER_URL=/attacker

WORKDIR /app
COPY requirements-deploy.txt .
RUN pip install --no-cache-dir -r requirements-deploy.txt

COPY . .
RUN useradd -m -u 1000 ollie && mkdir -p logs && chown -R ollie /app
USER ollie

EXPOSE 10000
CMD ["python", "server.py"]
