import { ChatInputCommandInteraction, SlashCommandBuilder } from 'discord.js';
import { JoinVoiceCallResult, joinVoiceCall } from '../voice';
import { replyEphemeral } from '../util/discordUtil';

const replyMessages: Record<JoinVoiceCallResult, string> = {
    joined: 'Joined your voice channel.',
    'no-channel': 'You must join a voice channel before using this command.',
    'not-joinable': 'I can\'t join your current voice channel. Make sure it isn\'t full and that I have permission to connect.',
};

async function execute(interaction: ChatInputCommandInteraction) {
    const result = joinVoiceCall(interaction);
    await replyEphemeral(interaction, replyMessages[result]);
}

const name = 'join';
const commandBuilder = new SlashCommandBuilder()
    .setName(name)
    .setDescription('Joins your current voice channel.');

export default { execute, name, commandBuilder };
