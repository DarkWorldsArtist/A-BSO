import { BSOItem } from '@/lib/bso/BSOItem.js';
import type { NewBossOptions } from '@/lib/bso/bsoTypes.js';
import { addDoubleTime } from '@/lib/bso/doubleLoot.js';
import { dyedItems } from '@/lib/bso/dyedItems.js';
import {
	ANTI_SANTA_BOSS_ID,
	ANTI_SANTA_COOLDOWN_MS,
	ANTI_SANTA_HEALING_NEEDED,
	ANTI_SANTA_OVERCHARGED_HEALING,
	ANTI_SANTA_SLEIGHER_HEALING,
	CHIME_MAX_STARLIGHT_STACKS,
	CHIME_STACK_BONUS_PCT,
	CHRISTMAS_2026_ENABLED,
	type ChristmasBossType,
	type ChristmasPhase,
	CLIMAX_SPAWN_INTERVAL_MS,
	DAILY_KRAMPUS_CORE_CAP,
	DAILY_KRAMPUS_SCORED_KILL_CAP,
	DAILY_KRAMPUS_TICKET_CAP,
	FESTIVE_EATABLES,
	FROZEN_ECHO_EXPIRY_MS,
	FROZEN_ECHO_MAX_STORED,
	getChristmasESTTime,
	KRAMPUS_BOSS_ID,
	KRAMPUS_CL_UNIQUES,
	KRAMPUS_FIGHT_DURATION_MS,
	KRAMPUS_HEALING_NEEDED,
	KRAMPUS_JOIN_WINDOW_MS,
	KRAMPUS_MAX_PARTY_SIZE,
	KRAMPUS_OVERCHARGED_HEALING,
	KRAMPUS_OVERLAP_GUARD_MS,
	KRAMPUS_SLEIGHER_FULL_SET_HEALING,
	KRAMPUS_SUBZERO_DOUBLE_MILESTONE,
	KRAMPUS_TIERS,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	ORNAMENT_LIST,
	SLEIGHER_SLOT_PAIRS
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE, getKrampusEpithet } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	type ChristmasEventState,
	type FrozenEchoEntry,
	getActiveOrnamentsForUser,
	getChristmasState,
	getEffectiveModifier,
	getEffectivePhase,
	getOrCreateUserState,
	hasOrnamentEffect,
	isModifierActive,
	type PersistedKrampusLobby,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import {
	getSmokeyClAdjustedRate,
	krampusFeastTable,
	krampusOrnamentTable,
	rollSmokeyWithShinyVariant
} from '@/lib/bso/events/christmas2026/tables.js';

import { ButtonBuilder, ButtonStyle, dateFm, roleMention, userMention } from '@oldschoolgg/discord';
import { Events, formatDuration, miniID, noOp, Time } from '@oldschoolgg/toolkit';
import { TimerManager } from '@sapphire/timer-manager';
import { percentChance, randArrItem, randInt, roll } from 'node-rng';
import { Bank, itemID } from 'oldschooljs';

import chatHeadImage from '@/lib/canvas/chatHeadImage.js';
import { Channel, globalConfig, Roles } from '@/lib/constants.js';
import addSubTaskToActivityTask from '@/lib/util/addSubTaskToActivityTask.js';

export interface KrampusActivityMeta {
	bossType?: ChristmasBossType;
	phase: ChristmasPhase;
	enraged: boolean;
	bossName: string;
	sabotageByUser: Record<string, { thermite: boolean; nutcracker: boolean; birdseed?: boolean }>;
	isEcho?: boolean;
	sabotageCleared?: boolean;
	sabotageTier?: 0 | 1 | 2;
}

interface ActiveKrampusLobby {
	lobbyId: string;
	bossType: ChristmasBossType;
	channelId: string;
	messageId: string;
	phase: ChristmasPhase;
	enraged: boolean;
	bossName: string;
	bossTitle: string;
	summonerId: string | null;
	joinedUserIds: string[];
	everJoinedUserIds: string[];
	echoCapturedUserIds: string[];
	departTimestamp: number;
	started: boolean;
	cancelled: boolean;
	timer: NodeJS.Timeout | null;
}

const activeKrampusLobbies = new Map<string, ActiveKrampusLobby>();
const launchingKrampusLobbies = new Set<string>();
let krampusSpawnMutex: Promise<void> = Promise.resolve();

async function withKrampusSpawnLock<T>(fn: () => Promise<T>): Promise<T> {
	const prev = krampusSpawnMutex;
	let release: () => void;
	krampusSpawnMutex = new Promise<void>(resolve => {
		release = resolve;
	});
	await prev;
	try {
		return await fn();
	} finally {
		release!();
	}
}

function serializeActiveLobby(lobby: ActiveKrampusLobby): PersistedKrampusLobby {
	return {
		lobbyId: lobby.lobbyId,
		bossType: lobby.bossType,
		channelId: lobby.channelId,
		messageId: lobby.messageId,
		phase: lobby.phase,
		enraged: lobby.enraged,
		bossName: lobby.bossName,
		bossTitle: lobby.bossTitle,
		summonerId: lobby.summonerId,
		joinedUserIds: [...lobby.joinedUserIds],
		everJoinedUserIds: [...lobby.everJoinedUserIds],
		echoCapturedUserIds: [...lobby.echoCapturedUserIds],
		departTimestamp: lobby.departTimestamp
	};
}

function writeActiveLobbiesToState(state: ChristmasEventState): void {
	state.activeLobbies = Array.from(activeKrampusLobbies.values())
		.filter(l => !l.started && !l.cancelled)
		.map(serializeActiveLobby);
}

async function syncPersistedLobbies(): Promise<void> {
	await withChristmasLock(async () => {
		const fresh = getChristmasState();
		writeActiveLobbiesToState(fresh);
		saveChristmasState(fresh);
	});
}

const christmasDyedWeaponIds: number[] = dyedItems
	.flatMap(d => d.dyedVersions)
	.filter(v => v.dye.name === 'Christmas dye')
	.map(v => v.item.id);

export function hasEquippedAnywhere(user: MUser, itemId: number): boolean {
	return Object.values(user.gear).some(g => g.hasEquipped(itemId));
}

export function isUserInActiveChristmasLobby(userId: string): boolean {
	for (const lobby of activeKrampusLobbies.values()) {
		if (!lobby.started && !lobby.cancelled && lobby.joinedUserIds.includes(userId)) {
			return true;
		}
	}
	return false;
}

export interface KrampusGearBonuses {
	sleigherCount: number;
	overchargedSleigherCount: number;
	hasFullSleigher: boolean;
	hasFullOverchargedSleigher: boolean;
	hasChristmasScythe: boolean;
	hasOverchargedScythe: boolean;
	hasBellOfGoodCheer: boolean;
	hasChimeOfNorthStar: boolean;
	hasChristmasDyedWeapon: boolean;
	uniqueLuckBonusPct: number;
	extraBaubles: number;
	healingRequired: number;
}

export function calculateKrampusGearBonuses(user: MUser, bossType: ChristmasBossType = 'krampus'): KrampusGearBonuses {
	let sleigherCount = 0;
	let overchargedSleigherCount = 0;
	for (const pair of SLEIGHER_SLOT_PAIRS) {
		if (hasEquippedAnywhere(user, pair.overchargedId)) {
			overchargedSleigherCount++;
			sleigherCount++;
		} else if (hasEquippedAnywhere(user, pair.baseId)) {
			sleigherCount++;
		}
	}
	const hasFullSleigher = sleigherCount === SLEIGHER_SLOT_PAIRS.length;
	const hasFullOverchargedSleigher = overchargedSleigherCount === SLEIGHER_SLOT_PAIRS.length;
	const hasOverchargedScythe = hasEquippedAnywhere(user, BSOItem.OVERCHARGED_CHRISTMAS_SCYTHE);
	const hasChristmasScythe = hasOverchargedScythe || hasEquippedAnywhere(user, BSOItem.CHRISTMAS_SCYTHE);
	const hasChimeOfNorthStar = hasEquippedAnywhere(user, BSOItem.CHIME_OF_THE_NORTH_STAR);
	const hasBellOfGoodCheer = hasChimeOfNorthStar || hasEquippedAnywhere(user, BSOItem.BELL_OF_GOOD_CHEER);
	const hasChristmasDyedWeapon = christmasDyedWeaponIds.some(id => hasEquippedAnywhere(user, id));

	let uniqueLuckBonusPct = sleigherCount * 4 + overchargedSleigherCount * 2;
	let extraBaubles = sleigherCount + overchargedSleigherCount;
	if (hasChristmasScythe) {
		uniqueLuckBonusPct += 10 + (hasOverchargedScythe ? 2 : 0);
		extraBaubles += 2 + (hasOverchargedScythe ? 1 : 0);
	}
	if (hasChristmasDyedWeapon) {
		uniqueLuckBonusPct += 10;
	}

	const healingRequired =
		bossType === 'antisanta'
			? hasFullOverchargedSleigher
				? ANTI_SANTA_OVERCHARGED_HEALING
				: hasFullSleigher
					? ANTI_SANTA_SLEIGHER_HEALING
					: ANTI_SANTA_HEALING_NEEDED
			: hasFullOverchargedSleigher
				? KRAMPUS_OVERCHARGED_HEALING
				: hasFullSleigher
					? KRAMPUS_SLEIGHER_FULL_SET_HEALING
					: KRAMPUS_HEALING_NEEDED;

	return {
		sleigherCount,
		overchargedSleigherCount,
		hasFullSleigher,
		hasFullOverchargedSleigher,
		hasChristmasScythe,
		hasOverchargedScythe,
		hasBellOfGoodCheer,
		hasChimeOfNorthStar,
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

async function computeLobbySabotagePoints(userIds: string[]): Promise<number> {
	let total = 0;
	for (const uid of userIds) {
		const u = await mUserFetch(uid).catch(() => null);
		if (!u) continue;
		if (u.bank.amount(BSOItem.THERMITE_SNOWBALL) >= 1) total += 1;
		if (u.bank.amount(BSOItem.OVERCLOCKED_NUTCRACKER) >= 1) total += 1;
	}
	return total;
}

function getSabotageTargets(participantCount: number): { tier1: number; tier2: number } {
	return {
		tier1: Math.max(6, Math.ceil(participantCount * 0.8)),
		tier2: Math.max(12, Math.ceil(participantCount * 1.4))
	};
}

function renderSabotageBar(current: number, target: number, width = 12): string {
	const ratio = target <= 0 ? 1 : Math.min(1, current / target);
	const filled = Math.round(ratio * width);
	return `[${'#'.repeat(filled)}${'-'.repeat(width - filled)}] ${current}/${target}`;
}

function getBossPingPrefix(): string {
	return globalConfig.isProduction && Roles.BSOChristmasBoss ? `${roleMention(Roles.BSOChristmasBoss)} ` : '';
}

function getLobbyAllowedMentions(lobby: ActiveKrampusLobby): { roles: string[]; users: string[] } {
	return {
		roles: globalConfig.isProduction && Roles.BSOChristmasBoss ? [Roles.BSOChristmasBoss] : [],
		users: lobby.summonerId ? [lobby.summonerId] : []
	};
}

async function buildLobbyMessageContent(lobby: ActiveKrampusLobby, includePing: boolean): Promise<string> {
	const pingPrefix = includePing ? getBossPingPrefix() : '';
	const summonerTag = lobby.summonerId ? userMention(lobby.summonerId) : undefined;
	const intro =
		lobby.bossType === 'antisanta'
			? CHRISTMAS_DIALOGUE.antiSantaSpawnIntro(summonerTag)
			: CHRISTMAS_DIALOGUE.krampusSpawnIntro(lobby.phase, lobby.bossTitle, lobby.enraged, summonerTag);

	const joinedDisplay =
		lobby.joinedUserIds.length > 0
			? (await Promise.all(lobby.joinedUserIds.slice(0, 40).map(id => Cache.getBadgedUsername(id)))).join(', ') +
				(lobby.joinedUserIds.length > 40 ? ` (+${lobby.joinedUserIds.length - 40} more)` : '')
			: 'Nobody yet';

	const reqLine =
		lobby.bossType === 'antisanta'
			? `Requirements: Idle minion (busy minions capture a Frozen Echo!) and **${ANTI_SANTA_HEALING_NEEDED} HP** Festive Feast food (${ANTI_SANTA_SLEIGHER_HEALING} HP full Sleigher / ${ANTI_SANTA_OVERCHARGED_HEALING} HP Overcharged).`
			: `Requirements: Idle minion (busy minions capture a Frozen Echo!) and **${KRAMPUS_HEALING_NEEDED} HP** Festive Feast food (${KRAMPUS_SLEIGHER_FULL_SET_HEALING} HP full Sleigher / ${KRAMPUS_OVERCHARGED_HEALING} HP Overcharged).`;

	const lines = [`${pingPrefix}${intro}`, reqLine];

	if (lobby.bossType === 'antisanta') {
		const { tier1, tier2 } = getSabotageTargets(lobby.joinedUserIds.length);
		const pts = await computeLobbySabotagePoints(lobby.joinedUserIds);
		if (pts >= tier2) {
			lines.push(`**Sleigh Sabotage Meter (OVERLOADED!):** ${renderSabotageBar(pts, tier2)}`);
		} else if (pts >= tier1) {
			lines.push(`**Sleigh Sabotage Meter (Tier 1 Cleared → Overload):** ${renderSabotageBar(pts, tier2)}`);
		} else {
			lines.push(`**Sleigh Sabotage Meter:** ${renderSabotageBar(pts, tier1)} *(Overload at ${tier2})*`);
		}
	}

	lines.push(
		`**Users Joined (${lobby.joinedUserIds.length}/${KRAMPUS_MAX_PARTY_SIZE}):** ${joinedDisplay}`,
		`Departing ${dateFm(lobby.departTimestamp)}.`
	);

	return lines.join('\n');
}

export async function hasActiveKrampusEvent(): Promise<boolean> {
	if (activeKrampusLobbies.size > 0 || launchingKrampusLobbies.size > 0) return true;
	const running = await prisma.activity.findMany({
		where: {
			completed: false,
			type: 'BossEvent'
		},
		select: {
			data: true
		}
	});
	return running.some(row => {
		const data = row.data as { christmasKrampus?: KrampusActivityMeta } | null;
		return data?.christmasKrampus?.isEcho !== true;
	});
}

export async function spawnKrampusLobby({
	channelId = Channel.ChristmasChannel,
	summoner = null,
	forceEnraged = null,
	ignoreOverlap = false,
	ignoreCooldown = false,
	bossType = 'krampus'
}: {
	channelId?: string;
	summoner?: MUser | null;
	forceEnraged?: boolean | null;
	ignoreOverlap?: boolean;
	ignoreCooldown?: boolean;
	bossType?: ChristmasBossType;
}): Promise<{ ok: true; lobbyId: string } | { ok: false; reason: string; queued?: boolean }> {
	if (!CHRISTMAS_2026_ENABLED) {
		return { ok: false, reason: CHRISTMAS_DIALOGUE.eventInactive };
	}

	return withKrampusSpawnLock(async () => {
		if (!ignoreOverlap && (await hasActiveKrampusEvent())) {
			return {
				ok: false,
				reason: 'A Christmas boss mass is already active or in progress.',
				queued: bossType === 'antisanta'
			};
		}

		const state = getChristmasState();
		const now = Date.now();

		if (!ignoreOverlap && !ignoreCooldown) {
			if (bossType === 'antisanta') {
				if (state.lastAntiSantaSpawnAt && now - state.lastAntiSantaSpawnAt < ANTI_SANTA_COOLDOWN_MS) {
					const remaining = ANTI_SANTA_COOLDOWN_MS - (now - state.lastAntiSantaSpawnAt);
					return {
						ok: false,
						reason: `Anti-Santa was recently spotted. Wait ${formatDuration(remaining)} before summoning again.`
					};
				}
			} else if (state.lastBossSpawnAt && now - state.lastBossSpawnAt < KRAMPUS_OVERLAP_GUARD_MS) {
				const remaining = KRAMPUS_OVERLAP_GUARD_MS - (now - state.lastBossSpawnAt);
				return {
					ok: false,
					reason: `Krampus was recently spawned. Wait ${formatDuration(remaining)} before summoning again.`
				};
			}
		}

		const phase = getEffectivePhase(state);
		const tierInfo = KRAMPUS_TIERS[phase];

		let enragedChance = tierInfo.enragedChance;
		if (state.treeUnlockedTiers.includes(4)) enragedChance += 10;
		if (phase >= 3 && isModifierActive(state, 'sat')) enragedChance += 25;
		if (summoner) {
			const activeOrns = getActiveOrnamentsForUser(summoner, state);
			const kb = hasOrnamentEffect(activeOrns, 'krampus_bane');
			if (kb?.gilded) enragedChance += 15;
		}
		const enraged =
			bossType === 'antisanta'
				? false
				: forceEnraged !== null
					? forceEnraged
					: enragedChance > 0 && percentChance(enragedChance);

		const lobbyId = miniID(8);
		const bossName = bossType === 'antisanta' ? 'Anti-Santa' : tierInfo.name;
		const bossTitle =
			bossType === 'antisanta' ? 'Anti-Santa, Sleigh Hijacker' : `${bossName} the ${getKrampusEpithet()}`;
		const departTimestamp = now + KRAMPUS_JOIN_WINDOW_MS;

		const lobby: ActiveKrampusLobby = {
			lobbyId,
			bossType,
			channelId,
			messageId: '',
			phase,
			enraged,
			bossName,
			bossTitle,
			summonerId: summoner ? summoner.id : null,
			joinedUserIds: summoner ? [summoner.id] : [],
			everJoinedUserIds: summoner ? [summoner.id] : [],
			echoCapturedUserIds: [],
			departTimestamp,
			started: false,
			cancelled: false,
			timer: null
		};

		const content = await buildLobbyMessageContent(lobby, true);
		const headFile =
			bossType === 'antisanta'
				? await chatHeadImage({
						head: 'antiSanta',
						content: 'Ho ho NO! You think those flimsy snowballs can stop my hijacked sleigh?'
					}).catch(() => null)
				: null;

		const sentMsg = await globalClient.sendMessage(channelId, {
			content,
			components: buildLobbyButtons(lobby),
			files: headFile ? [headFile] : undefined,
			allowedMentions: getLobbyAllowedMentions(lobby)
		});

		if (!sentMsg) {
			return { ok: false, reason: `Failed to post ${bossName} spawn message.` };
		}

		lobby.messageId = sentMsg.id;
		activeKrampusLobbies.set(lobbyId, lobby);

		const isClimax = getEffectiveModifier(state) === 'climax';
		await withChristmasLock(async () => {
			const fresh = getChristmasState();
			if (bossType === 'antisanta') {
				fresh.lastAntiSantaSpawnAt = now;
			} else {
				fresh.lastBossSpawnAt = now;
				if (!summoner) {
					const interval = isClimax ? CLIMAX_SPAWN_INTERVAL_MS : tierInfo.spawnIntervalMs;
					fresh.nextScheduledBossAt = now + interval;
				}
			}
			writeActiveLobbiesToState(fresh);
			saveChristmasState(fresh);
		});

		lobby.timer = TimerManager.setTimeout(() => {
			void launchKrampusLobby(lobbyId);
		}, KRAMPUS_JOIN_WINDOW_MS);

		return { ok: true, lobbyId };
	});
}

async function updateLobbyMessage(lobby: ActiveKrampusLobby): Promise<void> {
	if (lobby.started || lobby.cancelled) return;
	const content = await buildLobbyMessageContent(lobby, true);
	await globalClient
		.editMessage(lobby.channelId, lobby.messageId, {
			content,
			components: buildLobbyButtons(lobby),
			allowedMentions: getLobbyAllowedMentions(lobby)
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
		return { content: 'This Christmas boss mass is no longer open.', ephemeral: true };
	}

	if (action === 'JOIN') {
		if (!user.hasMinion) {
			return { content: `You need a minion to join the ${lobby.bossName} mass.`, ephemeral: true };
		}
		if (lobby.joinedUserIds.includes(user.id)) {
			return { content: `You are already in this ${lobby.bossName} mass.`, ephemeral: true };
		}
		if (await user.minionIsBusy()) {
			if (lobby.everJoinedUserIds.includes(user.id)) {
				return {
					content:
						'You were already able to participate in this boss mass, so you cannot capture a Frozen Echo from it.',
					ephemeral: true
				};
			}
			const now = Date.now();
			return withChristmasLock(async () => {
				if (lobby.started || lobby.cancelled) {
					return { content: 'This Christmas boss mass is no longer open.', ephemeral: true };
				}
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				uState.frozenEchoes = uState.frozenEchoes.filter(e => e.expiresAt > now);

				if (uState.frozenEchoes.some(e => e.sourceLobbyId === lobby.lobbyId)) {
					return {
						content: `You already captured a Frozen Echo of this **${lobby.bossName}** spawn. Run \`/christmas boss action:echo\` after your trip finishes!`,
						ephemeral: true
					};
				}
				if (uState.frozenEchoes.length >= FROZEN_ECHO_MAX_STORED) {
					return {
						content: `You already hold the maximum **${FROZEN_ECHO_MAX_STORED} Frozen Echoes**. Run \`/christmas boss action:echo\` after your trip to clear a slot.`,
						ephemeral: true
					};
				}

				const echo: FrozenEchoEntry = {
					id: miniID(6),
					bossType: lobby.bossType,
					phase: lobby.phase,
					enraged: lobby.enraged,
					bossName: lobby.bossName,
					sabotageCleared: false,
					capturedAt: now,
					expiresAt: now + FROZEN_ECHO_EXPIRY_MS,
					sourceLobbyId: lobby.lobbyId
				};
				uState.frozenEchoes.push(echo);
				if (!lobby.echoCapturedUserIds.includes(user.id)) {
					lobby.echoCapturedUserIds.push(user.id);
				}
				writeActiveLobbiesToState(st);
				saveChristmasState(st);

				return {
					content: `Your minion is busy, so you captured a **Frozen Echo** of **${lobby.enraged ? 'Enraged ' : ''}${lobby.bossName}**! Once your current trip finishes, run \`/christmas boss action:echo\` within 3 hours to fight it.`,
					ephemeral: true
				};
			});
		}
		if (lobby.joinedUserIds.length >= KRAMPUS_MAX_PARTY_SIZE) {
			return { content: `This ${lobby.bossName} mass is full.`, ephemeral: true };
		}
		const bonuses = calculateKrampusGearBonuses(user, lobby.bossType);
		const food = selectFeastFoodToConsume(user.bank, bonuses.healingRequired);
		if (!food) {
			return {
				content: `You need at least **${bonuses.healingRequired} HP** worth of Festive Feast food (Eggnog, Gingerbread, Festive mulled wine, Christmas pudding, or Christmas dinner) in your bank to join.`,
				ephemeral: true
			};
		}
		const joinedResult = await withChristmasLock(async () => {
			if (lobby.started || lobby.cancelled) {
				return { ok: false as const, message: 'This Christmas boss mass is no longer open.' };
			}
			if (lobby.joinedUserIds.includes(user.id)) {
				return { ok: false as const, message: `You are already in this ${lobby.bossName} mass.` };
			}
			if (lobby.joinedUserIds.length >= KRAMPUS_MAX_PARTY_SIZE) {
				return { ok: false as const, message: `This ${lobby.bossName} mass is full.` };
			}
			const st = getChristmasState();
			if (lobby.echoCapturedUserIds.includes(user.id)) {
				const uState = getOrCreateUserState(st, user.id);
				uState.frozenEchoes = uState.frozenEchoes.filter(e => e.sourceLobbyId !== lobby.lobbyId);
			}
			lobby.joinedUserIds.push(user.id);
			if (!lobby.everJoinedUserIds.includes(user.id)) {
				lobby.everJoinedUserIds.push(user.id);
			}
			writeActiveLobbiesToState(st);
			saveChristmasState(st);
			return { ok: true as const };
		});
		if (!joinedResult.ok) {
			return { content: joinedResult.message, ephemeral: true };
		}
		if (lobby.joinedUserIds.length >= KRAMPUS_MAX_PARTY_SIZE) {
			void launchKrampusLobby(lobby.lobbyId);
		} else {
			void updateLobbyMessage(lobby);
		}
		const consumeLines: string[] = [`- **Festive Feast food (${bonuses.healingRequired} HP):** ${food}`];
		if (lobby.phase >= 2 || lobby.bossType === 'antisanta') {
			const isAnti = lobby.bossType === 'antisanta';
			if (user.bank.amount(BSOItem.THERMITE_SNOWBALL) >= 1) {
				consumeLines.push(
					`- **1x Thermite snowball:** +1 bonus loot roll${isAnti ? ' & +1 Sleigh Sabotage' : ''}`
				);
			}
			if (user.bank.amount(BSOItem.OVERCLOCKED_NUTCRACKER) >= 1) {
				consumeLines.push(
					`- **1x Overclocked nutcracker:** ${isAnti ? '+1 bonus loot roll, bonus baubles & +1 Sleigh Sabotage' : '+1 bonus loot roll & bonus baubles'}`
				);
			}
			if (user.bank.amount(BSOItem.FESTIVE_BIRDSEED) >= 1) {
				consumeLines.push('- **1x Festive birdseed:** +25% chase drop luck');
			}
		}
		return {
			content: `You joined the mass against **${lobby.bossName}**. Your minion is reserved until the mass starts or you leave.\n\n**Will be consumed from your bank when the mass starts:**\n${consumeLines.join('\n')}`,
			ephemeral: true
		};
	}

	if (action === 'LEAVE') {
		if (lobby.summonerId && user.id === lobby.summonerId) {
			return { content: 'As the summoner, use Cancel if you want to cancel this mass.', ephemeral: true };
		}
		const idx = lobby.joinedUserIds.indexOf(user.id);
		if (idx === -1) {
			return { content: `You are not in this ${lobby.bossName} mass.`, ephemeral: true };
		}
		lobby.joinedUserIds.splice(idx, 1);
		await syncPersistedLobbies();
		void updateLobbyMessage(lobby);
		return { content: `You left the mass against **${lobby.bossName}**.`, ephemeral: true };
	}

	if (action === 'START') {
		if (user.id !== lobby.summonerId && !user.isAdmin) {
			return { content: 'Only the summoner or an admin can start the mass early.', ephemeral: true };
		}
		void launchKrampusLobby(lobby.lobbyId);
		return { content: `Starting the ${lobby.bossName} mass now.`, ephemeral: true };
	}

	if (action === 'CANCEL') {
		if (user.id !== lobby.summonerId && !user.isAdmin) {
			return { content: 'Only the summoner or an admin can cancel this mass.', ephemeral: true };
		}
		lobby.cancelled = true;
		if (lobby.timer) TimerManager.clearTimeout(lobby.timer);
		activeKrampusLobbies.delete(lobby.lobbyId);
		const refundBellId = lobby.bossType === 'antisanta' ? BSOItem.CURSED_SLEIGH_BELL : BSOItem.CRACKED_SLEIGH_BELL;
		const refundBellName = lobby.bossType === 'antisanta' ? 'Cursed sleigh bell' : 'Cracked sleigh bell';
		if (lobby.summonerId) {
			const summoner = await mUserFetch(lobby.summonerId);
			await summoner.addItemsToBank({
				items: new Bank().add(refundBellId, 1),
				collectionLog: false
			});
		}
		await withChristmasLock(async () => {
			const st = getChristmasState();
			if (lobby.summonerId) {
				const uSt = getOrCreateUserState(st, lobby.summonerId);
				if (lobby.bossType === 'antisanta') {
					uSt.antiSantaSummons = Math.max(0, uSt.antiSantaSummons - 1);
				} else {
					uSt.krampusSummons = Math.max(0, uSt.krampusSummons - 1);
				}
			}
			writeActiveLobbiesToState(st);
			saveChristmasState(st);
		});
		await globalClient
			.editMessage(lobby.channelId, lobby.messageId, {
				content: `${getBossPingPrefix()}The summoned mass against **${lobby.bossName}** was cancelled. The ${refundBellName} was refunded.`,
				components: [],
				allowedMentions: getLobbyAllowedMentions(lobby)
			})
			.catch(noOp);
		return { content: `${lobby.bossName} mass cancelled and ${refundBellName} refunded.`, ephemeral: true };
	}

	return { content: 'Unknown Christmas boss button.', ephemeral: true };
}

export async function launchKrampusLobby(lobbyId: string): Promise<void> {
	const lobby = activeKrampusLobbies.get(lobbyId);
	if (!lobby || lobby.started || lobby.cancelled) return;
	lobby.started = true;
	if (lobby.timer) {
		TimerManager.clearTimeout(lobby.timer);
		lobby.timer = null;
	}
	launchingKrampusLobbies.add(lobbyId);
	activeKrampusLobbies.delete(lobbyId);
	try {
		await syncPersistedLobbies();

		const validUserIds: string[] = [];
		const sabotageByUser: Record<string, { thermite: boolean; nutcracker: boolean; birdseed?: boolean }> = {};
		const bossUsers: NewBossOptions['bossUsers'] = [];
		const skippedNames: string[] = [];
		let totalSabotagePoints = 0;

		for (const uid of lobby.joinedUserIds) {
			try {
				const user = await mUserFetch(uid);
				if (!user.hasMinion || (await user.minionIsBusy())) {
					skippedNames.push(user.badgedUsername);
					continue;
				}
				const bonuses = calculateKrampusGearBonuses(user, lobby.bossType);
				const foodToRemove = selectFeastFoodToConsume(user.bank, bonuses.healingRequired);
				if (!foodToRemove) {
					skippedNames.push(user.badgedUsername);
					continue;
				}

				const itemsToRemove = foodToRemove.clone();
				let usedThermite = false;
				let usedNutcracker = false;
				let usedBirdseed = false;
				if (lobby.phase >= 2 || lobby.bossType === 'antisanta') {
					if (user.bank.amount(BSOItem.THERMITE_SNOWBALL) >= 1) {
						itemsToRemove.add(BSOItem.THERMITE_SNOWBALL, 1);
						usedThermite = true;
						totalSabotagePoints += 1;
					}
					if (user.bank.amount(BSOItem.OVERCLOCKED_NUTCRACKER) >= 1) {
						itemsToRemove.add(BSOItem.OVERCLOCKED_NUTCRACKER, 1);
						usedNutcracker = true;
						totalSabotagePoints += 1;
					}
					if (user.bank.amount(BSOItem.FESTIVE_BIRDSEED) >= 1) {
						itemsToRemove.add(BSOItem.FESTIVE_BIRDSEED, 1);
						usedBirdseed = true;
					}
				}

				await user.removeItemsFromBank(itemsToRemove);
				validUserIds.push(uid);
				sabotageByUser[uid] = { thermite: usedThermite, nutcracker: usedNutcracker, birdseed: usedBirdseed };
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
					content: `${getBossPingPrefix()}${CHRISTMAS_DIALOGUE.krampusNoValidJoiners(lobby.bossName)}`,
					components: [],
					allowedMentions: getLobbyAllowedMentions(lobby)
				})
				.catch(noOp);
			return;
		}

		const { tier1: sabotageTier1Target, tier2: sabotageTier2Target } = getSabotageTargets(validUserIds.length);
		const sabotageTier: 0 | 1 | 2 =
			lobby.bossType !== 'antisanta'
				? 0
				: totalSabotagePoints >= sabotageTier2Target
					? 2
					: totalSabotagePoints >= sabotageTier1Target
						? 1
						: 0;
		const sabotageCleared = sabotageTier >= 1;
		const hasEchoOverlap = validUserIds.some(uid => lobby.echoCapturedUserIds.includes(uid));

		if (sabotageCleared || hasEchoOverlap) {
			await withChristmasLock(async () => {
				const st = getChristmasState();
				if (hasEchoOverlap) {
					for (const uid of validUserIds) {
						const u = st.users[uid];
						if (u) {
							u.frozenEchoes = u.frozenEchoes.filter(e => e.sourceLobbyId !== lobby.lobbyId);
						}
					}
				}
				if (sabotageCleared) {
					for (const u of Object.values(st.users)) {
						for (const echo of u.frozenEchoes) {
							if (echo.sourceLobbyId === lobby.lobbyId) {
								echo.sabotageCleared = true;
								echo.sabotageTier = sabotageTier;
							}
						}
					}
				}
				saveChristmasState(st);
			});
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
				bossID: lobby.bossType === 'antisanta' ? ANTI_SANTA_BOSS_ID : KRAMPUS_BOSS_ID,
				bossUsers,
				christmasKrampus: {
					bossType: lobby.bossType,
					phase: lobby.phase,
					enraged: lobby.enraged,
					bossName: lobby.bossName,
					sabotageByUser,
					sabotageCleared,
					sabotageTier
				}
			};
			await addSubTaskToActivityTask(taskData);
		} catch (err) {
			Logging.logError(err as Error);
			await globalClient
				.editMessage(lobby.channelId, lobby.messageId, {
					content: `${getBossPingPrefix()}Failed to start the mass against **${lobby.bossName}**.`,
					components: [],
					allowedMentions: getLobbyAllowedMentions(lobby)
				})
				.catch(noOp);
			return;
		}

		const skippedNote =
			skippedNames.length > 0
				? `\nSkipped (busy or missing Festive Feast food): ${skippedNames.join(', ')}.`
				: '';

		await globalClient
			.editMessage(lobby.channelId, lobby.messageId, {
				content: `${getBossPingPrefix()}${CHRISTMAS_DIALOGUE.krampusDepart(lobby.bossName, validUserIds.length, formatDuration(duration))}${skippedNote}`,
				components: [],
				allowedMentions: getLobbyAllowedMentions(lobby)
			})
			.catch(noOp);
	} finally {
		launchingKrampusLobbies.delete(lobbyId);
	}
}

export async function restoreActiveKrampusLobbies(): Promise<void> {
	if (!CHRISTMAS_2026_ENABLED) return;
	const state = getChristmasState();
	if (state.activeLobbies.length === 0) return;

	const now = Date.now();
	for (const saved of state.activeLobbies) {
		if (activeKrampusLobbies.has(saved.lobbyId)) continue;
		const remainingMs = saved.departTimestamp - now;
		const delayMs = remainingMs > 5_000 ? remainingMs : 5_000;
		const lobby: ActiveKrampusLobby = {
			lobbyId: saved.lobbyId,
			bossType: saved.bossType,
			channelId: saved.channelId,
			messageId: saved.messageId,
			phase: saved.phase,
			enraged: saved.enraged,
			bossName: saved.bossName,
			bossTitle: saved.bossTitle,
			summonerId: saved.summonerId,
			joinedUserIds: [...saved.joinedUserIds],
			everJoinedUserIds: Array.isArray(saved.everJoinedUserIds)
				? [...saved.everJoinedUserIds]
				: [...saved.joinedUserIds],
			echoCapturedUserIds: Array.isArray(saved.echoCapturedUserIds) ? [...saved.echoCapturedUserIds] : [],
			departTimestamp: remainingMs > 5_000 ? saved.departTimestamp : now + delayMs,
			started: false,
			cancelled: false,
			timer: null
		};
		activeKrampusLobbies.set(lobby.lobbyId, lobby);
		lobby.timer = TimerManager.setTimeout(() => {
			void launchKrampusLobby(lobby.lobbyId);
		}, delayMs);
	}
	await syncPersistedLobbies();
}

export async function launchFrozenEchoFight(
	user: MUser,
	channelId: string
): Promise<{ ok: true; message: string } | { ok: false; reason: string }> {
	if (!user.hasMinion) {
		return { ok: false, reason: 'You need a minion to fight a Frozen Echo.' };
	}
	if (await user.minionIsBusy()) {
		return { ok: false, reason: 'Your minion is busy. Wait until your current trip finishes.' };
	}
	if (isUserInActiveChristmasLobby(user.id)) {
		return { ok: false, reason: 'You are currently waiting in an active Christmas boss lobby.' };
	}

	return withChristmasLock(async () => {
		const st = getChristmasState();
		const uState = getOrCreateUserState(st, user.id);
		const now = Date.now();
		uState.frozenEchoes = uState.frozenEchoes.filter(e => e.expiresAt > now);

		const echo = uState.frozenEchoes[0];
		if (!echo) {
			saveChristmasState(st);
			return {
				ok: false,
				reason: 'You do not have any active Frozen Echoes. Click Join on a boss mass while your minion is on a trip to capture one.'
			};
		}
		if (echo.sourceLobbyId && activeKrampusLobbies.has(echo.sourceLobbyId)) {
			saveChristmasState(st);
			return {
				ok: false,
				reason: 'That boss lobby is still open! Click Join on the lobby message to fight it live, or wait until the mass departs to fight your Frozen Echo.'
			};
		}

		const bonuses = calculateKrampusGearBonuses(user, echo.bossType);
		const foodToRemove = selectFeastFoodToConsume(user.bank, bonuses.healingRequired);
		if (!foodToRemove) {
			return {
				ok: false,
				reason: `You need at least **${bonuses.healingRequired} HP** of Festive Feast food in your bank to fight this Frozen Echo.`
			};
		}

		const itemsToRemove = foodToRemove.clone();
		let usedThermite = false;
		let usedNutcracker = false;
		let usedBirdseed = false;
		if (echo.phase >= 2 || echo.bossType === 'antisanta') {
			if (user.bank.amount(BSOItem.THERMITE_SNOWBALL) >= 1) {
				itemsToRemove.add(BSOItem.THERMITE_SNOWBALL, 1);
				usedThermite = true;
			}
			if (user.bank.amount(BSOItem.OVERCLOCKED_NUTCRACKER) >= 1) {
				itemsToRemove.add(BSOItem.OVERCLOCKED_NUTCRACKER, 1);
				usedNutcracker = true;
			}
			if (user.bank.amount(BSOItem.FESTIVE_BIRDSEED) >= 1) {
				itemsToRemove.add(BSOItem.FESTIVE_BIRDSEED, 1);
				usedBirdseed = true;
			}
		}

		await user.removeItemsFromBank(itemsToRemove);
		uState.frozenEchoes.shift();
		saveChristmasState(st);

		const bossUsers = [
			{
				user: user.id,
				itemsToRemove: itemsToRemove.toJSON(),
				deathChance: 0,
				food: new Bank().toJSON(),
				boosts: []
			}
		] as unknown as NewBossOptions['bossUsers'];

		const taskData: Omit<NewBossOptions, 'finishDate' | 'id'> = {
			type: 'BossEvent',
			userID: user.id,
			channelId,
			duration: KRAMPUS_FIGHT_DURATION_MS,
			users: [user.id],
			quantity: 1,
			bossID: echo.bossType === 'antisanta' ? ANTI_SANTA_BOSS_ID : KRAMPUS_BOSS_ID,
			bossUsers,
			christmasKrampus: {
				bossType: echo.bossType,
				phase: echo.phase,
				enraged: echo.enraged,
				bossName: echo.bossName,
				sabotageByUser: {
					[user.id]: {
						thermite: usedThermite,
						nutcracker: usedNutcracker,
						birdseed: usedBirdseed
					}
				},
				isEcho: true,
				sabotageCleared: echo.sabotageCleared,
				sabotageTier: echo.sabotageTier ?? (echo.sabotageCleared ? 1 : 0)
			}
		};
		await addSubTaskToActivityTask(taskData);

		const label = `${echo.enraged ? 'Enraged ' : ''}${echo.bossName}`;
		return {
			ok: true,
			message: `Your minion stepped into the **Frozen Echo** of **${label}**! Returning in ${formatDuration(KRAMPUS_FIGHT_DURATION_MS)}.`
		};
	});
}

function countKrampusCLUniques(user: MUser): number {
	let count = 0;
	for (const id of KRAMPUS_CL_UNIQUES) {
		if (user.cl.has(id)) count++;
	}
	return count;
}

const PHASE1_UNIQUE_POOL = [
	BSOItem.SLEIGHER_BOOTS,
	BSOItem.SLEIGHER_BRACERS,
	BSOItem.SLEIGHER_PLATELEGS,
	BSOItem.BELL_OF_GOOD_CHEER
];

function pickDupeProtectedUnique(user: MUser, phase: ChristmasPhase): number | null {
	const pool = phase >= 2 ? KRAMPUS_CL_UNIQUES : PHASE1_UNIQUE_POOL;
	const unowned = pool.filter(id => !user.cl.has(id));
	if (unowned.length === 0) return null;
	return randArrItem(unowned) ?? null;
}

function rollDupeProtectedOrnament(user: MUser): number {
	const unowned = ORNAMENT_LIST.filter(o => !user.cl.has(o.itemId));
	const picked = randArrItem(unowned);
	if (picked) {
		return picked.itemId;
	}
	const rolled = krampusOrnamentTable.roll(1);
	return rolled.items()[0][0].id;
}

export async function handleKrampusBossFinish(data: NewBossOptions): Promise<void> {
	const meta: KrampusActivityMeta = data.christmasKrampus ?? {
		bossType: data.bossID === ANTI_SANTA_BOSS_ID ? 'antisanta' : 'krampus',
		phase: getEffectivePhase(getChristmasState()),
		enraged: false,
		bossName: data.bossID === ANTI_SANTA_BOSS_ID ? 'Anti-Santa' : 'Chilled Krampus',
		sabotageByUser: {}
	};
	const bossType: ChristmasBossType = meta.bossType ?? (data.bossID === ANTI_SANTA_BOSS_ID ? 'antisanta' : 'krampus');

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
		BSOItem.EMBER_SANTA_HAT,
		BSOItem.BOTTOMLESS_COAL_BOX,
		BSOItem.CADUCEUS,
		BSOItem.AURORA_SMOKEY,
		BSOItem.EMBER_SMOKEY,
		BSOItem.AURORA_FEATHER,
		BSOItem.EMBER_FEATHER,
		BSOItem.FROSTFIRE_CORE,
		itemID('Smokey'),
		itemID('Christmas dye'),
		...ORNAMENT_LIST.map(o => o.itemId)
	]);

	await withChristmasLock(async () => {
		const state = getChristmasState();
		const isSatRampage = isModifierActive(state, 'sat');

		for (const uid of data.users) {
			const user = await mUserFetch(uid);
			const uState = getOrCreateUserState(state, uid);
			const gear = calculateKrampusGearBonuses(user, bossType);
			const sabotage = meta.sabotageByUser[uid] ?? { thermite: false, nutcracker: false, birdseed: false };
			const activeOrns = getActiveOrnamentsForUser(user, state);
			const krampusBaneOrn = hasOrnamentEffect(activeOrns, 'krampus_bane');
			const hasKrampusBane = krampusBaneOrn !== undefined;
			const hasGildedKrampusBane = krampusBaneOrn?.gilded === true;

			const loot = new Bank();
			let hitAnyChase = false;

			const sabotageTier: 0 | 1 | 2 = meta.sabotageTier ?? (meta.sabotageCleared ? 1 : 0);
			const starlightMult = gear.hasChimeOfNorthStar
				? 1 + (Math.min(CHIME_MAX_STARLIGHT_STACKS, uState.starlightPityStacks) * CHIME_STACK_BONUS_PCT) / 100
				: 1;
			const birdseedMult = sabotage.birdseed ? 1.25 : 1;
			const sabotageChaseMult = bossType === 'antisanta' && sabotageTier >= 2 ? 1.25 : 1;
			const chaseFactor = (1 + gear.uniqueLuckBonusPct / 100) * starlightMult * birdseedMult * sabotageChaseMult;

			if (bossType === 'antisanta') {
				loot.add(BSOItem.FROSTFIRE_CORE, 1);
				const baseBoxes = randInt(1, 2) + sabotageTier + (gear.hasChimeOfNorthStar ? 1 : 0);
				loot.add(BSOItem.ANTI_SANTAS_COAL_BOX, baseBoxes);
				if (gear.hasFullSleigher && percentChance(20)) {
					loot.add(BSOItem.MISFIT_PRESENT, 1);
				}

				const baseBaubles =
					randInt(6, 10) + gear.extraBaubles + (sabotage.nutcracker ? 3 : 0) + (sabotageTier >= 2 ? 10 : 0);
				loot.add(BSOItem.TREE_BAUBLE, baseBaubles);

				const feastRolls = randInt(1, 3) + (gear.hasChristmasScythe ? 1 : 0);
				loot.add(krampusFeastTable.roll(feastRolls));

				const bonusLootRolls =
					(sabotage.thermite ? 1 : 0) +
					(sabotage.nutcracker ? 1 : 0) +
					(hasGildedKrampusBane ? 2 : hasKrampusBane ? 1 : 0);
				for (let i = 0; i < bonusLootRolls; i++) {
					loot.add(BSOItem.TREE_BAUBLE, randInt(3, 6));
					if (percentChance(45)) {
						loot.add(BSOItem.MISFIT_PRESENT, 1);
					} else {
						loot.add(krampusFeastTable.roll(1));
					}
				}

				if (roll(60)) {
					loot.add('Christmas dye', 1);
				}
				if (meta.phase >= 3 && roll(12)) {
					loot.add(rollDupeProtectedOrnament(user), 1);
				}
				if (roll(15)) {
					loot.add(BSOItem.WRAPPED_PARCEL, 1);
				}

				const emberHatDenom = Math.max(25, Math.round(175 / chaseFactor));
				const coalBoxDenom = Math.max(25, Math.round(175 / chaseFactor));
				const emberFeatherDenom = Math.max(35, Math.round(250 / chaseFactor));
				const caduceusDenom = Math.max(35, Math.round(250 / chaseFactor));
				const baseSmokeyDenom = Math.max(80, Math.round(500 / chaseFactor));
				const smokeyDenom = getSmokeyClAdjustedRate(user, baseSmokeyDenom);

				if (roll(emberHatDenom)) {
					loot.add(BSOItem.EMBER_SANTA_HAT, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.emberSantaHat(user.usernameOrMention));
				}
				if (roll(coalBoxDenom)) {
					loot.add(BSOItem.BOTTOMLESS_COAL_BOX, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.bottomlessCoalBox(user.usernameOrMention));
				}
				if (roll(emberFeatherDenom)) {
					loot.add(BSOItem.EMBER_FEATHER, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.emberFeather(user.usernameOrMention));
				}
				if (roll(caduceusDenom)) {
					loot.add(BSOItem.CADUCEUS, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.caduceus(user.usernameOrMention));
				}
				if (roll(smokeyDenom)) {
					const smokeyRes = rollSmokeyWithShinyVariant(user, 'ember');
					loot.add(smokeyRes.itemId, 1);
					hitAnyChase = true;
					if (smokeyRes.variant === 'ember') {
						state.emberSmokeyDroppedCount += 1;
						chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.emberSmokey(user.usernameOrMention));
					} else {
						chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.smokey(user.usernameOrMention));
					}
				}

				uState.antiSantaKills += 1;
				uState.krampusCatchupCredits += 1;
				uState.lastScoreUpdateAt = now;
			} else {
				const baseMisfit =
					tierInfo.guaranteedMisfitPresents * (meta.enraged ? 2 : 1) +
					(gear.hasChimeOfNorthStar && meta.enraged ? 1 : 0);
				loot.add(BSOItem.MISFIT_PRESENT, baseMisfit);
				if (gear.hasFullSleigher && percentChance(15)) {
					loot.add(BSOItem.MISFIT_PRESENT, 1);
				}

				const baseBaubles = randInt(4, 8) + gear.extraBaubles + (sabotage.nutcracker ? 3 : 0);
				loot.add(BSOItem.TREE_BAUBLE, baseBaubles);

				const feastRolls = randInt(1, 3) + (gear.hasChristmasScythe ? 1 : 0);
				loot.add(krampusFeastTable.roll(feastRolls));

				const bonusLootRolls =
					(sabotage.thermite ? 1 : 0) +
					(sabotage.nutcracker ? 1 : 0) +
					(hasGildedKrampusBane ? 2 : hasKrampusBane ? 1 : 0);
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
					const hitUnique =
						roll(adjustedUniqueDenom) ||
						((gear.hasBellOfGoodCheer || hasKrampusBane) && clCountBefore <= 2 && roll(5));
					if (hitUnique) {
						const nextUniqueId = pickDupeProtectedUnique(user, meta.phase);
						if (nextUniqueId !== null) {
							loot.add(nextUniqueId, 1);
						} else {
							loot.add(BSOItem.MISFIT_PRESENT, 1);
							const coresToday = uState.dailyKrampusCores[estToday] ?? 0;
							if (coresToday < DAILY_KRAMPUS_CORE_CAP) {
								loot.add(BSOItem.FROSTFIRE_CORE, 1);
								uState.dailyKrampusCores[estToday] = coresToday + 1;
							} else {
								loot.add(BSOItem.TREE_BAUBLE, 25);
								loot.add(BSOItem.MISFIT_PRESENT, 1);
							}
						}
					}
				}

				if (meta.phase >= 2 && roll(80)) {
					loot.add('Christmas dye', 1);
				}

				if (meta.phase >= 3 && roll(15)) {
					loot.add(rollDupeProtectedOrnament(user), 1);
				}

				if (roll(20)) {
					loot.add(BSOItem.WRAPPED_PARCEL, 1);
				}

				const caduceusDenom = Math.max(25, Math.round(tierInfo.caduceusRate / chaseFactor));
				const auroraDenom = Math.max(15, Math.round(tierInfo.auroraHatRate / chaseFactor));
				const baseSmokeyDenom = Math.max(
					50,
					Math.round(tierInfo.smokeyRate / (chaseFactor * (meta.enraged ? 2 : 1)))
				);
				const smokeyDenom = getSmokeyClAdjustedRate(user, baseSmokeyDenom);

				if (roll(caduceusDenom)) {
					loot.add(BSOItem.CADUCEUS, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.caduceus(user.usernameOrMention));
				}
				if (roll(auroraDenom)) {
					loot.add(BSOItem.AURORA_SANTA_HAT, 1);
					hitAnyChase = true;
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.auroraSantaHat(user.usernameOrMention));
				}
				if (meta.phase >= 3) {
					const featherBase = meta.phase >= 4 ? 300 : 500;
					const featherDenom = Math.max(50, Math.round(featherBase / chaseFactor));
					if (roll(featherDenom)) {
						loot.add(BSOItem.AURORA_FEATHER, 1);
						hitAnyChase = true;
						chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.auroraFeather(user.usernameOrMention));
					}
				}
				if (roll(smokeyDenom)) {
					const smokeyRes = rollSmokeyWithShinyVariant(user, 'aurora');
					loot.add(smokeyRes.itemId, 1);
					hitAnyChase = true;
					if (smokeyRes.variant === 'aurora') {
						state.auroraSmokeyDroppedCount += 1;
						chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokey(user.usernameOrMention));
					} else {
						chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.smokey(user.usernameOrMention));
					}
				}
				if (loot.has(BSOItem.CHRISTMAS_SCYTHE)) {
					chaseAnnouncements.push(CHRISTMAS_DIALOGUE.chaseDrops.christmasScythe(user.usernameOrMention));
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
						if (!meta.enraged) {
							uState.dailyKrampusNormalBaseSlots[estToday] =
								(uState.dailyKrampusNormalBaseSlots[estToday] ?? 0) + 1;
						}
					} else {
						uState.krampusOvercapPointsEarned += meta.enraged
							? LEADERBOARD_POINTS.krampusEnragedOvercapKill
							: LEADERBOARD_POINTS.krampusOvercapKill;
						if (!meta.enraged) {
							uState.dailyKrampusNormalOvercapSlots[estToday] =
								(uState.dailyKrampusNormalOvercapSlots[estToday] ?? 0) + 1;
						}
					}
					uState.lastScoreUpdateAt = now;
				} else if (meta.enraged) {
					const normalBaseToday = uState.dailyKrampusNormalBaseSlots[estToday] ?? 0;
					const normalOvercapToday = uState.dailyKrampusNormalOvercapSlots[estToday] ?? 0;
					if (normalBaseToday > 0) {
						uState.dailyKrampusNormalBaseSlots[estToday] = normalBaseToday - 1;
						uState.krampusScoredEnragedKills += 1;
						uState.krampusBasePointsEarned +=
							LEADERBOARD_POINTS.krampusEnragedBaseKill - LEADERBOARD_POINTS.krampusBaseKill;
						uState.lastScoreUpdateAt = now;
					} else if (normalOvercapToday > 0) {
						uState.dailyKrampusNormalOvercapSlots[estToday] = normalOvercapToday - 1;
						uState.krampusScoredEnragedKills += 1;
						uState.krampusOvercapPointsEarned +=
							LEADERBOARD_POINTS.krampusEnragedOvercapKill - LEADERBOARD_POINTS.krampusOvercapKill;
						uState.lastScoreUpdateAt = now;
					}
				}
			}

			if (hitAnyChase) {
				uState.starlightPityStacks = 0;
				uState.chaseDropCount += 1;
			} else if (gear.hasChimeOfNorthStar) {
				uState.starlightPityStacks = Math.min(CHIME_MAX_STARLIGHT_STACKS, uState.starlightPityStacks + 1);
			}

			const ticketsToday = uState.dailyKrampusTickets[estToday] ?? 0;
			const rawTickets = (meta.enraged || bossType === 'antisanta' ? 2 : 1) * (isSatRampage ? 2 : 1);
			const awardedTickets = Math.max(0, Math.min(rawTickets, DAILY_KRAMPUS_TICKET_CAP - ticketsToday));
			if (awardedTickets > 0) {
				loot.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, awardedTickets);
				uState.dailyKrampusTickets[estToday] = ticketsToday + awardedTickets;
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

		if (bossType === 'krampus' && !meta.isEcho) {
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
		}

		saveChristmasState(state);
	});

	const echoPrefix = meta.isEcho ? '[Frozen Echo] ' : '';
	const resolvedSabotageTier: 0 | 1 | 2 = meta.sabotageTier ?? (meta.sabotageCleared ? 1 : 0);
	const header =
		bossType === 'antisanta'
			? `${echoPrefix}${CHRISTMAS_DIALOGUE.antiSantaDefeatedHeader(data.users.length, resolvedSabotageTier)}`
			: `${echoPrefix}${CHRISTMAS_DIALOGUE.krampusDefeatedHeader(meta.bossName, data.users.length, meta.enraged)}`;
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
