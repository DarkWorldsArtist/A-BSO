import { CASCADING_TROPHIES } from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	buildChristmasLeaderboard,
	getChristmasState,
	type LeaderboardEntry,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';

import { noOp } from '@oldschoolgg/toolkit';
import { Bank } from 'oldschooljs';

import { Channel } from '@/lib/constants.js';

export function getCompetitionRank(leaderboard: LeaderboardEntry[], index: number): number {
	const score = leaderboard[index].breakdown.total;
	let rank = index + 1;
	while (rank > 1 && leaderboard[rank - 2].breakdown.total === score) {
		rank--;
	}
	return rank;
}

export function getTrophiesForRank(rank: number): readonly number[] {
	if (rank === 1) return CASCADING_TROPHIES.first;
	if (rank === 2) return CASCADING_TROPHIES.second;
	if (rank === 3) return CASCADING_TROPHIES.third;
	if (rank <= 10) return CASCADING_TROPHIES.topTen;
	return CASCADING_TROPHIES.participant;
}

export function getProjectedTrophyLabel(rank: number): string {
	if (rank === 1) return 'Platinized + all lower trophies';
	if (rank === 2) return 'Gilded + all lower trophies';
	if (rank === 3) return 'Silvered + all lower trophies';
	if (rank <= 10) return 'Burnished + Regular trophy';
	return 'Xmas trophy';
}

export async function awardChristmasTrophies({ dryRun }: { dryRun: boolean }): Promise<string> {
	return withChristmasLock(async () => {
		const state = getChristmasState();
		if (!dryRun && state.trophiesAwarded) {
			return 'Christmas 2026 trophies have already been awarded.';
		}

		const leaderboard = await buildChristmasLeaderboard(state);
		if (leaderboard.length === 0) {
			return 'No eligible Christmas 2026 participants found.';
		}

		const previewLines: string[] = [];
		let topTierCount = 0;
		for (let i = 0; i < leaderboard.length; i++) {
			const entry = leaderboard[i];
			const rank = getCompetitionRank(leaderboard, i);
			const trophyIds = getTrophiesForRank(rank);
			const loot = new Bank();
			for (const id of trophyIds) {
				loot.add(id, 1);
			}
			const user = await mUserFetch(entry.userId);
			if (!dryRun) {
				await user.addItemsToBank({ items: loot, collectionLog: false });
			}
			if (rank <= 10) {
				topTierCount += 1;
				previewLines.push(`#${rank} **${user.badgedUsername}** (${entry.breakdown.total} pts): ${loot}`);
			}
		}

		const restCount = Math.max(0, leaderboard.length - topTierCount);
		if (restCount > 0) {
			previewLines.push(
				`And ${restCount} other participant${restCount === 1 ? '' : 's'} received 1x Xmas trophy.`
			);
		}

		if (!dryRun) {
			state.trophiesAwarded = true;
			for (const u of Object.values(state.users)) {
				u.activeOrnament = null;
			}
			saveChristmasState(state);

			await globalClient
				.sendMessage(Channel.ChristmasChannel, {
					content: CHRISTMAS_DIALOGUE.trophyAnnouncement(previewLines).slice(0, 1950),
					allowedMentions: { users: [] }
				})
				.catch(noOp);

			return `Awarded cascading Xmas trophies to ${leaderboard.length} participants.\n\n${previewLines.join('\n')}`;
		}

		return `**Dry Run - Projected Christmas 2026 Trophy Payout (${leaderboard.length} participants):**\n${previewLines.join('\n')}`;
	});
}
