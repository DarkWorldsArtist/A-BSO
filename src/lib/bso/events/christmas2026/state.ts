import {
	CHRISTMAS_2026_CL_ITEMS,
	CHRISTMAS_2026_ENABLED,
	type ChristmasPhase,
	computeNaturalAdventDay,
	computeNaturalModifier,
	computeNaturalPhase,
	type DailyModifierKey,
	DEFAULT_TREE_TIERS,
	getChristmasESTTime,
	isAfterChristmas2026End,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	type OrnamentKey
} from '@/lib/bso/events/christmas2026/constants.js';

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { reduceNumByPercent, Time } from '@oldschoolgg/toolkit';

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
	usedOrnaments: OrnamentKey[];
	krampusKills: number;
	krampusEnragedKills: number;
	krampusSummons: number;
	krampusScoredKills: number;
	krampusScoredEnragedKills: number;
	krampusBasePointsEarned: number;
	krampusOvercapPointsEarned: number;
	dailyTreeTickets: Record<string, number>;
	dailyKrampusTickets: Record<string, number>;
	dailyKrampusScoredKills: Record<string, number>;
	lastScoreUpdateAt: number;
}

export interface ChristmasEventState {
	phaseOverride: ChristmasPhase | null;
	dayOverride: number | null;
	modifierOverride: DailyModifierKey | null;
	treeThresholdsOverride: number[] | null;
	treeTotalBaubles: number;
	treeUnlockedTiers: number[];
	lastBossSpawnAt: number | null;
	nextScheduledBossAt: number | null;
	totalServerKrampusKills: number;
	phase4KillMilestoneCounter: number;
	trophiesAwarded: boolean;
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
		usedOrnaments: [],
		krampusKills: 0,
		krampusEnragedKills: 0,
		krampusSummons: 0,
		krampusScoredKills: 0,
		krampusScoredEnragedKills: 0,
		krampusBasePointsEarned: 0,
		krampusOvercapPointsEarned: 0,
		dailyTreeTickets: {},
		dailyKrampusTickets: {},
		dailyKrampusScoredKills: {},
		lastScoreUpdateAt: 0
	};
}

function createDefaultState(): ChristmasEventState {
	return {
		phaseOverride: null,
		dayOverride: null,
		modifierOverride: null,
		treeThresholdsOverride: null,
		treeTotalBaubles: 0,
		treeUnlockedTiers: [],
		lastBossSpawnAt: null,
		nextScheduledBossAt: null,
		totalServerKrampusKills: 0,
		phase4KillMilestoneCounter: 0,
		trophiesAwarded: false,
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
				users[uid] = { ...createDefaultUserState(), ...u };
			}
		}
		return {
			...base,
			...parsed,
			treeUnlockedTiers: parsed.treeUnlockedTiers ?? [],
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

	const total = advent + tree + gifting + workshop + clAndOrnaments + krampus;
	return { advent, tree, gifting, workshop, clAndOrnaments, krampus, total };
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
