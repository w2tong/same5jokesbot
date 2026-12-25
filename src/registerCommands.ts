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
    if (process.env.BOT_TOKEN && process.env.CLIENT_ID) {
        const commands = commandBuilders.map(command => command.toJSON());
        console.log(`Registering application commands${guildId ? ` for guild ${guildId}` : ''}.`);
        const rest = new REST({ version: '9' }).setToken(process.env.BOT_TOKEN);
        await rest.put(getCommandsRoute(process.env.CLIENT_ID, guildId), {
            body: commands,
        });

        console.log(`Successfully registered application commands ${guildId ? ` for guild ${guildId}` : ''}.`);
    }
}

export default registerCommands;