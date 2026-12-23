const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags,
} = require("discord.js");
const { lookup, match } = require("./merriamWebster");

const TIMEOUT = 5 * 60 * 1000;

const button = (id, label, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder()
    .setCustomId(id)
    .setLabel(label)
    .setStyle(style)
    .setDisabled(disabled);

function render(state, disabled = false) {
  const { pages, suggestions, index } = state;
  if (suggestions.length) {
    const buttons = suggestions.map((s, i) =>
      button(`suggest:${i}`, s.slice(0, 80), ButtonStyle.Primary, disabled),
    );
    return {
      content: `I couldn't find “${state.word}”. Did you mean:`,
      embeds: [],
      components: [new ActionRowBuilder().addComponents(buttons)],
    };
  }
  const components =
    pages.length < 2
      ? []
      : [
          new ActionRowBuilder().addComponents(
            button(
              "prev",
              "◀ Previous",
              ButtonStyle.Secondary,
              disabled || index === 0,
            ),
            button(
              "count",
              `${index + 1} / ${pages.length}`,
              ButtonStyle.Secondary,
              true,
            ),
            button(
              "next",
              "Next ▶",
              ButtonStyle.Primary,
              disabled || index === pages.length - 1,
            ),
          ),
        ];
  return { content: "", embeds: [pages[index]], components };
}

module.exports = function wordCommand({
  name,
  description,
  reference,
  keyName,
  buildPages,
}) {
  async function search(word) {
    const data = await lookup(reference, process.env[keyName], word);
    const { matches, suggestions } = match(data, word);
    return {
      word,
      suggestions,
      pages: matches.length ? buildPages(matches) : [],
      index: 0,
    };
  }
  const found = (state) => state.pages.length || state.suggestions.length;

  return {
    data: new SlashCommandBuilder()
      .setName(name)
      .setDescription(description)
      .addStringOption((o) =>
        o
          .setName("word")
          .setDescription("The word to look up")
          .setRequired(true)
          .setMaxLength(50),
      )
      .addBooleanOption((o) =>
        o.setName("private").setDescription("Only show the result to you"),
      ),

    async execute(interaction) {
      const word = interaction.options.getString("word").trim();
      const isPrivate = interaction.options.getBoolean("private") ?? false;
      await interaction.deferReply(
        isPrivate ? { flags: MessageFlags.Ephemeral } : {},
      );

      // Errors are always private, so remove a public "thinking" reply first.
      const fail = async (content) => {
        await interaction.deleteReply();
        await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
      };

      let state;
      try {
        state = await search(word);
      } catch (error) {
        console.error(`/${name} failed:`, error.message);
        return fail("The lookup failed. Please try again later.");
      }
      if (!found(state)) return fail(`No results for “${word}”.`);

      const message = await interaction.editReply({
        ...render(state),
        allowedMentions: { parse: [] },
      });
      if (!message.components.length) return;

      const collector = message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: TIMEOUT,
      });

      collector.on("collect", async (click) => {
        try {
          if (click.user.id !== interaction.user.id) {
            await click.reply({
              content: `Run /${name} to get your own results.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
          await click.deferUpdate();
          const [action, i] = click.customId.split(":");
          if (action === "suggest") {
            const next = await search(state.suggestions[Number(i)]);
            if (!found(next)) {
              await click.followUp({
                content: "No results for that word.",
                flags: MessageFlags.Ephemeral,
              });
              return;
            }
            state = next;
          } else {
            const step = action === "next" ? 1 : -1;
            state.index = Math.max(
              0,
              Math.min(state.pages.length - 1, state.index + step),
            );
          }
          await click.editReply(render(state));
        } catch (error) {
          console.error(`/${name} button failed:`, error.message);
        }
      });

      collector.on("end", () => {
        // Fails harmlessly if the message was deleted.
        interaction
          .editReply({ components: render(state, true).components })
          .catch(() => {});
      });
    },
  };
};
