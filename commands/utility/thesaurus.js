const { EmbedBuilder } = require("discord.js");
const wordCommand = require("../../lib/wordCommand");
const { headword, clean } = require("../../lib/merriamWebster");

// Senses are nested at varying depths, so search for them.
function senses(node, out = []) {
  if (Array.isArray(node)) {
    if (node[0] === "sense") out.push(node[1]);
    else node.forEach((child) => senses(child, out));
  } else if (node && typeof node === "object") {
    Object.values(node).forEach((child) => senses(child, out));
  }
  return out;
}

const words = (list = []) =>
  list
    .flat()
    .map((w) => w.wd)
    .join(", ");
const cut = (text, max) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

function buildEntry(entry) {
  const word = headword(entry);
  const fields = senses(entry.def ?? []).map((sense, i) => {
    const definition = clean(
      sense.dt?.find(([type]) => type === "text")?.[1] ?? "Sense",
    );
    const synonyms = words(sense.syn_list);
    const antonyms = words(sense.ant_list);
    const value =
      [
        synonyms && `**Synonyms:** ${cut(synonyms, 600)}`,
        antonyms && `**Antonyms:** ${cut(antonyms, 350)}`,
      ]
        .filter(Boolean)
        .join("\n") || "No synonyms or antonyms listed.";
    return { name: cut(`${i + 1}. ${definition}`, 256), value };
  });

  // Keep each embed well under Discord's 6,000-character limit.
  const chunks = [[]];
  let size = 0;
  for (const field of fields) {
    const length = field.name.length + field.value.length;
    if (chunks.at(-1).length === 8 || (size && size + length > 4000)) {
      chunks.push([]);
      size = 0;
    }
    chunks.at(-1).push(field);
    size += length;
  }

  return chunks.map((chunk, i) => {
    const title = entry.fl ? `${word} (${entry.fl})` : word;
    const wordTitle = i ? `${title}, continued` : title;
    const wordURL = `https://www.merriam-webster.com/thesaurus/${encodeURIComponent(word)}`;
    const wordLink = `# [${wordTitle}](${wordURL})`;

    const embed = new EmbedBuilder().setAuthor({
      name: "Merriam-Webster's Collegiate® Thesaurus",
      iconURL:
        "https://images.squidge.org/images/2026/12/22/image009c92bebb92a4ec.png",
    });
    return chunk.length
      ? embed.addFields(chunk).setDescription(`${wordLink}\n`)
      : embed.setDescription(`${wordLink}\nSee the full entry for details.\n`);
  });
}

module.exports = wordCommand({
  name: "thesaurus",
  description: "Find synonyms and antonyms with Merriam-Webster",
  reference: "thesaurus",
  keyName: "THESAURUS_API_KEY",
  buildPages: (entries) => entries.flatMap(buildEntry),
});
