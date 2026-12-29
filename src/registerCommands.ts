import { REST, Routes } from 'discord.js';
import * as dotenv from 'dotenv';
dotenv.config();
import { commandBuilders } from './commands/commands';

async function registerCommands() {
    const token = process.env.BOT_TOKEN;
    const clientId = process.env.CLIENT_ID;
    if (!token || !clientId) {
        throw new Error('BOT_TOKEN and CLIENT_ID must be set to register application commands.');
    }

    const commands = commandBuilders.map(command => command.toJSON());
    console.log(`Registering ${commands.length} global application commands.`);
    const rest = new REST({ version: '9' }).setToken(token);
    await rest.put(Routes.applicationCommands(clientId), {
        body: commands,
    });

    console.log(`Successfully registered ${commands.length} global application commands.`);
}

export default registerCommands;