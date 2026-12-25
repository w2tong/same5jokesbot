import { Client, GuildEmoji } from 'discord.js';

const Emotes = {
    Sadge: 'Sadge',
    smoshShutUp: 'smoshShutUp',
    DansGame: 'DansGame',
    peepoYell: 'peepoYell',
    gerry: 'gerry',
    FeelsDankMan: 'FeelsDankMan',
    gachiGASM: 'gachiGASM',
    Clueless: 'Clueless',
    OkaygeBusiness: 'OkaygeBusiness',
    vacation: 'vacation',
    pawgchamp: 'pawgchamp',
    weirdchamping: 'weirdchamping',
    borpaSpin: 'borpaSpin',
    gachiBASS: 'gachiBASS',
    ChugU: 'ChugU',
    NOOO: 'NOOO',
    OMEGALAUGHING: 'OMEGALAUGHING',
    THIS: 'THIS',
    DESKCHAN: 'DESKCHAN',
    POGCRAZY: 'POGCRAZY'
} as const;

type EmoteName = typeof Emotes[keyof typeof Emotes];

const emotes = Object.values(Emotes).reduce((map, name) => {
    map[name] = '';
    return map;
}, {} as Record<EmoteName, GuildEmoji | string>);

const getEmotes = (client: Client) => {
    for (const name of Object.values(Emotes)) {
        emotes[name] = client.emojis.cache.find((emoji: GuildEmoji) => emoji.name === name) ?? '';
    }
};

export { Emotes, EmoteName, emotes, getEmotes };
