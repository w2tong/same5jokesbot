import audio from '../util/audioFileMap';
import { getMomentTorontoCurrentTime, getRandomRange } from '../util/util';

const randomOf = (...clips: string[]) => (): string => clips[getRandomRange(clips.length)];

const getCongratulations = randomOf(
    audio.congratulations01, audio.congratulations02, audio.congratulations03,
    audio.congratulations04, audio.congratulations05, audio.congratulations06,
    audio.congratulations07, audio.congratulations08, audio.congratulations09,
    audio.congratulations10, audio.congratulations11, audio.congratulations12,
    audio.congratulations13
);
const getShutUp = randomOf(audio.smoshShutUp, audio.imaqtpieShutUp);
const getLetsGo = randomOf(audio.ryzeLetsGo, audio.dababyLetsGo);
const getValor = randomOf(audio.quinnToMe, audio.quinnWhatDoYouSeeUpThere);
const getNoNoNo = randomOf(
    audio.noNoNoNotLikeThat,
    audio.jerryNoNoNo
);
const getBlind = randomOf(audio.imBlindNotDeaf, audio.smellyEnemy);
const getOhSh_t = randomOf(audio.ohShtARat, audio.ohShtAGhost);
const getHello = randomOf(audio.d4nnyHello1, audio.d4nnyHello2);
const getNegativeCreep = randomOf(
    audio.negativeCreep_crude,
    audio.negativeCreep_drone1, audio.negativeCreep_drone2,
    audio.negativeCreep_stoned1, audio.negativeCreep_stoned2
);
const getConstableJones = randomOf(
    audio.cjAFriendInNeedIsAFriendIndeed,
    audio.cjALeopardCantChangeItsSpots,
    audio.cjALittleKnowledgeIsADangerousThing,
    audio.cjAPennySavedIsAPennyEarned,
    audio.cjAProblemSharedIsAProblemHavled,
    audio.cjAccidentsWillHappen,
    audio.cjActionsSpeakLouderThanWords,
    audio.cjAllsWellThatEndsWell,
    audio.cjAppearancesCanBeDeceiving,
    audio.cjBetterSafeThanSorry,
    audio.cjBetterToHaveLovedAndLost,
    audio.cjBetweenARockAndAHardPlace,
    audio.cjCatsGotYourTongue,
    audio.cjCatsOutOfTheBag,
    audio.cjCleaninessIsNextToGodliness,
    audio.cjCuriosityKilledTheCat,
    audio.cjDamnedIfYouDoDamnedIfYouDont,
    audio.cjDifferentStrokes,
    audio.cjDontCountYourChickens,
    audio.cjDontJudgeABookByItsCover,
    audio.cjDontShootTheMessenger,
    audio.cjEarlyBird,
    audio.cjEveryCloudHasASilverLining,
    audio.cjGoodFencesMakeGoodNeighbors,
    audio.cjGrassIsAlwaysGreener,
    audio.cjHasteMakesWaste,
    audio.cjHonestyIsTheBestPolicy,
    audio.cjIfItAintBrokeDontFixIt,
    audio.cjInnocentUntilProvenGuilty,
    audio.cjJealousyIsAGreeneyedMonster,
    audio.cjKeepCalmAndCarryOn,
    audio.cjKnowledgeIsPower,
    audio.cjLetSleepingDogsLie,
    audio.cjLifesNotFair,
    audio.cjOldHabitsDieHard,
    audio.cjPowerCorrupts,
    audio.cjSharingIsCaring,
    audio.cjSilenceIsGolden,
    audio.cjSomePeopleHaveAllTheLuck,
    audio.cjSomeThingsAreBetterLeftUnsaid,
    audio.cjSpeakOfTheDevil,
    audio.cjStrangerThingsHaveHappened,
    audio.cjTheCityCanBeACruelMistress,
    audio.cjTheDevilIsInTheDetails,
    audio.cjTheProofOfThePudding,
    audio.cjTheRoadToHell,
    audio.cjTheTongueIsATwoEdgedSword,
    audio.cjTheTruthShallSetYouFree,
    audio.cjTheTruthWillOut,
    audio.cjTimeHealsAllWounds,
    audio.cjTwoHeadsAreBetterThanOne,
    audio.cjTwoWrongsDontMakeARight,
    audio.cjWhenInDoubt,
    audio.cjWhenItRainsItPours,
    audio.cjWhenOneDoorCloses,
    audio.cjWhereTheresAWill,
    audio.cjWhereTheresSmokeTheresFire,
    audio.cjYouAlwaysWantWhatYouCantHave,
    audio.cjYouCanLeadAHorseToWater,
    audio.cjYouCantMakeAnOmelette,
    audio.cjYouCatchMoreFliesWithHoneyThanVinegar
);

type AudioTrigger = [RegExp, string | (() => string)];

const regexToAudio: AudioTrigger[] = [
    [
        /w(oah|hoa)/,
        audio.basementGang
    ],
    [
        /(thunder v(ersu)?s lightning)/,
        audio.thunderVsLightningFull
    ],
    [
        /demon time/,
        audio.demonTime
    ],
    [
        /i'?m.*(4|four|poor|bored)/,
        audio.imFour
    ],
    [
        /sigh|yuno/,
        audio.sykkunoHere
    ],
    [
        /uh.*oh/,
        audio.uhOhStinky
    ],
    [
        /(tbc.*hype|focus.*up)/,
        audio.tbcHype
    ],
    [
        /suction/,
        audio.suction
    ],
    [
        /time (to|2) stop/,
        audio.itsTimeToStop
    ],
    [
        /what the dog doing/,
        audio.whatTheDogDoin
    ],
    [
        /i am a dog/,
        audio.iAmADoggie
    ],
    [
        /bean|badlands|chugs|eric booker/,
        audio.badlandsChugsBeans
    ],
    [
        /smosh|shut.*up|imaqtpie/,
        getShutUp
    ],
    [
        /i don'?t think so/,
        audio.noIDontThinkSo
    ],
    [
        /fulcrum|come in/,
        audio.fulcrumComeIn
    ],
    [
        /obliterated|need i say more/,
        audio.fulcrumObliterated
    ],
    [
        /good morning,? donda/,
        audio.goodMorningDonda
    ],
    [
        /good morning|morning|\bgm\b|donda/,
        audio.goodMorningDondaShort
    ],
    [
        /(not|doesn'?t) look.*good|but watch this/,
        audio.gugaSousVide
    ],
    [
        /wake.*up/,
        audio.chopSueyWakeUp
    ],
    [
        /you wanted to/,
        audio.chopSueyYouWantedTo
    ],
    [
        /forget|forgot|forgor|(i'?m|i am) walking here|don'?t you/,
        audio.furgetAboutIt
    ],
    [
        /i'?m blind|can'?t see/,
        getBlind
    ],
    [
        /they came|from behind/,
        audio.theyCameFromBehind
    ],
    [
        /no,?\s*no,?\s*no|not like that/,
        getNoNoNo
    ],
    [
        /soda/,
        audio.bidenSoda
    ],
    [
        /legend(ary)?/,
        audio.hsGoldenLegendary
    ],
    [
        /grats|congratulations|\bgz\b/,
        getCongratulations
    ],
    [
        /([0-9]+|one|two|three|four|five|six|seven|eight|nine|for)\s*(pc|piece|set|peace)/,
        audio.theOnePieceIsReal
    ],
    [
        /hbd|b(irth)?day/,
        audio.micahelItsYourBirthdayToday
    ],
    [
        /ahem|cough|breakfast/,
        audio.breakfast
    ],
    [
        /food/,
        () => {
            const hour = getMomentTorontoCurrentTime().hour();
            return hour >= 4 && hour < 12 ? audio.breakfast : '';
        }
    ],
    [
        /infinite|possib|\baxe\b/,
        audio.infinitePossibilities
    ],
    [
        /small.*cat|feral|meow/,
        audio.imaqtpieSmallCat
    ],
    [
        /under.*water/,
        audio.iAmUnderTheWater
    ],
    [
        /arthur|knit|fuchsia/,
        audio.arthurKnitter
    ],
    [
        /zoomin|foreign|\bt(yler)?\s?(1|one)/,
        audio.zoominInTheForeign
    ],
    [
        /(bye|baj|badge) (bye|baj|badge)/,
        audio.bajBaj
    ],
    [
        /dream|smp|that's what the mask is/,
        audio.dreamMask
    ],
    [
        /bane|no one cared|put on the mask/,
        audio.baneMask
    ],
    [
        /(for|4)\s+(yo)?u/,
        audio.baneForYou
    ],
    [
        /get ready/,
        audio.bloonsGetReadyMOAB
    ],
    [
        /disgusting/,
        audio.disgustang
    ],
    [
        /\ball the\b|alda/,
        audio.smallThings
    ],
    [
        /small things/,
        audio.allThe
    ],
    [
        /(o|u)h.*guys/,
        audio.bloonsUhGuys
    ],
    [
        /teleporting fat guy/,
        audio.teleportingFatGuy
    ],
    [
        /teleport|fat guy/,
        audio.teleportingFatGuyShort
    ],
    [
        /developers developers developers/,
        audio.steveBallmerDevelopers
    ],
    [
        /valor/,
        getValor
    ],
    [
        /let'?s go/,
        getLetsGo
    ],
    [
        /obamn?a/,
        audio.obamna
    ],
    [
        /((ya|yeah),?\s*){3}/,
        audio.iAmLorde
    ],
    [
        /oh?,?\s*((g|j)eez|cheese)/,
        audio.ohGeez
    ],
    [
        /wrapped around your finger/,
        audio.wrappedAroundYourFinger
    ],
    [
        /manwa|manua|manhua|manga|anime|v.*tuber|get a life|gura|amelia watson|iron mouse/,
        audio.docGetALife
    ],
    [
        /game over/,
        audio.bloonsGameOverMan
    ],
    [
        /jinx/,
        audio.jinx
    ],
    [
        /library|be (quiet|silent)/,
        audio.thisIsLibrary
    ],
    [
        /i was hiding/,
        audio.twitchIWasHiding
    ],
    [
        /short joke/,
        audio.veigarShortJoke
    ],
    [
        /silence/,
        audio.dota2Silence
    ],
    [
        /let (him|me) cook/,
        audio.letHimCook
    ],
    [
        /i('?m| am) a dwarf|diggy diggy hole/,
        audio.diggyDiggyHole
    ],
    [
        /i gotta go|i'?m leaving|since we'?re not doing anything/,
        audio.discordDisconnect
    ],
    [
        /oink|pig/,
        audio.fatLikeAPig
    ],
    [
        /that'?s it|i'?m dead/,
        audio.wc3PeasantThatsItImDead
    ],
    [
        /why (nu|new)\s*(nu|new)/,
        audio.imRippingOutMyHair
    ],
    [
        /ripping out my hair/,
        audio.whyNunuWhy
    ],
    [
        /slow mo(de)?|slow.*(it|that|sneeze).*down/,
        audio.trainSneezeSlow
    ],
    [
        /sneez|bless you|hocus pocus/,
        audio.trainSneeze
    ],
    [
        /(for|four|force?)\s*(send?|sin|and|in|son|cen|ing)/,
        audio.boys
    ],
    [
        /whopper,? whopper,? whopper,? whopper/,
        audio.whopperWhopper
    ],
    [
        /whopper/,
        audio.whopperWhopperShort
    ],
    [
        /keep it hard.*core/,
        audio.keepItHardcore
    ],
    [
        /to the arena/,
        audio.xinZhaoToTheArena
    ],
    [
        /f(ri|u)cked/,
        audio.whatAFdUpDay
    ],
    [
        /i did not|it'?s not true|it'?s bullshit|hi,? mark/,
        audio.ohHiMark
    ],
    [
        /where (are they|is she)/,
        audio.batmanWhereAreThey
    ],
    [
        /(j|g)erry/,
        audio.jerry
    ],
    [
        /wedg(ie|y)|wechi/,
        audio.wedgieMommy
    ],
    [
        /killer/,
        audio.killerKS
    ],
    [
        /potion seller/,
        audio.potionSeller
    ],
    [
        /dopa|don't put down/,
        audio.dopaDown
    ],
    [
        /\ba tip\b/,
        audio.xinZhaoAndASpearBehindIt
    ],
    [
        /disconnect|\bdc\b/,
        audio.heDisconnected
    ],
    [
        /\baudi\b/,
        audio.audi
    ],
    [
        /what.*is this game about/,
        audio.docWhatIsThisGameAbout
    ],
    [
        /chinese motorcycle/,
        audio.docChineseMotorcycle
    ],
    [
        /oh sh.t a rat/,
        audio.ohShtARat
    ],
    [
        /oh sh.t a ghost/,
        audio.ohShtAGhost
    ],
    [
        /oh sh.t a/,
        getOhSh_t
    ],
    [
        /(yo)?u should/,
        audio.ltgNow
    ],
    [
        /nice job/,
        audio.niceJobTeam
    ],
    [
        /waiting for.*bus/,
        audio.noDuhImAtTheBusStopToo
    ],
    [
        /\bbus\b/,
        audio.waitingForTheBusToo
    ],
    [
        /enough talk/,
        audio.badlandsChugsEnoughTalk
    ],
    [
        /that'?s pretty true/,
        audio.trainTrue
    ],
    [
        /(bing|being|thing|been) chilling/,
        audio.bingChilling
    ],
    [
        /clean cut/,
        audio.bloonsCleanCut
    ],
    [
        /faded (then|than|in) a ho/,
        audio.fulcrumFadedThanAHo
    ],
    [
        /go go go/,
        audio.strangerThingsGoGoGo
    ],
    [
        /max and i are in danger/,
        audio.strangerThingsMaxAndIAreInDanger
    ],
    [
        /do you hear me/,
        audio.strangerThingsTheDemigorgonsAreComing
    ],
    [
        /(demi|emmy|tammy|me|giga|kiki) ((c|g|t)or(gg?|k|p)(a|e|i|o)n)s? are coming/,
        audio.strangerThingsDoYouHearMe
    ],
    [
        /giga/,
        audio.gigaChad
    ],
    [
        /leave me alone/,
        audio.leaveMeAloneDing
    ],
    [
        /akira/,
        audio.akiraDing
    ],
    [
        /ladies and gentlemen/,
        audio.myNameIsAndyRightHere
    ],
    [
        /don'?t worry about it/,
        audio.itsOnMe
    ],
    [
        /it'?s on me/,
        audio.dontWorryAboutIt
    ],
    [
        /rox[ai]s/,
        audio.khWhatdYouDoWithKairi
    ],
    [
        /what('d| did| do)? you do with (kairi|kyrie)/,
        audio.khShesApartOfTheDarknessNow
    ],
    [
        /she doesn'?t need the light/,
        audio.khYoureANobody1
    ],
    [
        /where( are)? your friends now/,
        audio.khIDontNeedAnyFriends
    ],
    [
        /i'?m (a ?)?part of the darkness/,
        audio.khYoureANobody2
    ],
    [
        /you'?re over sora/,
        audio.khNo
    ],
    [
        /don'?t hit the camera man|picks up sword|(dual|duo) (wield|wheel)/,
        audio.khDualWield
    ],
    [
        /i can'?t kill you,? you'?re a part of me/,
        audio.khYoureAFoolSora
    ],
    [
        /i can'?t kill you/,
        audio.khICantKillYou
    ],
    [
        /((you know what|it'?s like|as) )?they ((also|always) )?(say|said)$/,
        getConstableJones
    ],
    [
        /that'?s crazy/,
        audio.ciSin
    ],
    [
        /chris/,
        audio.pomNowThatHesBald
    ],
    [
        /gurney/,
        audio.destinyIWouldNever
    ],
    [
        /hello to (the people|everybody)|i must say hello/,
        getHello
    ],
    [
        /would you rather/,
        audio.treeGrow
    ],
    [
        /everybody|cheers|take care|amazing|that'?s what i'?m talking about|all right/,
        audio.gugaEverybody
    ],
    [
        /i'?m a negative creep and i'?m/,
        getNegativeCreep
    ]
];

export default (command: string): string => {
    const trigger = regexToAudio.find(([regex]) => regex.test(command));
    if (!trigger) return '';
    const [, response] = trigger;
    return typeof response === 'function' ? response() : response;
};