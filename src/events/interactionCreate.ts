import { ChatInputCommandInteraction, Interaction, MessageFlags } from 'discord.js';
import { commandExecute, commandAutocomplete } from '../commands/commands';
import {
    isDatabaseAvailable,
    isDatabaseUnavailableError,
    markDatabaseUnavailable,
} from '../sql/database-availability';

const databaseIndependentCommands = new Set([
    'play',
    'roll',
    'roll-for',
]);

const databaseUnavailableMessage = 'The database is currently unavailable.';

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
            await interaction.reply({ content, flags: MessageFlags.Ephemeral });
        }
    } catch (replyError) {
        console.error('Failed to reply to command error:', replyError);
    }
}

export default async (interaction: Interaction) => {
    if (interaction.isChatInputCommand() && commandExecute[interaction.commandName]) {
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