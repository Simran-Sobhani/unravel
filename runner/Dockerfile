# The sandbox image: just Python and the tracer, nothing else.
# Build it from the runner/ folder:   docker build -t unravel-runner runner
FROM python:3.12-slim

WORKDIR /app
COPY tracer.py /app/tracer.py

# Run as an unprivileged user, never root.
USER nobody

# -I = isolated mode: ignore PYTHON* environment variables and the user's site-packages.
# The tracer reads the user's code from stdin and prints the trace as JSON.
ENTRYPOINT ["python3", "-I", "/app/tracer.py"]
