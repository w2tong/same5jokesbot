import { AutocompleteInteraction, ChatInputCommandInteraction, GuildMember, SlashCommandBuilder } from 'discord.js';
import { joinVoicePlayAudio } from '../voice';
import audio from '../util/audioFileMap';
import { replyEphemeral } from '../util/discordUtil';

const maxAutocompleteChoices = 25;

async function execute(interaction: ChatInputCommandInteraction) {
    const { member } = interaction;

    if (!(member instanceof GuildMember) || !member.voice.channel) {
        await replyEphemeral(interaction, 'You are not in a voice channel.');
        return;
    }

    const selectedAudio = interaction.options.getString('audio', true);
    const played = joinVoicePlayAudio(interaction, selectedAudio);

    const content = played
        ? `Playing ${selectedAudio}.`
        : `Could not find the audio file for ${selectedAudio}.`;
    await replyEphemeral(interaction, content);
}

async function autocomplete(interaction: AutocompleteInteraction) {
    const focusedValue = interaction.options.getFocused().toLowerCase();
    const choices = Object.entries(audio)
        .map(([name, value]) => ({ name, value }))
        .filter(choice => choice.name.toLowerCase().includes(focusedValue))
        .slice(0, maxAutocompleteChoices);

    await interaction.respond(
        choices.map(choice => ({ name: choice.name, value: choice.value }))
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