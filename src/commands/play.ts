import { AutocompleteInteraction, ChatInputCommandInteraction, GuildMember, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { joinVoicePlayAudio } from '../voice';
import audio from '../util/audioFileMap';

async function execute(interaction: ChatInputCommandInteraction) {
    const { member } = interaction;

    if (!(member instanceof GuildMember) || !member.voice.channel) {
        await interaction.reply({
            content: 'You are not in a voice channel.',
            flags: MessageFlags.Ephemeral
        });
        return;
    }

    const audio = interaction.options.getString('audio', true);
    const played = joinVoicePlayAudio(interaction, audio);

    await interaction.reply({
        content: played ? `Playing ${audio}.` : `Could not find the audio file for ${audio}.`,
        flags: MessageFlags.Ephemeral
    });
}

async function autocomplete(interaction: AutocompleteInteraction) {
    const focusedValue = interaction.options.getFocused().toLowerCase();
    const choices = [];
    for (const [name, value] of Object.entries(audio)) {
        choices.push({ name, value });
    }
    const filtered = choices.filter(choice => choice.name.toLowerCase().includes(focusedValue));
    await interaction.respond(
        filtered.slice(0, 25).map(choice => ({ name: choice.name, value: choice.value }))
    );
}

const name = 'play';

const commandBuilder = new SlashCommandBuilder()
    .setName(name)
    .setDescription('Plays an audio clip.')
    .addStringOption((option) => option
        .setName('audio')
        .setDescription('Audio clip')
        .setRequired(true)
        .setAutocomplete(true)
    );

export default { execute, autocomplete, name, commandBuilder };