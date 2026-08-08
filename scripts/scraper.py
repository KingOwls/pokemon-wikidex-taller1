#!/usr/bin/env python3
"""Extrae la lista de especies Pokémon desde WikiDex y la envía a la API REST."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable
from urllib.parse import unquote, urljoin

import requests
from bs4 import BeautifulSoup, Tag
from dotenv import load_dotenv

SCRIPT_DIR = Path(__file__).resolve().parent
load_dotenv(SCRIPT_DIR / ".env")

DEFAULT_WIKIDEX_URL = os.getenv(
    "WIKIDEX_URL",
    "https://www.wikidex.net/wiki/Lista_de_Pok%C3%A9mon",
)
DEFAULT_API_URL = os.getenv("API_URL", "http://localhost:3000/api/items")
DEFAULT_OUTPUT = SCRIPT_DIR / "output" / "pokemon.json"
USER_AGENT = "TallerAcademicoPokemon/1.0 (uso educativo; una sola pagina por ejecucion)"

GENERATION_NAMES = {
    "primera": 1,
    "segunda": 2,
    "tercera": 3,
    "cuarta": 4,
    "quinta": 5,
    "sexta": 6,
    "septima": 7,
    "octava": 8,
    "novena": 9,
    "decima": 10,
}


@dataclass(frozen=True)
class PokemonItem:
    pokedex_number: int
    name: str
    japanese_name: str | None
    types: list[str]
    generation: int
    source_url: str
    source_site: str
    scraped_at: str


def normalize_for_match(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    return "".join(char for char in normalized if not unicodedata.combining(char)).lower().strip()


def clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def generation_from_number(number: int) -> int:
    ranges = [
        (1, 151, 1),
        (152, 251, 2),
        (252, 386, 3),
        (387, 493, 4),
        (494, 649, 5),
        (650, 721, 6),
        (722, 809, 7),
        (810, 905, 8),
        (906, 1025, 9),
    ]
    for start, end, generation in ranges:
        if start <= number <= end:
            return generation
    return 10 if number > 1025 else 1


def detect_generation(table: Tag, fallback_number: int) -> int:
    heading = table.find_previous(lambda tag: isinstance(tag, Tag) and tag.name in {"h2", "h3"})
    if heading:
        heading_text = normalize_for_match(heading.get_text(" ", strip=True))
        for word, number in GENERATION_NAMES.items():
            if word in heading_text and "generacion" in heading_text:
                return number
    return generation_from_number(fallback_number)


def find_header_indexes(table: Tag) -> dict[str, int] | None:
    for row in table.find_all("tr")[:4]:
        cells = row.find_all(["th", "td"], recursive=False)
        labels = [normalize_for_match(cell.get_text(" ", strip=True)) for cell in cells]
        if not labels:
            continue

        name_index = next((i for i, label in enumerate(labels) if "nombre" in label), None)
        type_index = next((i for i, label in enumerate(labels) if "tipo" in label), None)
        number_index = next(
            (i for i, label in enumerate(labels) if label in {"#", "nº", "n°", "numero"}),
            0 if labels and labels[0] == "#" else None,
        )
        japanese_index = next((i for i, label in enumerate(labels) if "japones" in label), None)

        if name_index is not None and type_index is not None and number_index is not None:
            return {
                "number": number_index,
                "name": name_index,
                "types": type_index,
                "japanese": japanese_index if japanese_index is not None else -1,
            }
    return None


def extract_types(type_cell: Tag) -> list[str]:
    candidates: list[str] = []

    for image in type_cell.find_all("img"):
        alt = clean_text(image.get("alt", ""))
        title = clean_text(image.get("title", ""))
        if alt:
            candidates.append(alt)
        elif title:
            candidates.append(title)

    for link in type_cell.find_all("a", href=True):
        href = unquote(link["href"])
        if "Tipo_" in href:
            candidates.append(href.split("Tipo_", 1)[1].split("#", 1)[0].replace("_", " "))

    result: list[str] = []
    for candidate in candidates:
        cleaned = re.sub(r"^tipo\s+", "", clean_text(candidate), flags=re.IGNORECASE)
        if cleaned and cleaned.lower() not in {"tipos", "tipo"} and cleaned not in result:
            result.append(cleaned)
    return result[:3]


def parse_wikidex_html(html: str, source_page_url: str) -> list[PokemonItem]:
    soup = BeautifulSoup(html, "html.parser")
    scraped_at = datetime.now(timezone.utc).isoformat()
    items_by_number: dict[int, PokemonItem] = {}

    for table in soup.find_all("table"):
        indexes = find_header_indexes(table)
        if indexes is None:
            continue

        for row in table.find_all("tr"):
            cells = row.find_all(["th", "td"], recursive=False)
            if len(cells) <= max(indexes["number"], indexes["name"], indexes["types"]):
                continue

            number_text = clean_text(cells[indexes["number"]].get_text(" ", strip=True))
            match = re.fullmatch(r"0*(\d{1,4})", number_text)
            if not match:
                # Excluye formas regionales y filas auxiliares sin número propio.
                continue

            pokedex_number = int(match.group(1))
            name_cell = cells[indexes["name"]]
            article_link = name_cell.find("a", href=True)
            if article_link is None:
                continue

            name = clean_text(article_link.get_text(" ", strip=True) or name_cell.get_text(" ", strip=True))
            if not name:
                continue

            types = extract_types(cells[indexes["types"]])
            if not types:
                # Una fila sin tipos probablemente no corresponde a una especie válida.
                continue

            japanese_name = None
            japanese_index = indexes["japanese"]
            if japanese_index >= 0 and japanese_index < len(cells):
                japanese_name = clean_text(cells[japanese_index].get_text(" ", strip=True)) or None

            source_url = urljoin(source_page_url, article_link["href"])
            generation = detect_generation(table, pokedex_number)

            items_by_number[pokedex_number] = PokemonItem(
                pokedex_number=pokedex_number,
                name=name,
                japanese_name=japanese_name,
                types=types,
                generation=generation,
                source_url=source_url,
                source_site="WikiDex",
                scraped_at=scraped_at,
            )

    return [items_by_number[number] for number in sorted(items_by_number)]


def download_html(url: str, timeout: int) -> str:
    response = requests.get(
        url,
        headers={"User-Agent": USER_AGENT, "Accept-Language": "es-ES,es;q=0.9"},
        timeout=timeout,
    )
    response.raise_for_status()
    if "text/html" not in response.headers.get("Content-Type", ""):
        raise RuntimeError("WikiDex no devolvió contenido HTML.")
    return response.text


def save_json(items: Iterable[PokemonItem], output_path: Path, source_url: str) -> None:
    item_list = [asdict(item) for item in items]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": source_url,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "count": len(item_list),
        "items": item_list,
    }
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def chunks(items: list[PokemonItem], size: int) -> Iterable[list[PokemonItem]]:
    for index in range(0, len(items), size):
        yield items[index:index + size]


def send_to_api(items: list[PokemonItem], api_url: str, api_key: str, timeout: int) -> int:
    if not api_key:
        raise RuntimeError("Falta INGEST_API_KEY en scripts/.env o en el entorno.")

    stored_total = 0
    batches = list(chunks(items, 200))
    for batch_number, batch in enumerate(batches, start=1):
        response = requests.post(
            api_url,
            headers={"x-api-key": api_key, "Content-Type": "application/json"},
            json={"items": [asdict(item) for item in batch]},
            timeout=timeout,
        )
        if not response.ok:
            detail = response.text[:500]
            raise RuntimeError(
                f"La API respondió {response.status_code} en el lote {batch_number}: {detail}"
            )
        body = response.json()
        stored_total += int(body.get("stored", 0))
        print(f"  Lote {batch_number}/{len(batches)} enviado: {len(batch)} elementos.")
        if batch_number < len(batches):
            time.sleep(0.25)
    return stored_total


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Scraper educativo de la lista de Pokémon en WikiDex.")
    parser.add_argument("--url", default=DEFAULT_WIKIDEX_URL, help="Página de WikiDex a consultar.")
    parser.add_argument("--api-url", default=DEFAULT_API_URL, help="Endpoint POST del backend.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Ruta del JSON local.")
    parser.add_argument("--limit", type=int, default=0, help="Cantidad máxima de Pokémon; 0 significa todos.")
    parser.add_argument("--generation", type=int, choices=range(1, 21), help="Filtra una generación.")
    parser.add_argument("--timeout", type=int, default=30, help="Tiempo máximo por petición en segundos.")
    parser.add_argument("--no-send", action="store_true", help="Genera JSON sin enviarlo a la API.")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    if args.limit < 0:
        print("Error: --limit no puede ser negativo.", file=sys.stderr)
        return 2

    try:
        print(f"1. Descargando una página de WikiDex: {args.url}")
        html = download_html(args.url, args.timeout)

        print("2. Analizando tablas por encabezados (#, Nombre y Tipos)...")
        items = parse_wikidex_html(html, args.url)
        if args.generation:
            items = [item for item in items if item.generation == args.generation]
        if args.limit:
            items = items[:args.limit]
        if not items:
            raise RuntimeError(
                "No se encontraron Pokémon. WikiDex pudo cambiar su HTML; ejecute los tests y revise los encabezados."
            )

        print(f"3. Guardando {len(items)} registros en {args.output}")
        save_json(items, args.output, args.url)

        if args.no_send:
            print("4. Envío omitido por --no-send.")
        else:
            print(f"4. Enviando registros a {args.api_url}")
            stored = send_to_api(items, args.api_url, os.getenv("INGEST_API_KEY", ""), args.timeout)
            print(f"   La API procesó {stored} registros.")

        print("Proceso finalizado correctamente.")
        return 0
    except requests.RequestException as error:
        print(f"Error de red: {error}", file=sys.stderr)
        return 1
    except (RuntimeError, OSError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
