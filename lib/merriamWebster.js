const BASE = "https://www.dictionaryapi.com/api/v3/references";

async function lookup(reference, key, word) {
  if (!key) throw new Error(`Missing API key for ${reference}`);
  const url = `${BASE}/${reference}/json/${encodeURIComponent(word)}?key=${key}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Merriam-Webster returned HTTP ${res.status}`);
  return res.json(); // a bad key returns plain text, so this throws
}

const headword = (entry) => entry.meta.id.replace(/:\d+$/, "");

// Entries for the word itself; failing that, entries listing it as an inflection.
function match(data, word) {
  const q = word.toLowerCase();
  const entries = data.filter((item) => typeof item === "object");
  const exact = entries.filter((e) => headword(e).toLowerCase() === q);
  const matches = exact.length
    ? exact
    : entries.filter((e) => e.meta.stems.some((s) => s.toLowerCase() === q));
  if (matches.length) return { matches, suggestions: [] };

  // Misspellings come back as strings; otherwise offer the related headwords.
  const words = data.map((item) =>
    typeof item === "string" ? item : headword(item),
  );
  return { matches, suggestions: [...new Set(words)].slice(0, 5) };
}

// https://dictionaryapi.com/products/json (audio section)
function audioUrl(file) {
  let dir = file[0];
  if (file.startsWith("bix")) dir = "bix";
  else if (file.startsWith("gg")) dir = "gg";
  else if (!/^[a-z]/i.test(file)) dir = "number";
  return `https://media.merriam-webster.com/audio/prons/en/us/mp3/${dir}/${file}.mp3`;
}

// Strips formatting tokens such as {it}, {bc} and {a_link|word}.
const clean = (text) =>
  text
    .replace(/\{[a-z_]+\|([^|}]*)[^}]*\}/g, "$1")
    .replace(/\{[^}]*\}/g, "")
    .trim();

module.exports = { lookup, match, headword, audioUrl, clean };
