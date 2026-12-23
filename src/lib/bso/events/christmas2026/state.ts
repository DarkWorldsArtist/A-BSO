import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	ANTI_SANTA_UNLOCK_DAY,
	CHRISTMAS_2026_CL_ITEMS,
	CHRISTMAS_2026_ENABLED,
	type ChristmasBossType,
	type ChristmasPhase,
	COAL_BOX_SPEED_ACTIVITY_TYPES,
	computeNaturalAdventDay,
	computeNaturalModifier,
	computeNaturalPhase,
	type DailyModifierKey,
	DEFAULT_TREE_OVERCHARGE_STEP,
	DEFAULT_TREE_TIERS,
	getChristmasESTTime,
	isAfterChristmas2026End,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	ORNAMENTS,
	type OrnamentKey
} from '@/lib/bso/events/christmas2026/constants.js';

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { reduceNumByPercent, Time } from '@oldschoolgg/toolkit';
import type { Bank } from 'oldschooljs';

export interface FrozenEchoEntry {
	id: string;
	bossType: ChristmasBossType;
	phase: ChristmasPhase;
	enraged: boolean;
	bossName: string;
	sabotageCleared: boolean;
	sabotageTier?: 0 | 1 | 2;
	capturedAt: number;
	expiresAt: number;
	sourceLobbyId: string;
}

export interface ChristmasUserState {
	claimedDays: number[];
	onTimeDays: number[];
	claimedStreakMilestones: number[];
	krampusCatchupCredits: number;
	treeBaublesDonated: number;
	giftedRecipients: string[];
	giftedRecipientTimestamps: Record<string, number>;
	giftingTicketMilestonesAwarded: number;
	workshopCrafted: number;
	activeOrnament: OrnamentKey | null;
	secondaryOrnament: OrnamentKey | null;
	usedOrnaments: OrnamentKey[];
	starlightPityStacks: number;
	frozenEchoes: FrozenEchoEntry[];
	holidaySpiritMinutes: number;
	dailyHolidaySpiritDate: string | null;
	holidaySpiritFills: number;
	dailyKrampusCores: Record<string, number>;
	dailyGiftCoreClaims: Record<string, number>;
	dailyGiftsSent: Record<string, number>;
	lastSnowglobeShakeDate: string | null;
	snowglobeShakes: number;
	claimedPersonalTreeMilestones: number[];
	krampusKills: number;
	krampusEnragedKills: number;
	krampusSummons: number;
	krampusScoredKills: number;
	krampusScoredEnragedKills: number;
	krampusBasePointsEarned: number;
	krampusOvercapPointsEarned: number;
	antiSantaKills: number;
	antiSantaSummons: number;
	craftedPart2Upgrades: string[];
	chaseDropCount: number;
	dailyTreeTickets: Record<string, number>;
	dailyKrampusTickets: Record<string, number>;
	dailyKrampusScoredKills: Record<string, number>;
	dailyKrampusNormalBaseSlots: Record<string, number>;
	dailyKrampusNormalOvercapSlots: Record<string, number>;
	lastScoreUpdateAt: number;
}

export interface PersistedKrampusLobby {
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
}

export interface ChristmasEventState {
	phaseOverride: ChristmasPhase | null;
	dayOverride: number | null;
	modifierOverride: DailyModifierKey | null;
	treeThresholdsOverride: number[] | null;
	treeOverchargeStepOverride: number | null;
	treeTotalBaubles: number;
	treeUnlockedTiers: number[];
	treeOverchargeCount: number;
	festiveSurgeUntil: number | null;
	lastBossSpawnAt: number | null;
	nextScheduledBossAt: number | null;
	lastAntiSantaSpawnAt: number | null;
	pendingAntiSantaSpawns: number;
	pendingPartyRoomSpawns: number;
	lastClimaxPartyRoomAt: number | null;
	climaxToggleNextAntiSanta: boolean;
	totalServerKrampusKills: number;
	phase4KillMilestoneCounter: number;
	auroraSmokeyDroppedCount: number;
	emberSmokeyDroppedCount: number;
	christmasDayGuaranteeTriggered: boolean;
	trophiesAwarded: boolean;
	activeLobbies: PersistedKrampusLobby[];
	users: Record<string, ChristmasUserState>;
}

const STATE_FILE_PATH = path.resolve('data/bso/christmas-2026.json');

let stateLock: Promise<void> = Promise.resolve();
let memoryState: ChristmasEventState | null = null;

export async function withChristmasLock<T>(fn: () => Promise<T>): Promise<T> {
	const prev = stateLock;
	let release!: () => void;
	stateLock = new Promise<void>(resolve => {
		release = resolve;
	});
	await prev;
	try {
		return await fn();
	} finally {
		release();
	}
}

export function createDefaultUserState(): ChristmasUserState {
	return {
		claimedDays: [],
		onTimeDays: [],
		claimedStreakMilestones: [],
		krampusCatchupCredits: 0,
		treeBaublesDonated: 0,
		giftedRecipients: [],
		giftedRecipientTimestamps: {},
		giftingTicketMilestonesAwarded: 0,
		workshopCrafted: 0,
		activeOrnament: null,
		secondaryOrnament: null,
		usedOrnaments: [],
		starlightPityStacks: 0,
		frozenEchoes: [],
		holidaySpiritMinutes: 0,
		dailyHolidaySpiritDate: null,
		holidaySpiritFills: 0,
		dailyKrampusCores: {},
		dailyGiftCoreClaims: {},
		dailyGiftsSent: {},
		lastSnowglobeShakeDate: null,
		snowglobeShakes: 0,
		claimedPersonalTreeMilestones: [],
		krampusKills: 0,
		krampusEnragedKills: 0,
		krampusSummons: 0,
		krampusScoredKills: 0,
		krampusScoredEnragedKills: 0,
		krampusBasePointsEarned: 0,
		krampusOvercapPointsEarned: 0,
		antiSantaKills: 0,
		antiSantaSummons: 0,
		craftedPart2Upgrades: [],
		chaseDropCount: 0,
		dailyTreeTickets: {},
		dailyKrampusTickets: {},
		dailyKrampusScoredKills: {},
		dailyKrampusNormalBaseSlots: {},
		dailyKrampusNormalOvercapSlots: {},
		lastScoreUpdateAt: 0
	};
}

function createDefaultState(): ChristmasEventState {
	return {
		phaseOverride: null,
		dayOverride: null,
		modifierOverride: null,
		treeThresholdsOverride: null,
		treeOverchargeStepOverride: null,
		treeTotalBaubles: 0,
		treeUnlockedTiers: [],
		treeOverchargeCount: 0,
		festiveSurgeUntil: null,
		lastBossSpawnAt: null,
		nextScheduledBossAt: null,
		lastAntiSantaSpawnAt: null,
		pendingAntiSantaSpawns: 0,
		pendingPartyRoomSpawns: 0,
		lastClimaxPartyRoomAt: null,
		climaxToggleNextAntiSanta: false,
		totalServerKrampusKills: 0,
		phase4KillMilestoneCounter: 0,
		auroraSmokeyDroppedCount: 0,
		emberSmokeyDroppedCount: 0,
		christmasDayGuaranteeTriggered: false,
		trophiesAwarded: false,
		activeLobbies: [],
		users: {}
	};
}

export function getChristmasState(): ChristmasEventState {
	if (process.env.TEST && memoryState) {
		return structuredClone(memoryState);
	}
	if (!existsSync(STATE_FILE_PATH)) {
		return createDefaultState();
	}
	try {
		const raw = readFileSync(STATE_FILE_PATH, 'utf-8');
		const parsed = JSON.parse(raw) as Partial<ChristmasEventState>;
		const base = createDefaultState();
		const users: Record<string, ChristmasUserState> = {};
		if (parsed.users && typeof parsed.users === 'object') {
			for (const [uid, u] of Object.entries(parsed.users)) {
				users[uid] = {
					...createDefaultUserState(),
					...u,
					frozenEchoes: Array.isArray(u.frozenEchoes) ? u.frozenEchoes : [],
					claimedPersonalTreeMilestones: Array.isArray(u.claimedPersonalTreeMilestones)
						? u.claimedPersonalTreeMilestones
						: [],
					craftedPart2Upgrades: Array.isArray(u.craftedPart2Upgrades) ? u.craftedPart2Upgrades : []
				};
			}
		}
		return {
			...base,
			...parsed,
			treeUnlockedTiers: parsed.treeUnlockedTiers ?? [],
			activeLobbies: Array.isArray(parsed.activeLobbies) ? parsed.activeLobbies : [],
			users
		};
	} catch {
		return createDefaultState();
	}
}

export function saveChristmasState(state: ChristmasEventState): void {
	if (process.env.TEST) {
		memoryState = structuredClone(state);
		return;
	}
	const dir = path.dirname(STATE_FILE_PATH);
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true });
	}
	writeFileSync(STATE_FILE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

export function getOrCreateUserState(state: ChristmasEventState, userId: string): ChristmasUserState {
	if (!state.users[userId]) {
		state.users[userId] = createDefaultUserState();
	}
	return state.users[userId];
}

export function getEffectivePhase(state: ChristmasEventState, now = new Date()): ChristmasPhase {
	if (state.phaseOverride !== null) return state.phaseOverride;
	if (state.dayOverride !== null) {
		if (state.dayOverride >= 22) return 4;
		if (state.dayOverride >= 15) return 3;
		if (state.dayOverride >= 8) return 2;
		return 1;
	}
	return computeNaturalPhase(now);
}

export function getEffectiveAdventDay(state: ChristmasEventState, now = new Date()): number {
	return state.dayOverride ?? computeNaturalAdventDay(now);
}

export function getEffectiveModifier(state: ChristmasEventState, now = new Date()): DailyModifierKey {
	return state.modifierOverride ?? computeNaturalModifier(now);
}

export function isModifierActive(
	state: ChristmasEventState,
	target: Exclude<DailyModifierKey, 'climax'>,
	now = new Date()
): boolean {
	const mod = getEffectiveModifier(state, now);
	return mod === 'climax' || mod === target;
}

export function isChristmasActive(state: ChristmasEventState, now = new Date()): boolean {
	if (state.phaseOverride !== null || state.dayOverride !== null || state.modifierOverride !== null) {
		return true;
	}
	const est = getChristmasESTTime(now);
	return est.year === 2026 && est.month === 12;
}

export function isAntiSantaUnlocked(state: ChristmasEventState, now = new Date()): boolean {
	const day = getEffectiveAdventDay(state, now);
	const phase = getEffectivePhase(state, now);
	return day >= ANTI_SANTA_UNLOCK_DAY || phase >= 3;
}

const PHASE2_CL_ITEMS = new Set<number>([
	BSOItem.FESTIVE_WORKSHOP_CRATE,
	BSOItem.FROSTFIRE_CORE,
	BSOItem.FESTIVE_BIRDSEED,
	BSOItem.STUFFED_CHRISTMAS_STOCKING,
	BSOItem.STAR_OF_THE_TREE,
	BSOItem.OVERCHARGED_SLEIGHER_HELM,
	BSOItem.OVERCHARGED_SLEIGHER_BREASTPLATE,
	BSOItem.OVERCHARGED_SLEIGHER_PLATELEGS,
	BSOItem.OVERCHARGED_SLEIGHER_BRACERS,
	BSOItem.OVERCHARGED_SLEIGHER_BOOTS,
	BSOItem.OVERCHARGED_CHRISTMAS_SCYTHE,
	BSOItem.CHIME_OF_THE_NORTH_STAR
]);

const ANTI_SANTA_CL_ITEMS = new Set<number>([
	BSOItem.CURSED_SLEIGH_BELL,
	BSOItem.ANTI_SANTAS_COAL_BOX,
	BSOItem.EMBER_SANTA_HAT,
	BSOItem.BOTTOMLESS_COAL_BOX
]);

const PHASE3_CL_ITEMS = new Set<number>([
	BSOItem.DASHERS_ORNAMENT,
	BSOItem.SMOKEYS_ORNAMENT,
	BSOItem.SCROOGES_ORNAMENT,
	BSOItem.KRAMPUS_BANE_ORNAMENT,
	BSOItem.GILDED_DASHERS_ORNAMENT,
	BSOItem.GILDED_SMOKEYS_ORNAMENT,
	BSOItem.GILDED_SCROOGES_ORNAMENT,
	BSOItem.GILDED_KRAMPUS_BANE_ORNAMENT,
	BSOItem.NORTH_STAR_ORNAMENT
]);

export function filterHiddenChristmas2026CLItems(items: Set<number>, userBank?: Bank, now = new Date()): Set<number> {
	if (!CHRISTMAS_2026_ENABLED) return items;
	const state = getChristmasState();
	if (state.phaseOverride === null && state.dayOverride === null && isAfterChristmas2026End(now)) {
		return items;
	}
	const phase = getEffectivePhase(state, now);
	const day = getEffectiveAdventDay(state, now);
	const antiSantaOpen = isAntiSantaUnlocked(state, now);
	const filtered = new Set(items);

	for (const id of items) {
		if (userBank?.has(id)) continue;
		if (PHASE2_CL_ITEMS.has(id) && phase < 2) {
			filtered.delete(id);
		} else if (ANTI_SANTA_CL_ITEMS.has(id) && !antiSantaOpen) {
			filtered.delete(id);
		} else if (PHASE3_CL_ITEMS.has(id) && phase < 3) {
			filtered.delete(id);
		} else if (id === BSOItem.AURORA_SMOKEY && state.auroraSmokeyDroppedCount === 0 && day < 25) {
			filtered.delete(id);
		} else if (id === BSOItem.EMBER_SMOKEY && state.emberSmokeyDroppedCount === 0 && day < 25) {
			filtered.delete(id);
		} else if ((id === BSOItem.AURORA_FEATHER || id === BSOItem.EMBER_FEATHER) && day < 25) {
			filtered.delete(id);
		}
	}
	return filtered;
}

export function isFestiveSurgeActive(state: ChristmasEventState, nowMs = Date.now()): boolean {
	return state.festiveSurgeUntil !== null && state.festiveSurgeUntil > nowMs;
}

export function getEffectiveTreeOverchargeStep(state: ChristmasEventState): number {
	return state.treeOverchargeStepOverride ?? DEFAULT_TREE_OVERCHARGE_STEP;
}

export interface ActiveOrnamentEffect {
	key: OrnamentKey;
	gilded: boolean;
}

export function getActiveOrnamentForUser(userId: string, now = new Date()): OrnamentKey | null {
	const state = getChristmasState();
	if (state.phaseOverride === null && isAfterChristmas2026End(now)) {
		return null;
	}
	if (!isChristmasActive(state, now)) {
		return null;
	}
	return state.users[userId]?.activeOrnament ?? null;
}

export function getActiveOrnamentsForUser(
	user: MUser,
	state = getChristmasState(),
	now = new Date()
): ActiveOrnamentEffect[] {
	if (state.phaseOverride === null && isAfterChristmas2026End(now)) {
		return [];
	}
	if (!isChristmasActive(state, now)) {
		return [];
	}
	const uState = state.users[user.id];
	if (!uState) return [];

	const keys: OrnamentKey[] = [];
	if (uState.activeOrnament) {
		keys.push(uState.activeOrnament);
	}
	if (
		uState.secondaryOrnament &&
		uState.secondaryOrnament !== uState.activeOrnament &&
		user.bank.amount(BSOItem.NORTH_STAR_ORNAMENT) >= 1
	) {
		keys.push(uState.secondaryOrnament);
	}

	const active: ActiveOrnamentEffect[] = [];
	for (const key of keys) {
		const def = ORNAMENTS[key];
		if (!def) continue;
		if (user.bank.amount(def.gildedItemId) >= 1) {
			active.push({ key, gilded: true });
		} else if (user.bank.amount(def.itemId) >= 1) {
			active.push({ key, gilded: false });
		}
	}
	return active;
}

export function hasOrnamentEffect(
	activeOrnaments: ActiveOrnamentEffect[],
	key: OrnamentKey
): ActiveOrnamentEffect | undefined {
	return activeOrnaments.find(o => o.key === key);
}

export async function recordSmokeyVariantDrop(
	variant: 'aurora' | 'ember' | null,
	userId?: string,
	incrementChaseCount = true
): Promise<void> {
	if (!variant && (!userId || !incrementChaseCount)) return;
	await withChristmasLock(async () => {
		const state = getChristmasState();
		if (variant === 'aurora') state.auroraSmokeyDroppedCount += 1;
		if (variant === 'ember') state.emberSmokeyDroppedCount += 1;
		if (userId && incrementChaseCount) {
			const uState = getOrCreateUserState(state, userId);
			uState.chaseDropCount += 1;
		}
		saveChristmasState(state);
	});
}

export async function applyChristmasTripSpeedBonus(task: {
	userID: string;
	type: string;
	duration: number;
	users?: string[];
}): Promise<void> {
	const needsCoalBoxCheck = COAL_BOX_SPEED_ACTIVITY_TYPES.has(task.type);
	const state = CHRISTMAS_2026_ENABLED ? getChristmasState() : null;
	const christmasActive =
		state !== null &&
		task.type !== 'BossEvent' &&
		!(state.phaseOverride === null && isAfterChristmas2026End()) &&
		isChristmasActive(state);
	const uState = christmasActive ? state.users[task.userID] : undefined;
	const hasDasherSlot =
		uState !== undefined && (uState.activeOrnament === 'dasher' || uState.secondaryOrnament === 'dasher');

	if (!needsCoalBoxCheck && !hasDasherSlot) return;

	const user = await mUserFetch(task.userID).catch(() => null);
	if (!user) return;

	if (needsCoalBoxCheck && user.allItemsOwned.has(BSOItem.BOTTOMLESS_COAL_BOX)) {
		task.duration = Math.max(Time.Second * 5, Math.floor(reduceNumByPercent(task.duration, 8)));
	}

	if (christmasActive && hasDasherSlot) {
		const active = getActiveOrnamentsForUser(user, state);
		const dasher = hasOrnamentEffect(active, 'dasher');
		if (dasher) {
			const isSolo = !task.users || task.users.length <= 1;
			if (dasher.gilded) {
				task.duration = Math.max(Time.Second * 5, Math.floor(reduceNumByPercent(task.duration, 12)));
			} else if (isSolo) {
				task.duration = Math.max(Time.Second * 5, Math.floor(reduceNumByPercent(task.duration, 10)));
			}
		}
	}
}

export function getTreeThresholds(state: ChristmasEventState): number[] {
	if (state.treeThresholdsOverride && state.treeThresholdsOverride.length === DEFAULT_TREE_TIERS.length) {
		return state.treeThresholdsOverride;
	}
	return DEFAULT_TREE_TIERS.map(t => t.defaultThreshold);
}

export interface ScoreBreakdown {
	advent: number;
	tree: number;
	gifting: number;
	workshop: number;
	clAndOrnaments: number;
	krampus: number;
	northPole: number;
	total: number;
}

export function computeUserScore(u: ChristmasUserState, clUniqueCount: number): ScoreBreakdown {
	const onTimeSet = new Set(u.onTimeDays);
	const catchupCount = u.claimedDays.filter(d => !onTimeSet.has(d)).length;
	const adventRaw =
		u.onTimeDays.length * LEADERBOARD_POINTS.adventOnTime +
		catchupCount * LEADERBOARD_POINTS.adventCatchup +
		u.claimedStreakMilestones.length * LEADERBOARD_POINTS.adventStreakMilestone;
	const advent = Math.min(LEADERBOARD_CAPS.advent, adventRaw);

	const tree = Math.min(LEADERBOARD_CAPS.tree, u.treeBaublesDonated * LEADERBOARD_POINTS.treePerBauble);
	const gifting = Math.min(LEADERBOARD_CAPS.gifting, u.giftedRecipients.length * LEADERBOARD_POINTS.giftingPerUnique);
	const workshop = Math.min(LEADERBOARD_CAPS.workshop, u.workshopCrafted * LEADERBOARD_POINTS.workshopPerCraft);
	const clAndOrnaments = Math.min(
		LEADERBOARD_CAPS.clAndOrnaments,
		clUniqueCount * LEADERBOARD_POINTS.clPerUnique + u.usedOrnaments.length * LEADERBOARD_POINTS.ornamentPerUnique
	);
	const summonPts =
		Math.min(LEADERBOARD_CAPS.krampusMaxSummons, u.krampusSummons) * LEADERBOARD_POINTS.krampusPerSummon;
	const krampus = u.krampusBasePointsEarned + u.krampusOvercapPointsEarned + summonPts;

	const antiSantaKillPts =
		Math.min(LEADERBOARD_POINTS.antiSantaMaxScoredKills, u.antiSantaKills) * LEADERBOARD_POINTS.antiSantaKill;
	const antiSantaSummonPts =
		Math.min(LEADERBOARD_POINTS.antiSantaMaxSummons, u.antiSantaSummons) * LEADERBOARD_POINTS.antiSantaSummon;
	const upgradeCraftPts = u.craftedPart2Upgrades.length * LEADERBOARD_POINTS.part2UpgradeCraft;
	const dailyActivityPts =
		Math.min(LEADERBOARD_POINTS.part2DailyActivityMax, u.snowglobeShakes + u.holidaySpiritFills) *
		LEADERBOARD_POINTS.part2DailyActivity;
	const northPole = Math.min(
		LEADERBOARD_CAPS.northPole,
		antiSantaKillPts + antiSantaSummonPts + upgradeCraftPts + dailyActivityPts
	);

	const total = advent + tree + gifting + workshop + clAndOrnaments + krampus + northPole;
	return { advent, tree, gifting, workshop, clAndOrnaments, krampus, northPole, total };
}

export function countUserChristmas2026CL(user: MUser): number {
	let count = 0;
	for (const id of CHRISTMAS_2026_CL_ITEMS) {
		if (user.cl.has(id)) count++;
	}
	return count;
}

export interface LeaderboardEntry {
	userId: string;
	breakdown: ScoreBreakdown;
	krampusKills: number;
	onTimeDays: number;
	lastScoreUpdateAt: number;
}

export async function buildChristmasLeaderboard(state: ChristmasEventState): Promise<LeaderboardEntry[]> {
	const entries: LeaderboardEntry[] = [];
	for (const [userId, uState] of Object.entries(state.users)) {
		const user = await mUserFetch(userId).catch(() => null);
		const clCount = user ? countUserChristmas2026CL(user) : 0;
		const breakdown = computeUserScore(uState, clCount);
		if (breakdown.total <= 0) continue;
		entries.push({
			userId,
			breakdown,
			krampusKills: uState.krampusKills,
			onTimeDays: uState.onTimeDays.length,
			lastScoreUpdateAt: uState.lastScoreUpdateAt || Number.MAX_SAFE_INTEGER
		});
	}

	entries.sort((a, b) => {
		if (b.breakdown.total !== a.breakdown.total) return b.breakdown.total - a.breakdown.total;
		if (b.krampusKills !== a.krampusKills) return b.krampusKills - a.krampusKills;
		if (b.onTimeDays !== a.onTimeDays) return b.onTimeDays - a.onTimeDays;
		return a.lastScoreUpdateAt - b.lastScoreUpdateAt;
	});

	return entries;
}
