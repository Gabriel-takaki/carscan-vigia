FROM python:3.12-slim
WORKDIR /srv
COPY apps/api/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt && useradd -m --uid 10001 service
COPY apps/ /srv/apps/
RUN mkdir -p /srv/data && chown -R service:service /srv/data
ENV PYTHONPATH=/srv/apps/api
ENV DATABASE_URL=sqlite:////srv/data/carscan.db
USER service
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/healthz',timeout=2)" || exit 1
CMD ["uvicorn", "carscan.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
