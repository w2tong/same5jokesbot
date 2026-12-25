import { REST, Routes } from 'discord.js';
import * as dotenv from 'dotenv';
dotenv.config();

async function removeCommands() {
    const { BOT_TOKEN: token, CLIENT_ID: clientId, GUILD_ID: guildId } = process.env;
    if (!token || !clientId) {
        throw new Error('BOT_TOKEN and CLIENT_ID must be set to remove application commands.');
    }

    const route = guildId
        ? Routes.applicationGuildCommands(clientId, guildId)
        : Routes.applicationCommands(clientId);
    const scope = guildId ? ` for guild ${guildId}` : '';
    const rest = new REST({ version: '9' }).setToken(token);

    console.log(`Removing application commands${scope}.`);
    await rest.put(route, { body: [] });
    console.log(`Successfully removed application commands${scope}.`);
}

removeCommands().catch((error: unknown) => {
    console.error('Failed to remove application commands:', error);
    process.exitCode = 1;
});
