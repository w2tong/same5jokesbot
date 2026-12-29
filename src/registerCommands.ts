import { REST, Routes } from 'discord.js';
import * as dotenv from 'dotenv';
dotenv.config();
import { commandBuilders } from './commands/commands';

function getCommandsRoute(clientId: string, guildId?: string) {
    return guildId
        ? Routes.applicationGuildCommands(clientId, guildId)
        : Routes.applicationCommands(clientId);
}

async function registerCommands(guildId?: string) {
    const token = process.env.BOT_TOKEN;
    const clientId = process.env.CLIENT_ID;
    if (!token || !clientId) {
        throw new Error('BOT_TOKEN and CLIENT_ID must be set to register application commands.');
    }

    const commands = commandBuilders.map(command => command.toJSON());
    const scope = guildId ? ` for guild ${guildId}` : '';
    console.log(`Registering ${commands.length} application commands${scope}.`);
    const rest = new REST({ version: '9' }).setToken(token);
    await rest.put(getCommandsRoute(clientId, guildId), {
        body: commands,
    });

    console.log(`Successfully registered ${commands.length} application commands${scope}.`);
}

export default registerCommands;