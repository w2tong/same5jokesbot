import { ChatInputCommandInteraction, Interaction, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { commandExecute, commandAutocomplete } from '../commands/commands';
import {
    isDatabaseAvailable,
    isDatabaseUnavailableError,
    markDatabaseUnavailable,
} from '../sql/database-availability';
import { replyEphemeral } from '../util/discordUtil';

const databaseIndependentCommands = new Set([
    'play',
    'join',
    'roll',
    'roll-for',
]);

// These commands need access to their original channel to update the game message after a collector ends.
const commandsRequiringChannelAccess = new Set([
    'blackjack',
    'death-roll',
]);

const databaseUnavailableMessage = 'The database is currently unavailable.';
const channelAccessMessage = 'I cannot run commands in this channel because I need View Channel and Send Messages permissions. In threads, I also need Send Messages in Threads.';

function hasChannelAccess(interaction: ChatInputCommandInteraction): boolean {
    if (!interaction.inGuild()) return true;

    const sendPermission = interaction.channel?.isThread()
        ? PermissionFlagsBits.SendMessagesInThreads
        : PermissionFlagsBits.SendMessages;

    return interaction.appPermissions.has(PermissionFlagsBits.ViewChannel)
        && interaction.appPermissions.has(sendPermission);
}

function commandRequiresDatabase(interaction: ChatInputCommandInteraction): boolean {
    const { commandName } = interaction;
    if (
        (commandName === 'tax' || commandName === 'upgrade' || commandName === 'steal') &&
        interaction.options.getSubcommand() === 'info'
    ) {
        return false;
    }
    return !databaseIndependentCommands.has(commandName);
}

async function replyToCommandError(interaction: ChatInputCommandInteraction, content: string) {
    try {
        if (interaction.deferred) {
            await interaction.editReply(content);
        } else if (interaction.replied) {
            await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
        } else {
            await replyEphemeral(interaction, content);
        }
    } catch (replyError) {
        console.error('Failed to reply to command error:', replyError);
    }
}

export default async (interaction: Interaction) => {
    if (interaction.isChatInputCommand() && commandExecute[interaction.commandName]) {
        if (
            commandsRequiringChannelAccess.has(interaction.commandName)
            && !hasChannelAccess(interaction)
        ) {
            await replyToCommandError(interaction, channelAccessMessage);
            return;
        }

        if (commandRequiresDatabase(interaction) && !isDatabaseAvailable()) {
            await replyToCommandError(interaction, databaseUnavailableMessage);
            return;
        }

        try {
            await commandExecute[interaction.commandName](interaction);
        }
        catch (err) {
            console.error(err);
            if (isDatabaseUnavailableError(err)) {
                markDatabaseUnavailable();
            }
            if (isDatabaseUnavailableError(err) || (commandRequiresDatabase(interaction) && !isDatabaseAvailable())) {
                await replyToCommandError(interaction, databaseUnavailableMessage);
            } else {
                await replyToCommandError(interaction, 'Error executing command.');
            }
        }
    }
    else if (interaction.isAutocomplete() && commandAutocomplete[interaction.commandName]) {
        try {
            await commandAutocomplete[interaction.commandName](interaction);
        } catch (err) {
            console.error(err);
            if (isDatabaseUnavailableError(err)) {
                markDatabaseUnavailable();
            }
            await interaction.respond([]).catch(console.error);
        }
    }

    return;
};