import { BSOItem } from '@/lib/bso/BSOItem.js';
import { clAdjustedDroprate } from '@/lib/bso/bsoUtil.js';
import {
	CHRISTMAS_2026_ENABLED,
	isAfterChristmas2026End,
	KRAMPUS_TIERS,
	MIN_CHRISTMAS_TRIP_DURATION_MS,
	SMOKEY_TRIP_DROP_BASE_RATE_PER_MINUTE
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import { hasActiveKrampusEvent, spawnKrampusLobby } from '@/lib/bso/events/christmas2026/krampus.js';
import {
	type ChristmasEventState,
	getActiveOrnamentForUser,
	getChristmasState,
	getEffectivePhase,
	isChristmasActive,
	isModifierActive,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import {
	krampusFeastTable,
	scroogeBonusPvMLootTable,
	smokeyBonusBoxTable
} from '@/lib/bso/events/christmas2026/tables.js';
import { awardChristmasTrophies } from '@/lib/bso/events/christmas2026/trophies.js';

import { Events, Time } from '@oldschoolgg/toolkit';
import { percentChance, roll } from 'node-rng';
import { Bank } from 'oldschooljs';

import { Channel, globalConfig } from '@/lib/constants.js';
import type { ActivityTaskData } from '@/lib/types/minions.js';

const SKILLING_TYPES = new Set<string>([
	'Mining',
	'ArchaicMining',
	'MotherlodeMining',
	'CamdozaalMining',
	'Woodcutting',
	'AncientMycology',
	'Fishing',
	'GemstoneFishing',
	'CamdozaalFishing',
	'DriftNet',
	'AerialFishing',
	'Cooking',
	'Firemaking',
	'Smithing',
	'CamdozaalSmithing',
	'Smelting',
	'Crafting',
	'Fletching',
	'Herblore',
	'Runecraft',
	'TiaraRunecraft',
	'DarkAltar',
	'OuraniaAltar',
	'Agility',
	'Sepulchre',
	'UnderwaterAgilityThieving',
	'Hunter',
	'Birdhouse',
	'Pickpocket',
	'Farming',
	'TitheFarm',
	'Construction',
	'MahoganyHomes',
	'Sawmill',
	'Burying',
	'Scattering',
	'Offering',
	'Alchemy',
	'Casting',
	'Enchanting',
	'MemoryHarvest',
	'Disassemble',
	'Research',
	'KibbleMaking',
	'BrimstoneDistillery',
	'ConstructionContracts'
]);

const PVM_TYPES = new Set<string>([
	'MonsterKilling',
	'GroupMonsterKilling',
	'Raids',
	'TheatreOfBlood',
	'TombsOfAmascut',
	'Nex',
	'Nightmare',
	'Gauntlet',
	'FightCaves',
	'Inferno',
	'Colosseum',
	'KalphiteKing',
	'Moktang',
	'Naxxus',
	'VasaMagus',
	'Ignecarus',
	'KingGoldemar',
	'BurningDominion',
	'Archon',
	'DepthsOfAtlantis',
	'Yama'
]);

const CLUE_OR_MINIGAME_TYPES = new Set<string>([
	'ClueCompletion',
	'Minigame',
	'BarbarianAssault',
	'CastleWars',
	'PestControl',
	'SoulWars',
	'Wintertodt',
	'Tempoross',
	'Zalcano',
	'GuardiansOfTheRift',
	'GiantsFoundry',
	'FishingTrawler',
	'GnomeRestaurant',
	'MageArena',
	'MageArena2',
	'MageTrainingArena',
	'Plunder',
	'PuroPuro',
	'RoguesDen',
	'ShadesOfMorton',
	'StealingArtefacts',
	'TempleTrekking',
	'LastManStanding',
	'FistOfGuthix',
	'MonkeyRumble',
	'StealingCreation',
	'TinkeringWorkshop',
	'BaxtorianBathhouses',
	'OuraniaDeliveryService',
	'TuraelsTrials',
	'FishingContest'
]);

const DG_OR_ISLAND_TYPES = new Set<string>([
	'Dungeoneering',
	'Archon',
	'BurningDominion',
	'BrimstoneDistillery',
	'ConstructionContracts'
]);

function rollPerMinuteLinear(exactMinutes: number, denom: number, onHit: () => void): void {
	const whole = Math.floor(exactMinutes);
	for (let m = 0; m < whole; m++) {
		if (roll(denom)) onHit();
	}
	const frac = exactMinutes - whole;
	if (frac > 0 && percentChance((frac / denom) * 100)) {
		onHit();
	}
}

function rollChristmasTripLootForUser({
	user,
	activityType,
	duration,
	state,
	rateScale = 1
}: {
	user: MUser;
	activityType: string;
	duration: number;
	state: ChristmasEventState;
	rateScale?: number;
}): Bank {
	const exactMinutes = (duration / Time.Minute) * rateScale;
	const loot = new Bank();

	const hasTier1 = state.treeUnlockedTiers.includes(1);
	const hasTier3 = state.treeUnlockedTiers.includes(3);
	const dropBoost = hasTier1 ? 1.1 : 1.0;

	const isSkilling = SKILLING_TYPES.has(activityType);
	const isPvM = PVM_TYPES.has(activityType);
	const isClueOrMinigame = CLUE_OR_MINIGAME_TYPES.has(activityType);
	const isDgOrIsland = DG_OR_ISLAND_TYPES.has(activityType) || activityType === 'Tame';

	const monActive = isSkilling && isModifierActive(state, 'mon');
	const tueActive = isPvM && isModifierActive(state, 'tue');
	const thuActive = isClueOrMinigame && isModifierActive(state, 'thu');
	const friActive = isDgOrIsland && isModifierActive(state, 'fri');
	const sunActive = isModifierActive(state, 'sun');

	const baubleMult = (monActive ? 1.75 : 1) * (friActive ? 1.5 : 1) * (sunActive ? 1.25 : 1) * dropBoost;
	const expectedBaubles = (exactMinutes / 15) * baubleMult;
	let baubles = Math.floor(expectedBaubles);
	if (percentChance((expectedBaubles - baubles) * 100)) baubles += 1;
	if (hasTier3 && exactMinutes >= 20 && percentChance(Math.min(75, exactMinutes * 1.25))) baubles += 1;
	if (baubles > 0) {
		loot.add(BSOItem.TREE_BAUBLE, baubles);
	}

	const feastChanceDenom = Math.max(10, Math.round(35 / ((monActive ? 1.5 : 1) * dropBoost)));
	rollPerMinuteLinear(exactMinutes, feastChanceDenom, () => {
		loot.add(krampusFeastTable.roll(1));
	});

	const misfitDenom = Math.max(40, Math.round(120 / ((tueActive ? 1.4 : 1) * (friActive ? 1.3 : 1) * dropBoost)));
	rollPerMinuteLinear(exactMinutes, misfitDenom, () => {
		loot.add(BSOItem.MISFIT_PRESENT, 1);
	});

	const parcelDenom = Math.max(60, Math.round(180 / dropBoost));
	rollPerMinuteLinear(exactMinutes, parcelDenom, () => {
		loot.add(BSOItem.WRAPPED_PARCEL, 1);
	});

	if (tueActive) {
		rollPerMinuteLinear(exactMinutes, 1500, () => {
			loot.add(BSOItem.CRACKED_SLEIGH_BELL, 1);
		});
	}

	if (thuActive && percentChance(Math.min(40, exactMinutes * 0.8))) {
		loot.add(BSOItem.TREE_BAUBLE, 1);
		if (percentChance(15)) {
			loot.add(BSOItem.MISFIT_PRESENT, 1);
		}
	}

	const activeOrnament = getActiveOrnamentForUser(user.id);
	const ornamentProcChance = Math.min(20, exactMinutes * 0.4);
	if (activeOrnament === 'smokey' && percentChance(ornamentProcChance)) {
		loot.add(smokeyBonusBoxTable.roll(1));
	}
	if (
		activeOrnament === 'scrooge' &&
		(isPvM || activityType === 'ClueCompletion') &&
		percentChance(ornamentProcChance)
	) {
		loot.add(scroogeBonusPvMLootTable.roll(1));
	}

	if (activityType !== 'Tame') {
		const smokeyRate = clAdjustedDroprate(user, 'Smokey', SMOKEY_TRIP_DROP_BASE_RATE_PER_MINUTE, 1.5);
		let gotSmokey = false;
		rollPerMinuteLinear(exactMinutes, smokeyRate, () => {
			if (!gotSmokey) {
				gotSmokey = true;
				loot.add('Smokey', 1);
			}
		});
	}

	return loot;
}

export async function handleChristmasTripFinish({
	data,
	user,
	messages
}: {
	data: ActivityTaskData;
	user: MUser;
	messages: string[];
}) {
	if (!CHRISTMAS_2026_ENABLED) return;
	if (data.type === 'BossEvent') return;
	if (data.duration < MIN_CHRISTMAS_TRIP_DURATION_MS) return;

	const state = getChristmasState();
	if (!isChristmasActive(state)) return;

	const leaderLoot = rollChristmasTripLootForUser({
		user,
		activityType: data.type,
		duration: data.duration,
		state
	});

	if (leaderLoot.has('Smokey')) {
		globalClient.emit(
			Events.ServerNotification,
			CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripServer(user.badgedUsername)
		);
		messages.push(CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripMessage);
	}

	const groupUserIds =
		'users' in data && Array.isArray(data.users) && data.users.length > 1
			? Array.from(new Set(data.users.filter(id => id !== user.id)))
			: [];

	if (groupUserIds.length === 0) {
		if (leaderLoot.length === 0) return;
		messages.push(`Christmas 2026: ${leaderLoot}`);
		return {
			itemsToAddWithCL: leaderLoot
		};
	}

	const summaryParts: string[] = [];
	if (leaderLoot.length > 0) {
		summaryParts.push(`${user.badgedUsername}: ${leaderLoot}`);
	}

	for (const memberId of groupUserIds) {
		const member = await mUserFetch(memberId);
		const memberLoot = rollChristmasTripLootForUser({
			user: member,
			activityType: data.type,
			duration: data.duration,
			state
		});
		if (memberLoot.length === 0) continue;
		await member.addItemsToBank({ items: memberLoot, collectionLog: true });
		if (memberLoot.has('Smokey')) {
			globalClient.emit(
				Events.ServerNotification,
				CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripServer(member.badgedUsername)
			);
			messages.push(`${member.usernameOrMention}: ${CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripMessage}`);
		}
		if (summaryParts.length < 6) {
			summaryParts.push(`${member.badgedUsername}: ${memberLoot}`);
		}
	}

	if (summaryParts.length > 0) {
		const extraNote = groupUserIds.length + 1 > 6 ? ' (other party members received drops in their banks)' : '';
		messages.push(`Christmas 2026: ${summaryParts.join(' | ')}${extraNote}`);
	}

	if (leaderLoot.length === 0) return;
	return {
		itemsToAddWithCL: leaderLoot
	};
}

export function handleChristmasTameFinish({ user, duration }: { user: MUser; duration: number }): Bank | null {
	if (!CHRISTMAS_2026_ENABLED) return null;
	if (duration < MIN_CHRISTMAS_TRIP_DURATION_MS) return null;

	const state = getChristmasState();
	if (!isChristmasActive(state)) return null;

	const loot = rollChristmasTripLootForUser({
		user,
		activityType: 'Tame',
		duration,
		state,
		rateScale: 0.5
	});

	return loot.length > 0 ? loot : null;
}

export async function christmasEventTicker(): Promise<void> {
	if (!CHRISTMAS_2026_ENABLED) return;
	const nowDate = new Date();
	const state = getChristmasState();

	if (state.phaseOverride === null && isAfterChristmas2026End(nowDate) && !state.trophiesAwarded) {
		await awardChristmasTrophies({ dryRun: false });
		return;
	}

	if (!globalConfig.isProduction) return;
	if (!isChristmasActive(state, nowDate)) return;

	const now = Date.now();
	const phase = getEffectivePhase(state, nowDate);
	const tierInfo = KRAMPUS_TIERS[phase];

	if (!state.nextScheduledBossAt) {
		await withChristmasLock(async () => {
			const fresh = getChristmasState();
			if (!fresh.nextScheduledBossAt) {
				fresh.nextScheduledBossAt = now + Time.Minute * 15;
				saveChristmasState(fresh);
			}
		});
		return;
	}

	if (now >= state.nextScheduledBossAt && !(await hasActiveKrampusEvent())) {
		const res = await spawnKrampusLobby({
			channelId: Channel.ChristmasChannel,
			summoner: null,
			ignoreOverlap: false
		});
		if (!res.ok) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				fresh.nextScheduledBossAt = now + Math.min(tierInfo.spawnIntervalMs, Time.Minute * 30);
				saveChristmasState(fresh);
			});
		}
	}
}
