import { OSB_VIRTUS_IDS } from '@/lib/bso/bsoConstants.js';
import {
	allChristmasEvent2026Items,
	allNye2026Items,
	birthdayCL,
	christmasCL,
	easterCL,
	halloweenCL,
	summerCL,
	thanksgivingCL
} from '@/lib/bso/collection-log/holiday.js';
import {
	abyssalDragonCL,
	akumuCL,
	araxxorCL,
	customPetsCL,
	discontinuedCustomPetsAltArt,
	discontinuedCustomPetsCL,
	divineDominionCL,
	divinersOutfit,
	doaCL,
	dungeoneeringCL,
	ignecarusCL,
	kalphiteKingCL,
	kingGoldemarCL,
	moktangCL,
	naxxusCL,
	nexCL,
	nihilizCL,
	polyporeDungeonCL,
	queenBlackDragonCL,
	seaKrakenCL,
	spectatorClothes,
	superiorTormentedDemonCL,
	tameGearCL,
	treeBeardCL,
	vasaMagusCL,
	venatrixCL,
	vladDrakanCL,
	yetiCL
} from '@/lib/bso/collection-log/main.js';
import {
	balthazarsBigBonanzaCL,
	baxtorianBathhousesCL,
	fishingContestCL,
	fistOfGuthixCL,
	monkeyRumbleCL,
	odsCL,
	stealingCreationCL,
	tinkeringWorshopCL
} from '@/lib/bso/collection-log/minigames.js';
import { cookingCL, craftingCL, creatablesCL, herbloreCL } from '@/lib/bso/collection-log/special.js';
import { discontinuedDyes, dyedItems } from '@/lib/bso/dyedItems.js';
import { EBSOMonster } from '@/lib/bso/EBSOMonster.js';
import { ElderClueTable } from '@/lib/bso/elderClue.js';
import { filterHiddenChristmas2026CLItems } from '@/lib/bso/events/christmas2026/state.js';
import { GrandmasterClueTable } from '@/lib/bso/grandmasterClue.js';
import { keyCrates } from '@/lib/bso/keyCrates.js';
import { kibbleCL } from '@/lib/bso/kibble.js';
import { AkumuLootTable } from '@/lib/bso/monsters/bosses/Akumu.js';
import { Ignecarus } from '@/lib/bso/monsters/bosses/Ignecarus.js';
import { KalphiteKingMonster, kalphiteKingLootTable } from '@/lib/bso/monsters/bosses/KalphiteKing.js';
import { KingGoldemar } from '@/lib/bso/monsters/bosses/KingGoldemar.js';
import { MoktangLootTable } from '@/lib/bso/monsters/bosses/Moktang.js';
import { Naxxus, NaxxusLootTableFinishable } from '@/lib/bso/monsters/bosses/Naxxus.js';
import { VasaMagus } from '@/lib/bso/monsters/bosses/VasaMagus.js';
import { VenatrixLootTable } from '@/lib/bso/monsters/bosses/Venatrix.js';
import { BSOMonsters } from '@/lib/bso/monsters/customMonsters.js';
import { NexMonster, nexLootTable } from '@/lib/bso/monsters/nex.js';
import {
	BurningDominionLootTable,
	CrystallineSentinelLootTable,
	FungalBehemothLootTable,
	OrrodilLootTable,
	OrymLootTable
} from '@/lib/bso/monsters/VerdantIsland.js';
import { cmbClothes } from '@/lib/bso/openables/cmb.js';
import { PaintBoxTable } from '@/lib/bso/paintColors.js';
import { divinationEnergies, portents } from '@/lib/bso/skills/divination.js';
import { inventionCL } from '@/lib/bso/skills/invention/inventions.js';
import { slayerMasksHelmsCL } from '@/lib/bso/skills/slayer/slayerMaskHelms.js';
import { getAllIgneTameKCs, tameKillableMonsters } from '@/lib/bso/tames/tames.js';

import { calcWhatPercent, notEmpty, stringMatches, sumArr, uniqueArr } from '@oldschoolgg/toolkit';
import {
	Bank,
	ChambersOfXeric,
	Clues,
	EItem,
	ElderHoard,
	EMonster,
	type ItemBank,
	ItemGroups,
	Items,
	type Monster,
	Monsters,
	resolveItems
} from 'oldschooljs';

import type { ClueTier } from '@/lib/clues/clueTiers.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import type { CollectionLogType } from '@/lib/collectionLogTask.js';
import {
	abyssalSireCL,
	aerialFishingCL,
	alchemicalHydraCL,
	allPetsCL,
	amoxliatlCL,
	archonCL,
	barbarianAssaultCL,
	barrowsChestCL,
	brimhavenAgilityArenaCL,
	brutusCL,
	bryophytaCL,
	callistoCL,
	camdozaalCL,
	capesCL,
	castleWarsCL,
	cerberusCL,
	chambersOfXericCL,
	championsChallengeCL,
	chaosDruisCL,
	chaosElementalCL,
	chaosFanaticCL,
	chompyBirdsCL,
	cluesBeginnerCL,
	cluesEasyCL,
	cluesElderCL,
	cluesEliteCL,
	cluesEliteRareCL,
	cluesGrandmasterCL,
	cluesGrandmasterRareCL,
	cluesHardCL,
	cluesHardRareCL,
	cluesMasterCL,
	cluesMasterRareCL,
	cluesMediumCL,
	cluesSharedCL,
	colossalWyrmAgilityCL,
	commanderZilyanaCL,
	concontractsCL,
	corporealBeastCL,
	crackerCL,
	crazyArchaeologistCL,
	creatureCreationCL,
	cyclopsCL,
	dagannothKingsCL,
	dailyCL,
	demonicGorillaCL,
	derangedArchaeologistCL,
	diariesCL,
	distilleryCL,
	dukeSucellusCL,
	elderCacheCL,
	emergedZukInfernoCL,
	expertCapesCL,
	type FormatProgressFunction,
	fightCavesCL,
	fishingTrawlerCL,
	forestryCL,
	fossilIslandNotesCL,
	generalGraardorCL,
	giantMoleCL,
	giantsFoundryCL,
	gnomeRestaurantCL,
	gracefulCL,
	grotesqueGuardiansCL,
	guardiansOfTheRiftCL,
	hallowedSepulchreCL,
	hesporiCL,
	holidayCL,
	type ICollection,
	type ILeftListStatus,
	type IToReturnCollection,
	kalphiteQueenCL,
	kingBlackDragonCL,
	krakenCL,
	kreeArraCL,
	krilTsutsarothCL,
	lastManStandingCL,
	leaguesCL,
	maggotKingCL,
	magicTrainingArenaCL,
	mahoganyHomesCL,
	masterCapesCL,
	miscellaneousCL,
	monkeyBackpacksCL,
	motherlodeMineCL,
	muspahCL,
	myNotesCL,
	oborCL,
	pestControlCL,
	questCL,
	randomEventsCL,
	revenantsCL,
	roguesDenCL,
	rooftopAgilityCL,
	rumourCL,
	sarachnisCL,
	scorpiaCL,
	shadesOfMorttonCL,
	shayzienArmourCL,
	shootingStarsCL,
	skillingMiscCL,
	skillingPetsCL,
	skotizoCL,
	slayerCL,
	soulWarsCL,
	spiritAnglerOutfit,
	templeTrekkingCL,
	temporossCL,
	theatreOfBLoodCL,
	theGauntletCL,
	theInfernoCL,
	theLeviathanCL,
	theNightmareCL,
	thermonuclearSmokeDevilCL,
	theWhispererCL,
	titheFarmCL,
	tormentedDemonCL,
	troubleBrewingCL,
	tzHaarCL,
	valeTotemsCL,
	vardorvisCL,
	venenatisCL,
	vetionCL,
	volcanicMineCL,
	vorkathCL,
	wintertodtCL,
	zalcanoCL,
	zulrahCL
} from '@/lib/data/CollectionsExport.js';
import { growablePetsCL } from '@/lib/growablePets.js';
import { implingsCL } from '@/lib/implings.js';
import killableMonsters, { NightmareMonster } from '@/lib/minions/data/killableMonsters/index.js';
import { sepulchreFloors } from '@/lib/minions/data/sepulchre.js';
import {
	EasyEncounterLoot,
	HardEncounterLoot,
	MediumEncounterLoot,
	rewardTokens
} from '@/lib/minions/data/templeTrekking.js';
import type { MinigameName } from '@/lib/settings/minigames.js';
import { allFarmingItems } from '@/lib/skilling/skills/farming/index.js';
import { fletchingCL } from '@/lib/skilling/skills/fletching/fletchables/index.js';
import smithables from '@/lib/skilling/skills/smithing/smithables/index.js';
import type { SkillNameType } from '@/lib/skilling/types.js';
import type { MUserStats } from '@/lib/structures/MUserStats.js';

function kcProg(mon: Monster | number): FormatProgressFunction {
	return ({ stats }) => `${stats.kcBank[typeof mon === 'number' ? mon : mon.id] ?? 0} KC`;
}

function mgProg(minigameName: MinigameName): FormatProgressFunction {
	return ({ minigames }) => `${minigames[minigameName]} Completions`;
}

function skillProg(skillName: SkillNameType): FormatProgressFunction {
	return ({ user }) => `Level ${user.skillLevel(skillName)} ${skillName}`;
}

function clueProg(tiers: ClueTier['name'][]): FormatProgressFunction {
	return async ({ stats }) => {
		return tiers
			.map(i => {
				const tier = ClueTiers.find(_tier => _tier.name === i)!;
				return `${stats.openableScores.amount(tier.id)} ${tier.name} Opens`;
			})
			.filter(notEmpty)
			.join(', ');
	};
}

export const allCollectionLogs: ICollection = {
	PvM: {
		alias: ['boss'],
		activities: {
			'Abyssal Sire': {
				alias: Monsters.AbyssalSire.aliases,
				allItems: Monsters.AbyssalSire.allItems,
				items: abyssalSireCL,
				fmtProg: kcProg(Monsters.AbyssalSire)
			},
			'Alchemical Hydra': {
				alias: [...Monsters.AlchemicalHydra.aliases, 'ahydra', 'alchhydra'],
				allItems: Monsters.AlchemicalHydra.allItems,
				items: alchemicalHydraCL,
				fmtProg: kcProg(Monsters.AlchemicalHydra)
			},
			Amoxliatl: {
				allItems: uniqueArr([...amoxliatlCL, ...Monsters.Amoxliatl.allItems]),
				items: amoxliatlCL,
				fmtProg: kcProg(Monsters.Amoxliatl)
			},
			Araxxor: {
				alias: [...Monsters.Araxxor.aliases, 'rax'],
				allItems: uniqueArr([...araxxorCL, ...Monsters.Araxxor.allItems]),
				items: araxxorCL,
				fmtProg: kcProg(Monsters.Araxxor)
			},
			'Barrows Chests': {
				alias: Monsters.Barrows.aliases,
				kcActivity: Monsters.Barrows.name,
				items: barrowsChestCL,
				fmtProg: kcProg(Monsters.Barrows)
			},
			Brutus: {
				alias: [...Monsters.Brutus.aliases, ...Monsters.DemonicBrutus.aliases],
				kcActivity: {
					Default: [Monsters.Brutus.name, Monsters.DemonicBrutus.name],
					Brutus: Monsters.Brutus.name,
					'Demonic Brutus': Monsters.DemonicBrutus.name
				},
				allItems: uniqueArr([...Monsters.Brutus.allItems, ...Monsters.DemonicBrutus.allItems]),
				items: brutusCL,
				fmtProg: kcProg(Monsters.Brutus)
			},
			Bryophyta: {
				alias: Monsters.Bryophyta.aliases,
				allItems: Monsters.Bryophyta.allItems,
				items: bryophytaCL,
				fmtProg: kcProg(Monsters.Bryophyta)
			},
			'Callisto and Artio': {
				alias: [...Monsters.Callisto.aliases, ...Monsters.Artio.aliases],
				kcActivity: {
					Default: [Monsters.Callisto.name, Monsters.Artio.name],
					Callisto: Monsters.Callisto.name,
					Artio: Monsters.Artio.name
				},
				allItems: Monsters.Callisto.allItems,
				items: callistoCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.Callisto.id] ?? 0} Callisto KC`,
					`${stats.kcBank[Monsters.Artio.id] ?? 0} Artio KC`
				]
			},
			Cerberus: {
				alias: Monsters.Cerberus.aliases,
				allItems: Monsters.Cerberus.allItems,
				items: cerberusCL,
				fmtProg: kcProg(Monsters.Cerberus)
			},
			'Chaos Elemental': {
				alias: Monsters.ChaosElemental.aliases,
				allItems: Monsters.ChaosElemental.allItems,
				items: chaosElementalCL,
				fmtProg: kcProg(Monsters.ChaosElemental)
			},
			'Chaos Fanatic': {
				alias: Monsters.ChaosFanatic.aliases,
				allItems: Monsters.ChaosFanatic.allItems,
				items: chaosFanaticCL,
				fmtProg: kcProg(Monsters.ChaosFanatic)
			},
			'Commander Zilyana': {
				alias: Monsters.CommanderZilyana.aliases,
				allItems: Monsters.CommanderZilyana.allItems,
				items: commanderZilyanaCL,
				fmtProg: kcProg(Monsters.CommanderZilyana)
			},
			'God Wars Dungeon': {
				alias: ['gwd', 'godwars'],
				kcActivity: {
					Default: async user => {
						return sumArr(
							await Promise.all(
								[
									Monsters.GeneralGraardor.id,
									Monsters.CommanderZilyana.id,
									Monsters.Kreearra.id,
									Monsters.KrilTsutsaroth.id
								].map(i => user.getKC(i))
							)
						);
					}
				},
				allItems: (() => {
					return [
						...new Set([
							...Monsters.GeneralGraardor.allItems,
							...Monsters.CommanderZilyana.allItems,
							...Monsters.Kreearra.allItems,
							...Monsters.KrilTsutsaroth.allItems
						])
					];
				})(),
				items: [
					...ItemGroups.godWarsDungeonGodswordShards,
					...commanderZilyanaCL,
					...generalGraardorCL,
					...kreeArraCL,
					...krilTsutsarothCL
				].sort((a, b) => a - b),
				counts: false
			},
			'Corporeal Beast': {
				alias: Monsters.CorporealBeast.aliases,
				allItems: Monsters.CorporealBeast.allItems,
				items: corporealBeastCL,
				fmtProg: kcProg(Monsters.CorporealBeast)
			},
			'Crazy archaeologist': {
				alias: Monsters.CrazyArchaeologist.aliases,
				allItems: Monsters.CrazyArchaeologist.allItems,
				items: crazyArchaeologistCL,
				fmtProg: kcProg(Monsters.CrazyArchaeologist)
			},
			'Deranged Archaeologist': {
				alias: Monsters.DerangedArchaeologist.aliases,
				allItems: Monsters.DerangedArchaeologist.allItems,
				items: derangedArchaeologistCL,
				fmtProg: kcProg(Monsters.DerangedArchaeologist)
			},
			///	'Doom of Mokhaiotl': {
			///		items: CollectionLog.DoomofMokhaiotl.items
			///	},
			'Dagannoth Kings': {
				alias: ['dagannoth kings', 'kings', 'dagga', 'dks'],
				kcActivity: {
					Default: [Monsters.DagannothSupreme.name, Monsters.DagannothRex.name, Monsters.DagannothPrime.name],
					Rex: Monsters.DagannothRex.name,
					Prime: Monsters.DagannothPrime.name,
					Supreme: Monsters.DagannothSupreme.name
				},
				allItems: [
					...Monsters.DagannothPrime.allItems,
					...Monsters.DagannothSupreme.allItems,
					...Monsters.DagannothRex.allItems
				],
				items: dagannothKingsCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.DagannothPrime.id] ?? 0} Prime KC`,
					`${stats.kcBank[Monsters.DagannothRex.id] ?? 0} Rex KC`,
					`${stats.kcBank[Monsters.DagannothSupreme.id] ?? 0} Supreme KC`
				]
			},
			'Duke Sucellus': {
				alias: ['duke', 'duke sucellus'],
				kcActivity: {
					Default: [Monsters.DukeSucellus.name, Monsters.AwakenedDukeSucellus.name],
					Awakened: Monsters.AwakenedDukeSucellus.name
				},
				allItems: Monsters.DukeSucellus.allItems.filter(item => !OSB_VIRTUS_IDS.includes(item)),
				items: dukeSucellusCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.DukeSucellus.id] ?? 0} KC`,
					`${stats.kcBank[Monsters.AwakenedDukeSucellus.id] ?? 0} Awakened KC`
				]
			},
			'The Leviathan': {
				alias: ['the leviathan'],
				kcActivity: {
					Default: [Monsters.TheLeviathan.name, Monsters.AwakenedTheLeviathan.name],
					Awakened: Monsters.AwakenedTheLeviathan.name
				},
				allItems: Monsters.TheLeviathan.allItems.filter(item => !OSB_VIRTUS_IDS.includes(item)),
				items: theLeviathanCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.TheLeviathan.id] ?? 0} KC`,
					`${stats.kcBank[Monsters.AwakenedTheLeviathan.id] ?? 0} Awakened KC`
				]
			},
			'Maggot King': {
				alias: ['maggot king', 'maggotking'],
				kcActivity: Monsters.MaggotKing.name,
				allItems: Monsters.MaggotKing.allItems,
				items: maggotKingCL
			},
			Vardorvis: {
				alias: ['vardorvis'],
				kcActivity: {
					Default: [Monsters.Vardorvis.name, Monsters.AwakenedVardorvis.name],
					Awakened: Monsters.AwakenedVardorvis.name
				},
				allItems: Monsters.Vardorvis.allItems.filter(item => !OSB_VIRTUS_IDS.includes(item)),
				items: vardorvisCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.Vardorvis.id] ?? 0} KC`,
					`${stats.kcBank[Monsters.AwakenedVardorvis.id] ?? 0} Awakened KC`
				]
			},
			'Vladimir Drakan': {
				alias: BSOMonsters.VladimirDrakan.aliases,
				allItems: BSOMonsters.VladimirDrakan.table.allItems,
				items: vladDrakanCL,
				fmtProg: kcProg(BSOMonsters.VladimirDrakan.id)
			},
			'The Whisperer': {
				alias: ['the whisperer'],
				kcActivity: {
					Default: [Monsters.TheWhisperer.name, Monsters.AwakenedTheWhisperer.name],
					Awakened: Monsters.AwakenedTheWhisperer.name
				},
				allItems: Monsters.TheWhisperer.allItems.filter(item => !OSB_VIRTUS_IDS.includes(item)),
				items: theWhispererCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.TheWhisperer.id] ?? 0} KC`,
					`${stats.kcBank[Monsters.AwakenedTheWhisperer.id] ?? 0} Awakened KC`
				]
			},
			'The Fight Caves': {
				kcActivity: Monsters.TzTokJad.name,
				alias: ['firecape', 'jad', 'fightcave'],
				items: fightCavesCL,
				fmtProg: kcProg(Monsters.TzTokJad)
			},
			'Fortis Colosseum': {
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'colosseum')!.score
				},
				alias: ['colosseum'],
				items: resolveItems([
					'Smol heredit',
					"Dizana's quiver (uncharged)",
					'Sunfire fanatic cuirass',
					'Sunfire fanatic chausses',
					'Sunfire fanatic helm',
					'Echo crystal',
					'Tonalztics of ralos (uncharged)',
					'Sunfire splinters',
					'Uncut onyx'
				]),
				fmtProg: ({ minigames }) => `${minigames.colosseum} KC`
			},
			'The Gauntlet': {
				alias: ['gauntlet', 'crystalline hunllef', 'hunllef'],
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'gauntlet')!.score,
					Corrupted: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'corrupted_gauntlet')!.score
				},
				items: theGauntletCL,
				fmtProg: ({ minigames }) => [`${minigames.gauntlet} KC`, `${minigames.corrupted_gauntlet} Corrupted KC`]
			},
			'General Graardor': {
				alias: Monsters.GeneralGraardor.aliases,
				allItems: Monsters.GeneralGraardor.allItems,
				items: generalGraardorCL,
				fmtProg: kcProg(Monsters.GeneralGraardor)
			},
			'Giant Mole': {
				alias: Monsters.GiantMole.aliases,
				allItems: Monsters.GiantMole.allItems,
				items: giantMoleCL,
				fmtProg: kcProg(Monsters.GiantMole)
			},
			'Grotesque Guardians': {
				alias: Monsters.GrotesqueGuardians.aliases,
				allItems: Monsters.GrotesqueGuardians.allItems,
				items: grotesqueGuardiansCL,
				fmtProg: kcProg(Monsters.GrotesqueGuardians)
			},
			Hespori: {
				alias: Monsters.Hespori.aliases,
				allItems: Monsters.Hespori.allItems,
				items: hesporiCL,
				fmtProg: kcProg(Monsters.Hespori)
			},
			'The Hueycoatl': {
				allItems: Monsters.TheHueycoatl.allItems,
				items: resolveItems([
					'Huberte',
					'Dragon hunter wand',
					'Tome of earth (empty)',
					'Soiled page',
					'Hueycoatl hide',
					'Huasca seed'
				]),
				fmtProg: kcProg(Monsters.TheHueycoatl)
			},
			'The Inferno': {
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'inferno')!.score
				},
				alias: ['zuk', 'inferno'],
				items: theInfernoCL,
				fmtProg: ({ minigames }) => `${minigames.inferno} KC`
			},
			'Emerged Zuk Inferno': {
				alias: ['emerged inferno', 'ezi', 'emerged zuk'],
				items: emergedZukInfernoCL,
				fmtProg: ({ minigames }) => `${minigames.emerged_inferno} KC`
			},
			'Kalphite Queen': {
				alias: Monsters.KalphiteQueen.aliases,
				allItems: Monsters.KalphiteQueen.allItems,
				items: kalphiteQueenCL,
				fmtProg: kcProg(Monsters.KalphiteQueen)
			},
			'King Black Dragon': {
				alias: Monsters.KingBlackDragon.aliases,
				allItems: Monsters.KingBlackDragon.allItems,
				items: kingBlackDragonCL,
				fmtProg: kcProg(Monsters.KingBlackDragon)
			},
			Kraken: {
				alias: Monsters.Kraken.aliases,
				allItems: Monsters.Kraken.allItems,
				items: krakenCL,
				fmtProg: kcProg(Monsters.Kraken)
			},
			"Kree'arra": {
				alias: Monsters.Kreearra.aliases,
				allItems: Monsters.Kreearra.allItems,
				items: kreeArraCL,
				fmtProg: kcProg(Monsters.Kreearra)
			},
			"K'ril Tsutsaroth": {
				alias: Monsters.KrilTsutsaroth.aliases,
				allItems: Monsters.KrilTsutsaroth.allItems,
				items: krilTsutsarothCL,
				fmtProg: kcProg(Monsters.KrilTsutsaroth)
			},
			'The Nightmare': {
				alias: [...NightmareMonster.aliases, 'phosani'],
				kcActivity: {
					Default: 'Nightmare',
					Phosani: "Phosani's Nightmare"
				},
				items: theNightmareCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[NightmareMonster.id] ?? 0} KC`,
					`${stats.kcBank[EMonster.PHOSANI_NIGHTMARE] ?? 0} Phosani KC`
				]
			},
			Obor: {
				alias: Monsters.Obor.aliases,
				allItems: Monsters.Obor.allItems,
				items: oborCL,
				fmtProg: kcProg(Monsters.Obor)
			},
			'Phantom Muspah': {
				alias: Monsters.PhantomMuspah.aliases,
				allItems: Monsters.PhantomMuspah.allItems,
				items: muspahCL,
				fmtProg: kcProg(Monsters.PhantomMuspah)
			},
			'Royal Titans': {
				alias: ['branda', 'eldric', 'royal', 'titans', 'royal titans'],
				kcActivity: {
					Default: [Monsters.Branda.name, Monsters.Eldric.name, Monsters.RoyalTitans.name],
					Branda: Monsters.Branda.name,
					Eldric: Monsters.Eldric.name,
					Sac: Monsters.RoyalTitans.name
				},
				items: resolveItems([
					'Bran',
					'Deadeye prayer scroll',
					'Mystic vigour prayer scroll',
					'Giantsoul amulet (uncharged)',
					'Ice element staff crown',
					'Fire element staff crown',
					'Desiccated page'
				]),
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.Branda.id] ?? 0} Branda KC`,
					`${stats.kcBank[Monsters.Eldric.id] ?? 0} Eldric KC`,
					`${stats.kcBank[Monsters.RoyalTitans.id] ?? 0} Sacrifice KC`
				]
			},
			Sarachnis: {
				alias: Monsters.Sarachnis.aliases,
				allItems: Monsters.Sarachnis.allItems,
				items: sarachnisCL,
				fmtProg: kcProg(Monsters.Sarachnis)
			},
			Scorpia: {
				alias: Monsters.Scorpia.aliases,
				allItems: Monsters.Scorpia.allItems,
				items: scorpiaCL,
				fmtProg: kcProg(Monsters.Scorpia)
			},
			Scurrius: {
				alias: Monsters.Scurrius.aliases,
				allItems: Monsters.Scurrius.allItems,
				items: resolveItems(['Scurry', "Scurrius' spine"]),
				fmtProg: kcProg(Monsters.Scurrius)
			},
			Skotizo: {
				alias: Monsters.Skotizo.aliases,
				allItems: Monsters.Skotizo.allItems,
				items: skotizoCL,
				fmtProg: kcProg(Monsters.Skotizo)
			},
			Tempoross: {
				alias: ['tempoross', 'temp', 'tempo', 'tr', 'watertodt', 'ross'],
				items: temporossCL,
				allItems: resolveItems([...spiritAnglerOutfit, 'Spirit flakes']),
				fmtProg: mgProg('tempoross')
			},
			'Thermonuclear smoke devil': {
				alias: Monsters.ThermonuclearSmokeDevil.aliases,
				allItems: Monsters.ThermonuclearSmokeDevil.allItems,
				items: thermonuclearSmokeDevilCL,
				fmtProg: kcProg(Monsters.ThermonuclearSmokeDevil)
			},
			'Venenatis and Spindel': {
				alias: [...Monsters.Venenatis.aliases, ...Monsters.Spindel.aliases],
				kcActivity: {
					Default: [Monsters.Venenatis.name, Monsters.Spindel.name],
					Venenatis: Monsters.Venenatis.name,
					Spindel: Monsters.Spindel.name
				},
				allItems: Monsters.Venenatis.allItems,
				items: venenatisCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.Venenatis.id] ?? 0} Venenatis KC`,
					`${stats.kcBank[Monsters.Spindel.id] ?? 0} Spindel KC`
				]
			},
			"Vet'ion and Calvar'ion": {
				alias: [...Monsters.Vetion.aliases, ...Monsters.Calvarion.aliases],
				kcActivity: {
					Default: [Monsters.Vetion.name, Monsters.Calvarion.name],
					Vetion: Monsters.Vetion.name,
					Calvarion: Monsters.Calvarion.name
				},
				allItems: Monsters.Vetion.allItems,
				items: vetionCL,
				fmtProg: ({ stats }) => [
					`${stats.kcBank[Monsters.Vetion.id] ?? 0} Vet'ion KC`,
					`${stats.kcBank[Monsters.Calvarion.id] ?? 0} Calvar'ion KC`
				]
			},
			Vorkath: {
				alias: Monsters.Vorkath.aliases,
				allItems: Monsters.Vorkath.allItems,
				items: vorkathCL,
				fmtProg: kcProg(Monsters.Vorkath)
			},
			Moktang: {
				alias: ['mt', 'moktang'],
				items: moktangCL,
				allItems: MoktangLootTable.allItems,
				fmtProg: kcProg(EBSOMonster.MOKTANG)
			},
			Wintertodt: {
				alias: ['todt', 'wintertodt', 'wt'],
				items: wintertodtCL,
				fmtProg: mgProg('wintertodt')
			},
			///	Yama: {
			///		items: CollectionLog.Yami.items
			///	},
			Zalcano: { items: zalcanoCL, fmtProg: ({ stats }) => `${stats.kcBank[EMonster.ZALCANO] ?? 0} KC` },
			Zulrah: {
				alias: Monsters.Zulrah.aliases,
				allItems: Monsters.Zulrah.allItems,
				items: zulrahCL,
				fmtProg: kcProg(Monsters.Zulrah)
			},
			'King Goldemar': {
				alias: KingGoldemar.aliases,
				allItems: KingGoldemar.allItems,
				items: kingGoldemarCL,
				fmtProg: kcProg(KingGoldemar.id)
			},
			Malygos: {
				alias: BSOMonsters.Malygos.aliases,
				allItems: BSOMonsters.Malygos.table.allItems,
				items: abyssalDragonCL,
				fmtProg: kcProg(BSOMonsters.Malygos.id)
			},
			Nihiliz: {
				alias: BSOMonsters.Nihiliz.aliases,
				allItems: BSOMonsters.Nihiliz.table.allItems,
				items: nihilizCL,
				fmtProg: kcProg(BSOMonsters.Nihiliz.id)
			},
			'Kalphite King': {
				alias: KalphiteKingMonster.aliases,
				allItems: kalphiteKingLootTable.allItems,
				items: kalphiteKingCL,
				fmtProg: kcProg(KalphiteKingMonster.id)
			},
			Naxxus: {
				alias: Naxxus.aliases,
				allItems: NaxxusLootTableFinishable.allItems,
				items: naxxusCL,
				fmtProg: kcProg(Naxxus.id)
			},
			Nex: {
				alias: NexMonster.aliases,
				allItems: nexLootTable.allItems,
				items: nexCL,
				fmtProg: kcProg(NexMonster.id)
			},
			'Vasa Magus': {
				alias: VasaMagus.aliases,
				allItems: VasaMagus.allItems,
				items: vasaMagusCL,
				fmtProg: kcProg(VasaMagus.id)
			},
			Ignecarus: {
				alias: Ignecarus.aliases,
				allItems: Ignecarus.allItems,
				items: ignecarusCL,
				fmtProg: kcProg(Ignecarus.id)
			},
			Treebeard: {
				alias: BSOMonsters.Treebeard.aliases,
				allItems: BSOMonsters.Treebeard.table.allItems,
				items: treeBeardCL,
				fmtProg: kcProg(BSOMonsters.Treebeard.id)
			},
			'Sea Kraken': {
				alias: BSOMonsters.SeaKraken.aliases,
				allItems: BSOMonsters.SeaKraken.table.allItems,
				items: seaKrakenCL,
				fmtProg: kcProg(BSOMonsters.SeaKraken.id)
			},
			'Queen Black Dragon': {
				alias: BSOMonsters.QueenBlackDragon.aliases,
				allItems: BSOMonsters.QueenBlackDragon.table.allItems,
				items: queenBlackDragonCL,
				fmtProg: kcProg(BSOMonsters.QueenBlackDragon.id)
			},
			Akumu: {
				alias: ['akumu'],
				allItems: AkumuLootTable.allItems,
				items: akumuCL,
				fmtProg: kcProg(BSOMonsters.Akumu.id)
			},
			Venatrix: {
				alias: ['venatrix'],
				allItems: VenatrixLootTable.allItems,
				items: venatrixCL,
				fmtProg: kcProg(BSOMonsters.Venatrix.id)
			},
			"Chamber's of Xeric": {
				alias: ChambersOfXeric.aliases,
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'raids')!.score,
					Challenge: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'raids_challenge_mode')!.score
				},
				items: chambersOfXericCL,
				isActivity: true,
				fmtProg: ({ minigames }) => {
					return [`${minigames.raids} KC, ${minigames.raids_challenge_mode} CM KC`];
				}
			},
			'Theatre of Blood': {
				alias: ['tob'],
				kcActivity: {
					Default: async (_, minigameScores) => minigameScores.find(i => i.minigame.column === 'tob')!.score,
					Hard: async (_, minigameScores) => minigameScores.find(i => i.minigame.column === 'tob_hard')!.score
				},
				items: theatreOfBLoodCL,
				isActivity: true,
				fmtProg: ({ minigames }) => {
					return [`${minigames.tob} KC, ${minigames.tob_hard} Hard KC`];
				}
			},
			'Tombs of Amascut': {
				alias: ['toa'],
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'tombs_of_amascut')!.score,
					Entry: async (_, __, stats) => stats.getToaKCs().entryKC,
					Normal: async (_, __, stats) => stats.getToaKCs().normalKC,
					Expert: async (_, __, stats) => stats.getToaKCs().expertKC
				},
				items: ItemGroups.toaCL,
				isActivity: true,
				fmtProg: ({ minigames }) => {
					return [`${minigames.tombs_of_amascut} KC`];
				}
			},
			'Depths of Atlantis': {
				alias: ['doa'],
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'depths_of_atlantis')!.score,
					'Challenge Mode': async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'depths_of_atlantis_cm')!.score
				},
				items: doaCL,
				isActivity: true,
				fmtProg: ({ minigames }) => {
					return [`${minigames.depths_of_atlantis} KC`, `${minigames.depths_of_atlantis_cm} CM KC`];
				}
			},
			'Superior Tormented Demons': {
				items: superiorTormentedDemonCL,
				alias: [
					'superior tormented demon',
					'std',
					'stds',
					'sup torm',
					'sup torm demon',
					'superior tormented demons'
				],
				kcActivity: 'Superior Tormented Demon',
				fmtProg: kcProg(BSOMonsters.SuperiorTormentedDemon.id)
			},
			Yeti: {
				items: yetiCL,
				alias: ['yeti'],
				kcActivity: 'Yeti',
				fmtProg: kcProg(BSOMonsters.Yeti.id)
			},
			"Champion's Challenge": {
				alias: ['champion', 'champion scrolls', 'champion scroll', 'scroll', 'scrolls'],
				items: championsChallengeCL,
				isActivity: true,
				fmtProg: mgProg('champions_challenge')
			},
			'Chaos Druids': {
				allItems: Monsters.ChaosDruid.allItems,
				kcActivity: Monsters.ChaosDruid.name,
				items: chaosDruisCL
			},
			Revenants: {
				alias: ['revs'],
				kcActivity: {
					Default: async (_, __, stats) => {
						return sumArr(
							[
								Monsters.RevenantImp.id,
								Monsters.RevenantGoblin.id,
								Monsters.RevenantPyrefiend.id,
								Monsters.RevenantHobgoblin.id,
								Monsters.RevenantCyclops.id,
								Monsters.RevenantHellhound.id,
								Monsters.RevenantDemon.id,
								Monsters.RevenantOrk.id,
								Monsters.RevenantDarkBeast.id,
								Monsters.RevenantKnight.id,
								Monsters.RevenantDragon.id
							].map(i => stats.kcBank[i] ?? 0)
						);
					}
				},
				allItems: (() => {
					return [
						...new Set([
							...Monsters.RevenantImp.allItems,
							...Monsters.RevenantGoblin.allItems,
							...Monsters.RevenantPyrefiend.allItems,
							...Monsters.RevenantHobgoblin.allItems,
							...Monsters.RevenantCyclops.allItems,
							...Monsters.RevenantHellhound.allItems,
							...Monsters.RevenantDemon.allItems,
							...Monsters.RevenantOrk.allItems,
							...Monsters.RevenantDarkBeast.allItems,
							...Monsters.RevenantKnight.allItems,
							...Monsters.RevenantDragon.allItems
						])
					];
				})(),
				items: revenantsCL
			},
			'Polypore Dungeon': {
				items: polyporeDungeonCL
			},
			Slayer: {
				alias: ['slay'],
				items: slayerCL,
				fmtProg: skillProg('slayer')
			},
			'Slayer Masks/Helms': {
				alias: ['slayer Masks/Helms'],
				items: slayerMasksHelmsCL,
				fmtProg: skillProg('slayer')
			},
			TzHaar: {
				kcActivity: {
					Default: [Monsters.TzHaarKet.name, Monsters.TzHaarMej.name, Monsters.TzHaarXil.name],
					Ket: Monsters.TzHaarKet.name,
					Mej: Monsters.TzHaarMej.name,
					Xil: Monsters.TzHaarXil.name
				},
				allItems: [
					...Monsters.TzHaarKet.allItems,
					...Monsters.TzHaarMej.allItems,
					...Monsters.TzHaarXil.allItems
				],
				items: tzHaarCL
			},
			Solis: {
				alias: ['solis'],
				allItems: BSOMonsters.Solis.allItems,
				items: BSOMonsters.Solis.allItems!,
				fmtProg: kcProg(BSOMonsters.Solis.id)
			},
			Celestara: {
				alias: ['celestara'],
				allItems: BSOMonsters.Celestara.allItems,
				items: BSOMonsters.Celestara.allItems!,
				fmtProg: kcProg(BSOMonsters.Celestara.id)
			},
			Orym: {
				alias: ['orym'],
				allItems: OrymLootTable.allItems,
				items: BSOMonsters.Orym.allItems!,
				fmtProg: kcProg(BSOMonsters.Orym.id)
			},
			Orrodil: {
				alias: ['orrodil'],
				allItems: OrrodilLootTable.allItems,
				items: BSOMonsters.Orrodil.allItems!,
				fmtProg: kcProg(BSOMonsters.Orrodil.id)
			},
			'Burning Dominion': {
				alias: ['burning dominion', 'burning'],
				allItems: BurningDominionLootTable.allItems,
				items: BSOMonsters.BurningDominion.allItems!,
				fmtProg: kcProg(BSOMonsters.BurningDominion.id)
			},
			'Fungal Behemoth': {
				alias: ['fungal behemoth', 'fungal', 'behemoth'],
				allItems: FungalBehemothLootTable.allItems,
				items: BSOMonsters.FungalBehemoth.allItems!,
				fmtProg: kcProg(BSOMonsters.FungalBehemoth.id)
			},
			'Crystalline Sentinel': {
				alias: ['crystalline sentinel', 'sentinel', 'crystal sentinel'],
				allItems: CrystallineSentinelLootTable.allItems,
				items: BSOMonsters.CrystallineSentinel.allItems!,
				fmtProg: kcProg(BSOMonsters.CrystallineSentinel.id)
			},
			'Elder Mimic': {
				alias: ['elder mimic', 'elder'],
				allItems: BSOMonsters.ElderMimic.allItems,
				items: BSOMonsters.ElderMimic.allItems!,
				fmtProg: kcProg(BSOMonsters.ElderMimic.id)
			},
			Archon: {
				alias: ['archon', 'arch'],
				items: archonCL,
				isActivity: true,
				kcActivity: {
					Default: async (_, __, stats) =>
						(stats.kcBank[EBSOMonster.ARCHON_TIER_1] ?? 0) +
						(stats.kcBank[EBSOMonster.ARCHON_TIER_2] ?? 0) +
						(stats.kcBank[EBSOMonster.ARCHON_TIER_3] ?? 0),
					T1: async (_, __, stats) => stats.kcBank[EBSOMonster.ARCHON_TIER_1] ?? 0,
					T2: async (_, __, stats) => stats.kcBank[EBSOMonster.ARCHON_TIER_2] ?? 0,
					T3: async (_, __, stats) => stats.kcBank[EBSOMonster.ARCHON_TIER_3] ?? 0
				},
				fmtProg: ({ stats }) => [
					`${(stats.kcBank[EBSOMonster.ARCHON_TIER_1] ?? 0) + (stats.kcBank[EBSOMonster.ARCHON_TIER_2] ?? 0) + (stats.kcBank[EBSOMonster.ARCHON_TIER_3] ?? 0)} Total KC`,
					`${stats.kcBank[EBSOMonster.ARCHON_TIER_1] ?? 0} Shrouded KC`,
					`${stats.kcBank[EBSOMonster.ARCHON_TIER_2] ?? 0} Ascendant KC`,
					`${stats.kcBank[EBSOMonster.ARCHON_TIER_3] ?? 0} Apotheotic KC`
				]
			}
		}
	},
	Clues: {
		activities: {
			'Beginner Treasure Trails': {
				alias: ['beginner', 'clues beginner', 'clue beginner'],
				allItems: Clues.Beginner.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(23_245)
				},
				items: cluesBeginnerCL,
				isActivity: true,
				fmtProg: clueProg(['Beginner'])
			},
			'Easy Treasure Trails': {
				alias: ['easy', 'clues easy', 'clue easy'],
				allItems: Clues.Easy.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_546)
				},
				items: cluesEasyCL,
				isActivity: true,
				fmtProg: clueProg(['Easy'])
			},
			'Medium Treasure Trails': {
				alias: ['medium', 'clues medium', 'clue medium'],
				allItems: Clues.Medium.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_545)
				},
				items: cluesMediumCL,
				isActivity: true,
				fmtProg: clueProg(['Medium'])
			},
			'Hard Treasure Trails': {
				alias: ['hard', 'clues hard', 'clue hard'],
				allItems: Clues.Hard.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_544)
				},
				items: cluesHardCL,
				isActivity: true,
				fmtProg: clueProg(['Hard'])
			},
			'Elite Treasure Trails': {
				alias: ['elite', 'clues elite', 'clue elite'],
				allItems: Clues.Elite.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_543)
				},
				items: cluesEliteCL,
				isActivity: true,
				fmtProg: clueProg(['Elite'])
			},
			'Master Treasure Trails': {
				alias: ['master', 'clues master', 'clue master'],
				allItems: Clues.Master.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(19_836)
				},
				items: cluesMasterCL,
				isActivity: true,
				fmtProg: clueProg(['Master'])
			},
			'Elder Treasure Trails': {
				alias: ['elder'],
				allItems: resolveItems([
					...ElderClueTable.allItems,
					'Clue bag',
					'Inventors tools',
					'Elder knowledge',
					'Octo'
				]),
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(73_124)
				},
				items: cluesElderCL,
				isActivity: true,
				fmtProg: clueProg(['Elder'])
			},
			'Grandmaster Treasure Trails': {
				alias: ['grandmaster', 'clues grandmaster', 'clue grandmaster', 'clue gm', 'gm'],
				allItems: GrandmasterClueTable.allItems,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(19_838)
				},
				items: cluesGrandmasterCL,
				isActivity: true,
				fmtProg: clueProg(['Grandmaster'])
			},
			'Grandmaster Treasure Trails (Rare)': {
				alias: ['grandmaster', 'clues grandmaster', 'clue grandmaster', 'clue gm', 'gm'],
				allItems: cluesGrandmasterRareCL,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(19_838)
				},
				items: cluesGrandmasterRareCL,
				isActivity: true,
				fmtProg: clueProg(['Grandmaster'])
			},
			'Hard Treasure Trail Rewards (Rare)': {
				alias: [
					'hard rares',
					'clues hard rares',
					'clue hard rares',
					'clue rare hard',
					'clue rares hard',
					'clues rares hard',
					'clues rare hard'
				],
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_544)
				},
				items: cluesHardRareCL,
				isActivity: true,
				fmtProg: clueProg(['Hard'])
			},
			'Elite Treasure Trail Rewards (Rare)': {
				alias: [
					'elite rares',
					'clues elite rares',
					'clue elite rares',
					'clue rare elite',
					'clue rares elite',
					'clues rares elite',
					'clues rare elite'
				],
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(20_543)
				},
				items: cluesEliteRareCL,
				isActivity: true,
				fmtProg: clueProg(['Elite'])
			},
			'Master Treasure Trail Rewards (Rare)': {
				alias: [
					'master rares',
					'clues master rares',
					'clue master rares',
					'clue rare master',
					'clue rares master',
					'clues rares master',
					'clues rare master'
				],
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(19_836)
				},
				items: cluesMasterRareCL,
				isActivity: true,
				fmtProg: clueProg(['Master'])
			},
			'Shared Treasure Trail Rewards': {
				alias: ['shared', 'clues shared', 'clue shared'],
				kcActivity: {
					Default: async (_, __, { openableScores }) => {
						return (
							openableScores.amount(23_245) +
							openableScores.amount(20_546) +
							openableScores.amount(20_545) +
							openableScores.amount(20_544) +
							openableScores.amount(20_543) +
							openableScores.amount(19_836)
						);
					}
				},
				items: cluesSharedCL,
				isActivity: true,
				fmtProg: clueProg(ClueTiers.map(i => i.name))
			},
			'Rare Treasure Trail Rewards': {
				alias: ['clues rare', 'rares'],
				kcActivity: {
					Default: async (_, __, { openableScores }) => {
						return (
							openableScores.amount(20_544) +
							openableScores.amount(20_543) +
							openableScores.amount(19_836)
						);
					}
				},
				items: uniqueArr([...cluesHardRareCL, ...cluesEliteRareCL, ...cluesMasterRareCL]),
				isActivity: true,
				fmtProg: clueProg(['Hard', 'Elite', 'Master'])
			}
			///	'Scroll Cases': {
			///		items: CollectionLog.ScrollCases.items
			///	}
		}
	},
	Minigames: {
		activities: {
			'Barbarian Assault': {
				alias: ['ba', 'barb assault', 'barbarian assault'],
				items: barbarianAssaultCL,
				kcActivity: {
					Default: async (_, minigameScores) =>
						minigameScores.find(i => i.minigame.column === 'barb_assault')!.score,
					'High Gambles': async (_, __, stats) => stats.highGambles
				},
				isActivity: true,
				fmtProg: ({ minigames, stats }) => {
					return [`${minigames.barb_assault} KC`, `${stats.highGambles} Gambles`];
				}
			},
			'Brimhaven Agility Arena': {
				alias: ['aa', 'agility arena'],
				items: brimhavenAgilityArenaCL,
				isActivity: true,
				fmtProg: mgProg('agility_arena')
			},
			'Castle Wars': {
				alias: ['cw', 'castle wars'],
				items: castleWarsCL,
				isActivity: true,
				fmtProg: mgProg('castle_wars')
			},
			'Fishing Trawler': {
				alias: ['trawler', 'ft', 'fishing trawler'],
				allItems: resolveItems([
					'Broken arrow',
					'Broken glass',
					'Broken staff',
					'Buttons',
					'Damaged armour',
					'Old boot',
					'Oyster',
					'Pot',
					'Rusty sword',
					'Raw shrimps',
					'Raw sardine',
					'Raw anchovies',
					'Raw tuna',
					'Raw lobster',
					'Raw swordfish',
					'Raw shark',
					'Raw sea turtle',
					'Raw manta ray'
				]),
				items: fishingTrawlerCL,
				isActivity: true,
				fmtProg: mgProg('fishing_trawler')
			},
			"Giants' Foundry": {
				alias: ['giants', 'giants foundry', 'giants foundry'],
				items: giantsFoundryCL,
				isActivity: true
			},
			'Gnome Restaurant': {
				alias: ['gnome', 'restaurant'],
				allItems: resolveItems(['Snake charm', 'Gnomeball']),
				items: gnomeRestaurantCL,
				isActivity: true,
				fmtProg: mgProg('gnome_restaurant')
			},
			'Guardians of the Rift': {
				alias: ['gotr'],
				items: guardiansOfTheRiftCL,
				isActivity: true,
				fmtProg: mgProg('guardians_of_the_rift')
			},
			'Hallowed Sepulchre': {
				alias: ['sepulchre', 'hallowed sepulchre'],
				allItems: sepulchreFloors.map(f => f.coffinTable.allItems).flat(100),
				items: hallowedSepulchreCL,
				isActivity: true,
				fmtProg: mgProg('sepulchre')
			},
			'Last Man Standing': {
				items: lastManStandingCL,
				isActivity: true,
				kcActivity: {
					Default: async (_, minigameScores) => minigameScores.find(i => i.minigame.column === 'lms')!.score
				},
				alias: ['lms'],
				fmtProg: mgProg('sepulchre')
			},
			'Magic Training Arena': {
				alias: ['mta'],
				items: magicTrainingArenaCL,
				isActivity: true,
				fmtProg: mgProg('magic_training_arena')
			},
			'Mahogany Homes': {
				items: mahoganyHomesCL,
				isActivity: true,
				fmtProg: mgProg('mahogany_homes')
			},
			///	'Mastering Mixology': {
			///		items: CollectionLog.MasteringMixology.items
			///	},
			'Pest Control': {
				items: pestControlCL,
				isActivity: true,
				alias: ['pc'],
				fmtProg: mgProg('pest_control')
			},
			"Rogues' Den": {
				alias: ['rogues den', 'rd'],
				items: roguesDenCL,
				isActivity: true,
				fmtProg: mgProg('rogues_den')
			},
			"Shades of Mort'ton": {
				items: shadesOfMorttonCL,
				isActivity: true,
				fmtProg: mgProg('shades_of_morton')
			},
			'Soul Wars': {
				alias: ['soul wars', 'sw'],
				items: soulWarsCL,
				allItems: resolveItems(['Blue soul cape']),
				isActivity: true,
				fmtProg: mgProg('soul_wars')
			},
			'Temple Trekking': {
				allItems: [
					...HardEncounterLoot.allItems,
					...EasyEncounterLoot.allItems,
					...MediumEncounterLoot.allItems,
					...[rewardTokens.hard, rewardTokens.medium, rewardTokens.easy]
				],
				alias: ['temple trekking', 'tt', 'temple', 'trek', 'trekking'],
				items: templeTrekkingCL,
				isActivity: true,
				fmtProg: mgProg('temple_trekking')
			},
			'Tithe Farm': {
				alias: ['tithe'],
				kcActivity: {
					Default: async (_, __, stats) => stats.titheFarmsCompleted
				},
				items: titheFarmCL,
				isActivity: true,
				fmtProg: ({ stats }) => `${stats.titheFarmsCompleted} Completions`
			},
			'Trouble Brewing': {
				items: troubleBrewingCL,
				isActivity: true,
				fmtProg: mgProg('trouble_brewing')
			},
			'Vale Totems': {
				alias: ['vt', 'vale', 'totems', 'vale totems'],
				items: valeTotemsCL,
				isActivity: true,
				fmtProg: mgProg('vale_totems')
			},
			'Volcanic Mine': {
				items: volcanicMineCL,
				alias: ['vm', 'vmine', 'volcanic'],
				isActivity: true
			},
			'Ourania Delivery Service': {
				alias: ['ods', 'ourania'],
				items: odsCL,
				isActivity: true,
				fmtProg: mgProg('ourania_delivery_service')
			},
			"Mad Marimbo's Monkey Rumble": {
				alias: ['mr', 'mmmr', 'mmr', 'monkey rumble', 'mad marimbos monkey rumble'],
				items: monkeyRumbleCL,
				isActivity: true,
				fmtProg: mgProg('monkey_rumble')
			},
			'Fishing Contest': {
				alias: ['fc'],
				items: fishingContestCL,
				isActivity: true,
				fmtProg: mgProg('fishing_contest')
			},
			'Baxtorian Bathhouses': {
				alias: ['bb', 'bax bath', 'baxtorian bathhouses', 'bath', 'baths'],
				items: baxtorianBathhousesCL,
				isActivity: true,
				fmtProg: mgProg('bax_baths')
			},
			'Fist of Guthix': {
				alias: ['fog', 'fist of guthix'],
				items: fistOfGuthixCL,
				isActivity: true,
				fmtProg: mgProg('fist_of_guthix')
			},
			'Guthixian Caches': {
				alias: ['guthixian caches'],
				items: [...divinersOutfit],
				isActivity: true,
				fmtProg: mgProg('guthixian_cache')
			},
			'Stealing Creation': {
				alias: ['stealing creation', 'sc'],
				items: stealingCreationCL,
				isActivity: true,
				fmtProg: mgProg('stealing_creation')
			},
			'Tinkering Workshop': {
				alias: ['tw', 'tinkering workshop'],
				items: tinkeringWorshopCL,
				isActivity: true,
				fmtProg: mgProg('tinkering_workshop')
			},
			"Balthazar's Big Bonanza": {
				alias: ['bbb', 'balthazars big bananza', 'circus'],
				items: balthazarsBigBonanzaCL,
				isActivity: true,
				fmtProg: mgProg('balthazars_big_bonanza')
			}
		}
	},
	Skilling: {
		activities: {
			'Aerial Fishing': {
				alias: ['af', 'aerial fishing'],
				items: aerialFishingCL
			},
			'Brimstone Distillery': {
				alias: ['distillery', 'brimstone distillery'],
				items: distilleryCL
			},
			Camdozaal: {
				items: camdozaalCL
			},
			'Chompy Birds': {
				alias: ['chompy', 'bgc', 'big chompy hunting', 'ch', 'chompyhunting', 'chompyhunt'],
				kcActivity: 'BigChompyBirdHunting',
				items: chompyBirdsCL
			},
			'Colossal Wyrm Agility': {
				alias: ['colossal wyrm agility', 'colo agility', 'wyrm agility'],
				items: colossalWyrmAgilityCL
			},
			'Construction Contracts': {
				alias: ['cc', 'construction contracts'],
				items: concontractsCL
			},
			'Creature Creation': {
				items: creatureCreationCL
			},
			Cyclopes: {
				alias: ['cyclops', 'wg', 'warriors guild', 'warrior guild'],
				kcActivity: Monsters.Cyclops.name,
				allItems: Monsters.Cyclops.allItems,
				items: cyclopsCL
			},
			Forestry: {
				alias: ['forestry', 'forest', 'for'],
				fmtProg: skillProg('woodcutting'),
				allItems: forestryCL,
				items: forestryCL
			},
			'Fossil Island Notes': {
				items: fossilIslandNotesCL
			},
			"Glough's Experiments": {
				alias: Monsters.DemonicGorilla.aliases,
				allItems: Monsters.DemonicGorilla.allItems,
				kcActivity: Monsters.DemonicGorilla.name,
				items: demonicGorillaCL,
				fmtProg: kcProg(Monsters.DemonicGorilla)
			},
			'Hunter Guild': {
				alias: ['hunter guild', 'hunter', 'rumours'],
				kcActivity: {
					Default: async (_, __, stats) => stats.rumours.total
				},
				items: rumourCL,
				isActivity: true
			},
			'Monkey Backpacks': {
				alias: ['monkey', 'monkey bps', 'backpacks'],
				kcActivity: {
					Default: async (_, __, u) => u.lapsScores[6] || 0
				},
				items: monkeyBackpacksCL,
				isActivity: true
			},
			'Motherlode Mine': {
				alias: ['mlm'],
				items: motherlodeMineCL,
				fmtProg: kcProg(Monsters.DemonicGorilla)
			},
			'My Notes': {
				alias: ['my notes'],
				items: myNotesCL
			},
			'Rooftop Agility': {
				alias: ['rooftop', 'laps', 'agility', 'agil'],
				items: rooftopAgilityCL,
				isActivity: true,
				fmtProg: skillProg('agility')
			},
			'Shooting Stars': { items: shootingStarsCL },
			'Skilling Pets': {
				alias: ['skill pets'],
				items: skillingPetsCL
			},
			Dungeoneering: {
				alias: ['dg', 'dung', 'dungeoneering'],
				items: dungeoneeringCL,
				fmtProg: skillProg('dungeoneering')
			},
			Farming: {
				counts: false,
				items: allFarmingItems,
				fmtProg: skillProg('farming')
			},
			Cooking: {
				counts: false,
				items: cookingCL,
				fmtProg: skillProg('cooking')
			},
			Crafting: {
				counts: false,
				items: craftingCL,
				fmtProg: skillProg('crafting')
			},
			Herblore: {
				counts: false,
				items: herbloreCL,
				fmtProg: skillProg('herblore')
			},
			Smithing: {
				counts: false,
				items: smithables.map(i => i.id),
				fmtProg: skillProg('smithing')
			},
			Kibble: {
				counts: false,
				items: kibbleCL
			},
			Graceful: {
				counts: false,
				items: gracefulCL,
				fmtProg: skillProg('agility')
			},
			Fletching: {
				counts: false,
				items: fletchingCL,
				fmtProg: skillProg('fletching')
			},
			'Skilling Misc': {
				items: skillingMiscCL
			},
			Invention: {
				alias: ['inv'],
				items: inventionCL,
				fmtProg: skillProg('invention')
			},
			Divination: {
				alias: ['div'],
				items: resolveItems([
					...divinersOutfit,
					...portents.map(p => p.item.id),
					...divinationEnergies.flatMap(i => [i.boon?.id, i.item.id]).filter(notEmpty),
					'Divine egg',
					'Jar of memories',
					'Doopy'
				]),
				fmtProg: skillProg('divination')
			}
		}
	},
	Other: {
		activities: {
			'All Pets': {
				alias: ['pet', 'pets'],
				items: allPetsCL
			},
			'Random Events': {
				alias: ['random'],
				items: randomEventsCL
			},
			'Shayzien Armour': {
				items: shayzienArmourCL
			},
			'Tormented Demons': {
				alias: Monsters.TormentedDemon.aliases,
				allItems: Monsters.TormentedDemon.allItems,
				kcActivity: Monsters.TormentedDemon.name,
				items: tormentedDemonCL,
				fmtProg: kcProg(Monsters.TormentedDemon)
			},
			'Paint Box': {
				alias: ['misc'],
				counts: false,
				items: PaintBoxTable.allItems
			},
			Miscellaneous: {
				alias: ['misc'],
				items: miscellaneousCL
			},
			'Achievement Diary': {
				counts: false,
				alias: ['ad', 'diary', 'diaries'],
				items: resolveItems([...diariesCL])
			},
			Daily: {
				counts: false,
				alias: ['diango'],
				items: dailyCL
			},
			Capes: {
				counts: false,
				items: capesCL
			},
			'Master Capes': {
				counts: false,
				items: masterCapesCL
			},
			'Expert Capes': {
				counts: false,
				items: expertCapesCL
			},
			Quest: {
				counts: false,
				items: questCL
			},
			'Custom Pets': {
				alias: ['cpets', 'custom pet', 'cpet', 'custom pet'],
				items: customPetsCL
			},
			Implings: {
				counts: false,
				items: implingsCL
			},
			'Dyed Items': {
				counts: false,
				items: dyedItems
					.map(i => i.dyedVersions.filter(i => !discontinuedDyes.includes(i.dye.id)).map(i => i.item.id))
					.flat(2)
			},
			'Clothing Mystery Box': {
				counts: false,
				items: cmbClothes,
				alias: ['cmb', 'clothing mystery box']
			},
			'Growable Pets': {
				items: growablePetsCL
			},
			'The Forgotten Four': {
				counts: false,
				alias: ['dt2', 'desert treasure 2', 'forgotten four'],
				kcActivity: {
					Default: [
						Monsters.TheLeviathan.name,
						Monsters.TheWhisperer.name,
						Monsters.Vardorvis.name,
						Monsters.DukeSucellus.name
					],
					Awakened: [
						Monsters.AwakenedTheLeviathan.name,
						Monsters.AwakenedTheWhisperer.name,
						Monsters.AwakenedVardorvis.name,
						Monsters.AwakenedDukeSucellus.name
					]
				},
				allItems: [
					...Monsters.TheLeviathan.allItems,
					...Monsters.TheWhisperer.allItems,
					...Monsters.Vardorvis.allItems,
					...Monsters.DukeSucellus.allItems
				].filter(item => !OSB_VIRTUS_IDS.includes(item)),
				items: [...theLeviathanCL, ...theWhispererCL, ...vardorvisCL, ...dukeSucellusCL]
			},
			Creatables: {
				counts: false,
				items: uniqueArr(creatablesCL)
			},
			Leagues: {
				items: leaguesCL
			},
			'Spectator Clothes': {
				items: spectatorClothes,
				counts: false
			},
			'Tame Gear': {
				items: tameGearCL
			},
			'Divine Dominion': {
				alias: ['dd', 'divine dominion'],
				items: divineDominionCL
			},
			'Elder Cache': {
				alias: ['elder cache', 'elder sigil', 'cache'],
				allItems: ElderHoard.table.allItems,
				items: elderCacheCL,
				kcActivity: {
					Default: async (_, __, { openableScores }) => openableScores.amount(75_043)
				},
				fmtProg: ({ stats }) => `${stats.openableScores.amount(75_043)} Opened`
			}
		}
	},
	Seasonal: {
		alias: ['seasonal', 'season', 'holiday', 'holidays'],
		activities: {
			Halloween: {
				alias: [
					'halloween',
					'hween',
					'hw',
					'hween2021',
					'hween2022',
					'hween2023',
					'hween2024',
					'hween2025',
					'halloween cracker'
				],
				items: halloweenCL,
				counts: false
			},
			Christmas: {
				alias: ['christmas', 'xmas', 'xmas2021', 'xmas2022', 'xmas2023', 'xmas2024', 'xmas2025'],
				items: christmasCL,
				counts: false
			},
			'Christmas 2026': {
				alias: ['christmas 2026', 'xmas 2026', 'xmas2026', 'christmas2026', 'krampus'],
				items: allChristmasEvent2026Items,
				counts: false
			},
			'New Years Eve': {
				alias: ['nye', 'new years', 'new year', 'new years eve', 'nye 2026', 'nye2026', 'new years 2026'],
				items: allNye2026Items,
				counts: false
			},
			Easter: {
				alias: ['easter', 'easter2022', 'easter2023', 'easter2025', 'easter2026'],
				items: easterCL,
				counts: false
			},
			Thanksgiving: {
				alias: ['thanksgiving', 'tday'],
				items: thanksgivingCL,
				counts: false
			},
			Summer: {
				alias: ['summer', 'summer2026', 'beach'],
				items: summerCL,
				counts: false
			},
			Birthday: {
				alias: ['birthday', 'bday', 'bso birthday'],
				items: birthdayCL,
				counts: false
			},
			'Holiday Mystery box': {
				alias: ['hmb', 'holiday mystery box'],
				items: holidayCL,
				counts: false
			},
			'Christmas Cracker': {
				alias: ['cracker', 'christmas cracker'],
				items: crackerCL,
				counts: false
			}
		}
	},
	Discontinued: {
		activities: {
			'Custom Pets (Discontinued)': {
				alias: ['dcpets', 'disc custom pet', 'dcpet', 'dcp', 'discontinued custom pet'],
				items: discontinuedCustomPetsCL,
				counts: false
			},
			'Custom Pets (DC Alt Art)': {
				alias: ['dcpaa', 'dcpalts', 'dyed dcp', 'dyed dcps', 'discontinued dyed pets', 'shiny dcp', 'sdcp'],
				items: discontinuedCustomPetsAltArt,
				counts: false
			},
			'Dyed Items (Discontinued)': {
				counts: false,
				items: dyedItems
					.map(i => i.dyedVersions.filter(i => discontinuedDyes.includes(i.dye.id)).map(i => i.item.id))
					.flat(2)
			},
			'Miscelleanous (Discontinued)': {
				alias: ['discontinued misc'],
				items: resolveItems([
					'Golden cape shard',
					'Golden cape',
					'Golden shard',
					'Golden partyhat',
					'Black swan'
				]),
				counts: false
			}
		}
	}
};

for (const crate of keyCrates) {
	allCollectionLogs.Discontinued.activities[crate.item.name] = {
		alias: [crate.item.name.toLowerCase()],
		items: resolveItems([crate.item.id, crate.key.id, ...crate.table.allItems]).filter(
			i =>
				Items.getOrThrow(i).customItemData?.isDiscontinued === true &&
				!Items.getOrThrow(i).customItemData?.isSecret
		),
		counts: false,
		kcActivity: {
			Default: async (_, __, { openableScores }) => openableScores.amount(crate.item)
		},
		isActivity: true,
		fmtProg: async ({ stats }) => {
			return `${stats.openableScores.amount(crate.item.id)} Opened`;
		}
	};
}
// Get all items, from all monsters and all CLs into a variable, for uses like mostdrops
export const allDroppedItems = uniqueArr([
	...Object.values(allCollectionLogs)
		.map(e =>
			Object.values(e.activities).map(a => [
				...new Set([...a.items, ...(a.allItems !== undefined ? a.allItems : [])])
			])
		)
		.flat(100),
	...Object.values(Monsters)
		.map(m => (m?.allItems ? m.allItems : []))
		.flat(100)
]);

export const allCLItems = new Set(
	Object.values(allCollectionLogs)
		.map(e => Object.values(e.activities).map(a => a.items))
		.flat(100)
);

export const allCLItemsFiltered = new Set(
	Object.values(allCollectionLogs)
		.map(e =>
			Object.values(e.activities)
				.filter(f => f.counts === undefined)
				.map(a => a.items)
		)
		.flat(100)
);

export const overallPlusItems = new Set(
	Object.entries(allCollectionLogs)
		.filter(i => i[0] !== 'Discontinued')
		.map(e => Object.values(e[1].activities).map(a => a.items))
		.flat(100)
);

export function calcCLDetails(user: MUser | Bank) {
	const clItems = (user instanceof Bank ? user : user.cl).filter(i => allCLItemsFiltered.has(i.id));
	const owned = clItems.filter(i => allCLItemsFiltered.has(i.id));
	return {
		percent: calcWhatPercent(owned.length, allCLItemsFiltered.size),
		owned
	};
}

// Get the left list to be added to the cls
function getLeftList(userBank: Bank, checkCategory: string, allItems = false, removeCoins = false): ILeftListStatus {
	const leftList: ILeftListStatus = {};
	for (const [category, entries] of Object.entries(allCollectionLogs)) {
		if (category === checkCategory) {
			// Sort list by alphabetical order
			const catEntries = Object.entries(entries.activities).sort((a, b) => 0 - (a > b ? -1 : 1));
			for (const [activityName, attributes] of catEntries) {
				const items =
					allItems && attributes.allItems
						? new Set([...attributes.items, ...attributes.allItems])
						: new Set<number>(attributes.items);
				if (removeCoins) items.delete(EItem.COINS);
				const filteredItems = filterHiddenChristmas2026CLItems(items, userBank);
				const [totalCl, userAmount] = getUserClData(userBank, filteredItems);
				leftList[activityName] =
					userAmount === 0 ? 'not_started' : userAmount === totalCl ? 'completed' : 'started';
			}
		}
	}
	return leftList;
}

type CLType = 'sacrifice' | 'bank' | 'collection' | 'temp' | 'tame' | 'disassembly';

export function getBank(user: MUser, type: CLType, userStats: MUserStats | null): Bank {
	switch (type) {
		case 'collection':
			return user.cl;
		case 'bank':
			return user.bankWithGP;
		case 'sacrifice':
			if (!userStats) return new Bank();
			return new Bank(userStats.sacrificedBank);
		case 'tame': {
			if (!userStats) return new Bank();
			return new Bank(userStats.userStats.tame_cl_bank as ItemBank);
		}
		case 'temp':
			return new Bank(user.user.temp_cl as ItemBank);
		case 'disassembly': {
			return new Bank(user.user.disassembled_items_bank as ItemBank);
		}
	}
}

export async function getTotalCl(user: MUser, logType: CLType, userStats: MUserStats | null) {
	let result: [number, number];
	try {
		result = getUserClData(getBank(user, logType, userStats), allCLItemsFiltered);
	} catch (_e) {
		await user.repairBrokenItems();
		const newBank = getBank(user, logType, userStats);
		result = getUserClData(newBank, allCLItemsFiltered);
	}
	return result;
}

function getRawCollectionItems(
	collection: string,
	allItems = false,
	removeCoins = false
): { clName: string; items: Set<number> } {
	if (collection === 'overall+') {
		return { clName: collection, items: overallPlusItems };
	}
	if (['overall', 'all'].some(s => stringMatches(collection, s))) {
		return { clName: 'overall', items: allCLItemsFiltered };
	}

	let _items: Set<number> = new Set();
	let _clName = '';
	loop: for (const [category, entries] of Object.entries(allCollectionLogs)) {
		if (stringMatches(category, collection) || entries.alias?.some(a => stringMatches(a, collection))) {
			_clName = category;
			_items = new Set(
				Object.values(entries.activities)
					.map(e => [...new Set([...e.items, ...(allItems ? (e.allItems ?? []) : [])])])
					.flat(2)
			);

			break;
		}
		for (const [activityName, attributes] of Object.entries(entries.activities)) {
			if (stringMatches(activityName, collection) || attributes.alias?.find(a => stringMatches(a, collection))) {
				_clName = activityName;
				_items = new Set([
					...attributes.items,
					...(allItems && attributes.allItems ? attributes.allItems : [])
				]);
				break loop;
			}
		}
	}

	if (_items.size === 0) {
		const _monster = killableMonsters.find(m =>
			[m.name, ...m.aliases].some(name => stringMatches(name, collection))
		);
		if (_monster) {
			_clName = _monster.name;
			_items = new Set(Monsters.get(_monster?.id)!.allItems);
		}
	}
	if (removeCoins && _items.has(EItem.COINS)) _items.delete(EItem.COINS);
	return { clName: _clName, items: _items };
}

export function getCollectionItems(
	collection: string,
	allItems: boolean,
	removeCoins: boolean,
	returnResolvedCl: boolean
): { resolvedCl: string; items: Set<number> };
export function getCollectionItems(collection: string, allItems?: boolean, removeCoins?: boolean): Set<number>;
export function getCollectionItems(
	collection: string,
	allItems = false,
	removeCoins = false,
	returnResolvedCl?: boolean
): { resolvedCl: string; items: Set<number> } | Set<number> {
	const { clName, items } = getRawCollectionItems(collection, allItems, removeCoins);
	const filtered = filterHiddenChristmas2026CLItems(items);
	return returnResolvedCl !== undefined ? { resolvedCl: clName.toLowerCase(), items: filtered } : filtered;
}

function getUserClData(userBank: Bank, clItems: Set<number>): [number, number] {
	const owned = userBank.itemIDs.filter(i => clItems.has(i));
	return [clItems.size, owned.length];
}

export const allClNames: string[] = [];
for (const [category, val] of Object.entries(allCollectionLogs)) {
	allClNames.push(category);
	allClNames.push(...Object.keys(val.activities));
}
for (const mon of killableMonsters) allClNames.push(mon.name);

// Main function that gets the user collection based on its search parameter
export async function getCollection(options: {
	user: MUser;
	search: string;
	flags: { [key: string]: string | number | undefined };
	logType?: CollectionLogType;
	minigameScoresOverride?: Awaited<ReturnType<MUser['fetchMinigameScores']>> | null;
}): Promise<false | IToReturnCollection> {
	let { user, search, flags, logType } = options;

	const allItems = Boolean(flags.all);
	if (logType === undefined) logType = 'collection';
	if (flags.tame) {
		logType = 'tame';
	}

	const userStats = await user.fetchMStats();
	const userCheckBank = getBank(user, logType, userStats);
	let clItems = filterHiddenChristmas2026CLItems(
		getRawCollectionItems(search, allItems, logType === 'sacrifice').items,
		userCheckBank
	);

	if (clItems.size >= 500) {
		flags.missing = 'missing';
	}

	if (flags.missing) {
		clItems = new Set(Array.from(clItems).filter(i => !userCheckBank.has(i)));
	}

	const [totalCl, userAmount] = getUserClData(userCheckBank, clItems);

	if (stringMatches(search, 'overall+')) {
		return {
			category: 'Other',
			name: 'Overall+',
			collection: clItems,
			collectionObtained: userAmount,
			collectionTotal: totalCl,
			userItems: userCheckBank,
			counts: false
		};
	}
	if (stringMatches(search, 'overall')) {
		return {
			category: 'Other',
			name: 'Overall',
			collection: clItems,
			collectionObtained: userAmount,
			collectionTotal: totalCl,
			userItems: userCheckBank,
			counts: false
		};
	}

	const igneTameKCs = ['collection', 'bank', 'tame'].includes(logType) ? await getAllIgneTameKCs(user.id) : null;
	const minigameScores = options.minigameScoresOverride ?? (await user.fetchMinigameScores());

	for (const [category, entries] of Object.entries(allCollectionLogs)) {
		if (stringMatches(category, search) || entries.alias?.some(a => stringMatches(a, search))) {
			return {
				category,
				name: category,
				collection: clItems,
				collectionObtained: userAmount,
				collectionTotal: totalCl,
				leftList: getLeftList(userCheckBank, category, allItems, logType === 'sacrifice'),
				userItems: userCheckBank,
				counts: false
			};
		}
		for (const [activityName, attributes] of Object.entries(entries.activities)) {
			if (stringMatches(activityName, search) || attributes.alias?.find(a => stringMatches(a, search))) {
				let userKC: Record<string, number> | undefined = { Default: 0 };

				// Defaults to the activity name
				if (attributes.kcActivity) {
					if (typeof attributes.kcActivity === 'string') {
						userKC.Default += (await user.getKCByName(attributes.kcActivity))[1];
					} else {
						for (const [type, value] of Object.entries(attributes.kcActivity)) {
							if (!userKC[type]) userKC[type] = 0;
							if (Array.isArray(value)) {
								for (const name of value) {
									userKC[type] += (await user.getKCByName(name))[1];
								}
							} else if (typeof value === 'function') {
								userKC[type] += await value(user, minigameScores, userStats);
							} else {
								userKC[type] += (await user.getKCByName(value))[1];
							}
						}
					}
				} else {
					const defaultKc = await user.getKCByName(activityName);
					if (defaultKc[0] !== null) userKC.Default += defaultKc[1];
					else userKC = undefined;
				}

				if (igneTameKCs !== null) {
					const candidateNames = new Set<string>([activityName, ...(attributes.alias ?? [])]);
					if (typeof attributes.kcActivity === 'string') {
						candidateNames.add(attributes.kcActivity);
					} else if (attributes.kcActivity && typeof attributes.kcActivity === 'object') {
						for (const val of Object.values(attributes.kcActivity)) {
							if (typeof val === 'string') candidateNames.add(val);
							else if (Array.isArray(val)) {
								for (const v of val) candidateNames.add(v);
							}
						}
					}
					const matchedTameMonsters = tameKillableMonsters.filter(
						m =>
							!m.tameCantKill &&
							[m.name, ...m.aliases].some(a => {
								for (const c of candidateNames) {
									if (stringMatches(c, a)) return true;
								}
								return false;
							})
					);
					if (matchedTameMonsters.length > 0) {
						if (!userKC) userKC = {};
						const seenIds = new Set<number>();
						let tameKcTotal = 0;
						for (const m of matchedTameMonsters) {
							if (seenIds.has(m.id)) continue;
							seenIds.add(m.id);
							tameKcTotal += igneTameKCs.idBank[m.id] ?? 0;
						}
						userKC['Tame KC'] = tameKcTotal;
					}
				}

				return {
					category,
					name: activityName,
					collection: clItems,
					completions: userKC,
					isActivity: attributes.isActivity,
					collectionObtained: userAmount,
					collectionTotal: totalCl,
					leftList: getLeftList(
						userCheckBank,
						category,
						allItems && attributes.allItems !== undefined,
						logType === 'sacrifice'
					),
					userItems: userCheckBank,
					counts: attributes.counts ?? true
				};
			}
		}
	}

	const monster = killableMonsters.find(
		_type => stringMatches(_type.name, search) || _type.aliases.some(name => stringMatches(name, search))
	);
	if (monster) {
		const igneTameKCs = await getAllIgneTameKCs(user.id);
		return {
			category: 'Other',
			name: monster.name,
			collection: clItems,
			completions: { Default: await user.getKC(monster.id), 'Tame KC': igneTameKCs.idBank[monster.id] ?? 0 },
			collectionObtained: userAmount,
			collectionTotal: totalCl,
			userItems: userCheckBank,
			counts: false
		};
	}

	return false;
}

export const allCollectionLogsFlat = Object.values(allCollectionLogs).flatMap(i =>
	Object.entries(i.activities).map(entry => ({
		...{ ...entry[1], items: new Set(entry[1].items), allItems: new Set(entry[1].allItems) },
		name: entry[0]
	}))
);

export const bossCLItems = Object.values({
	...allCollectionLogs.PvM.activities
}).flatMap(i => i.items);

export const allDcSet = new Set(
	Object.values({
		...allCollectionLogs.Discontinued.activities
	}).flatMap(i => i.items)
);
