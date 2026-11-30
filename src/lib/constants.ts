import { execSync } from 'node:child_process';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { dateFm } from '@oldschoolgg/discord';
import { Emoji, PerkTier, Time } from '@oldschoolgg/toolkit';
import * as dotenv from 'dotenv';
import { convertLVLtoXP } from 'oldschooljs';
import * as z from 'zod';

import { activity_type_enum } from '@/prisma/main/enums.js';
import { SkillsArray } from '@/lib/skilling/types.js';

export { PerkTier };

dotenv.config({ path: path.resolve(process.cwd(), process.env.TEST ? '.env.test' : '.env') });
type BotType = 'OSB' | 'BSO';
export const BOT_TYPE: BotType = 'BSO' as 'BSO' | 'OSB';
export const BOT_TYPE_LOWERCASE: 'bso' | 'osb' = BOT_TYPE.toLowerCase() as 'bso' | 'osb';
const isProduction = process.env.NODE_ENV === 'production';
const GENERAL_CHANNEL_ID =
	BOT_TYPE === 'OSB'
		? (process.env.GENERAL_CHANNEL ?? (isProduction ? '346304390858145792' : '1154056119019393035'))
		: (process.env.BSO_GENERAL_CHANNEL ??
			(isProduction ? '1560885061572763749' : (process.env.GENERAL_CHANNEL ?? '1154056119019393035')));
const OLDSCHOOLGG_TESTING_SERVER_ID = '940758552425955348';
const parsedTestingServers =
	process.env.TESTING_SERVER_IDS?.split(',')
		.map(s => s.trim())
		.filter(Boolean) ?? [];
const TEST_SERVER_ID =
	process.env.TESTING_SERVER ??
	process.env.TESTING_SERVER_ID ??
	parsedTestingServers[0] ??
	(BOT_TYPE === 'BSO' ? '1520360916917551266' : OLDSCHOOLGG_TESTING_SERVER_ID);
const TEST_SERVER_LOG_CHANNEL = process.env.TESTING_LOG_CHANNEL ?? '1042760447830536212';
export const DELETED_USER_ID = '111111111111111111';
export const BOT_AVATAR_HASH =
	BOT_TYPE === 'OSB' ? '99c10999dc733528115dea1e061f3209' : '26bf6ee2aee1402680862d26eeeef2b5';

interface ChannelConfig {
	ServerGeneral: string;
	Notifications: string;
	GrandExchange: string;
	EconomyLogs: string;
	HelpAndSupport: string;
	BotLogs: string;
	GeneralChannel: string;
	CyrCommandsChannel: string;
	HalloweenChannel: string;
	ChristmasChannel: string;
}

const OSBChannelConfig: ChannelConfig = {
	ServerGeneral: '342983479501389826',
	Notifications: '469523207691436042',
	GrandExchange: '682996313209831435',
	EconomyLogs: '802029843712573510',
	HelpAndSupport: '668073484731154462',
	BotLogs: isProduction ? '1051725977320964197' : TEST_SERVER_LOG_CHANNEL,
	GeneralChannel: GENERAL_CHANNEL_ID,
	CyrCommandsChannel: '1522315320260562992',
	HalloweenChannel: '1560853025432539186',
	ChristmasChannel: process.env.CHRISTMAS_CHANNEL ?? '1576709915085643987'
};

const BSOChannelConfig: ChannelConfig = {
	ServerGeneral:
		process.env.BSO_GENERAL_CHANNEL ??
		process.env.SERVER_GENERAL_CHANNEL ??
		(isProduction ? '1560852844402315264' : TEST_SERVER_LOG_CHANNEL),
	Notifications: '1560852886693347419',
	GrandExchange: '1560852968314634341',
	EconomyLogs: '1560853517285986314',
	HelpAndSupport: '1560853473199792228',
	BotLogs: '1560853473199792228',
	GeneralChannel: GENERAL_CHANNEL_ID,
	CyrCommandsChannel: '1560853473199792228',
	HalloweenChannel: process.env.HALLOWEEN_CHANNEL ?? '1560853025432539186',
	ChristmasChannel: process.env.CHRISTMAS_CHANNEL ?? '1576709915085643987'
};

const TestChannelConfig: ChannelConfig = {
	ServerGeneral: TEST_SERVER_LOG_CHANNEL,
	Notifications: TEST_SERVER_LOG_CHANNEL,
	GrandExchange: TEST_SERVER_LOG_CHANNEL,
	EconomyLogs: TEST_SERVER_LOG_CHANNEL,
	HelpAndSupport: TEST_SERVER_LOG_CHANNEL,
	BotLogs: TEST_SERVER_LOG_CHANNEL,
	GeneralChannel: TEST_SERVER_LOG_CHANNEL,
	CyrCommandsChannel: '1522315320260562992',
	HalloweenChannel: TEST_SERVER_LOG_CHANNEL,
	ChristmasChannel: TEST_SERVER_LOG_CHANNEL
};

export const Channel = isProduction ? (BOT_TYPE === 'OSB' ? OSBChannelConfig : BSOChannelConfig) : TestChannelConfig;

export const Roles = {
	Booster: '665908237152813057',
	Contributor: '456181501437018112',
	Moderator: '622806157563527178',
	Patron: '679620175838183424',
	EventOrganizer: '1149907536749801542',
	ValidNewUser: '1438847802888294450',

	// Top Roles
	OSBTopSkiller: '795266465329709076',
	OSBTopCollector: '795271210141351947',
	OSBTopSacrificer: '795933981715464192',
	OSBTopMinigamer: '832798997033779220',
	OSBTopClueHunter: '839135887467610123',
	OSBTopSlayer: '856080958247010324',
	OSBTopFarmer: '894194027363205150',
	OSBTopGlobalCL: '1072426869028294747',

	BSOMassHoster: '759572886364225558',
	BSOTopSkiller: '848966830617788427',
	BSOTopCollector: '848966773885763586',
	BSOTopSacrificer: '848966732265160775',
	BSOTopMinigamer: '867967884515770419',
	BSOTopClueHunter: '848967350120218636',
	BSOTopSlayer: '867967551819358219',
	BSOTopInventor: '992799099801833582',
	BSOTopLeagues: '1005417171112972349',
	BSOTopTamer: '1054356709222666240',
	BSOTopMysterious: '1074592096968785960',
	BSOTopGlobalCL: '848966773885763586',
	BSOTopFarmer: '894194259731828786',
	BSODoubleLoot: '1562449863185006673',
	BSODoubleXP: '1562449902246699058',
	BSOChristmasBoss: process.env.CHRISTMAS_BOSS_ROLE ?? '1576709973864357988'
};

export const PatronRoles = {
	Tier1: '1534681590687465562',
	Tier2: '1534681613319803151',
	Tier3: '1534681630407393411',
	Tier4: '1534681652838797372',
	Tier5: '1534681668168974386',
	Tier6: '1534682102648406036',
	Tier7: '1534682122512502894'
} as const;

export const PatronRoleTiers = [
	{ roleId: PatronRoles.Tier7, perkTier: PerkTier.Eight, bit: 23, tierNumber: 7 },
	{ roleId: PatronRoles.Tier6, perkTier: PerkTier.Seven, bit: 22, tierNumber: 6 },
	{ roleId: PatronRoles.Tier5, perkTier: PerkTier.Six, bit: 21, tierNumber: 5 },
	{ roleId: PatronRoles.Tier4, perkTier: PerkTier.Five, bit: 20, tierNumber: 4 },
	{ roleId: PatronRoles.Tier3, perkTier: PerkTier.Four, bit: 19, tierNumber: 3 },
	{ roleId: PatronRoles.Tier2, perkTier: PerkTier.Three, bit: 18, tierNumber: 2 },
	{ roleId: PatronRoles.Tier1, perkTier: PerkTier.Two, bit: 17, tierNumber: 1 }
] as const;

export const PATREON_URL = 'https://www.patreon.com/cw/WizardAlabastor';
export const SUPPORT_PROJECT_MSG = `If you are enjoying the game and want to support its ongoing development, you can do so [here](${PATREON_URL}).`;

export enum ActivityGroup {
	Skilling = 'Skilling',
	Clue = 'Clue',
	Monster = 'Monster',
	Minigame = 'Minigame'
}

export enum BitField {
	PatronTier1 = 2,
	PatronTier2 = 3,
	PatronTier3 = 4,
	PatronTier4 = 5,
	PatronTier5 = 6,
	Moderator = 7,
	Contributor = 8,
	BypassAgeRestriction = 9,
	HasHosidiusWallkit = 10,
	HasPermanentEventBackgrounds = 11,
	HasPermanentTierOne = 12,
	DisabledRandomEvents = 13,
	PermanentIronman = 14,
	AlwaysSmallBank = 15,
	HasDexScroll = 16,
	HasArcaneScroll = 17,
	HasTornPrayerScroll = 18,
	HasSlepeyTablet = 20,
	PatronTier6 = 21,
	DisableBirdhouseRunButton = 22,
	DisableAshSanctifier = 23,
	BothBotsMaxedFreeTierOnePerks = 24,
	HasBloodbarkScroll = 25,
	DisableAutoFarmContractButton = 26,
	DisableGrandExchangeDMs = 27,
	HadAllSlayerUnlocks = 28,
	HasSwampbarkScroll = 29,
	HasSaradominsLight = 30,

	UsedScarredTablet = 31,
	UsedSirenicTablet = 32,
	UsedStrangledTablet = 33,
	UsedFrozenTablet = 34,
	CleanHerbsFarming = 35,
	SelfGamblingLocked = 36,
	DisabledFarmingReminders = 37,
	DisableClueButtons = 38,
	DisableAutoSlayButton = 39,
	DisableHighPeakTimeWarning = 40,
	DisableOpenableNames = 41,
	ShowDetailedInfo = 42,
	DisableTearsOfGuthixButton = 43,
	DisableDailyButton = 44,

	HasDeadeyeScroll = 45,
	HasMysticVigourScroll = 46,
	AllowPublicAPIDataRetrieval = 47,
	ToggleAutoRummage = 48,
	DisableDynamicTimestamp = 49,
	WikiContributor = 50,
	UnlimitedGiveaways = 51,
	ServerSupport = 52,
	DisabledPassiveImplings = 53,
	DisableAutoFarmButton = 54,
	DisableBankWeights = 55,
	DisableBankFavorites = 56,
	UnlimitedOpenUntil = 57,
	Boring = 58,
	DisableDodgyNecklace = 61,

	OriginalSupporter = 199,
	HasGivenBirthdayPack = 200,
	HasPermanentSpawnLamp = 201,
	HasScrollOfFarming = 202,
	HasScrollOfLongevity = 203,
	HasScrollOfTheHunt = 204,
	HasBananaEnchantmentScroll = 205,
	HasDaemonheimAgilityPass = 206,
	DisabledGorajanBoneCrusher = 207,
	HasLeaguesOneMinuteLengthBoost = 208,
	HasPlantedIvy = 209,
	HasGuthixEngram = 210,
	ScrollOfLongevityDisabled = 211,
	HasUnlockedYeti = 212,
	NoItemContractDonations = 213,

	HasFlickeringBoon = 214,
	HasBrightBoon = 215,
	HasGlowingBoon = 216,
	HasSparklingBoon = 217,
	HasGleamingBoon = 218,
	HasLustrousBoon = 219,
	HasElderBoon = 220,
	HasBrilliantBoon = 221,
	HasRadiantBoon = 222,
	HasLuminousBoon = 223,
	HasIncandescentBoon = 224,
	HasVibrantBoon = 225,
	HasAncientBoon = 226,
	DisabledTameClueOpening = 227,
	HasMoondashCharm = 228,
	HasUnlockedVenatrix = 229,
	GrewFiveSpiritTrees = 230,
	UseSuperRestoresForDwarvenBlessing = 231,
	DisableSizeMatters = 232,
	DisabledTameImplingOpening = 233,
	HasHalloweenWallkit = 234,
	HasEarnedRiftGuardianFromStar = 235,
	DisablePaints = 236,
	DisableGlowEffects = 238,
	DisableQueueRepeatButton = 239,
	ShowTripLootValue = 240,
	HasConsumedElderKnowledge = 241
}

export interface IBitFieldData {
	name: string;
	/**
	 * Users can never 'choose' to get this, even in testing.
	 */
	protected: boolean;
	userConfigurable: boolean;
}

export const BitFieldData: Record<BitField, IBitFieldData> = {
	[BitField.Moderator]: { name: 'Moderator', protected: true, userConfigurable: false },
	[BitField.Contributor]: { name: 'Contributor', protected: true, userConfigurable: false },
	[BitField.HasPermanentTierOne]: { name: 'Permanent Tier 1', protected: false, userConfigurable: false },
	[BitField.HasPermanentSpawnLamp]: { name: 'Permanent Spawn Lamp', protected: false, userConfigurable: false },
	[BitField.PatronTier1]: { name: 'Tier 1 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier2]: { name: 'Tier 2 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier3]: { name: 'Tier 3 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier4]: { name: 'Tier 4 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier5]: { name: 'Tier 5 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier6]: { name: 'Tier 6 Patron', protected: false, userConfigurable: false },

	[BitField.HasHalloweenWallkit]: { name: 'Halloween Wall Kit Unlocked', protected: false, userConfigurable: false },
	[BitField.HasHosidiusWallkit]: { name: 'Hosidius Wall Kit Unlocked', protected: false, userConfigurable: false },
	[BitField.HasDexScroll]: { name: 'Dexterous Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasArcaneScroll]: { name: 'Arcane Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasTornPrayerScroll]: { name: 'Torn Prayer Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasSlepeyTablet]: { name: 'Slepey Tablet Used', protected: false, userConfigurable: false },
	[BitField.HasScrollOfFarming]: { name: 'Scroll of Farming Used', protected: false, userConfigurable: false },
	[BitField.HasScrollOfLongevity]: { name: 'Scroll of Longevity Used', protected: false, userConfigurable: false },
	[BitField.HasScrollOfTheHunt]: { name: 'Scroll of the Hunt Used', protected: false, userConfigurable: false },
	[BitField.HasPlantedIvy]: { name: 'Has Planted Ivy Seed', protected: false, userConfigurable: false },
	[BitField.HasGuthixEngram]: { name: 'Has Guthix Engram', protected: false, userConfigurable: false },
	[BitField.HasUnlockedYeti]: { name: 'Yeti Unlocked', protected: false, userConfigurable: false },
	[BitField.HasBananaEnchantmentScroll]: {
		name: 'Banana Enchantment Scroll Used',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasDaemonheimAgilityPass]: {
		name: 'Daemonheim Agility Pass Used',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasBloodbarkScroll]: { name: 'Runescroll of bloodbark Used', protected: false, userConfigurable: false },
	[BitField.HasSwampbarkScroll]: { name: 'Runescroll of swampbark Used', protected: false, userConfigurable: false },
	[BitField.HasSaradominsLight]: { name: "Saradomin's light Used", protected: false, userConfigurable: false },
	[BitField.HadAllSlayerUnlocks]: { name: 'Had All Slayer Unlocks', protected: false, userConfigurable: false },
	[BitField.UsedScarredTablet]: { name: 'Used Scarred Tablet', protected: false, userConfigurable: false },
	[BitField.UsedFrozenTablet]: { name: 'Used Frozen Tablet', protected: false, userConfigurable: false },
	[BitField.UsedSirenicTablet]: { name: 'Used Sirenic Tablet', protected: false, userConfigurable: false },
	[BitField.UsedStrangledTablet]: { name: 'Used Strangled Tablet', protected: false, userConfigurable: false },
	[BitField.SelfGamblingLocked]: { name: 'Self Gambling Lock', protected: false, userConfigurable: true },
	[BitField.OriginalSupporter]: { name: 'Original Supporter', protected: false, userConfigurable: false },
	[BitField.HasGivenBirthdayPack]: { name: 'Has Given Birthday Pack', protected: false, userConfigurable: false },
	[BitField.BypassAgeRestriction]: { name: 'Bypassed Age Restriction', protected: false, userConfigurable: false },
	[BitField.HasPermanentEventBackgrounds]: {
		name: 'Permanent Event Backgrounds',
		protected: false,
		userConfigurable: false
	},
	[BitField.PermanentIronman]: { name: 'Permanent Ironman', protected: false, userConfigurable: false },
	[BitField.HasLeaguesOneMinuteLengthBoost]: {
		name: 'Leagues One Minute Trip Length Boost',
		protected: false,
		userConfigurable: false
	},
	[BitField.BothBotsMaxedFreeTierOnePerks]: {
		name: 'Free T1 Perks for Maxed in OSB/BSO',
		protected: false,
		userConfigurable: false
	},
	[BitField.DisableBankWeights]: { name: 'Disable Bank Weight Sorting', protected: false, userConfigurable: true },
	[BitField.DisableBankFavorites]: {
		name: 'Disable Bank Favorite Sort Priority',
		protected: false,
		userConfigurable: true
	},
	[BitField.UnlimitedOpenUntil]: {
		name: 'Unlimited Open Until by Default',
		protected: false,
		userConfigurable: true
	},
	[BitField.HasFlickeringBoon]: {
		name: 'Has Flickering Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasBrightBoon]: {
		name: 'Has Bright Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasGlowingBoon]: {
		name: 'Has Glowing Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasSparklingBoon]: {
		name: 'Has Sparkling Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasGleamingBoon]: {
		name: 'Has Gleaming Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasLustrousBoon]: {
		name: 'Has Lustrous Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasElderBoon]: {
		name: 'Has Elder Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasBrilliantBoon]: {
		name: 'Has Brilliant Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasRadiantBoon]: {
		name: 'Has Radiant Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasLuminousBoon]: {
		name: 'Has Luminous Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasIncandescentBoon]: {
		name: 'Has Incandescent Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasVibrantBoon]: {
		name: 'Has Vibrant Boon',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasAncientBoon]: {
		name: 'Has Ancient Boon',
		protected: false,
		userConfigurable: false
	},

	[BitField.AlwaysSmallBank]: { name: 'Always Use Small Banks', protected: false, userConfigurable: true },
	[BitField.DisabledRandomEvents]: { name: 'Disabled Random Events', protected: false, userConfigurable: true },
	[BitField.DisabledGorajanBoneCrusher]: {
		name: 'Disabled Gorajan Bonecrusher',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableBirdhouseRunButton]: {
		name: 'Disable Birdhouse Run Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAshSanctifier]: { name: 'Disable Ash Sanctifier', protected: false, userConfigurable: true },
	[BitField.DisableAutoFarmContractButton]: {
		name: 'Disable Auto Farm Contract Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableGrandExchangeDMs]: {
		name: 'Disable Grand Exchange DMs',
		protected: false,
		userConfigurable: true
	},
	[BitField.ScrollOfLongevityDisabled]: {
		name: 'Disable Scroll of Longevity',
		protected: false,
		userConfigurable: true
	},
	[BitField.CleanHerbsFarming]: {
		name: 'Clean herbs during farm runs',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledFarmingReminders]: {
		name: 'Disable Farming Reminders',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableClueButtons]: {
		name: 'Disable Clue Buttons',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAutoSlayButton]: {
		name: 'Disable Auto Slay Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAutoFarmButton]: {
		name: 'Disable Auto Farm Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.NoItemContractDonations]: {
		name: 'Disable Item Contract donations',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledTameClueOpening]: {
		name: 'Disable Eagle Tame Opening Caskets',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledTameImplingOpening]: {
		name: 'Disable Tame from Opening Impling Jars',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableHighPeakTimeWarning]: {
		name: 'Disable Wilderness High Peak Time Warning',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableOpenableNames]: {
		name: 'Disable Names On Open',
		protected: false,
		userConfigurable: true
	},
	[BitField.ShowDetailedInfo]: {
		name: 'Show Detailed Info',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableTearsOfGuthixButton]: {
		name: 'Disable Tears of Guthix Trip Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableDailyButton]: {
		name: 'Disable Minion Daily Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.AllowPublicAPIDataRetrieval]: {
		name: 'Allow Public API Data Retrieval',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableDynamicTimestamp]: {
		name: 'Disable Dynamic Minion Return Time',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledPassiveImplings]: {
		name: 'Disabled Passive Implings',
		protected: false,
		userConfigurable: true
	},

	[BitField.HasDeadeyeScroll]: { name: 'Deadeye Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasMysticVigourScroll]: { name: 'Mystic Vigour Scroll Used', protected: false, userConfigurable: false },
	[BitField.ToggleAutoRummage]: { name: 'Auto Rummage Vale Offerings', protected: false, userConfigurable: true },
	[BitField.WikiContributor]: { name: 'Wiki Contributor', protected: false, userConfigurable: false },
	[BitField.UnlimitedGiveaways]: { name: 'Unlimited Giveaways', protected: false, userConfigurable: false },
	[BitField.ServerSupport]: { name: 'Server Support', protected: true, userConfigurable: false },

	[BitField.HasMoondashCharm]: {
		name: 'Used Moondash Charm',
		protected: false,
		userConfigurable: false
	},
	[BitField.HasUnlockedVenatrix]: {
		name: 'Has Unlocked Venatrix',
		protected: false,
		userConfigurable: false
	},
	[BitField.GrewFiveSpiritTrees]: {
		name: 'Has grown five spirit trees',
		protected: false,
		userConfigurable: false
	},
	[BitField.UseSuperRestoresForDwarvenBlessing]: {
		name: 'Use Super Restores For Dwarven Blessing',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableSizeMatters]: {
		name: 'Disable Size Matters unlock',
		protected: false,
		userConfigurable: true
	},
	[BitField.HasEarnedRiftGuardianFromStar]: {
		name: 'Has Earned Rift Guardian From Star',
		protected: false,
		userConfigurable: false
	},
	[BitField.DisablePaints]: {
		name: 'Disable Paints',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableGlowEffects]: {
		name: 'Disable Glow Effects',
		protected: false,
		userConfigurable: true
	},
	[BitField.Boring]: {
		name: 'Boring',
		protected: true,
		userConfigurable: false
	},
	[BitField.DisableDodgyNecklace]: {
		name: 'Disable Dodgy Necklace',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableQueueRepeatButton]: {
		name: 'Disable Queue Repeat Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.ShowTripLootValue]: {
		name: 'Show Trip Loot Value Summary',
		protected: false,
		userConfigurable: true
	},
	[BitField.HasConsumedElderKnowledge]: {
		name: 'Has Consumed Elder Knowledge',
		protected: false,
		userConfigurable: false
	}
} as const;

export const BadgesEnum = {
	Developer: 0,
	Booster: 1,
	LimitedPatron: 2,
	Patron: 3,
	Moderator: 4,
	GreenGem: 5,
	Bug: 6,
	GoldenTrophy: 7,
	TopSacrifice: 8,
	TopSkiller: 9,
	TopCollector: 10,
	TopMinigame: 11,
	SotWTrophy: 12,
	Slayer: 13,
	TopGiveawayer: 14,
	Farmer: 15,
	Hacktoberfest: 16,
	CyrEarlySupporter: 17,
	TopClueHunter: 18
} as const;

export const badges: { [key: number]: string } = {
	[BadgesEnum.Developer]: Emoji.Spanner,
	[BadgesEnum.Booster]: Emoji.PinkGem,
	[BadgesEnum.LimitedPatron]: Emoji.Crab,
	[BadgesEnum.Patron]: Emoji.BigOrangeGem,
	[BadgesEnum.Moderator]: Emoji.Hammer,
	[BadgesEnum.GreenGem]: Emoji.GreenGem,
	[BadgesEnum.Bug]: Emoji.Bug,
	[BadgesEnum.GoldenTrophy]: Emoji.Trophy,
	[BadgesEnum.TopSacrifice]: Emoji.Incinerator,
	[BadgesEnum.TopSkiller]: Emoji.Skiller,
	[BadgesEnum.TopCollector]: Emoji.CollectionLog,
	[BadgesEnum.TopMinigame]: Emoji.MinigameIcon,
	[BadgesEnum.SotWTrophy]: Emoji.SOTWTrophy,
	[BadgesEnum.Slayer]: Emoji.Slayer,
	[BadgesEnum.TopGiveawayer]: Emoji.SantaHat,
	[BadgesEnum.Farmer]: Emoji.Farming,
	[BadgesEnum.Hacktoberfest]: '<:hacktoberfest:1563656417196515338>',
	[BadgesEnum.CyrEarlySupporter]: Emoji.Seer,
	[BadgesEnum.TopClueHunter]: Emoji.ClueScroll
};

export const MAX_XP = BOT_TYPE === 'OSB' ? 200_000_000 : 5_000_000_000;
export const MAX_LEVEL = BOT_TYPE === 'OSB' ? 99 : 120;
export const MAX_LEVEL_XP = convertLVLtoXP(MAX_LEVEL);
export const MAX_TOTAL_LEVEL = SkillsArray.length * MAX_LEVEL;
export const SILENT_ERROR = 'SILENT_ERROR';

export const COMBAT_TIER_XP = {
	TIER_1: 104_300_000,
	TIER_2: 1_000_000_000,
	TIER_3: 5_000_000_000
} as const;

export const ARCHON_SPAWN_CHANCE = 20;

export const PATRON_ONLY_GEAR_SETUP =
	'Sorry - but the `other` gear setup is only available for Tier 3 Patrons (and higher) to use.';

export const NMZ_STRATEGY = ['experience', 'points'] as const;
export type NMZStrategy = (typeof NMZ_STRATEGY)[number];

export const busyImmuneCommands = ['admin', 'rp'];

const globalConfigSchema = z.object({
	clientID: z.string().min(10).max(25),
	botToken: z.string().min(1),
	isCI: z.coerce.boolean().default(false),
	isProduction: z.boolean(),
	timeZone: z.literal('UTC'),
	adminUserIDs: z.array(z.string()).default(['559881359582298123']),
	maxingMessage: z.string().default('Congratulations on maxing!'),
	moderatorLogsChannels: z.string().default(''),
	supportServerID: z.string().default('1520360916917551266'),
	minimumLoggedPerfDuration: z.number().default(400),
	guildIdsToCache: z.array(z.string())
});

if (!process.env.BOT_TOKEN && !process.env.CI) {
	throw new Error(
		`You need to specify the BOT_TOKEN environment variable, copy your bot token from your config.ts and put it in the ".env" file like so:\n\nBOT_TOKEN=your_token_here`
	);
}

const emojiServers = new Set([
	'869497440947015730',
	'324127314361319427',
	'363252822369894400',
	'395236850119213067',
	'325950337271857152',
	'395236894096621568'
]);

export const globalConfig = globalConfigSchema.parse({
	clientID: process.env.CLIENT_ID,
	botToken: process.env.BOT_TOKEN,
	isCI: process.env.CI,
	isProduction,
	timeZone: process.env.TZ,

	moderatorLogsChannels: '1560853473199792228',
	supportServerID: process.env.SUPPORT_SERVER_ID ?? (isProduction ? '1520360916917551266' : TEST_SERVER_ID),
	guildIdsToCache: ['1520360916917551266', TEST_SERVER_ID, ...parsedTestingServers, ...emojiServers]
});

if ((process.env.NODE_ENV === 'production') !== globalConfig.isProduction) {
	throw new Error('The NODE_ENV and isProduction variables must match');
}

export const gitHash = (() => {
	if (process.env.TEST) return 'TESTGITHASH';
	try {
		return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return '460bf1a';
	}
})();

const gitRemote = 'oldschoolgg/oldschoolbot';

const GIT_BRANCH = BOT_TYPE === 'BSO' ? 'bso' : 'master';

export const META_CONSTANTS = {
	GIT_HASH: gitHash,
	GITHUB_URL: `https://github.com/${gitRemote}/commit/${gitHash}`,
	STARTUP_DATE: new Date(),
	GIT_DIFF_URL: `https://github.com/${gitRemote}/compare/${gitHash}...${GIT_BRANCH}`,
	RENDERED_STR: ''
};
META_CONSTANTS.RENDERED_STR = `**Date/Time:** ${dateFm(META_CONSTANTS.STARTUP_DATE)}`;

export const masteryKey = BOT_TYPE === 'OSB' ? 'osb_mastery' : 'bso_mastery';

export const patronFeatures = {
	ShowEnteredInGiveawayList: {
		tier: PerkTier.Three
	},
	UnlimitedGiveaways: {
		tier: PerkTier.Four
	}
};

if (!process.env.TEST && isMainThread) {
	console.log(
		`Starting... Git[${gitHash}] ClientID[${globalConfig.clientID}] Production[${globalConfig.isProduction}]`
	);
}

export const PVM_METHODS = ['barrage', 'cannon', 'burst', 'chinning', 'none'] as const;
export type PvMMethod = (typeof PVM_METHODS)[number];

export const DEPRECATED_ACTIVITY_TYPES: activity_type_enum[] = [
	activity_type_enum.BirthdayEvent,
	activity_type_enum.Easter,
	activity_type_enum.HalloweenEvent,
	activity_type_enum.BlastFurnace, // During the slash command migration this moved to under the smelting activity
	activity_type_enum.Revenants, // This is now under monsterActivity
	activity_type_enum.KourendFavour, // Kourend favor activity was removed

	// BSO
	activity_type_enum.TrickOrTreat,
	activity_type_enum.HalloweenMiniMinigame,
	activity_type_enum.Mortimer,
	activity_type_enum.BirthdayCollectIngredients,
	activity_type_enum.SnoozeSpellActive
];

export const CONSTANTS = {
	DAILY_COOLDOWN: BOT_TYPE === 'BSO' ? Time.Hour * 4 : Time.Hour * 12,
	TEARS_OF_GUTHIX_CD: Time.Day * 7,
	GAMBLE_LIMITS: {
		HOTCOLD: [10_000_000, 5_000_000_000],
		DICE: [1_000_000, 50_000_000_000],
		SLOTS: [1_000_000, 10_000_000_000],
		LUCKYPICK: [1_000_000, 25_000_000_000]
	}
};
