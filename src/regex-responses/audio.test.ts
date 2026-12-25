import getAudioResponse from './audio';
import audio from '../util/audioFileMap';
import * as util from '../util/util';

jest.mock('../util/util', () => ({
    getMomentTorontoCurrentTime: jest.fn(),
    getRandomRange: jest.fn(),
}));

const mockedGetMomentTorontoCurrentTime =
    util.getMomentTorontoCurrentTime as jest.MockedFunction<typeof util.getMomentTorontoCurrentTime>;
const mockedGetRandomRange =
    util.getRandomRange as jest.MockedFunction<typeof util.getRandomRange>;

beforeEach(() => {
    mockedGetRandomRange.mockImplementation(() => 0);
    mockedGetMomentTorontoCurrentTime.mockReturnValue({
        hour: () => 8,
    } as ReturnType<typeof util.getMomentTorontoCurrentTime>);
});

describe('getAudioResponse', () => {
    test('returns an empty string when there is no match', () => {
        expect(getAudioResponse('hello there')).toBe('');
        expect(getAudioResponse('')).toBe('');
        expect(getAudioResponse('   ')).toBe('');
    });

    test.each([
        ['woah', audio.basementGang],
        ['thunder versus lightning', audio.thunderVsLightningFull],
        ['demon time', audio.demonTime],
        ['i\'m four', audio.imFour],
        ['yuno', audio.sykkunoHere],
        ['uh oh', audio.uhOhStinky],
        ['focus up', audio.tbcHype],
        ['suction', audio.suction],
        ['time 2 stop', audio.itsTimeToStop],
        ['what the dog doing', audio.whatTheDogDoin],
        ['i am a dog', audio.iAmADoggie],
        ['badlands', audio.badlandsChugsBeans],
        ['i don\'t think so', audio.noIDontThinkSo],
        ['come in', audio.fulcrumComeIn],
        ['obliterated', audio.fulcrumObliterated],
        ['good morning donda', audio.goodMorningDonda],
        ['good morning', audio.goodMorningDondaShort],
        ['doesn\'t look good', audio.gugaSousVide],
        ['wake up', audio.chopSueyWakeUp],
        ['you wanted to', audio.chopSueyYouWantedTo],
        ['forget', audio.furgetAboutIt],
        ['they came', audio.theyCameFromBehind],
        ['not like that', audio.noNoNoNotLikeThat],
        ['soda', audio.bidenSoda],
        ['legendary', audio.hsGoldenLegendary],
        ['5 pieces', audio.theOnePieceIsReal],
        ['happy birthday', audio.micahelItsYourBirthdayToday],
        ['breakfast', audio.breakfast],
        ['infinite possibilities', audio.infinitePossibilities],
        ['small cat', audio.imaqtpieSmallCat],
        ['underwater', audio.iAmUnderTheWater],
        ['arthur knitter', audio.arthurKnitter],
        ['tyler 1', audio.zoominInTheForeign],
        ['bye bye', audio.bajBaj],
        ['dream mask', audio.dreamMask],
        ['no one cared', audio.baneMask],
        ['for you', audio.baneForYou],
        ['get ready', audio.bloonsGetReadyMOAB],
        ['disgusting', audio.disgustang],
        ['all the', audio.smallThings],
        ['small things', audio.allThe],
        ['oh guys', audio.bloonsUhGuys],
        ['teleporting fat guy', audio.teleportingFatGuy],
        ['developers developers developers', audio.steveBallmerDevelopers],
        ['obamna', audio.obamna],
        ['yeah yeah yeah', audio.iAmLorde],
        ['oh geez', audio.ohGeez],
        ['wrapped around your finger', audio.wrappedAroundYourFinger],
        ['get a life', audio.docGetALife],
        ['game over', audio.bloonsGameOverMan],
        ['jinx', audio.jinx],
        ['be quiet', audio.thisIsLibrary],
        ['i was hiding', audio.twitchIWasHiding],
        ['short joke', audio.veigarShortJoke],
        ['silence', audio.dota2Silence],
        ['let him cook', audio.letHimCook],
        ['diggy diggy hole', audio.diggyDiggyHole],
        ['i gotta go', audio.discordDisconnect],
        ['pig', audio.fatLikeAPig],
        ['that\'s it', audio.wc3PeasantThatsItImDead],
        ['why nunu', audio.imRippingOutMyHair],
        ['ripping out my hair', audio.whyNunuWhy],
        ['slow mode', audio.trainSneezeSlow],
        ['bless you', audio.trainSneeze],
        ['four and', audio.boys],
        ['whopper, whopper, whopper, whopper', audio.whopperWhopper],
        ['keep it hardcore', audio.keepItHardcore],
        ['to the arena', audio.xinZhaoToTheArena],
        ['fricked', audio.whatAFdUpDay],
        ['it\'s bullshit', audio.ohHiMark],
        ['where are they', audio.batmanWhereAreThey],
        ['jerry', audio.jerry],
        ['wedgie', audio.wedgieMommy],
        ['killer', audio.killerKS],
        ['potion seller', audio.potionSeller],
        ['dopa', audio.dopaDown],
        ['a tip', audio.xinZhaoAndASpearBehindIt],
        ['disconnect', audio.heDisconnected],
        ['audi', audio.audi],
        ['what is this game about', audio.docWhatIsThisGameAbout],
        ['chinese motorcycle', audio.docChineseMotorcycle],
        ['oh shit a rat', audio.ohShtARat],
        ['oh shit a ghost', audio.ohShtAGhost],
        ['you should', audio.ltgNow],
        ['nice job', audio.niceJobTeam],
        ['waiting for the bus', audio.noDuhImAtTheBusStopToo],
        ['bus', audio.waitingForTheBusToo],
        ['enough talk', audio.badlandsChugsEnoughTalk],
        ['that\'s pretty true', audio.trainTrue],
        ['bing chilling', audio.bingChilling],
        ['clean cut', audio.bloonsCleanCut],
        ['faded than a ho', audio.fulcrumFadedThanAHo],
        ['go go go', audio.strangerThingsGoGoGo],
        ['max and i are in danger', audio.strangerThingsMaxAndIAreInDanger],
        ['do you hear me', audio.strangerThingsTheDemigorgonsAreComing],
        ['giga', audio.gigaChad],
        ['leave me alone', audio.leaveMeAloneDing],
        ['akira', audio.akiraDing],
        ['ladies and gentlemen', audio.myNameIsAndyRightHere],
        ['don\'t worry about it', audio.itsOnMe],
        ['it\'s on me', audio.dontWorryAboutIt],
        ['roxas', audio.khWhatdYouDoWithKairi],
        ['what did you do with kairi', audio.khShesApartOfTheDarknessNow],
        ['she doesn\'t need the light', audio.khYoureANobody1],
        ['where are your friends now', audio.khIDontNeedAnyFriends],
        ['i\'m a part of the darkness', audio.khYoureANobody2],
        ['you\'re over sora', audio.khNo],
        ['picks up sword', audio.khDualWield],
        ['i can\'t kill you, you\'re a part of me', audio.khYoureAFoolSora],
        ['i can\'t kill you', audio.khICantKillYou],
        ['that\'s crazy', audio.ciSin],
        ['chris', audio.pomNowThatHesBald],
        ['gurney', audio.destinyIWouldNever],
        ['hello to everybody', audio.d4nnyHello1],
        ['would you rather', audio.treeGrow],
        ['everybody', audio.gugaEverybody],
        ['i\'m a negative creep and i\'m', audio.negativeCreep_crude],
    ])('returns "%s" audio for "%s"', (command, expected) => {
        expect(getAudioResponse(command)).toBe(expected);
    });

    test('uses the first random option by default', () => {
        mockedGetRandomRange.mockImplementation(() => 0);

        expect(getAudioResponse('shut up')).toBe(audio.smoshShutUp);
        expect(getAudioResponse('valor')).toBe(audio.quinnToMe);
        expect(getAudioResponse('lets go')).toBe(audio.ryzeLetsGo);
        expect(getAudioResponse('no no no')).toBe(audio.noNoNoNotLikeThat);
        expect(getAudioResponse('i\'m blind')).toBe(audio.imBlindNotDeaf);
        expect(getAudioResponse('oh shit a')).toBe(audio.ohShtARat);
        expect(getAudioResponse('congratulations')).toBe(audio.congratulations01);
        expect(getAudioResponse('i\'m a negative creep and i\'m')).toBe(audio.negativeCreep_crude);
    });

    test('uses the last random option when selected', () => {
        mockedGetRandomRange.mockImplementation((max: number) => max - 1);

        expect(getAudioResponse('shut up')).toBe(audio.imaqtpieShutUp);
        expect(getAudioResponse('valor')).toBe(audio.quinnWhatDoYouSeeUpThere);
        expect(getAudioResponse('lets go')).toBe(audio.dababyLetsGo);
        expect(getAudioResponse('no no no')).toBe(audio.jerryNoNoNo);
        expect(getAudioResponse('i\'m blind')).toBe(audio.smellyEnemy);
        expect(getAudioResponse('oh shit a')).toBe(audio.ohShtAGhost);
        expect(getAudioResponse('congratulations')).toBe(audio.congratulations13);
        expect(getAudioResponse('i\'m a negative creep and i\'m')).toBe(audio.negativeCreep_stoned2);
    });

    test('returns Constable Jones audio from the random list', () => {
        mockedGetRandomRange.mockImplementation(() => 0);
        expect(getAudioResponse('they also said')).toBe(audio.cjAFriendInNeedIsAFriendIndeed);

        mockedGetRandomRange.mockImplementation((max: number) => max - 1);
        expect(getAudioResponse('they always say')).toBe(audio.cjYouCatchMoreFliesWithHoneyThanVinegar);
    });

    test('returns breakfast audio in the morning', () => {
        mockedGetMomentTorontoCurrentTime.mockReturnValue({
            hour: () => 11,
        } as ReturnType<typeof util.getMomentTorontoCurrentTime>);

        expect(getAudioResponse('food')).toBe(audio.breakfast);
    });

    test('returns no audio for food outside breakfast hours', () => {
        mockedGetMomentTorontoCurrentTime.mockReturnValue({
            hour: () => 12,
        } as ReturnType<typeof util.getMomentTorontoCurrentTime>);

        expect(getAudioResponse('food')).toBe('');
    });

    test('uses the first matching trigger', () => {
        expect(getAudioResponse('good morning donda')).toBe(audio.goodMorningDonda);
        expect(getAudioResponse('oh shit a rat')).toBe(audio.ohShtARat);
        expect(getAudioResponse('all the small things')).toBe(audio.smallThings);
    });
});
