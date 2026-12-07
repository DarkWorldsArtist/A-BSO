import { BSOItem } from '@/lib/bso/BSOItem.js';
import type { NewBossOptions } from '@/lib/bso/bsoTypes.js';
import { addDoubleTime } from '@/lib/bso/doubleLoot.js';
import { dyedItems } from '@/lib/bso/dyedItems.js';
import {
	CHRISTMAS_2026_ENABLED,
	type ChristmasPhase,
	DAILY_KRAMPUS_SCORED_KILL_CAP,
	DAILY_KRAMPUS_TICKET_CAP,
	FESTIVE_EATABLES,
	getChristmasESTTime,
	KRAMPUS_BOSS_ID,
	KRAMPUS_CL_UNIQUES,
	KRAMPUS_FIGHT_DURATION_MS,
	KRAMPUS_HEALING_NEEDED,
	KRAMPUS_JOIN_WINDOW_MS,
	KRAMPUS_MAX_PARTY_SIZE,
	KRAMPUS_OVERLAP_GUARD_MS,
	KRAMPUS_SLEIGHER_FULL_SET_HEALING,
	KRAMPUS_SUBZERO_DOUBLE_MILESTONE,
	KRAMPUS_TIERS,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	ORNAMENT_LIST,
	SLEIGHER_ARMOUR_IDS
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE, getKrampusEpithet } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	getChristmasState,
	getEffectivePhase,
	getOrCreateUserState,
	isModifierActive,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import {
	krampusFeastTable,
	krampusOrnamentTable,
	krampusPhase1UniqueTable,
	krampusPhase2UniqueTable
} from '@/lib/bso/events/christmas2026/tables.js';

import { ButtonBuilder, ButtonStyle, dateFm, roleMention, userMention } from '@oldschoolgg/discord';
import { Events, formatDuration, miniID, noOp, Time } from '@oldschoolgg/toolkit';
import { TimerManager } from '@sapphire/timer-manager';
import { percentChance, randInt, roll } from 'node-rng';
import { Bank, itemID } from 'oldschooljs';

import { Channel, globalConfig, Roles } from '@/lib/constants.js';
import addSubTaskToActivityTask from '@/lib/util/addSubTaskToActivityTask.js';

export interface KrampusActivityMeta {
	phase: ChristmasPhase;
	enraged: boolean;
	bossName: string;
	sabotageByUser: Record<string, { thermite: boolean; nutcracker: boolean }>;
}

interface ActiveKrampusLobby {
	lobbyId: string;
	channelId: string;
	messageId: string;
	phase: ChristmasPhase;
	enraged: boolean;
	bossName: string;
	bossTitle: string;
	summonerId: string | null;
	joinedUserIds: string[];
	departTimestamp: number;
	started: boolean;
	cancelled: boolean;
	timer: NodeJS.Timeout | null;
}

const activeKrampusLobbies = new Map<string, ActiveKrampusLobby>();

const christmasDyedWeaponIds: number[] = dyedItems
	.flatMap(d => d.dyedVersions)
	.filter(v => v.dye.name === 'Christmas dye')
	.map(v => v.item.id);

export function hasEquippedAnywhere(user: MUser, itemId: number): boolean {
	return Object.values(user.gear).some(g => g.hasEquipped(itemId));
}

export interface KrampusGearBonuses {
	sleigherCount: number;
	hasFullSleigher: boolean;
	hasChristmasScythe: boolean;
	hasBellOfGoodCheer: boolean;
	hasChristmasDyedWeapon: boolean;
	uniqueLuckBonusPct: number;
	extraBaubles: number;
	healingRequired: number;
}

export function calculateKrampusGearBonuses(user: MUser): KrampusGearBonuses {
	let sleigherCount = 0;
	for (const id of SLEIGHER_ARMOUR_IDS) {
		if (hasEquippedAnywhere(user, id)) sleigherCount++;
	}
	const hasFullSleigher = sleigherCount === SLEIGHER_ARMOUR_IDS.length;
	const hasChristmasScythe = hasEquippedAnywhere(user, BSOItem.CHRISTMAS_SCYTHE);
	const hasBellOfGoodCheer = hasEquippedAnywhere(user, BSOItem.BELL_OF_GOOD_CHEER);
	const hasChristmasDyedWeapon = christmasDyedWeaponIds.some(id => hasEquippedAnywhere(user, id));

	let uniqueLuckBonusPct = sleigherCount * 4;
	let extraBaubles = sleigherCount;
	if (hasChristmasScythe) {
		uniqueLuckBonusPct += 10;
		extraBaubles += 2;
	}
	if (hasChristmasDyedWeapon) {
		uniqueLuckBonusPct += 10;
	}

	const healingRequired = hasFullSleigher ? KRAMPUS_SLEIGHER_FULL_SET_HEALING : KRAMPUS_HEALING_NEEDED;

	return {
		sleigherCount,
		hasFullSleigher,
		hasChristmasScythe,
		hasBellOfGoodCheer,
		hasChristmasDyedWeapon,
		uniqueLuckBonusPct,
		extraBaubles,
		healingRequired
	};
}

export function selectFeastFoodToConsume(bank: Bank, healingNeeded: number): Bank | null {
	const toConsume = new Bank();
	let healed = 0;
	for (const food of FESTIVE_EATABLES) {
		if (healed >= healingNeeded) break;
		const owned = bank.amount(food.id);
		if (owned <= 0) continue;
		const neededQty = Math.min(owned, Math.ceil((healingNeeded - healed) / food.healAmount));
		if (neededQty > 0) {
			toConsume.add(food.id, neededQty);
			healed += neededQty * food.healAmount;
		}
	}
	return healed >= healingNeeded ? toConsume : null;
}

export function getTotalFeastHealing(bank: Bank): number {
	let total = 0;
	for (const food of FESTIVE_EATABLES) {
		total += bank.amount(food.id) * food.healAmount;
	}
	return total;
}

function buildLobbyButtons(lobby: ActiveKrampusLobby): ButtonBuilder[] {
	const buttons: ButtonBuilder[] = [
		new ButtonBuilder()
			.setCustomId(`XMAS_BOSS_JOIN_${lobby.lobbyId}`)
			.setLabel('Join')
			.setStyle(ButtonStyle.Primary),
		new ButtonBuilder()
			.setCustomId(`XMAS_BOSS_LEAVE_${lobby.lobbyId}`)
			.setLabel('Leave')
			.setStyle(ButtonStyle.Secondary)
	];
	if (lobby.summonerId) {
		buttons.push(
			new ButtonBuilder()
				.setCustomId(`XMAS_BOSS_START_${lobby.lobbyId}`)
				.setLabel('Start Early')
				.setStyle(ButtonStyle.Success),
			new ButtonBuilder()
				.setCustomId(`XMAS_BOSS_CANCEL_${lobby.lobbyId}`)
				.setLabel('Cancel')
				.setStyle(ButtonStyle.Danger)
		);
	}
	return buttons;
}

async function buildLobbyMessageContent(lobby: ActiveKrampusLobby, includePing: boolean): Promise<string> {
	const pingPrefix =
		includePing && globalConfig.isProduction && Roles.BSOChristmasBoss
			? `${roleMention(Roles.BSOChristmasBoss)} `
			: '';
	const summonerTag = lobby.summonerId ? userMention(lobby.summonerId) : undefined;
	const intro = CHRISTMAS_DIALOGUE.krampusSpawnIntro(lobby.phase, lobby.bossTitle, lobby.enraged, summonerTag);

	const joinedDisplay =
		lobby.joinedUserIds.length > 0
			? (await Promise.all(lobby.joinedUserIds.slice(0, 40).map(id => Cache.getBadgedUsername(id)))).join(', ') +
				(lobby.joinedUserIds.length > 40 ? ` (+${lobby.joinedUserIds.length - 40} more)` : '')
			: 'Nobody yet';

	return [
		`${pingPrefix}${intro}`,
		`Requirements: Idle minion and **${KRAMPUS_HEALING_NEEDED} HP** of Festive Feast food (${KRAMPUS_SLEIGHER_FULL_SET_HEALING} HP with full Sleigher armour).`,
		`**Users Joined (${lobby.joinedUserIds.length}/${KRAMPUS_MAX_PARTY_SIZE}):** ${joinedDisplay}`,
		`Departing ${dateFm(lobby.departTimestamp)}.`
	].join('\n');
}

export async function hasActiveKrampusEvent(): Promise<boolean> {
	if (activeKrampusLobbies.size > 0) return true;
	const running = await prisma.activity.count({
		where: {
			completed: false,
			type: 'BossEvent'
		}
	});
	return running > 0;
}

export async function spawnKrampusLobby({
	channelId = Channel.ChristmasChannel,
	summoner = null,
	forceEnraged = null,
	ignoreOverlap = false
}: {
	channelId?: string;
	summoner?: MUser | null;
	forceEnraged?: boolean | null;
	ignoreOverlap?: boolean;
}): Promise<{ ok: true; lobbyId: string } | { ok: false; reason: string }> {
	if (!CHRISTMAS_2026_ENABLED) {
		return { ok: false, reason: CHRISTMAS_DIALOGUE.eventInactive };
	}

	if (!ignoreOverlap && (await hasActiveKrampusEvent())) {
		return { ok: false, reason: 'A Krampus mass is already active or in progress.' };
	}

	const state = getChristmasState();
	const now = Date.now();
	if (!ignoreOverlap && state.lastBossSpawnAt && now - state.lastBossSpawnAt < KRAMPUS_OVERLAP_GUARD_MS) {
		const remaining = KRAMPUS_OVERLAP_GUARD_MS - (now - state.lastBossSpawnAt);
		return {
			ok: false,
			reason: `Krampus was recently spawned. Wait ${formatDuration(remaining)} before summoning again.`
		};
	}

	const phase = getEffectivePhase(state);
	const tierInfo = KRAMPUS_TIERS[phase];

	let enragedChance = tierInfo.enragedChance;
	if (phase >= 3) {
		if (state.treeUnlockedTiers.includes(4)) enragedChance += 10;
		if (isModifierActive(state, 'sat')) enragedChance += 25;
	}
	const enraged = forceEnraged !== null ? forceEnraged : enragedChance > 0 && percentChance(enragedChance);

	const lobbyId = miniID(8);
	const bossName = tierInfo.name;
	const bossTitle = `${bossName} the ${getKrampusEpithet()}`;
	const departTimestamp = now + KRAMPUS_JOIN_WINDOW_MS;

	const lobby: ActiveKrampusLobby = {
		lobbyId,
		channelId,
		messageId: '',
		phase,
		enraged,
		bossName,
		bossTitle,
		summonerId: summoner ? summoner.id : null,
		joinedUserIds: summoner ? [summoner.id] : [],
		departTimestamp,
		started: false,
		cancelled: false,
		timer: null
	};

	const content = await buildLobbyMessageContent(lobby, true);
	const allowedRoles = globalConfig.isProduction && Roles.BSOChristmasBoss ? [Roles.BSOChristmasBoss] : [];

	const sentMsg = await globalClient.sendMessage(channelId, {
		content,
		components: buildLobbyButtons(lobby),
		allowedMentions: {
			roles: allowedRoles,
			users: summoner ? [summoner.id] : []
		}
	});

	if (!sentMsg) {
		return { ok: false, reason: 'Failed to post Krampus spawn message.' };
	}

	lobby.messageId = sentMsg.id;
	activeKrampusLobbies.set(lobbyId, lobby);

	await withChristmasLock(async () => {
		const fresh = getChristmasState();
		fresh.lastBossSpawnAt = now;
		if (!summoner) {
			fresh.nextScheduledBossAt = now + tierInfo.spawnIntervalMs;
		}
		saveChristmasState(fresh);
	});

	lobby.timer = TimerManager.setTimeout(() => {
		void launchKrampusLobby(lobbyId);
	}, KRAMPUS_JOIN_WINDOW_MS);

	return { ok: true, lobbyId };
}

async function updateLobbyMessage(lobby: ActiveKrampusLobby): Promise<void> {
	if (lobby.started || lobby.cancelled) return;
	const content = await buildLobbyMessageContent(lobby, true);
	await globalClient
		.editMessage(lobby.channelId, lobby.messageId, {
			content,
			components: buildLobbyButtons(lobby)
		})
		.catch(noOp);
}

export async function handleKrampusButton(
	user: MUser,
	customId: string,
	_interaction: OSInteraction
): Promise<CommandResponse> {
	const parts = customId.split('_');
	const action = parts[2];
	const lobbyId = parts[3];
	const lobby = lobbyId ? activeKrampusLobbies.get(lobbyId) : undefined;
	if (!lobby || lobby.started || lobby.cancelled) {
		return { content: 'This Krampus mass is no longer open.', ephemeral: true };
	}

	if (action === 'JOIN') {
		if (!user.hasMinion) {
			return { content: 'You need a minion to join the Krampus mass.', ephemeral: true };
		}
		if (await user.minionIsBusy()) {
			return { content: 'Your minion is currently busy on another trip.', ephemeral: true };
		}
		if (lobby.joinedUserIds.includes(user.id)) {
			return { content: 'You are already in this Krampus mass.', ephemeral: true };
		}
		if (lobby.joinedUserIds.length >= KRAMPUS_MAX_PARTY_SIZE) {
			return { content: 'This Krampus mass is full.', ephemeral: true };
		}
		const bonuses = calculateKrampusGearBonuses(user);
		const food = selectFeastFoodToConsume(user.bank, bonuses.healingRequired);
		if (!food) {
			return {
				content: `You need at least **${bonuses.healingRequired} HP** worth of Festive Feast food (Eggnog, Gingerbread, Festive mulled wine, Christmas pudding, or Christmas dinner) in your bank to join.`,
				ephemeral: true
			};
		}
		lobby.joinedUserIds.push(user.id);
		if (lobby.joinedUserIds.length >= KRAMPUS_MAX_PARTY_SIZE) {
			void launchKrampusLobby(lobby.lobbyId);
		} else {
			void updateLobbyMessage(lobby);
		}
		return { content: `You joined the mass against **${lobby.bossName}**.`, ephemeral: true };
	}

	if (action === 'LEAVE') {
		if (lobby.summonerId && user.id === lobby.summonerId) {
			return { content: 'As the summoner, use Cancel if you want to cancel this mass.', ephemeral: true };
		}
		const idx = lobby.joinedUserIds.indexOf(user.id);
		if (idx === -1) {
			return { content: 'You are not in this Krampus mass.', ephemeral: true };
		}
		lobby.joinedUserIds.splice(idx, 1);
		void updateLobbyMessage(lobby);
		return { content: `You left the mass against **${lobby.bossName}**.`, ephemeral: true };
	}

	if (action === 'START') {
		if (user.id !== lobby.summonerId && !user.isAdmin) {
			return { content: 'Only the summoner or an admin can start the mass early.', ephemeral: true };
		}
		void launchKrampusLobby(lobby.lobbyId);
		return { content: 'Starting the Krampus mass now.', ephemeral: true };
	}

	if (action === 'CANCEL') {
		if (user.id !== lobby.summonerId && !user.isAdmin) {
			return { content: 'Only the summoner or an admin can cancel this mass.', ephemeral: true };
		}
		lobby.cancelled = true;
		if (lobby.timer) TimerManager.clearTimeout(lobby.timer);
		activeKrampusLobbies.delete(lobby.lobbyId);
		if (lobby.summonerId) {
			const summoner = await mUserFetch(lobby.summonerId);
			await summoner.addItemsToBank({
				items: new Bank().add(BSOItem.CRACKED_SLEIGH_BELL, 1),
				collectionLog: false
			});
			await withChristmasLock(async () => {
				const st = getChristmasState();
				const uSt = getOrCreateUserState(st, lobby.summonerId!);
				uSt.krampusSummons = Math.max(0, uSt.krampusSummons - 1);
				saveChristmasState(st);
			});
		}
		await globalClient
			.editMessage(lobby.channelId, lobby.messageId, {
				content: `The summoned mass against **${lobby.bossName}** was cancelled. The Cracked sleigh bell was refunded.`,
				components: []
			})
			.catch(noOp);
		return { content: 'Krampus mass cancelled and Cracked sleigh bell refunded.', ephemeral: true };
	}

	return { content: 'Unknown Krampus button.', ephemeral: true };
}

export async function launchKrampusLobby(lobbyId: string): Promise<void> {
	const lobby = activeKrampusLobbies.get(lobbyId);
	if (!lobby || lobby.started || lobby.cancelled) return;
	lobby.started = true;
	if (lobby.timer) {
		TimerManager.clearTimeout(lobby.timer);
		lobby.timer = null;
	}
	activeKrampusLobbies.delete(lobbyId);

	const validUserIds: string[] = [];
	const sabotageByUser: Record<string, { thermite: boolean; nutcracker: boolean }> = {};
	const bossUsers: NewBossOptions['bossUsers'] = [];
	const skippedNames: string[] = [];

	for (const uid of lobby.joinedUserIds) {
		try {
			const user = await mUserFetch(uid);
			if (!user.hasMinion || (await user.minionIsBusy())) {
				skippedNames.push(user.badgedUsername);
				continue;
			}
			const bonuses = calculateKrampusGearBonuses(user);
			const foodToRemove = selectFeastFoodToConsume(user.bank, bonuses.healingRequired);
			if (!foodToRemove) {
				skippedNames.push(user.badgedUsername);
				continue;
			}

			const itemsToRemove = foodToRemove.clone();
			let usedThermite = false;
			let usedNutcracker = false;
			if (lobby.phase >= 2) {
				if (user.bank.amount(BSOItem.THERMITE_SNOWBALL) >= 1) {
					itemsToRemove.add(BSOItem.THERMITE_SNOWBALL, 1);
					usedThermite = true;
				}
				if (user.bank.amount(BSOItem.OVERCLOCKED_NUTCRACKER) >= 1) {
					itemsToRemove.add(BSOItem.OVERCLOCKED_NUTCRACKER, 1);
					usedNutcracker = true;
				}
			}

			await user.removeItemsFromBank(itemsToRemove);
			validUserIds.push(uid);
			sabotageByUser[uid] = { thermite: usedThermite, nutcracker: usedNutcracker };
			bossUsers.push({
				user: uid,
				itemsToRemove: itemsToRemove.toJSON(),
				deathChance: 0,
				food: new Bank().toJSON(),
				boosts: []
			} as unknown as NewBossOptions['bossUsers'][number]);
		} catch (err) {
			Logging.logError(err as Error);
		}
	}

	if (validUserIds.length === 0) {
		await globalClient
			.editMessage(lobby.channelId, lobby.messageId, {
				content: CHRISTMAS_DIALOGUE.krampusNoValidJoiners(lobby.bossName),
				components: []
			})
			.catch(noOp);
		return;
	}

	const duration = KRAMPUS_FIGHT_DURATION_MS;
	const leaderId = validUserIds[0];

	try {
		const taskData: Omit<NewBossOptions, 'finishDate' | 'id'> = {
			type: 'BossEvent',
			userID: leaderId,
			channelId: lobby.channelId,
			duration,
			users: validUserIds,
			quantity: 1,
			bossID: KRAMPUS_BOSS_ID,
			bossUsers,
			christmasKrampus: {
				phase: lobby.phase,
				enraged: lobby.enraged,
				bossName: lobby.bossName,
				sabotageByUser
			}
		};
		await addSubTaskToActivityTask(taskData);
	} catch (err) {
		Logging.logError(err as Error);
		await globalClient
			.editMessage(lobby.channelId, lobby.messageId, {
				content: `Failed to start the mass against **${lobby.bossName}**.`,
				components: []
			})
			.catch(noOp);
		return;
	}

	const skippedNote =
		skippedNames.length > 0 ? `\nSkipped (busy or missing Festive Feast food): ${skippedNames.join(', ')}.` : '';

	await globalClient
		.editMessage(lobby.channelId, lobby.messageId, {
			content: `${CHRISTMAS_DIALOGUE.krampusDepart(lobby.bossName, validUserIds.length, formatDuration(duration))}${skippedNote}`,
			components: []
		})
		.catch(noOp);
}

function countKrampusCLUniques(user: MUser): number {
	let count = 0;
	for (const id of KRAMPUS_CL_UNIQUES) {
		if (user.cl.has(id)) count++;
	}
	return count;
}

export async function handleKrampusBossFinish(data: NewBossOptions): Promise<void> {
	const meta: KrampusActivityMeta = data.christmasKrampus ?? {
		phase: getEffectivePhase(getChristmasState()),
		enraged: false,
		bossName: 'Chilled Krampus',
		sabotageByUser: {}
	};

	const tierInfo = KRAMPUS_TIERS[meta.phase];
	const estToday = getChristmasESTTime().dateKey;
	const now = Date.now();

	const summaryLines: string[] = [];
	const uniqueHighlights: string[] = [];
	const chaseAnnouncements: string[] = [];
	let triggerSubzeroDouble: { kills: number; isLoot: boolean } | null = null;
	const highlightItemIds = new Set<number>([
		...KRAMPUS_CL_UNIQUES,
		BSOItem.AURORA_SANTA_HAT,
		BSOItem.CADUCEUS,
		itemID('Smokey'),
		itemID('Christmas dye'),
		...ORNAMENT_LIST.map(o => o.itemId)
	]);

	await withChristmasLock(async () => {
		const state = getChristmasState();
		const isSatRampage = isModifierActive(state, 'sat');
		const uniqueTable = meta.phase >= 2 ? krampusPhase2UniqueTable : krampusPhase1UniqueTable;

		for (const uid of data.users) {
			const user = await mUserFetch(uid);
			const uState = getOrCreateUserState(state, uid);
			const gear = calculateKrampusGearBonuses(user);
			const sabotage = meta.sabotageByUser[uid] ?? { thermite: false, nutcracker: false };
			const hasKrampusBane = uState.activeOrnament === 'krampus_bane';

			const loot = new Bank();

			const baseMisfit = tierInfo.guaranteedMisfitPresents * (meta.enraged ? 2 : 1);
			loot.add(BSOItem.MISFIT_PRESENT, baseMisfit);
			if (gear.hasFullSleigher && percentChance(15)) {
				loot.add(BSOItem.MISFIT_PRESENT, 1);
			}

			const baseBaubles = randInt(4, 8) + gear.extraBaubles + (sabotage.nutcracker ? 3 : 0);
			loot.add(BSOItem.TREE_BAUBLE, baseBaubles);

			const feastRolls = randInt(1, 3) + (gear.hasChristmasScythe ? 1 : 0);
			loot.add(krampusFeastTable.roll(feastRolls));

			const bonusLootRolls =
				(sabotage.thermite ? 1 : 0) + (sabotage.nutcracker ? 1 : 0) + (hasKrampusBane ? 1 : 0);
			for (let i = 0; i < bonusLootRolls; i++) {
				loot.add(BSOItem.TREE_BAUBLE, randInt(2, 4));
				if (percentChance(35)) {
					loot.add(BSOItem.MISFIT_PRESENT, 1);
				} else {
					loot.add(krampusFeastTable.roll(1));
				}
			}

			const uniqueAttempts = meta.enraged ? 2 : 1;
			const adjustedUniqueDenom = Math.max(
				2,
				Math.round(tierInfo.uniqueRate / (1 + gear.uniqueLuckBonusPct / 100))
			);
			const clCountBefore = countKrampusCLUniques(user);

			for (let a = 0; a < uniqueAttempts; a++) {
				if (roll(adjustedUniqueDenom)) {
					loot.add(uniqueTable.roll(1));
				} else if ((gear.hasBellOfGoodCheer || hasKrampusBane) && clCountBefore <= 2 && roll(5)) {
					loot.add(uniqueTable.roll(1));
				}
			}

			if (meta.phase >= 2 && roll(80)) {
				loot.add('Christmas dye', 1);
			}

			if (meta.phase >= 3 && roll(15)) {
				loot.add(krampusOrnamentTable.roll(1));
			}

			if (roll(20)) {
				loot.add(BSOItem.WRAPPED_PARCEL, 1);
			}

			const chaseFactor = 1 + gear.uniqueLuckBonusPct / 100;
			const caduceusDenom = Math.max(25, Math.round(tierInfo.caduceusRate / chaseFactor));
			const auroraDenom = Math.max(15, Math.round(tierInfo.auroraHatRate / chaseFactor));
			const smokeyDenom = Math.max(100, Math.round(tierInfo.smokeyRate / chaseFactor));

			if (roll(caduceusDenom)) {
				loot.add(BSOItem.CADUCEUS, 1);
				chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.caduceus(user.usernameOrMention));
			}
			if (roll(auroraDenom)) {
				loot.add(BSOItem.AURORA_SANTA_HAT, 1);
				chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.auroraSantaHat(user.usernameOrMention));
			}
			if (roll(smokeyDenom)) {
				loot.add('Smokey', 1);
				chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.smokey(user.usernameOrMention));
			}
			if (loot.has(BSOItem.CHRISTMAS_SCYTHE)) {
				chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.christmasScythe(user.usernameOrMention));
			}

			const ticketsToday = uState.dailyKrampusTickets[estToday] ?? 0;
			const rawTickets = (meta.enraged ? 2 : 1) * (isSatRampage ? 2 : 1);
			const awardedTickets = Math.max(0, Math.min(rawTickets, DAILY_KRAMPUS_TICKET_CAP - ticketsToday));
			if (awardedTickets > 0) {
				loot.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, awardedTickets);
				uState.dailyKrampusTickets[estToday] = ticketsToday + awardedTickets;
			}

			uState.krampusKills += 1;
			if (meta.enraged) uState.krampusEnragedKills += 1;
			uState.krampusCatchupCredits += 1;

			const scoredToday = uState.dailyKrampusScoredKills[estToday] ?? 0;
			if (scoredToday < DAILY_KRAMPUS_SCORED_KILL_CAP) {
				uState.dailyKrampusScoredKills[estToday] = scoredToday + 1;
				uState.krampusScoredKills += 1;
				if (meta.enraged) uState.krampusScoredEnragedKills += 1;
				if (uState.krampusScoredKills <= LEADERBOARD_CAPS.krampusBaseKills) {
					uState.krampusBasePointsEarned += meta.enraged
						? LEADERBOARD_POINTS.krampusEnragedBaseKill
						: LEADERBOARD_POINTS.krampusBaseKill;
				} else {
					uState.krampusOvercapPointsEarned += meta.enraged
						? LEADERBOARD_POINTS.krampusEnragedOvercapKill
						: LEADERBOARD_POINTS.krampusOvercapKill;
				}
				uState.lastScoreUpdateAt = now;
			}

			await user.addItemsToBank({ items: loot, collectionLog: true });

			const uniqueLoot = new Bank();
			const regularLoot = new Bank();
			for (const [item, qty] of loot.items()) {
				if (highlightItemIds.has(item.id)) {
					uniqueLoot.add(item.id, qty);
				} else {
					regularLoot.add(item.id, qty);
				}
			}

			if (uniqueLoot.length > 0) {
				uniqueHighlights.push(`- ${userMention(uid)} received **${uniqueLoot}**!`);
				summaryLines.push(
					regularLoot.length > 0
						? `- ${userMention(uid)}: **${uniqueLoot}**, ${regularLoot}`
						: `- ${userMention(uid)}: **${uniqueLoot}**`
				);
			} else {
				summaryLines.push(`- ${userMention(uid)}: ${loot}`);
			}
		}

		state.totalServerKrampusKills += 1;
		if (meta.phase === 4) {
			state.phase4KillMilestoneCounter += 1;
			if (state.phase4KillMilestoneCounter % KRAMPUS_SUBZERO_DOUBLE_MILESTONE === 0) {
				const isLoot = (state.phase4KillMilestoneCounter / KRAMPUS_SUBZERO_DOUBLE_MILESTONE) % 2 === 1;
				triggerSubzeroDouble = {
					kills: state.phase4KillMilestoneCounter,
					isLoot
				};
			}
		}

		saveChristmasState(state);
	});

	const header = CHRISTMAS_DIALOGUE.krampusDefeatedHeader(meta.bossName, data.users.length, meta.enraged);
	const allLines: string[] = [header, ...summaryLines];
	if (uniqueHighlights.length > 0) {
		allLines.push('', '**Unique Drops:**', ...uniqueHighlights);
	}
	if (chaseAnnouncements.length > 0) {
		allLines.push('', ...chaseAnnouncements);
	}

	const MAX_MESSAGE_LENGTH = 1980;
	const chunks: string[] = [];
	let currentChunk = '';
	for (const rawLine of allLines) {
		const line = rawLine.length > MAX_MESSAGE_LENGTH ? `${rawLine.slice(0, MAX_MESSAGE_LENGTH - 3)}...` : rawLine;
		if (!currentChunk) {
			currentChunk = line;
		} else if (currentChunk.length + 1 + line.length <= MAX_MESSAGE_LENGTH) {
			currentChunk += `\n${line}`;
		} else {
			chunks.push(currentChunk);
			currentChunk = line;
		}
	}
	if (currentChunk) {
		chunks.push(currentChunk);
	}

	const allowedUserSet = new Set(data.users);
	for (const chunk of chunks) {
		const mentionedUsers = new Set<string>();
		for (const match of chunk.matchAll(/<@(\d+)>/g)) {
			const id = match[1];
			if (allowedUserSet.has(id)) {
				mentionedUsers.add(id);
			}
		}
		await globalClient
			.sendMessage(data.channelId, {
				content: chunk,
				allowedMentions: { users: Array.from(mentionedUsers).slice(0, 100) }
			})
			.catch(noOp);
	}

	for (const line of chaseAnnouncements) {
		globalClient.emit(Events.ServerNotification, line);
	}

	if (triggerSubzeroDouble !== null) {
		const milestone = triggerSubzeroDouble as { kills: number; isLoot: boolean };
		const bonusLabel = milestone.isLoot ? 'Double Loot' : 'Double XP';
		await addDoubleTime({
			amount: Time.Hour,
			reason: `Subzero Krampus ${milestone.kills} server kills milestone`,
			loot: milestone.isLoot,
			xp: !milestone.isLoot
		}).catch(err => Logging.logError(err as Error));
		await globalClient
			.sendMessage(Channel.ChristmasChannel, {
				content: CHRISTMAS_DIALOGUE.krampusSubzeroMilestone(milestone.kills, bonusLabel)
			})
			.catch(noOp);
	}
}
