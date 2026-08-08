#!/usr/bin/env python3
"""Prueba de humo para confirmar que frontend, API y Supabase responden."""

from __future__ import annotations

import os
import sys

import requests

API_BASE_URL = os.getenv("VERIFY_API_URL", "http://api:3000").rstrip("/")
FRONTEND_URL = os.getenv("VERIFY_FRONTEND_URL", "http://frontend").rstrip("/")
REQUIRE_ITEMS = os.getenv("REQUIRE_ITEMS", "true").strip().lower() in {"1", "true", "yes", "si", "sí"}
TIMEOUT = 15


def check_response(label: str, response: requests.Response) -> None:
    if not response.ok:
        raise RuntimeError(f"{label} respondió HTTP {response.status_code}: {response.text[:300]}")
    print(f"[OK] {label}: HTTP {response.status_code}")


def main() -> int:
    try:
        health = requests.get(f"{API_BASE_URL}/api/health", timeout=TIMEOUT)
        check_response("API y conexión con Supabase", health)
        health_body = health.json()
        if health_body.get("database") != "connected":
            raise RuntimeError("La API respondió, pero no confirmó la conexión con Supabase.")

        items_response = requests.get(f"{API_BASE_URL}/api/items?limit=5", timeout=TIMEOUT)
        check_response("Endpoint GET /api/items", items_response)
        items_body = items_response.json()
        items = items_body.get("items")
        if not isinstance(items, list):
            raise RuntimeError("GET /api/items no devolvió una lista en la propiedad items.")
        if REQUIRE_ITEMS and not items:
            raise RuntimeError(
                "La arquitectura responde, pero la tabla está vacía. Ejecuta primero el servicio scraper."
            )
        print(f"[OK] Registros de muestra recibidos: {len(items)}")

        frontend = requests.get(FRONTEND_URL, timeout=TIMEOUT)
        check_response("Frontend Nginx", frontend)
        if "PokéData Explorer" not in frontend.text:
            raise RuntimeError("El frontend respondió, pero no contiene la aplicación esperada.")
        print("[OK] Aplicación PokéData Explorer encontrada.")

        proxied_items = requests.get(f"{FRONTEND_URL}/api/items?limit=1", timeout=TIMEOUT)
        check_response("Proxy Nginx hacia la API", proxied_items)

        print("\nVerificación completa: frontend, proxy, API y Supabase funcionan correctamente.")
        return 0
    except (requests.RequestException, ValueError, RuntimeError) as error:
        print(f"\n[ERROR] {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
