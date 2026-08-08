import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeItem, validateItemsPayload } from '../src/validation.js';

const validItem = {
  pokedex_number: 1,
  name: 'Bulbasaur',
  japanese_name: 'フシギダネ',
  types: ['Planta', 'Veneno'],
  generation: 1,
  source_url: 'https://www.wikidex.net/wiki/Bulbasaur',
  scraped_at: '2026-08-07T12:00:00Z',
};

test('normaliza un Pokémon válido', () => {
  const result = normalizeItem(validItem);
  assert.equal(result.name, 'Bulbasaur');
  assert.deepEqual(result.types, ['Planta', 'Veneno']);
  assert.equal(result.source_site, 'WikiDex');
});

test('rechaza fuentes ajenas a WikiDex', () => {
  assert.throws(
    () => normalizeItem({ ...validItem, source_url: 'https://example.com/Bulbasaur' }),
    /debe pertenecer a WikiDex/,
  );
});

test('elimina duplicados por source_url', () => {
  const result = validateItemsPayload({ items: [validItem, validItem] });
  assert.equal(result.length, 1);
});
