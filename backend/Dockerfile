FROM python:3.12-slim

WORKDIR /app

# Install uv for fast installs
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Data directory for SQLite volume (overridden by fly.toml mount)
RUN mkdir -p /app/data

EXPOSE 8080

COPY start.sh /start.sh
RUN chmod +x /start.sh

CMD ["/start.sh"]
