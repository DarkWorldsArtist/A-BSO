import { BSOItem } from '@/lib/bso/BSOItem.js';
import { NYE_GROWING_PARTYHAT_STAGES, type NyePartyhatStage } from '@/lib/bso/events/nye2026/constants.js';

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Bank } from 'oldschooljs';

export interface NyeUserState {
	sparks: number;
	claimedStages: number[];
	claimedNewYearsDayCracker: boolean;
	lastVisitAt: number;
	visitedByDay: Record<string, string[]>;
	receivedVisitsByDay: Record<string, number>;
	visitsSent: number;
	visitsReceived: number;
}

export interface NyeEventState {
	users: Record<string, NyeUserState>;
}

const STATE_FILE_PATH = path.resolve('data/bso/nye-2026.json');

let stateLock: Promise<void> = Promise.resolve();
let memoryState: NyeEventState | null = null;

export async function withNyeLock<T>(fn: () => Promise<T>): Promise<T> {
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

export function createDefaultNyeUserState(): NyeUserState {
	return {
		sparks: 0,
		claimedStages: [],
		claimedNewYearsDayCracker: false,
		lastVisitAt: 0,
		visitedByDay: {},
		receivedVisitsByDay: {},
		visitsSent: 0,
		visitsReceived: 0
	};
}

function createDefaultNyeState(): NyeEventState {
	return {
		users: {}
	};
}

export function getNyeState(): NyeEventState {
	if (process.env.TEST && memoryState) {
		return structuredClone(memoryState);
	}
	if (!existsSync(STATE_FILE_PATH)) {
		return createDefaultNyeState();
	}
	try {
		const raw = readFileSync(STATE_FILE_PATH, 'utf-8');
		const parsed = JSON.parse(raw) as Partial<NyeEventState>;
		const users: Record<string, NyeUserState> = {};
		if (parsed.users && typeof parsed.users === 'object') {
			for (const [uid, u] of Object.entries(parsed.users)) {
				users[uid] = {
					...createDefaultNyeUserState(),
					...u,
					claimedStages: Array.isArray(u.claimedStages) ? u.claimedStages : [],
					visitedByDay: u.visitedByDay && typeof u.visitedByDay === 'object' ? u.visitedByDay : {},
					receivedVisitsByDay:
						u.receivedVisitsByDay && typeof u.receivedVisitsByDay === 'object' ? u.receivedVisitsByDay : {}
				};
			}
		}
		return { users };
	} catch {
		return createDefaultNyeState();
	}
}

export function saveNyeState(state: NyeEventState): void {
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

export function getOrCreateNyeUserState(state: NyeEventState, userId: string): NyeUserState {
	let entry = state.users[userId];
	if (!entry) {
		entry = createDefaultNyeUserState();
		state.users[userId] = entry;
	}
	return entry;
}

export function awardNyeSparksAndUnlockStages(
	userState: NyeUserState,
	sparksToAdd: number
): {
	unlockedStages: NyePartyhatStage[];
	rewardBank: Bank;
} {
	if (sparksToAdd > 0) {
		userState.sparks += sparksToAdd;
	}

	const unlockedStages: NyePartyhatStage[] = [];
	const rewardBank = new Bank();

	for (const stageDef of NYE_GROWING_PARTYHAT_STAGES) {
		if (userState.sparks < stageDef.sparksRequired) continue;
		if (userState.claimedStages.includes(stageDef.stage)) continue;

		userState.claimedStages.push(stageDef.stage);
		unlockedStages.push(stageDef);
		rewardBank.add(stageDef.itemId, 1);
		if (stageDef.bonusCrackers > 0) {
			rewardBank.add(BSOItem.NEW_YEARS_CRACKER, stageDef.bonusCrackers);
		}
	}

	return { unlockedStages, rewardBank };
}
