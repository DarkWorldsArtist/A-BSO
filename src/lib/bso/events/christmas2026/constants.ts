import { BSOItem } from '@/lib/bso/BSOItem.js';

import { Time } from '@oldschoolgg/toolkit';
import { Bank, itemID } from 'oldschooljs';

export const CHRISTMAS_2026_ENABLED = true;

export const CHRISTMAS_EVENT_YEAR = 2026;
export const CHRISTMAS_EVENT_MONTH = 12;

export const KRAMPUS_BOSS_ID = 2026_12;
export const ANTI_SANTA_BOSS_ID = 2026_13;
export const KRAMPUS_JOIN_WINDOW_MS = Time.Minute * 10;
export const KRAMPUS_FIGHT_DURATION_MS = Time.Minute * 5;
export const KRAMPUS_OVERLAP_GUARD_MS = Time.Minute * 45;
export const ANTI_SANTA_COOLDOWN_MS = Time.Hour * 2;
export const ANTI_SANTA_UNLOCK_DAY = 13;
export const KRAMPUS_MAX_PARTY_SIZE = 250;
export const KRAMPUS_HEALING_NEEDED = 60;
export const KRAMPUS_SLEIGHER_FULL_SET_HEALING = 40;
export const KRAMPUS_OVERCHARGED_HEALING = 25;
export const ANTI_SANTA_HEALING_NEEDED = 80;
export const ANTI_SANTA_SLEIGHER_HEALING = 50;
export const ANTI_SANTA_OVERCHARGED_HEALING = 30;
export const KRAMPUS_SPAWN_INTERVAL_NORMAL_MS = Time.Hour * 12;
export const KRAMPUS_SPAWN_INTERVAL_SUBZERO_MS = Time.Hour * 8;
export const CLIMAX_SPAWN_INTERVAL_MS = Time.Hour * 6;
export const CLIMAX_PARTY_ROOM_INTERVAL_MS = Time.Hour * 8;
export const KRAMPUS_SUBZERO_DOUBLE_MILESTONE = 15;

export const FROZEN_ECHO_MAX_STORED = 2;
export const FROZEN_ECHO_EXPIRY_MS = Time.Hour * 3;
export const DEFAULT_TREE_OVERCHARGE_STEP = 6_000;
export const FESTIVE_SURGE_DURATION_MS = Time.Hour * 2;
export const HOLIDAY_SPIRIT_MINUTES_REQUIRED = 240;
export const HOLIDAY_SPIRIT_LONG_TRIP_MIN_MS = Time.Minute * 30;
export const HOLIDAY_SPIRIT_LONG_TRIP_MULT = 1.15;
export const DAILY_KRAMPUS_CORE_CAP = 2;
export const CHIME_MAX_STARLIGHT_STACKS = 25;
export const CHIME_STACK_BONUS_PCT = 2;

export const BAUBLES_PER_RAFFLE_TICKET = 10;
export const DAILY_TREE_TICKET_CAP = 2;
export const DAILY_KRAMPUS_TICKET_CAP = 3;
export const DAILY_KRAMPUS_SCORED_KILL_CAP = 6;
export const ADVENT_CATCHUP_BAUBLE_COST = 25;
export const MIN_CHRISTMAS_TRIP_DURATION_MS = Time.Minute * 5;
export const SMOKEY_TRIP_DROP_BASE_RATE_PER_MINUTE = 100_000;
export const SMOKEY_GIFT_OPEN_BASE_RATE = 750;
export const SMOKEY_GIFT_SEND_RATE = 1500;
export const GIFT_RECIPIENT_COOLDOWN_MS = Time.Hour * 24;

export const LEADERBOARD_CAPS = {
	advent: 500,
	tree: 500,
	gifting: 400,
	workshop: 400,
	clAndOrnaments: 400,
	krampusBaseKills: 40,
	krampusMaxSummons: 5,
	northPole: 500
} as const;

export const LEADERBOARD_POINTS = {
	adventOnTime: 15,
	adventCatchup: 5,
	adventStreakMilestone: 25,
	treePerBauble: 1,
	giftingPerUnique: 20,
	giftingMaxUnique: 20,
	workshopPerCraft: 10,
	clPerUnique: 25,
	ornamentPerUnique: 25,
	krampusBaseKill: 25,
	krampusEnragedBaseKill: 50,
	krampusOvercapKill: 5,
	krampusEnragedOvercapKill: 10,
	krampusPerSummon: 20,
	antiSantaKill: 40,
	antiSantaMaxScoredKills: 5,
	antiSantaSummon: 30,
	antiSantaMaxSummons: 3,
	part2UpgradeCraft: 35,
	part2DailyActivity: 15,
	part2DailyActivityMax: 10
} as const;

export type ChristmasPhase = 1 | 2 | 3 | 4;
export type ChristmasBossType = 'krampus' | 'antisanta';

export interface KrampusTierInfo {
	phase: ChristmasPhase;
	name: string;
	shortName: string;
	enragedChance: number;
	spawnIntervalMs: number;
	guaranteedMisfitPresents: number;
	caduceusRate: number;
	auroraHatRate: number;
	smokeyRate: number;
	uniqueRate: number;
}

export const KRAMPUS_TIERS: Record<ChristmasPhase, KrampusTierInfo> = {
	1: {
		phase: 1,
		name: 'Chilled Krampus',
		shortName: 'Chilled',
		enragedChance: 0,
		spawnIntervalMs: KRAMPUS_SPAWN_INTERVAL_NORMAL_MS,
		guaranteedMisfitPresents: 1,
		caduceusRate: 350,
		auroraHatRate: 250,
		smokeyRate: 1000,
		uniqueRate: 10
	},
	2: {
		phase: 2,
		name: 'Frozen Krampus',
		shortName: 'Frozen',
		enragedChance: 0,
		spawnIntervalMs: KRAMPUS_SPAWN_INTERVAL_NORMAL_MS,
		guaranteedMisfitPresents: 1,
		caduceusRate: 350,
		auroraHatRate: 250,
		smokeyRate: 1000,
		uniqueRate: 10
	},
	3: {
		phase: 3,
		name: 'Glacial Krampus',
		shortName: 'Glacial',
		enragedChance: 15,
		spawnIntervalMs: KRAMPUS_SPAWN_INTERVAL_NORMAL_MS,
		guaranteedMisfitPresents: 1,
		caduceusRate: 350,
		auroraHatRate: 250,
		smokeyRate: 1000,
		uniqueRate: 10
	},
	4: {
		phase: 4,
		name: 'Subzero Krampus',
		shortName: 'Subzero',
		enragedChance: 20,
		spawnIntervalMs: KRAMPUS_SPAWN_INTERVAL_SUBZERO_MS,
		guaranteedMisfitPresents: 2,
		caduceusRate: 200,
		auroraHatRate: 150,
		smokeyRate: 600,
		uniqueRate: 7
	}
};

export function getSmokeyTripBaseRatePerMinute(phase: ChristmasPhase, isClimax: boolean): number {
	if (isClimax) return 15_000;
	if (phase === 4) return 25_000;
	if (phase === 3) return 40_000;
	if (phase === 2) return 60_000;
	return SMOKEY_TRIP_DROP_BASE_RATE_PER_MINUTE;
}

export interface FestiveEatable {
	id: number;
	name: string;
	healAmount: number;
}

export const FESTIVE_EATABLES: FestiveEatable[] = [
	{ id: 27_563, name: 'Eggnog', healAmount: 10 },
	{ id: BSOItem.GINGERBREAD, name: 'Gingerbread', healAmount: 12 },
	{ id: 26_294, name: 'Festive mulled wine', healAmount: 15 },
	{ id: 62_110, name: 'Christmas pudding', healAmount: 20 },
	{ id: 32_934, name: 'Christmas dinner', healAmount: 30 }
];

export const SLEIGHER_ARMOUR_IDS: number[] = [
	BSOItem.SLEIGHER_HELM,
	BSOItem.SLEIGHER_BREASTPLATE,
	BSOItem.SLEIGHER_PLATELEGS,
	BSOItem.SLEIGHER_BRACERS,
	BSOItem.SLEIGHER_BOOTS
];

export const OVERCHARGED_SLEIGHER_ARMOUR_IDS: number[] = [
	BSOItem.OVERCHARGED_SLEIGHER_HELM,
	BSOItem.OVERCHARGED_SLEIGHER_BREASTPLATE,
	BSOItem.OVERCHARGED_SLEIGHER_PLATELEGS,
	BSOItem.OVERCHARGED_SLEIGHER_BRACERS,
	BSOItem.OVERCHARGED_SLEIGHER_BOOTS
];

export const SLEIGHER_SLOT_PAIRS: { baseId: number; overchargedId: number }[] = [
	{ baseId: BSOItem.SLEIGHER_HELM, overchargedId: BSOItem.OVERCHARGED_SLEIGHER_HELM },
	{ baseId: BSOItem.SLEIGHER_BREASTPLATE, overchargedId: BSOItem.OVERCHARGED_SLEIGHER_BREASTPLATE },
	{ baseId: BSOItem.SLEIGHER_PLATELEGS, overchargedId: BSOItem.OVERCHARGED_SLEIGHER_PLATELEGS },
	{ baseId: BSOItem.SLEIGHER_BRACERS, overchargedId: BSOItem.OVERCHARGED_SLEIGHER_BRACERS },
	{ baseId: BSOItem.SLEIGHER_BOOTS, overchargedId: BSOItem.OVERCHARGED_SLEIGHER_BOOTS }
];

export const KRAMPUS_CL_UNIQUES: number[] = [
	...SLEIGHER_ARMOUR_IDS,
	BSOItem.CHRISTMAS_SCYTHE,
	BSOItem.BELL_OF_GOOD_CHEER
];

export const CLASSIC_HOLIDAY_PET_IDS: number[] = [
	itemID('Rudolph'),
	itemID('Frosty'),
	itemID('Grinchling'),
	itemID('Ember'),
	BSOItem.CADUCEUS
];

export const SNOWGLOBE_ITEMS = [
	{ id: itemID('Christmas snowglobe'), name: 'Christmas snowglobe', bonusType: 'baubles' as const },
	{ id: itemID('Smokey snowglobe'), name: 'Smokey snowglobe', bonusType: 'smokey' as const },
	{ id: itemID('Seer snowglobe'), name: 'Seer snowglobe', bonusType: 'seer' as const }
];

export const COAL_BOX_SPEED_ACTIVITY_TYPES = new Set<string>([
	'Mining',
	'ArchaicMining',
	'MotherlodeMining',
	'CamdozaalMining',
	'Smithing',
	'CamdozaalSmithing',
	'Smelting',
	'Firemaking',
	'Wintertodt'
]);

export const CHRISTMAS_2026_CL_ITEMS: number[] = [
	itemID('Smokey'),
	BSOItem.MISFIT_PRESENT,
	BSOItem.CADUCEUS,
	BSOItem.SLEIGHER_HELM,
	BSOItem.SLEIGHER_BREASTPLATE,
	BSOItem.SLEIGHER_PLATELEGS,
	BSOItem.SLEIGHER_BRACERS,
	BSOItem.SLEIGHER_BOOTS,
	BSOItem.CHRISTMAS_SCYTHE,
	BSOItem.AURORA_SANTA_HAT,
	BSOItem.BELL_OF_GOOD_CHEER,
	BSOItem.DASHERS_ORNAMENT,
	BSOItem.SMOKEYS_ORNAMENT,
	BSOItem.SCROOGES_ORNAMENT,
	BSOItem.KRAMPUS_BANE_ORNAMENT,
	BSOItem.FESTIVE_WORKSHOP_CRATE,
	BSOItem.AURORA_SMOKEY,
	BSOItem.EMBER_SMOKEY,
	BSOItem.AURORA_FEATHER,
	BSOItem.EMBER_FEATHER,
	BSOItem.OVERCHARGED_SLEIGHER_HELM,
	BSOItem.OVERCHARGED_SLEIGHER_BREASTPLATE,
	BSOItem.OVERCHARGED_SLEIGHER_PLATELEGS,
	BSOItem.OVERCHARGED_SLEIGHER_BRACERS,
	BSOItem.OVERCHARGED_SLEIGHER_BOOTS,
	BSOItem.OVERCHARGED_CHRISTMAS_SCYTHE,
	BSOItem.CHIME_OF_THE_NORTH_STAR,
	BSOItem.CURSED_SLEIGH_BELL,
	BSOItem.EMBER_SANTA_HAT,
	BSOItem.ANTI_SANTAS_COAL_BOX,
	BSOItem.BOTTOMLESS_COAL_BOX,
	BSOItem.GILDED_DASHERS_ORNAMENT,
	BSOItem.GILDED_SMOKEYS_ORNAMENT,
	BSOItem.GILDED_SCROOGES_ORNAMENT,
	BSOItem.GILDED_KRAMPUS_BANE_ORNAMENT,
	BSOItem.NORTH_STAR_ORNAMENT,
	BSOItem.FROSTFIRE_CORE,
	BSOItem.FESTIVE_BIRDSEED,
	BSOItem.STUFFED_CHRISTMAS_STOCKING,
	BSOItem.STAR_OF_THE_TREE
];

export type OrnamentKey = 'dasher' | 'smokey' | 'scrooge' | 'krampus_bane';

export interface OrnamentDef {
	key: OrnamentKey;
	itemId: number;
	gildedItemId: number;
	name: string;
	gildedName: string;
	summary: string;
	gildedSummary: string;
}

export const ORNAMENTS: Record<OrnamentKey, OrnamentDef> = {
	dasher: {
		key: 'dasher',
		itemId: BSOItem.DASHERS_ORNAMENT,
		gildedItemId: BSOItem.GILDED_DASHERS_ORNAMENT,
		name: "Dasher's ornament",
		gildedName: "Gilded Dasher's ornament",
		summary: '+10% trip speed on solo minion trips',
		gildedSummary: '+12% trip speed on solo and group minion trips'
	},
	smokey: {
		key: 'smokey',
		itemId: BSOItem.SMOKEYS_ORNAMENT,
		gildedItemId: BSOItem.GILDED_SMOKEYS_ORNAMENT,
		name: "Smokey's ornament",
		gildedName: "Gilded Smokey's ornament",
		summary: '+15% bonus Mystery Box and Misfit present drop chance on trips',
		gildedSummary: '+20% bonus box/present chance and +25% Smokey trip rate'
	},
	scrooge: {
		key: 'scrooge',
		itemId: BSOItem.SCROOGES_ORNAMENT,
		gildedItemId: BSOItem.GILDED_SCROOGES_ORNAMENT,
		name: "Scrooge's ornament",
		gildedName: "Gilded Scrooge's ornament",
		summary: '+15% chance for bonus clue or PvM festive loot on trips',
		gildedSummary: '+20% clue/PvM proc chance with upgraded Master caskets, crates, and bells'
	},
	krampus_bane: {
		key: 'krampus_bane',
		itemId: BSOItem.KRAMPUS_BANE_ORNAMENT,
		gildedItemId: BSOItem.GILDED_KRAMPUS_BANE_ORNAMENT,
		name: 'Krampus-Bane ornament',
		gildedName: 'Gilded Krampus-Bane ornament',
		summary: '+1 extra Krampus loot roll and improved unique dry protection',
		gildedSummary: '+2 boss loot rolls on Krampus & Anti-Santa plus +15% Enraged summon chance'
	}
};

export const ORNAMENT_LIST: OrnamentDef[] = Object.values(ORNAMENTS);

export interface TreeTierDef {
	tier: number;
	name: string;
	defaultThreshold: number;
	doubleXpHours: number;
	doubleLootHours: number;
	perkSummary: string;
}

export const DEFAULT_TREE_TIERS: TreeTierDef[] = [
	{
		tier: 1,
		name: 'Lit Branches',
		defaultThreshold: 1_000,
		doubleXpHours: 2,
		doubleLootHours: 0,
		perkSummary: '+10% passive festive drops and 2h Double XP'
	},
	{
		tier: 2,
		name: 'Tinsel and Garlands',
		defaultThreshold: 5_000,
		doubleXpHours: 0,
		doubleLootHours: 2,
		perkSummary: '+20% bonus crate chance in Santa Workshop and 2h Double Loot'
	},
	{
		tier: 3,
		name: 'Festive Glow',
		defaultThreshold: 12_000,
		doubleXpHours: 3,
		doubleLootHours: 0,
		perkSummary: 'Extra winter trip baubles and 3h Double XP'
	},
	{
		tier: 4,
		name: 'Blizzard Beacon',
		defaultThreshold: 22_000,
		doubleXpHours: 0,
		doubleLootHours: 3,
		perkSummary: '+10% Enraged Krampus spawn chance and 3h Double Loot'
	},
	{
		tier: 5,
		name: 'Star on Top',
		defaultThreshold: 35_000,
		doubleXpHours: 6,
		doubleLootHours: 6,
		perkSummary: '6h Double Loot, 6h Double XP, Christmas Party Room and bonus Lottery pool'
	}
];

export interface PersonalTreeMilestone {
	baubles: number;
	rewards: () => Bank;
	label: string;
}

export const PERSONAL_TREE_MILESTONES: PersonalTreeMilestone[] = [
	{
		baubles: 1_000,
		label: '1,000 Baubles Donated',
		rewards: () => new Bank().add(BSOItem.FROSTFIRE_CORE, 2).add(BSOItem.CRACKED_SLEIGH_BELL, 1)
	},
	{
		baubles: 2_500,
		label: '2,500 Baubles Donated',
		rewards: () =>
			new Bank()
				.add(BSOItem.FROSTFIRE_CORE, 3)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 3)
				.add(BSOItem.MISFIT_PRESENT, 5)
	},
	{
		baubles: 5_000,
		label: '5,000 Baubles Donated',
		rewards: () =>
			new Bank()
				.add(BSOItem.STAR_OF_THE_TREE, 1)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 5)
				.add(BSOItem.MISFIT_PRESENT, 10)
	}
];

export type WorkshopRecipeKey =
	| 'thermite_snowball'
	| 'overclocked_nutcracker'
	| 'festive_workshop_crate'
	| 'festive_birdseed'
	| 'stuffed_christmas_stocking'
	| 'cursed_sleigh_bell'
	| 'overcharged_sleigher_helm'
	| 'overcharged_sleigher_breastplate'
	| 'overcharged_sleigher_platelegs'
	| 'overcharged_sleigher_bracers'
	| 'overcharged_sleigher_boots'
	| 'overcharged_christmas_scythe'
	| 'chime_of_the_north_star'
	| 'gilded_dashers_ornament'
	| 'gilded_smokeys_ornament'
	| 'gilded_scrooges_ornament'
	| 'gilded_krampus_bane_ornament'
	| 'north_star_ornament'
	| 'aurora_smokey'
	| 'ember_smokey';

export interface WorkshopRecipe {
	key: WorkshopRecipeKey;
	name: string;
	outputId: number;
	baubleCost: number;
	extraCost: Bank;
	feastHpCost?: number;
	minPhase?: ChristmasPhase;
	minDay?: number;
	isPart2Upgrade?: boolean;
	skipWedDiscount?: boolean;
	smokeyVariant?: 'aurora' | 'ember';
	description: string;
}

export const WORKSHOP_RECIPES: Record<WorkshopRecipeKey, WorkshopRecipe> = {
	thermite_snowball: {
		key: 'thermite_snowball',
		name: 'Thermite snowball',
		outputId: BSOItem.THERMITE_SNOWBALL,
		baubleCost: 10,
		extraCost: new Bank().add('Coal', 25).add('Fire rune', 50),
		description: 'Auto-consumed on Krampus and Anti-Santa kills for +1 bonus loot roll and sabotage progress.'
	},
	overclocked_nutcracker: {
		key: 'overclocked_nutcracker',
		name: 'Overclocked nutcracker',
		outputId: BSOItem.OVERCLOCKED_NUTCRACKER,
		baubleCost: 15,
		extraCost: new Bank().add('Iron bar', 10).add('Maple logs', 10),
		description: 'Auto-consumed on Krampus and Anti-Santa kills for +1 bonus loot roll, baubles, and sabotage.'
	},
	festive_workshop_crate: {
		key: 'festive_workshop_crate',
		name: 'Festive workshop crate',
		outputId: BSOItem.FESTIVE_WORKSHOP_CRATE,
		baubleCost: 20,
		extraCost: new Bank().add('Silk', 5),
		description: 'Openable crate containing Misfit presents, boxes, lamps, sleigh bells, and rare Smokey.'
	},
	festive_birdseed: {
		key: 'festive_birdseed',
		name: 'Festive birdseed',
		outputId: BSOItem.FESTIVE_BIRDSEED,
		baubleCost: 20,
		extraCost: new Bank(),
		feastHpCost: 50,
		description: 'Auto-consumed on Krampus and Anti-Santa kills for +25% chase drop luck.'
	},
	stuffed_christmas_stocking: {
		key: 'stuffed_christmas_stocking',
		name: 'Stuffed christmas stocking',
		outputId: BSOItem.STUFFED_CHRISTMAS_STOCKING,
		baubleCost: 45,
		extraCost: new Bank(),
		description: 'High-variance gamble stocking: Coal up to Misfit presents, Frostfire cores, boxes, and Smokey.'
	},
	cursed_sleigh_bell: {
		key: 'cursed_sleigh_bell',
		name: 'Cursed sleigh bell',
		outputId: BSOItem.CURSED_SLEIGH_BELL,
		baubleCost: 150,
		extraCost: new Bank().add(BSOItem.CRACKED_SLEIGH_BELL, 1).add('Coal', 250),
		minDay: ANTI_SANTA_UNLOCK_DAY,
		description: 'Summons Anti-Santa via /christmas boss action:summon_antisanta (2h separate cooldown).'
	},
	overcharged_sleigher_helm: {
		key: 'overcharged_sleigher_helm',
		name: 'Overcharged sleigher helm',
		outputId: BSOItem.OVERCHARGED_SLEIGHER_HELM,
		baubleCost: 125,
		extraCost: new Bank().add(BSOItem.SLEIGHER_HELM, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +6% unique/chase luck, +1 bauble, lower full-set Feast food cost.'
	},
	overcharged_sleigher_breastplate: {
		key: 'overcharged_sleigher_breastplate',
		name: 'Overcharged sleigher breastplate',
		outputId: BSOItem.OVERCHARGED_SLEIGHER_BREASTPLATE,
		baubleCost: 125,
		extraCost: new Bank().add(BSOItem.SLEIGHER_BREASTPLATE, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +6% unique/chase luck, +1 bauble, lower full-set Feast food cost.'
	},
	overcharged_sleigher_platelegs: {
		key: 'overcharged_sleigher_platelegs',
		name: 'Overcharged sleigher platelegs',
		outputId: BSOItem.OVERCHARGED_SLEIGHER_PLATELEGS,
		baubleCost: 125,
		extraCost: new Bank().add(BSOItem.SLEIGHER_PLATELEGS, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +6% unique/chase luck, +1 bauble, lower full-set Feast food cost.'
	},
	overcharged_sleigher_bracers: {
		key: 'overcharged_sleigher_bracers',
		name: 'Overcharged sleigher bracers',
		outputId: BSOItem.OVERCHARGED_SLEIGHER_BRACERS,
		baubleCost: 125,
		extraCost: new Bank().add(BSOItem.SLEIGHER_BRACERS, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +6% unique/chase luck, +1 bauble, lower full-set Feast food cost.'
	},
	overcharged_sleigher_boots: {
		key: 'overcharged_sleigher_boots',
		name: 'Overcharged sleigher boots',
		outputId: BSOItem.OVERCHARGED_SLEIGHER_BOOTS,
		baubleCost: 125,
		extraCost: new Bank().add(BSOItem.SLEIGHER_BOOTS, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +6% unique/chase luck, +1 bauble, lower full-set Feast food cost.'
	},
	overcharged_christmas_scythe: {
		key: 'overcharged_christmas_scythe',
		name: 'Overcharged christmas scythe',
		outputId: BSOItem.OVERCHARGED_CHRISTMAS_SCYTHE,
		baubleCost: 200,
		extraCost: new Bank().add(BSOItem.CHRISTMAS_SCYTHE, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing upgrade: +12% unique/chase luck, +3 baubles, +1 Feast roll.'
	},
	chime_of_the_north_star: {
		key: 'chime_of_the_north_star',
		name: 'Chime of the north star',
		outputId: BSOItem.CHIME_OF_THE_NORTH_STAR,
		baubleCost: 150,
		extraCost: new Bank()
			.add(BSOItem.BELL_OF_GOOD_CHEER, 1)
			.add(BSOItem.CRACKED_SLEIGH_BELL, 2)
			.add(BSOItem.FROSTFIRE_CORE, 1),
		isPart2Upgrade: true,
		description: 'Glowing relic: stacking Starlight chase pity (+2% per dry kill, max 25 stacks) + extra present.'
	},
	gilded_dashers_ornament: {
		key: 'gilded_dashers_ornament',
		name: "Gilded Dasher's ornament",
		outputId: BSOItem.GILDED_DASHERS_ORNAMENT,
		baubleCost: 150,
		extraCost: new Bank().add(BSOItem.DASHERS_ORNAMENT, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		minPhase: 3,
		isPart2Upgrade: true,
		description: 'Upgrades Dasher to +12% trip speed on both solo and group trips.'
	},
	gilded_smokeys_ornament: {
		key: 'gilded_smokeys_ornament',
		name: "Gilded Smokey's ornament",
		outputId: BSOItem.GILDED_SMOKEYS_ORNAMENT,
		baubleCost: 150,
		extraCost: new Bank().add(BSOItem.SMOKEYS_ORNAMENT, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		minPhase: 3,
		isPart2Upgrade: true,
		description: 'Upgrades Smokey ornament to +20% box/present chance and +25% Smokey trip rate.'
	},
	gilded_scrooges_ornament: {
		key: 'gilded_scrooges_ornament',
		name: "Gilded Scrooge's ornament",
		outputId: BSOItem.GILDED_SCROOGES_ORNAMENT,
		baubleCost: 150,
		extraCost: new Bank().add(BSOItem.SCROOGES_ORNAMENT, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		minPhase: 3,
		isPart2Upgrade: true,
		description: 'Upgrades Scrooge to +20% proc chance with Master caskets, Workshop crates, and bells.'
	},
	gilded_krampus_bane_ornament: {
		key: 'gilded_krampus_bane_ornament',
		name: 'Gilded Krampus-Bane ornament',
		outputId: BSOItem.GILDED_KRAMPUS_BANE_ORNAMENT,
		baubleCost: 150,
		extraCost: new Bank().add(BSOItem.KRAMPUS_BANE_ORNAMENT, 1).add(BSOItem.FROSTFIRE_CORE, 1),
		minPhase: 3,
		isPart2Upgrade: true,
		description: 'Upgrades Krampus-Bane to +2 boss loot rolls and +15% Enraged summon chance.'
	},
	north_star_ornament: {
		key: 'north_star_ornament',
		name: 'North Star ornament',
		outputId: BSOItem.NORTH_STAR_ORNAMENT,
		baubleCost: 400,
		extraCost: new Bank()
			.add(BSOItem.DASHERS_ORNAMENT, 1)
			.add(BSOItem.SMOKEYS_ORNAMENT, 1)
			.add(BSOItem.SCROOGES_ORNAMENT, 1)
			.add(BSOItem.KRAMPUS_BANE_ORNAMENT, 1),
		minPhase: 3,
		isPart2Upgrade: true,
		description: 'Master ornament kept in bank: lets you activate 2 ornament buffs at once.'
	},
	aurora_smokey: {
		key: 'aurora_smokey',
		name: 'Aurora Smokey',
		outputId: BSOItem.AURORA_SMOKEY,
		baubleCost: 0,
		extraCost: new Bank().add('Smokey', 1).add(BSOItem.AURORA_FEATHER, 1),
		isPart2Upgrade: true,
		skipWedDiscount: true,
		smokeyVariant: 'aurora',
		description: 'Upgrades Smokey with an Aurora feather (12% openable roll, 1/375 trip box roll).'
	},
	ember_smokey: {
		key: 'ember_smokey',
		name: 'Ember Smokey',
		outputId: BSOItem.EMBER_SMOKEY,
		baubleCost: 0,
		extraCost: new Bank().add('Smokey', 1).add(BSOItem.EMBER_FEATHER, 1),
		isPart2Upgrade: true,
		skipWedDiscount: true,
		smokeyVariant: 'ember',
		description: 'Upgrades Smokey with an Ember feather (12% openable roll, 1/375 trip box roll).'
	}
};

export const WORKSHOP_RECIPE_LIST: WorkshopRecipe[] = Object.values(WORKSHOP_RECIPES);

export type ChristmasRecycleKey =
	| 'sleigher_helm'
	| 'sleigher_breastplate'
	| 'sleigher_platelegs'
	| 'sleigher_bracers'
	| 'sleigher_boots'
	| 'bell_of_good_cheer'
	| 'christmas_scythe'
	| 'dashers_ornament'
	| 'smokeys_ornament'
	| 'scrooges_ornament'
	| 'krampus_bane_ornament'
	| 'aurora_santa_hat'
	| 'ember_santa_hat'
	| 'wrapped_parcel'
	| 'cracked_sleigh_bell'
	| 'frostfire_core';

export interface ChristmasRecycleDef {
	key: ChristmasRecycleKey;
	itemId: number;
	name: string;
	baubles: number;
	misfitPresents: number;
	frostfireCores: number;
	keepOneByDefault: boolean;
	ornamentKey?: OrnamentKey;
}

export const CHRISTMAS_RECYCLE_ITEMS: Record<ChristmasRecycleKey, ChristmasRecycleDef> = {
	sleigher_helm: {
		key: 'sleigher_helm',
		itemId: BSOItem.SLEIGHER_HELM,
		name: 'Sleigher helm',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	sleigher_breastplate: {
		key: 'sleigher_breastplate',
		itemId: BSOItem.SLEIGHER_BREASTPLATE,
		name: 'Sleigher breastplate',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	sleigher_platelegs: {
		key: 'sleigher_platelegs',
		itemId: BSOItem.SLEIGHER_PLATELEGS,
		name: 'Sleigher platelegs',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	sleigher_bracers: {
		key: 'sleigher_bracers',
		itemId: BSOItem.SLEIGHER_BRACERS,
		name: 'Sleigher bracers',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	sleigher_boots: {
		key: 'sleigher_boots',
		itemId: BSOItem.SLEIGHER_BOOTS,
		name: 'Sleigher boots',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	bell_of_good_cheer: {
		key: 'bell_of_good_cheer',
		itemId: BSOItem.BELL_OF_GOOD_CHEER,
		name: 'Bell of good cheer',
		baubles: 25,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true
	},
	christmas_scythe: {
		key: 'christmas_scythe',
		itemId: BSOItem.CHRISTMAS_SCYTHE,
		name: 'Christmas scythe',
		baubles: 50,
		misfitPresents: 4,
		frostfireCores: 2,
		keepOneByDefault: true
	},
	dashers_ornament: {
		key: 'dashers_ornament',
		itemId: BSOItem.DASHERS_ORNAMENT,
		name: "Dasher's ornament",
		baubles: 20,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true,
		ornamentKey: 'dasher'
	},
	smokeys_ornament: {
		key: 'smokeys_ornament',
		itemId: BSOItem.SMOKEYS_ORNAMENT,
		name: "Smokey's ornament",
		baubles: 20,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true,
		ornamentKey: 'smokey'
	},
	scrooges_ornament: {
		key: 'scrooges_ornament',
		itemId: BSOItem.SCROOGES_ORNAMENT,
		name: "Scrooge's ornament",
		baubles: 20,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true,
		ornamentKey: 'scrooge'
	},
	krampus_bane_ornament: {
		key: 'krampus_bane_ornament',
		itemId: BSOItem.KRAMPUS_BANE_ORNAMENT,
		name: 'Krampus-Bane ornament',
		baubles: 20,
		misfitPresents: 2,
		frostfireCores: 1,
		keepOneByDefault: true,
		ornamentKey: 'krampus_bane'
	},
	aurora_santa_hat: {
		key: 'aurora_santa_hat',
		itemId: BSOItem.AURORA_SANTA_HAT,
		name: 'Aurora santa hat',
		baubles: 75,
		misfitPresents: 5,
		frostfireCores: 2,
		keepOneByDefault: true
	},
	ember_santa_hat: {
		key: 'ember_santa_hat',
		itemId: BSOItem.EMBER_SANTA_HAT,
		name: 'Ember santa hat',
		baubles: 75,
		misfitPresents: 5,
		frostfireCores: 2,
		keepOneByDefault: true
	},
	wrapped_parcel: {
		key: 'wrapped_parcel',
		itemId: BSOItem.WRAPPED_PARCEL,
		name: 'Wrapped parcel',
		baubles: 8,
		misfitPresents: 0,
		frostfireCores: 0,
		keepOneByDefault: false
	},
	cracked_sleigh_bell: {
		key: 'cracked_sleigh_bell',
		itemId: BSOItem.CRACKED_SLEIGH_BELL,
		name: 'Cracked sleigh bell',
		baubles: 5,
		misfitPresents: 0,
		frostfireCores: 0,
		keepOneByDefault: false
	},
	frostfire_core: {
		key: 'frostfire_core',
		itemId: BSOItem.FROSTFIRE_CORE,
		name: 'Frostfire core',
		baubles: 25,
		misfitPresents: 1,
		frostfireCores: 0,
		keepOneByDefault: false
	}
};

export type DailyModifierKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun' | 'climax';

export interface DailyModifierInfo {
	key: DailyModifierKey;
	name: string;
	description: string;
}

export const DAILY_MODIFIERS: Record<DailyModifierKey, DailyModifierInfo> = {
	mon: {
		key: 'mon',
		name: 'Skilling Snowfall',
		description: '2x passive Tree baubles and Festive Feast food from skilling trips.'
	},
	tue: {
		key: 'tue',
		name: 'PvM Blizzard',
		description: 'Boosted Misfit present and Cracked sleigh bell drop chance from PvM trips.'
	},
	wed: {
		key: 'wed',
		name: 'Workshop Wednesday',
		description: '25% lower bauble cost and 25% chance for bonus yields when crafting in Santa Workshop.'
	},
	thu: {
		key: 'thu',
		name: 'Clue and Minigame Cheer',
		description: 'Bonus festive drop roll on clue and minigame trips.'
	},
	fri: {
		key: 'fri',
		name: 'Tame, DG and Island Frost',
		description: '2x festive drops from Dungeoneering and Verdant Island trips.'
	},
	sat: {
		key: 'sat',
		name: 'Krampus Rampage',
		description: '+25% Enraged Krampus spawn chance and 2x Christmas raffle tickets per kill (within daily cap).'
	},
	sun: {
		key: 'sun',
		name: 'Community Sunday',
		description: 'Bonus Tree baubles on all trips and scheduled community festivities.'
	},
	climax: {
		key: 'climax',
		name: 'Christmas Climax',
		description:
			'All daily modifiers active at once, 6h alternating Enraged Krampus & Anti-Santa spawns, and peak rates.'
	}
};

export const CASCADING_TROPHIES = {
	first: [
		BSOItem.PLATINIZED_XMAS_TROPHY,
		BSOItem.GILDED_XMAS_TROPHY,
		BSOItem.SILVERED_XMAS_TROPHY,
		BSOItem.BURNISHED_XMAS_TROPHY,
		BSOItem.XMAS_TROPHY
	],
	second: [
		BSOItem.GILDED_XMAS_TROPHY,
		BSOItem.SILVERED_XMAS_TROPHY,
		BSOItem.BURNISHED_XMAS_TROPHY,
		BSOItem.XMAS_TROPHY
	],
	third: [BSOItem.SILVERED_XMAS_TROPHY, BSOItem.BURNISHED_XMAS_TROPHY, BSOItem.XMAS_TROPHY],
	topTen: [BSOItem.BURNISHED_XMAS_TROPHY, BSOItem.XMAS_TROPHY],
	participant: [BSOItem.XMAS_TROPHY]
} as const;

const EST_TZ = 'America/New_York';

export interface ChristmasESTTime {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	weekday: DailyModifierKey;
	dateKey: string;
}

const WEEKDAY_MAP: Record<string, DailyModifierKey> = {
	Mon: 'mon',
	Tue: 'tue',
	Wed: 'wed',
	Thu: 'thu',
	Fri: 'fri',
	Sat: 'sat',
	Sun: 'sun'
};

export function getChristmasESTTime(date = new Date()): ChristmasESTTime {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: EST_TZ,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		weekday: 'short',
		hour12: false
	}).formatToParts(date);

	const map: Record<string, string> = {};
	for (const p of parts) {
		if (p.type !== 'literal') map[p.type] = p.value;
	}
	const year = Number(map.year);
	const month = Number(map.month);
	const day = Number(map.day);
	const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
	const minute = Number(map.minute);
	const weekday = WEEKDAY_MAP[map.weekday] ?? 'mon';
	const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
	return { year, month, day, hour, minute, weekday, dateKey };
}

export function isWithinChristmas2026Window(date = new Date()): boolean {
	if (!CHRISTMAS_2026_ENABLED) return false;
	const est = getChristmasESTTime(date);
	return est.year === CHRISTMAS_EVENT_YEAR && est.month === CHRISTMAS_EVENT_MONTH;
}

export function isAfterChristmas2026End(date = new Date()): boolean {
	const est = getChristmasESTTime(date);
	return est.year > CHRISTMAS_EVENT_YEAR;
}

export function computeNaturalPhase(date = new Date()): ChristmasPhase {
	const est = getChristmasESTTime(date);
	if (est.year !== CHRISTMAS_EVENT_YEAR || est.month !== CHRISTMAS_EVENT_MONTH) return 1;
	if (est.day >= 22) return 4;
	if (est.day >= 15) return 3;
	if (est.day >= 8) return 2;
	return 1;
}

export function computeNaturalAdventDay(date = new Date()): number {
	const est = getChristmasESTTime(date);
	if (est.year < CHRISTMAS_EVENT_YEAR || (est.year === CHRISTMAS_EVENT_YEAR && est.month < CHRISTMAS_EVENT_MONTH)) {
		return 0;
	}
	if (est.year > CHRISTMAS_EVENT_YEAR) return 25;
	return Math.min(25, Math.max(1, est.day));
}

export function computeNaturalModifier(date = new Date()): DailyModifierKey {
	const est = getChristmasESTTime(date);
	if (est.year === CHRISTMAS_EVENT_YEAR && est.month === CHRISTMAS_EVENT_MONTH && est.day >= 24 && est.day <= 26) {
		return 'climax';
	}
	return est.weekday;
}
