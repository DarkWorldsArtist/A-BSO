import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	CHRISTMAS_2026_ENABLED,
	isAfterChristmas2026End,
	KRAMPUS_TIERS
} from '@/lib/bso/events/christmas2026/constants.js';
import { hasActiveKrampusEvent, spawnKrampusLobby } from '@/lib/bso/events/christmas2026/krampus.js';
import {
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

import { reduceNumByPercent, Time } from '@oldschoolgg/toolkit';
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

export function applyChristmasTripSpeedBonus(task: {
	userID: string;
	type: string;
	duration: number;
	users?: string[];
}): void {
	if (!CHRISTMAS_2026_ENABLED) return;
	if (task.type === 'BossEvent') return;
	if (task.users && task.users.length > 1) return;
	const active = getActiveOrnamentForUser(task.userID);
	if (active === 'dasher') {
		task.duration = Math.max(Time.Second * 5, Math.floor(reduceNumByPercent(task.duration, 10)));
	}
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

	const state = getChristmasState();
	if (!isChristmasActive(state)) return;

	const minutes = Math.max(1, Math.floor(data.duration / Time.Minute));
	const loot = new Bank();

	const hasTier1 = state.treeUnlockedTiers.includes(1);
	const hasTier3 = state.treeUnlockedTiers.includes(3);
	const dropBoost = hasTier1 ? 1.1 : 1.0;

	const isSkilling = SKILLING_TYPES.has(data.type);
	const isPvM = PVM_TYPES.has(data.type);
	const isClueOrMinigame = CLUE_OR_MINIGAME_TYPES.has(data.type);
	const isDgOrIsland = DG_OR_ISLAND_TYPES.has(data.type);

	const monActive = isSkilling && isModifierActive(state, 'mon');
	const tueActive = isPvM && isModifierActive(state, 'tue');
	const thuActive = isClueOrMinigame && isModifierActive(state, 'thu');
	const friActive = isDgOrIsland && isModifierActive(state, 'fri');
	const sunActive = isModifierActive(state, 'sun');

	const baubleMult = (monActive ? 2 : 1) * (friActive ? 2 : 1) * (sunActive ? 1.5 : 1) * dropBoost;
	const expectedBaubles = (minutes / 4.5) * baubleMult;
	let baubles = Math.floor(expectedBaubles);
	if (percentChance((expectedBaubles - baubles) * 100)) baubles += 1;
	if (hasTier3 && minutes >= 10) baubles += 1;
	if (baubles > 0) {
		loot.add(BSOItem.TREE_BAUBLE, baubles);
	}

	const feastChanceDenom = Math.max(2, Math.round(6 / ((monActive ? 2 : 1) * dropBoost)));
	for (let m = 0; m < minutes; m++) {
		if (roll(feastChanceDenom)) {
			loot.add(krampusFeastTable.roll(1));
		}
	}

	const misfitDenom = Math.max(10, Math.round(35 / ((tueActive ? 1.5 : 1) * (friActive ? 1.5 : 1) * dropBoost)));
	for (let m = 0; m < minutes; m++) {
		if (roll(misfitDenom)) {
			loot.add(BSOItem.MISFIT_PRESENT, 1);
		}
	}

	const parcelDenom = Math.max(15, Math.round(45 / dropBoost));
	for (let m = 0; m < minutes; m++) {
		if (roll(parcelDenom)) {
			loot.add(BSOItem.WRAPPED_PARCEL, 1);
		}
	}

	if (tueActive && roll(Math.max(10, Math.round(90 / Math.max(1, minutes / 5))))) {
		loot.add(BSOItem.CRACKED_SLEIGH_BELL, 1);
	}

	if (thuActive && percentChance(Math.min(85, 25 + minutes * 2))) {
		loot.add(BSOItem.TREE_BAUBLE, 3);
		if (percentChance(30)) {
			loot.add(BSOItem.MISFIT_PRESENT, 1);
		}
	}

	const activeOrnament = getActiveOrnamentForUser(user.id);
	if (activeOrnament === 'smokey' && percentChance(15)) {
		loot.add(smokeyBonusBoxTable.roll(1));
	}
	if (activeOrnament === 'scrooge' && (isPvM || data.type === 'ClueCompletion') && percentChance(15)) {
		loot.add(scroogeBonusPvMLootTable.roll(1));
	}

	if (loot.length === 0) return;

	messages.push(`Christmas 2026: ${loot}`);
	return {
		itemsToAddWithCL: loot
	};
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
