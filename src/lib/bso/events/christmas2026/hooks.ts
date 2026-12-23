import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	CHRISTMAS_2026_ENABLED,
	CLASSIC_HOLIDAY_PET_IDS,
	CLIMAX_PARTY_ROOM_INTERVAL_MS,
	CLIMAX_SPAWN_INTERVAL_MS,
	getChristmasESTTime,
	getSmokeyTripBaseRatePerMinute,
	HOLIDAY_SPIRIT_LONG_TRIP_MIN_MS,
	HOLIDAY_SPIRIT_LONG_TRIP_MULT,
	HOLIDAY_SPIRIT_MINUTES_REQUIRED,
	isAfterChristmas2026End,
	KRAMPUS_TIERS,
	MIN_CHRISTMAS_TRIP_DURATION_MS
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import { hasActiveKrampusEvent, spawnKrampusLobby } from '@/lib/bso/events/christmas2026/krampus.js';
import {
	type ChristmasEventState,
	computeUserScore,
	getActiveOrnamentsForUser,
	getChristmasState,
	getEffectiveModifier,
	getEffectivePhase,
	getOrCreateUserState,
	hasOrnamentEffect,
	isAntiSantaUnlocked,
	isChristmasActive,
	isFestiveSurgeActive,
	isModifierActive,
	recordSmokeyVariantDrop,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import {
	getSmokeyClAdjustedRate,
	gildedScroogeBonusPvMLootTable,
	krampusFeastTable,
	rollChristmasPartyRoomWavePrizes,
	rollSmokeyWithShinyVariant,
	scroogeBonusPvMLootTable,
	smokeyBonusBoxTable
} from '@/lib/bso/events/christmas2026/tables.js';
import { awardChristmasTrophies } from '@/lib/bso/events/christmas2026/trophies.js';
import { isPartyRoomActiveInChannel, launchChristmasPartyRoom } from '@/lib/bso/partyRoom.js';

import { Events, noOp, Time } from '@oldschoolgg/toolkit';
import { percentChance, randArrItem, roll } from 'node-rng';
import { Bank, itemID } from 'oldschooljs';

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
}): { loot: Bank; smokeyVariant: 'aurora' | 'ember' | null } {
	const exactMinutes = (duration / Time.Minute) * rateScale;
	const loot = new Bank();
	let smokeyVariant: 'aurora' | 'ember' | null = null;

	const hasTier1 = state.treeUnlockedTiers.includes(1);
	const hasTier3 = state.treeUnlockedTiers.includes(3);
	const dropBoost = hasTier1 ? 1.1 : 1.0;
	const surgeActive = isFestiveSurgeActive(state);
	const hasClassicPet =
		user.user.minion_equippedPet !== null && CLASSIC_HOLIDAY_PET_IDS.includes(user.user.minion_equippedPet);
	const petBaubleMult = hasClassicPet ? 1.1 : 1.0;

	const isSkilling = SKILLING_TYPES.has(activityType);
	const isPvM = PVM_TYPES.has(activityType);
	const isClueOrMinigame = CLUE_OR_MINIGAME_TYPES.has(activityType);
	const isDgOrIsland = DG_OR_ISLAND_TYPES.has(activityType) || activityType === 'Tame';

	const monActive = isSkilling && isModifierActive(state, 'mon');
	const tueActive = isPvM && isModifierActive(state, 'tue');
	const thuActive = isClueOrMinigame && isModifierActive(state, 'thu');
	const friActive = isDgOrIsland && isModifierActive(state, 'fri');
	const sunActive = isModifierActive(state, 'sun');

	const baubleMult =
		(monActive ? 1.75 : 1) *
		(friActive ? 1.5 : 1) *
		(sunActive ? 1.25 : 1) *
		(surgeActive ? 2 : 1) *
		petBaubleMult *
		dropBoost;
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
		rollPerMinuteLinear(exactMinutes, 5000, () => {
			loot.add(BSOItem.CRACKED_SLEIGH_BELL, 1);
		});
	}

	if (thuActive && percentChance(Math.min(40, exactMinutes * 0.8))) {
		loot.add(BSOItem.TREE_BAUBLE, 1);
		if (percentChance(15)) {
			loot.add(BSOItem.MISFIT_PRESENT, 1);
		}
	}

	const activeOrnaments = getActiveOrnamentsForUser(user, state);
	const smokeyOrn = hasOrnamentEffect(activeOrnaments, 'smokey');
	const scroogeOrn = hasOrnamentEffect(activeOrnaments, 'scrooge');

	if (smokeyOrn) {
		const procChance = Math.min(25, exactMinutes * (smokeyOrn.gilded ? 0.55 : 0.4));
		if (percentChance(procChance)) {
			loot.add(smokeyBonusBoxTable.roll(1));
		}
	}
	if (scroogeOrn && (isPvM || activityType === 'ClueCompletion')) {
		const procChance = Math.min(25, exactMinutes * (scroogeOrn.gilded ? 0.55 : 0.4));
		if (percentChance(procChance)) {
			loot.add(scroogeOrn.gilded ? gildedScroogeBonusPvMLootTable.roll(1) : scroogeBonusPvMLootTable.roll(1));
		}
	}

	if (activityType !== 'Tame') {
		const phase = getEffectivePhase(state);
		const isClimax = getEffectiveModifier(state) === 'climax';
		const baseTripRate = getSmokeyTripBaseRatePerMinute(phase, isClimax);
		let luckMult = 1;
		if (surgeActive) luckMult *= 1.5;
		if (hasClassicPet) luckMult *= 1.1;
		if (smokeyOrn?.gilded) luckMult *= 1.25;
		const effectiveBase = Math.max(5_000, Math.round(baseTripRate / luckMult));
		const smokeyRate = getSmokeyClAdjustedRate(user, effectiveBase);
		let gotSmokey = false;
		rollPerMinuteLinear(exactMinutes, smokeyRate, () => {
			if (!gotSmokey) {
				gotSmokey = true;
				const res = rollSmokeyWithShinyVariant(user, 'aurora');
				loot.add(res.itemId, 1);
				smokeyVariant = res.variant;
			}
		});
	}

	return { loot, smokeyVariant };
}

async function advanceHolidaySpiritForUsers(userIds: string[], durationMs: number): Promise<Map<string, Bank>> {
	const awardedByUser = new Map<string, Bank>();
	const estToday = getChristmasESTTime().dateKey;
	const baseMinutes = durationMs / Time.Minute;
	const spiritGain =
		durationMs >= HOLIDAY_SPIRIT_LONG_TRIP_MIN_MS ? baseMinutes * HOLIDAY_SPIRIT_LONG_TRIP_MULT : baseMinutes;
	const now = Date.now();

	await withChristmasLock(async () => {
		const state = getChristmasState();
		for (const uid of userIds) {
			const uState = getOrCreateUserState(state, uid);
			if (uState.dailyHolidaySpiritDate === estToday) continue;
			uState.holidaySpiritMinutes += spiritGain;
			if (uState.holidaySpiritMinutes >= HOLIDAY_SPIRIT_MINUTES_REQUIRED) {
				uState.holidaySpiritMinutes = 0;
				uState.dailyHolidaySpiritDate = estToday;
				uState.holidaySpiritFills += 1;
				uState.lastScoreUpdateAt = now;
				awardedByUser.set(
					uid,
					new Bank()
						.add(BSOItem.FROSTFIRE_CORE, 1)
						.add(BSOItem.MISFIT_PRESENT, 1)
						.add(BSOItem.TREE_BAUBLE, 15)
				);
			}
		}
		saveChristmasState(state);
	});

	return awardedByUser;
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

	const groupUserIds =
		'users' in data && Array.isArray(data.users) && data.users.length > 1
			? Array.from(new Set(data.users.filter(id => id !== user.id)))
			: [];

	const leaderActiveOrnaments = getActiveOrnamentsForUser(user, state);
	const leaderDasher = hasOrnamentEffect(leaderActiveOrnaments, 'dasher');
	if (leaderDasher && (leaderDasher.gilded || groupUserIds.length === 0)) {
		messages.push(
			leaderDasher.gilded ? "Gilded Dasher's ornament: -12% trip time" : "Dasher's ornament: -10% trip time"
		);
	}

	if (data.duration < MIN_CHRISTMAS_TRIP_DURATION_MS) return;
	const allUserIds = [user.id, ...groupUserIds];
	const spiritAwards = await advanceHolidaySpiritForUsers(allUserIds, data.duration);

	const leaderRoll = rollChristmasTripLootForUser({
		user,
		activityType: data.type,
		duration: data.duration,
		state
	});
	const leaderLoot = leaderRoll.loot;
	const leaderSpirit = spiritAwards.get(user.id);
	if (leaderSpirit) {
		leaderLoot.add(leaderSpirit);
		messages.push(`Holiday Spirit Meter filled! Bonus: ${leaderSpirit}`);
	}

	if (leaderLoot.has('Smokey') || leaderLoot.has(BSOItem.AURORA_SMOKEY)) {
		const isAurora = leaderLoot.has(BSOItem.AURORA_SMOKEY);
		if (isAurora) {
			await recordSmokeyVariantDrop('aurora', user.id, true);
		}
		globalClient.emit(
			Events.ServerNotification,
			isAurora
				? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyTripServer(user.badgedUsername)
				: CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripServer(user.badgedUsername)
		);
		messages.push(
			isAurora
				? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyTripMessage
				: CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripMessage
		);
	}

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
		const memberRoll = rollChristmasTripLootForUser({
			user: member,
			activityType: data.type,
			duration: data.duration,
			state
		});
		const memberLoot = memberRoll.loot;
		const memberSpirit = spiritAwards.get(memberId);
		if (memberSpirit) {
			memberLoot.add(memberSpirit);
		}
		if (memberLoot.length === 0) continue;
		await member.addItemsToBank({ items: memberLoot, collectionLog: true });
		if (memberLoot.has('Smokey') || memberLoot.has(BSOItem.AURORA_SMOKEY)) {
			const isAurora = memberLoot.has(BSOItem.AURORA_SMOKEY);
			if (isAurora) {
				await recordSmokeyVariantDrop('aurora', member.id, true);
			}
			globalClient.emit(
				Events.ServerNotification,
				isAurora
					? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyTripServer(member.badgedUsername)
					: CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripServer(member.badgedUsername)
			);
			messages.push(
				`${member.usernameOrMention}: ${isAurora ? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyTripMessage : CHRISTMAS_DIALOGUE.chaseDrops.smokeyTripMessage}`
			);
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

	const { loot } = rollChristmasTripLootForUser({
		user,
		activityType: 'Tame',
		duration,
		state,
		rateScale: 0.5
	});

	return loot.length > 0 ? loot : null;
}

export async function runChristmasDaySmokeyGuarantee({ force = false }: { force?: boolean } = {}): Promise<string[]> {
	const est = getChristmasESTTime();
	if (!force) {
		if (est.year !== 2026 || est.month !== 12 || est.day < 25 || (est.day === 25 && est.hour < 12)) {
			return [];
		}
	}

	const announcements: string[] = [];
	const smokeyId = itemID('Smokey');

	await withChristmasLock(async () => {
		const state = getChristmasState();
		if (!force && state.christmasDayGuaranteeTriggered) return;

		const needAurora = state.auroraSmokeyDroppedCount === 0;
		const needEmber = state.emberSmokeyDroppedCount === 0;
		if (!needAurora && !needEmber) {
			state.christmasDayGuaranteeTriggered = true;
			saveChristmasState(state);
			return;
		}

		const candidates: { user: MUser; chaseDrops: number; ownsAnySmokey: boolean }[] = [];
		for (const [uid, uState] of Object.entries(state.users)) {
			const isActiveParticipant =
				computeUserScore(uState, 0).total >= 100 || uState.claimedDays.length >= 5 || uState.krampusKills >= 3;
			if (!isActiveParticipant) continue;

			const user = await mUserFetch(uid).catch(() => null);
			if (!user || !user.hasMinion) continue;

			const ownsAnySmokey =
				user.allItemsOwned.has(smokeyId) ||
				user.allItemsOwned.has(BSOItem.AURORA_SMOKEY) ||
				user.allItemsOwned.has(BSOItem.EMBER_SMOKEY);
			candidates.push({
				user,
				chaseDrops: uState.chaseDropCount,
				ownsAnySmokey
			});
		}

		if (candidates.length === 0) return;

		const pickRecipient = (excludeIds: Set<string>): MUser | null => {
			const pool = candidates.filter(c => !excludeIds.has(c.user.id));
			if (pool.length === 0) return null;
			const noSmokeyPool = pool.filter(c => !c.ownsAnySmokey);
			const chosenPool = noSmokeyPool.length > 0 ? noSmokeyPool : pool;
			const minChase = Math.min(...chosenPool.map(c => c.chaseDrops));
			const lowestTier = chosenPool.filter(c => c.chaseDrops === minChase);
			return randArrItem(lowestTier)?.user ?? null;
		};

		const pickedIds = new Set<string>();

		if (needAurora) {
			const winner = pickRecipient(pickedIds);
			if (winner) {
				pickedIds.add(winner.id);
				await winner.addItemsToBank({
					items: new Bank().add(BSOItem.AURORA_SMOKEY, 1),
					collectionLog: true
				});
				state.auroraSmokeyDroppedCount += 1;
				getOrCreateUserState(state, winner.id).chaseDropCount += 1;
				announcements.push(
					CHRISTMAS_DIALOGUE.chaseDrops.christmasDayGuarantee(winner.usernameOrMention, 'Aurora Smokey')
				);
			}
		}

		if (needEmber) {
			const winner = pickRecipient(pickedIds) ?? pickRecipient(new Set());
			if (winner) {
				pickedIds.add(winner.id);
				await winner.addItemsToBank({
					items: new Bank().add(BSOItem.EMBER_SMOKEY, 1),
					collectionLog: true
				});
				state.emberSmokeyDroppedCount += 1;
				getOrCreateUserState(state, winner.id).chaseDropCount += 1;
				announcements.push(
					CHRISTMAS_DIALOGUE.chaseDrops.christmasDayGuarantee(winner.usernameOrMention, 'Ember Smokey')
				);
			}
		}

		state.christmasDayGuaranteeTriggered = true;
		saveChristmasState(state);
	});

	for (const line of announcements) {
		globalClient.emit(Events.ServerNotification, line);
		await globalClient.sendMessage(Channel.ChristmasChannel, { content: line }).catch(noOp);
	}

	return announcements;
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
	const isClimax = getEffectiveModifier(state, nowDate) === 'climax';

	if (isClimax) {
		const lastClimaxParty = state.lastClimaxPartyRoomAt ?? 0;
		if (now - lastClimaxParty >= CLIMAX_PARTY_ROOM_INTERVAL_MS) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				const freshLast = fresh.lastClimaxPartyRoomAt ?? 0;
				if (now - freshLast >= CLIMAX_PARTY_ROOM_INTERVAL_MS) {
					fresh.lastClimaxPartyRoomAt = now;
					fresh.pendingPartyRoomSpawns += 1;
					saveChristmasState(fresh);
				}
			});
		}
	}

	const refreshedState = getChristmasState();

	if (refreshedState.pendingPartyRoomSpawns > 0 && !isPartyRoomActiveInChannel(Channel.GeneralChannel)) {
		const launched = await launchChristmasPartyRoom({
			channelId: Channel.GeneralChannel,
			title: isClimax ? 'Christmas Climax Party Room' : 'Christmas Tree Overcharge Party Room',
			wavePrizes: rollChristmasPartyRoomWavePrizes(3, 6)
		}).catch(() => ({ ok: false as const, reason: 'Failed to launch Party Room.' }));

		if (launched.ok) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				fresh.pendingPartyRoomSpawns = Math.max(0, fresh.pendingPartyRoomSpawns - 1);
				saveChristmasState(fresh);
			});
			await globalClient
				.sendMessage(Channel.ChristmasChannel, {
					content: `A **Christmas Party Room** drop party just started in <#${Channel.GeneralChannel}>!`
				})
				.catch(noOp);
		}
	}

	await runChristmasDaySmokeyGuarantee({ force: false });

	const latest = getChristmasState();
	if (latest.pendingAntiSantaSpawns > 0 && !(await hasActiveKrampusEvent())) {
		const res = await spawnKrampusLobby({
			channelId: Channel.ChristmasChannel,
			summoner: null,
			ignoreOverlap: false,
			ignoreCooldown: true,
			bossType: 'antisanta'
		});
		if (res.ok) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				fresh.pendingAntiSantaSpawns = Math.max(0, fresh.pendingAntiSantaSpawns - 1);
				saveChristmasState(fresh);
			});
			return;
		}
	}

	if (!latest.nextScheduledBossAt) {
		await withChristmasLock(async () => {
			const fresh = getChristmasState();
			if (!fresh.nextScheduledBossAt) {
				fresh.nextScheduledBossAt = now + Time.Minute * 15;
				saveChristmasState(fresh);
			}
		});
		return;
	}

	if (now >= latest.nextScheduledBossAt && !(await hasActiveKrampusEvent())) {
		const spawnAntiSantaThisTurn =
			isClimax && isAntiSantaUnlocked(latest, nowDate) && latest.climaxToggleNextAntiSanta;
		const res = await spawnKrampusLobby({
			channelId: Channel.ChristmasChannel,
			summoner: null,
			forceEnraged: isClimax && !spawnAntiSantaThisTurn ? true : null,
			ignoreOverlap: false,
			ignoreCooldown: isClimax,
			bossType: spawnAntiSantaThisTurn ? 'antisanta' : 'krampus'
		});
		if (res.ok && isClimax) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				fresh.climaxToggleNextAntiSanta = !spawnAntiSantaThisTurn;
				if (spawnAntiSantaThisTurn) {
					fresh.nextScheduledBossAt = now + CLIMAX_SPAWN_INTERVAL_MS;
				}
				saveChristmasState(fresh);
			});
		} else if (!res.ok) {
			await withChristmasLock(async () => {
				const fresh = getChristmasState();
				fresh.nextScheduledBossAt = now + Math.min(tierInfo.spawnIntervalMs, Time.Minute * 30);
				saveChristmasState(fresh);
			});
		}
	}
}
