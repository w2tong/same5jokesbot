import { ChatInputCommandInteraction, SlashCommandBuilder } from 'discord.js';
import { joinVoiceCall } from '../voice';
import { replyEphemeral } from '../util/discordUtil';

async function execute(interaction: ChatInputCommandInteraction) {
    const joined = joinVoiceCall(interaction);
    await replyEphemeral(
        interaction,
        joined
            ? 'Joined your voice channel.'
            : 'You must join a voice channel before using this command.',
    );
}

const name = 'join';
const commandBuilder = new SlashCommandBuilder()
    .setName(name)
    .setDescription('Joins your current voice channel.');

export default { execute, name, commandBuilder };
