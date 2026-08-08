import sys
import unittest
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPT_DIR))

from scraper import parse_wikidex_html  # noqa: E402


class ScraperParserTests(unittest.TestCase):
    def test_parses_numbered_species_and_skips_regional_rows(self):
        fixture = Path(__file__).parent / "fixtures" / "wikidex_sample.html"
        html = fixture.read_text(encoding="utf-8")
        items = parse_wikidex_html(html, "https://www.wikidex.net/wiki/Lista_de_Pok%C3%A9mon")

        self.assertEqual(len(items), 2)
        self.assertEqual(items[0].name, "Bulbasaur")
        self.assertEqual(items[0].types, ["Planta", "Veneno"])
        self.assertEqual(items[0].generation, 1)
        self.assertEqual(items[1].name, "Charmander")


if __name__ == "__main__":
    unittest.main()
