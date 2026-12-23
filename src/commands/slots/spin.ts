import { emotes } from '../../util/emotes';
import { getRandomRange } from '../../util/util';
import { symbols, specialSymbols } from './symbols';

const reels = 5;
const specialChance = 0.05;
const specialSymbolEntries = Object.entries(specialSymbols).map(([key, options]) => ({
    threshold: parseInt(key, 10) / 100,
    options
}));

const enum ComboMultiplier {
    Five = 10,
    FullHouse = 5
}

type SpinResult = {
    winnings: number;
    freeSpins: number;
    spinString: string;
};

function spin(wager: number): SpinResult {
    let prevSymbolEmote = '';
    let winnings = 0;
    let currWinnings = 0;

    let freeSpins = 0;
    let specialMultiplier = 1;
    let hasSpecial = false;

    let comboMultiplier = 1;

    const spinArr = [];
    const streak = [];
    let currStreak = 0;

    for (let i = 0; i < reels; i++) {
        let symbolEmote = '';
        const specialChanceRoll = Math.random();
        if (!hasSpecial && specialChanceRoll < specialChance) {
            currStreak++;
            hasSpecial = true;
            const specialRoll = Math.random();
            for (const { threshold, options } of specialSymbolEntries) {
                if (specialRoll < threshold) {
                    const specialSymbol = options[getRandomRange(options.length)];
                    freeSpins += specialSymbol.freeSpins;
                    specialMultiplier = specialSymbol.mult;
                    symbolEmote = specialSymbol.backupEmote;
                    break;
                }
            }
        }
        else {
            const symbolIndex = getRandomRange(symbols.length);
            const symbol = symbols[symbolIndex];
            if (symbol.emote === prevSymbolEmote) {
                if (currWinnings === 0) currWinnings = wager * symbol.pc;
                currWinnings *= symbol.mult;
                currStreak++;
            }
            else {
                winnings += currWinnings;
                currWinnings = 0;
                if (i !== 0) streak.push(currStreak);
                currStreak = 1;
            }
            symbolEmote = emotes[symbol.emote] ? emotes[symbol.emote].toString() : symbol.backupEmote;
            prevSymbolEmote = symbol.emote;
        }

        spinArr.push(symbolEmote);
    }

    streak.push(currStreak);
    if (streak.length === 1) {
        comboMultiplier = ComboMultiplier.Five;
    }
    else if (streak.length === 2 &&
        ((streak[0] === 2 && streak[1] === 3) || (streak[0] === 3 && streak[1] === 2))) {
        comboMultiplier = ComboMultiplier.FullHouse;
    }

    return {
        winnings: Math.ceil((winnings + currWinnings) * specialMultiplier * comboMultiplier),
        freeSpins,
        spinString: spinArr.join()
    };
}

export default spin;
