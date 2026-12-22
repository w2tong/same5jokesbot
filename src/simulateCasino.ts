import { gamble, payouts } from './commands/gamble/gamble';
import { spin } from './commands/slots/subcommands/spin';

function simulateGamble(iterations: number, bet: number) {
    console.log(`Gamble Simulation: ${bet} point bets x ${iterations} iterations`);
    const totalWager = bet * iterations;
    for (const chance of Object.keys(payouts)) {
        let profit = 0;
        for (let i = 0; i < iterations; i++) {
            profit += gamble(bet, parseInt(chance));
        }
        const rtp = ((totalWager + profit) / totalWager) * 100;
        console.log(`Chance: ${chance}% - RTP: ${rtp.toFixed(2)}%`);
    }
}

function simulateSlots(iterations: number, bet: number) {
    console.log(`Slots Simulation: ${bet} point bets x ${iterations} iterations`);
    let spins = 1;
    for (let i = 0; i < 5; i++) {
        const paidSpins = spins * iterations;
        const totalWager = paidSpins * bet;
        let totalReturns = 0;
        let spinsRemaining = paidSpins;
        while (spinsRemaining > 0) {
            spinsRemaining--;
            const result = spin(bet);
            totalReturns += result.winnings;
            spinsRemaining += result.freeSpins;
        }
        const rtp = (totalReturns / totalWager) * 100;
        console.log(`${spins.toLocaleString()} paid spins - RTP: ${rtp.toFixed(2)}%`);
        spins *= 10;
    }
}

simulateGamble(1_000_000, 100);
console.log();
simulateSlots(1_000, 100);