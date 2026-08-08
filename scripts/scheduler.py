#!/usr/bin/env python3
"""Ejecuta el scraper periódicamente dentro de Docker."""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
RUNNING = True


def stop_scheduler(_signum: int, _frame: object) -> None:
    global RUNNING
    RUNNING = False
    print("Señal recibida. El programador se detendrá después del ciclo actual.", flush=True)


def positive_float(name: str, default: float) -> float:
    raw = os.getenv(name, str(default))
    try:
        value = float(raw)
    except ValueError as error:
        raise RuntimeError(f"{name} debe ser un número.") from error
    if value <= 0:
        raise RuntimeError(f"{name} debe ser mayor que cero.")
    return value


def optional_positive_int(name: str) -> int | None:
    raw = os.getenv(name, "").strip()
    if not raw:
        return None
    try:
        value = int(raw)
    except ValueError as error:
        raise RuntimeError(f"{name} debe ser un número entero.") from error
    if value <= 0:
        raise RuntimeError(f"{name} debe ser mayor que cero.")
    return value


def build_command() -> list[str]:
    command = [sys.executable, str(SCRIPT_DIR / "scraper.py")]
    limit = optional_positive_int("SCRAPER_LIMIT")
    generation = optional_positive_int("SCRAPER_GENERATION")
    if limit:
        command.extend(["--limit", str(limit)])
    if generation:
        command.extend(["--generation", str(generation)])
    return command


def sleep_interruptibly(seconds: float) -> None:
    deadline = time.monotonic() + seconds
    while RUNNING and time.monotonic() < deadline:
        time.sleep(min(1, deadline - time.monotonic()))


def main() -> int:
    signal.signal(signal.SIGTERM, stop_scheduler)
    signal.signal(signal.SIGINT, stop_scheduler)

    interval_hours = positive_float("SCRAPER_INTERVAL_HOURS", 24)
    interval_seconds = interval_hours * 3600
    command = build_command()

    print(
        f"Programador activo. El scraper se ejecutará ahora y luego cada {interval_hours:g} hora(s).",
        flush=True,
    )

    while RUNNING:
        started_at = time.strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{started_at}] Iniciando ciclo de scraping...", flush=True)
        result = subprocess.run(command, check=False)
        if result.returncode == 0:
            print("Ciclo completado correctamente.", flush=True)
        else:
            print(f"El ciclo terminó con código {result.returncode}.", file=sys.stderr, flush=True)

        if RUNNING:
            print(f"Próxima ejecución en {interval_hours:g} hora(s).", flush=True)
            sleep_interruptibly(interval_seconds)

    print("Programador detenido.", flush=True)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(f"Error de configuración: {error}", file=sys.stderr)
        raise SystemExit(2)
