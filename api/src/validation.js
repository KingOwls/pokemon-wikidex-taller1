const MAX_ITEMS_PER_REQUEST = 250;
const MAX_TEXT_LENGTH = 120;
const MAX_URL_LENGTH = 600;

function cleanText(value, field, { required = true, maxLength = MAX_TEXT_LENGTH } = {}) {
  if (value === null || value === undefined) {
    if (required) throw new Error(`${field} es obligatorio.`);
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error(`${field} debe ser texto.`);
  }

  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (required && !cleaned) throw new Error(`${field} no puede estar vacío.`);
  if (!cleaned) return null;
  if (cleaned.length > maxLength) {
    throw new Error(`${field} supera ${maxLength} caracteres.`);
  }
  return cleaned;
}

function normalizeTypes(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) {
    throw new Error('types debe ser un arreglo con entre 1 y 3 tipos.');
  }

  const types = [...new Set(
    value.map((type) => cleanText(type, 'types[]', { maxLength: 30 })),
  )];

  if (types.length < 1) throw new Error('types no puede quedar vacío.');
  return types;
}

function validateWikiDexUrl(value) {
  const sourceUrl = cleanText(value, 'source_url', { maxLength: MAX_URL_LENGTH });
  let parsed;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    throw new Error('source_url debe ser una URL válida.');
  }

  const validProtocol = parsed.protocol === 'https:' || parsed.protocol === 'http:';
  const validHost = parsed.hostname === 'wikidex.net' || parsed.hostname.endsWith('.wikidex.net');
  if (!validProtocol || !validHost) {
    throw new Error('source_url debe pertenecer a WikiDex.');
  }
  return parsed.toString();
}

function validateDate(value) {
  const dateText = cleanText(value, 'scraped_at', { maxLength: 50 });
  const date = new Date(dateText);
  if (Number.isNaN(date.getTime())) {
    throw new Error('scraped_at debe ser una fecha ISO válida.');
  }
  return date.toISOString();
}

export function normalizeItem(rawItem, index = 0) {
  if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
    throw new Error(`El elemento ${index + 1} debe ser un objeto JSON.`);
  }

  const pokedexNumber = Number(rawItem.pokedex_number);
  if (!Number.isInteger(pokedexNumber) || pokedexNumber < 1 || pokedexNumber > 9999) {
    throw new Error(`Elemento ${index + 1}: pokedex_number debe ser un entero entre 1 y 9999.`);
  }

  const generation = Number(rawItem.generation);
  if (!Number.isInteger(generation) || generation < 1 || generation > 20) {
    throw new Error(`Elemento ${index + 1}: generation debe ser un entero entre 1 y 20.`);
  }

  try {
    return {
      pokedex_number: pokedexNumber,
      name: cleanText(rawItem.name, 'name'),
      japanese_name: cleanText(rawItem.japanese_name, 'japanese_name', { required: false }),
      types: normalizeTypes(rawItem.types),
      generation,
      source_url: validateWikiDexUrl(rawItem.source_url),
      source_site: 'WikiDex',
      scraped_at: validateDate(rawItem.scraped_at),
    };
  } catch (error) {
    throw new Error(`Elemento ${index + 1}: ${error.message}`);
  }
}

export function validateItemsPayload(body) {
  const rawItems = Array.isArray(body) ? body : body?.items;
  if (!Array.isArray(rawItems)) {
    throw new Error('El cuerpo debe ser un arreglo o un objeto con la propiedad items.');
  }
  if (rawItems.length < 1) throw new Error('La petición no contiene elementos.');
  if (rawItems.length > MAX_ITEMS_PER_REQUEST) {
    throw new Error(`Solo se permiten ${MAX_ITEMS_PER_REQUEST} elementos por petición.`);
  }

  const normalized = rawItems.map((item, index) => normalizeItem(item, index));
  const uniqueByUrl = new Map(normalized.map((item) => [item.source_url, item]));
  return [...uniqueByUrl.values()];
}
