import { GuildEmoji } from 'discord.js';
import { Emotes, emotes } from '../util/emotes';

type Reaction = GuildEmoji | string;

type ReactionTrigger = {
    regex: RegExp;
    getReaction: () => Reaction;
};

const reactionTriggers: ReactionTrigger[] = [
    {
        regex: /cooler/,
        getReaction: () => '🐟'
    },
    {
        regex: /shut.*up/,
        getReaction: () => emotes[Emotes.smoshShutUp] ?? ''
    },
    {
        regex: /^\ba\b$/,
        getReaction: () => new Date().getMonth() === 1 ? '🚕' : ''
    },
    {
        regex: /anime|vtuber/,
        getReaction: () => emotes[Emotes.DansGame] ?? ''
    }
];

export default (command: string): Reaction => {
    const trigger = reactionTriggers.find(({ regex }) => regex.test(command));
    return trigger?.getReaction() ?? '';
};