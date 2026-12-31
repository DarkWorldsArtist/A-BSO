import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	isNyeEventActive,
	MIN_NYE_TRIP_DURATION_MS,
	NYE_FIRE_ACTIVITY_TYPES,
	NYE_FIRE_BONUS_MULT,
	NYE_TRIP_CRACKER_BASE_MINUTES,
	NYE_TRIP_CRACKER_FIRE_MINUTES
} from '@/lib/bso/events/nye2026/constants.js';
import { NYE_DIALOGUE } from '@/lib/bso/events/nye2026/dialogue.js';
import {
	awardNyeSparksAndUnlockStages,
	getNyeState,
	getOrCreateNyeUserState,
	saveNyeState,
	withNyeLock
} from '@/lib/bso/events/nye2026/state.js';

import { Time } from '@oldschoolgg/toolkit';
import { percentChance, roll } from 'node-rng';
import { Bank } from 'oldschooljs';

import type { ActivityTaskData } from '@/lib/types/minions.js';

function rollPerMinuteLinear(minutes: number, denom: number, onHit: () => void): void {
	if (minutes <= 0 || denom <= 0) return;
	const whole = Math.floor(minutes);
	const frac = minutes - whole;
	for (let i = 0; i < whole; i++) {
		if (roll(denom)) onHit();
	}
	if (frac > 0 && percentChance((frac / denom) * 100)) {
		onHit();
	}
}

function rollTripCrackers(minutes: number, isFire: boolean): number {
	const denom = isFire ? NYE_TRIP_CRACKER_FIRE_MINUTES : NYE_TRIP_CRACKER_BASE_MINUTES;
	let crackers = 0;
	rollPerMinuteLinear(minutes, denom, () => {
		crackers += 1;
	});
	return crackers;
}

export async function handleNyeTripFinish({
	data,
	user,
	messages
}: {
	data: ActivityTaskData;
	user: MUser;
	messages: string[];
}): Promise<{ itemsToAddWithCL?: Bank } | undefined> {
	if (!isNyeEventActive()) return;
	if (data.duration < MIN_NYE_TRIP_DURATION_MS) return;

	const exactMinutes = data.duration / Time.Minute;
	const isFire = NYE_FIRE_ACTIVITY_TYPES.has(data.type);
	const sparksPerUser = Math.max(1, Math.round(exactMinutes * (isFire ? NYE_FIRE_BONUS_MULT : 1)));

	const groupUserIds: string[] =
		'users' in data && Array.isArray(data.users) && data.users.length > 1
			? Array.from(new Set(data.users.filter(id => id !== user.id)))
			: [];
	const allUserIds = [user.id, ...groupUserIds];

	const lootByUser = new Map<string, Bank>();
	for (const uid of allUserIds) {
		const b = new Bank();
		const crackers = rollTripCrackers(exactMinutes, isFire);
		if (crackers > 0) {
			b.add(BSOItem.NEW_YEARS_CRACKER, crackers);
		}
		lootByUser.set(uid, b);
	}

	await withNyeLock(async () => {
		const state = getNyeState();
		for (const uid of allUserIds) {
			const uState = getOrCreateNyeUserState(state, uid);
			const { rewardBank } = awardNyeSparksAndUnlockStages(uState, sparksPerUser);
			if (rewardBank.length > 0) {
				const existing = lootByUser.get(uid) ?? new Bank();
				existing.add(rewardBank);
				lootByUser.set(uid, existing);
			}
		}
		saveNyeState(state);
	});

	const leaderLoot = lootByUser.get(user.id) ?? new Bank();

	if (groupUserIds.length === 0) {
		const parts = [NYE_DIALOGUE.tripSparksAndFireNote(sparksPerUser, isFire)];
		if (leaderLoot.length > 0) {
			parts.push(leaderLoot.toString());
		}
		messages.push(NYE_DIALOGUE.tripRewards(parts.join(', ')));
		if (leaderLoot.length === 0) return;
		return { itemsToAddWithCL: leaderLoot };
	}

	const summaryParts: string[] = [];
	if (leaderLoot.length > 0) {
		summaryParts.push(`${user.badgedUsername}: ${leaderLoot}`);
	}

	for (const memberId of groupUserIds) {
		const memberLoot = lootByUser.get(memberId);
		if (!memberLoot || memberLoot.length === 0) continue;
		const member = await mUserFetch(memberId);
		await member.addItemsToBank({ items: memberLoot, collectionLog: true });
		if (summaryParts.length < 6) {
			summaryParts.push(`${member.badgedUsername}: ${memberLoot}`);
		}
	}

	const sparksNote = NYE_DIALOGUE.tripSparksAndFireNote(sparksPerUser, isFire);
	if (summaryParts.length > 0) {
		const extraNote = groupUserIds.length + 1 > 6 ? NYE_DIALOGUE.tripGroupExtraNote : '';
		messages.push(NYE_DIALOGUE.tripGroupRewards(`${sparksNote} | ${summaryParts.join(' | ')}`, extraNote));
	} else {
		messages.push(NYE_DIALOGUE.tripRewards(sparksNote));
	}

	if (leaderLoot.length === 0) return;
	return { itemsToAddWithCL: leaderLoot };
}
