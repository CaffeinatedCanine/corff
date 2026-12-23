const { EmbedBuilder } = require("discord.js");
const wordCommand = require("../../lib/wordCommand");
const { headword, audioUrl } = require("../../lib/merriamWebster");

function buildPage(entry) {
  const word = headword(entry);
  const pr = entry.hwi.prs?.find((p) => p.sound) ?? entry.hwi.prs?.[0];
  const lines = [];

  const say = [
    pr?.mw && `## \\${pr.mw}\\`,
    pr?.sound && `[🔊 Listen](${audioUrl(pr.sound.audio)})`,
  ]
    .filter(Boolean)
    .join("  ");
  if (say) lines.push(say, "");

  const defs = entry.shortdef ?? [];
  if (defs.length) {
    lines.push(...defs.map((d, i) => `**${i + 1}.** ${d}\n`));
  } else {
    // Cross-reference entries, e.g. "past tense of ..."
    const refs = (entry.cxs ?? []).map(
      (c) => `${c.cxl} ${c.cxtis.map((t) => t.cxt).join(", ")}`,
    );
    lines.push(refs.join("; ") || "See the full entry for details.");
  }

  const wordTitle = entry.fl ? `${word} (${entry.fl})` : word;
  const wordURL = `https://www.merriam-webster.com/dictionary/${encodeURIComponent(word)}`;
  const wordLink = `# [${wordTitle}](${wordURL})\n`;

  return new EmbedBuilder()
    .setDescription(`${wordLink}${lines.join("\n").slice(0, 4096)}`)
    .setAuthor({
      name: "Merriam-Webster's Collegiate® Dictionary",
      iconURL:
        "https://images.squidge.org/images/2026/12/22/image009c92bebb92a4ec.png",
    });
}

module.exports = wordCommand({
  name: "dictionary",
  description: "Look up a word in the Merriam-Webster dictionary",
  reference: "collegiate",
  keyName: "DICTIONARY_API_KEY",
  buildPages: (entries) => entries.map(buildPage),
});
