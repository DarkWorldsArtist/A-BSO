import { BSOItem } from '@/lib/bso/BSOItem.js';

import { Time } from '@oldschoolgg/toolkit';
import { Bank } from 'oldschooljs';

export const CHRISTMAS_2026_ENABLED = true;

export const CHRISTMAS_EVENT_YEAR = 2026;
export const CHRISTMAS_EVENT_MONTH = 12;

export const KRAMPUS_BOSS_ID = 2026_12;
export const KRAMPUS_JOIN_WINDOW_MS = Time.Minute * 10;
export const KRAMPUS_FIGHT_DURATION_MS = Time.Minute * 5;
export const KRAMPUS_OVERLAP_GUARD_MS = Time.Minute * 45;
export const KRAMPUS_MAX_PARTY_SIZE = 250;
export const KRAMPUS_HEALING_NEEDED = 60;
export const KRAMPUS_SLEIGHER_FULL_SET_HEALING = 40;
export const KRAMPUS_SPAWN_INTERVAL_NORMAL_MS = Time.Hour * 12;
export const KRAMPUS_SPAWN_INTERVAL_SUBZERO_MS = Time.Hour * 8;
export const KRAMPUS_SUBZERO_DOUBLE_MILESTONE = 15;

export const BAUBLES_PER_RAFFLE_TICKET = 10;
export const DAILY_TREE_TICKET_CAP = 2;
export const DAILY_KRAMPUS_TICKET_CAP = 3;
export const DAILY_KRAMPUS_SCORED_KILL_CAP = 6;
export const ADVENT_CATCHUP_BAUBLE_COST = 25;
export const MIN_CHRISTMAS_TRIP_DURATION_MS = Time.Minute * 5;
export const SMOKEY_TRIP_DROP_BASE_RATE_PER_MINUTE = 100_000;
export const GIFT_RECIPIENT_COOLDOWN_MS = Time.Day * 7;

export const LEADERBOARD_CAPS = {
	advent: 500,
	tree: 500,
	gifting: 400,
	workshop: 400,
	clAndOrnaments: 400,
	krampusBaseKills: 40,
	krampusMaxSummons: 5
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
	krampusPerSummon: 20
} as const;

export type ChristmasPhase = 1 | 2 | 3 | 4;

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

export const KRAMPUS_CL_UNIQUES: number[] = [
	...SLEIGHER_ARMOUR_IDS,
	BSOItem.CHRISTMAS_SCYTHE,
	BSOItem.BELL_OF_GOOD_CHEER
];

export const CHRISTMAS_2026_CL_ITEMS: number[] = [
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
	BSOItem.FESTIVE_WORKSHOP_CRATE
];

export type OrnamentKey = 'dasher' | 'smokey' | 'scrooge' | 'krampus_bane';

export interface OrnamentDef {
	key: OrnamentKey;
	itemId: number;
	name: string;
	summary: string;
}

export const ORNAMENTS: Record<OrnamentKey, OrnamentDef> = {
	dasher: {
		key: 'dasher',
		itemId: BSOItem.DASHERS_ORNAMENT,
		name: "Dasher's ornament",
		summary: '+10% trip speed on solo minion trips'
	},
	smokey: {
		key: 'smokey',
		itemId: BSOItem.SMOKEYS_ORNAMENT,
		name: "Smokey's ornament",
		summary: '+15% bonus Mystery Box and Misfit present drop chance on trips'
	},
	scrooge: {
		key: 'scrooge',
		itemId: BSOItem.SCROOGES_ORNAMENT,
		name: "Scrooge's ornament",
		summary: '+15% chance for bonus clue or PvM festive loot on trips'
	},
	krampus_bane: {
		key: 'krampus_bane',
		itemId: BSOItem.KRAMPUS_BANE_ORNAMENT,
		name: 'Krampus-Bane ornament',
		summary: '+1 extra Krampus loot roll and improved unique dry protection'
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

export type WorkshopRecipeKey = 'thermite_snowball' | 'overclocked_nutcracker' | 'festive_workshop_crate';

export interface WorkshopRecipe {
	key: WorkshopRecipeKey;
	name: string;
	outputId: number;
	baubleCost: number;
	extraCost: Bank;
	description: string;
}

export const WORKSHOP_RECIPES: Record<WorkshopRecipeKey, WorkshopRecipe> = {
	thermite_snowball: {
		key: 'thermite_snowball',
		name: 'Thermite snowball',
		outputId: BSOItem.THERMITE_SNOWBALL,
		baubleCost: 10,
		extraCost: new Bank().add('Coal', 25).add('Fire rune', 50),
		description: 'Auto-consumed on Krampus kills for +1 bonus loot roll.'
	},
	overclocked_nutcracker: {
		key: 'overclocked_nutcracker',
		name: 'Overclocked nutcracker',
		outputId: BSOItem.OVERCLOCKED_NUTCRACKER,
		baubleCost: 15,
		extraCost: new Bank().add('Iron bar', 10).add('Maple logs', 10),
		description: 'Auto-consumed on Krampus kills for +1 bonus loot roll and extra baubles.'
	},
	festive_workshop_crate: {
		key: 'festive_workshop_crate',
		name: 'Festive workshop crate',
		outputId: BSOItem.FESTIVE_WORKSHOP_CRATE,
		baubleCost: 20,
		extraCost: new Bank().add('Silk', 5),
		description: 'Openable crate containing Misfit presents, boxes, lamps, and sleigh bells.'
	}
};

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
	| 'wrapped_parcel';

export interface ChristmasRecycleDef {
	key: ChristmasRecycleKey;
	itemId: number;
	name: string;
	baubles: number;
	misfitPresents: number;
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
		keepOneByDefault: true
	},
	sleigher_breastplate: {
		key: 'sleigher_breastplate',
		itemId: BSOItem.SLEIGHER_BREASTPLATE,
		name: 'Sleigher breastplate',
		baubles: 25,
		misfitPresents: 2,
		keepOneByDefault: true
	},
	sleigher_platelegs: {
		key: 'sleigher_platelegs',
		itemId: BSOItem.SLEIGHER_PLATELEGS,
		name: 'Sleigher platelegs',
		baubles: 25,
		misfitPresents: 2,
		keepOneByDefault: true
	},
	sleigher_bracers: {
		key: 'sleigher_bracers',
		itemId: BSOItem.SLEIGHER_BRACERS,
		name: 'Sleigher bracers',
		baubles: 25,
		misfitPresents: 2,
		keepOneByDefault: true
	},
	sleigher_boots: {
		key: 'sleigher_boots',
		itemId: BSOItem.SLEIGHER_BOOTS,
		name: 'Sleigher boots',
		baubles: 25,
		misfitPresents: 2,
		keepOneByDefault: true
	},
	bell_of_good_cheer: {
		key: 'bell_of_good_cheer',
		itemId: BSOItem.BELL_OF_GOOD_CHEER,
		name: 'Bell of good cheer',
		baubles: 25,
		misfitPresents: 2,
		keepOneByDefault: true
	},
	christmas_scythe: {
		key: 'christmas_scythe',
		itemId: BSOItem.CHRISTMAS_SCYTHE,
		name: 'Christmas scythe',
		baubles: 50,
		misfitPresents: 4,
		keepOneByDefault: true
	},
	dashers_ornament: {
		key: 'dashers_ornament',
		itemId: BSOItem.DASHERS_ORNAMENT,
		name: "Dasher's ornament",
		baubles: 20,
		misfitPresents: 2,
		keepOneByDefault: true,
		ornamentKey: 'dasher'
	},
	smokeys_ornament: {
		key: 'smokeys_ornament',
		itemId: BSOItem.SMOKEYS_ORNAMENT,
		name: "Smokey's ornament",
		baubles: 20,
		misfitPresents: 2,
		keepOneByDefault: true,
		ornamentKey: 'smokey'
	},
	scrooges_ornament: {
		key: 'scrooges_ornament',
		itemId: BSOItem.SCROOGES_ORNAMENT,
		name: "Scrooge's ornament",
		baubles: 20,
		misfitPresents: 2,
		keepOneByDefault: true,
		ornamentKey: 'scrooge'
	},
	krampus_bane_ornament: {
		key: 'krampus_bane_ornament',
		itemId: BSOItem.KRAMPUS_BANE_ORNAMENT,
		name: 'Krampus-Bane ornament',
		baubles: 20,
		misfitPresents: 2,
		keepOneByDefault: true,
		ornamentKey: 'krampus_bane'
	},
	aurora_santa_hat: {
		key: 'aurora_santa_hat',
		itemId: BSOItem.AURORA_SANTA_HAT,
		name: 'Aurora santa hat',
		baubles: 75,
		misfitPresents: 5,
		keepOneByDefault: true
	},
	wrapped_parcel: {
		key: 'wrapped_parcel',
		itemId: BSOItem.WRAPPED_PARCEL,
		name: 'Wrapped parcel',
		baubles: 8,
		misfitPresents: 0,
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
		description: 'All daily modifiers active at once, 8h Subzero Krampus spawns, and peak holiday rates.'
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
