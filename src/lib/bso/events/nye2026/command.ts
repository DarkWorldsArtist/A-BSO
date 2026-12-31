import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	getNyeEventDayKey,
	isBeforeNyeEventStart,
	isNewYearsDayOrLater,
	isNyeEventActive,
	NYE_2026_ENABLED,
	NYE_DAILY_RECEIVED_VISIT_CAP,
	NYE_EVENT_END_MS,
	NYE_EVENT_START_MS,
	NYE_GROWING_PARTYHAT_STAGES,
	NYE_MAX_SPARKS,
	NYE_NEW_YEARS_DAY_MS,
	NYE_VISIT_COOLDOWN_MS,
	NYE_VISIT_CRACKER_RATE,
	NYE_VISIT_RECIPIENT_SPARKS,
	NYE_VISIT_SENDER_SPARKS
} from '@/lib/bso/events/nye2026/constants.js';
import { NYE_DIALOGUE, NYE_VISIT_FLAVORS } from '@/lib/bso/events/nye2026/dialogue.js';
import {
	awardNyeSparksAndUnlockStages,
	getNyeState,
	getOrCreateNyeUserState,
	saveNyeState,
	withNyeLock
} from '@/lib/bso/events/nye2026/state.js';
import { NyeVisitGiftTable } from '@/lib/bso/events/nye2026/tables.js';

import { randArrItem, roll } from 'node-rng';
import { Bank } from 'oldschooljs';

function renderProgressBar(current: number, target: number, width = 20): string {
	const ratio = target <= 0 ? 1 : Math.min(1, Math.max(0, current / target));
	const filled = Math.round(ratio * width);
	return `[${'#'.repeat(filled)}${'-'.repeat(width - filled)}] ${Math.floor(ratio * 100)}%`;
}

export const nyeCommand = defineCommand({
	name: 'nye',
	description: "Check your New Year's event progress, or visit a friend to share New Year luck.",
	options: [
		{
			type: 'User',
			name: 'visit',
			description: 'Visit another player to share New Year luck and earn sparks.',
			required: false
		}
	],
	run: async ({ options, user, interaction }) => {
		if (!NYE_2026_ENABLED) {
			return NYE_DIALOGUE.eventInactive;
		}

		const nowMs = Date.now();
		if (isBeforeNyeEventStart(nowMs)) {
			return NYE_DIALOGUE.eventNotStarted(Math.floor(NYE_EVENT_START_MS / 1000));
		}

		if (!isNyeEventActive(nowMs)) {
			if (options.visit) {
				return NYE_DIALOGUE.eventEnded;
			}
			const state = getNyeState();
			const existing = state.users[user.id];
			if (!existing) {
				return NYE_DIALOGUE.eventEnded;
			}
			const unlocked = NYE_GROWING_PARTYHAT_STAGES.filter(s => existing.claimedStages.includes(s.stage)).map(
				s => s.name
			);
			return [
				NYE_DIALOGUE.eventEnded,
				`Your final Sparks: **${existing.sparks.toLocaleString()}**`,
				`Unlocked partyhats: ${unlocked.length > 0 ? unlocked.join(', ') : 'None'}`,
				`Visits: **${existing.visitsSent}** sent, **${existing.visitsReceived}** received`
			].join('\n');
		}

		await interaction.defer();

		if (options.visit) {
			if (options.visit.user.bot) {
				return NYE_DIALOGUE.visitBot;
			}
			if (options.visit.user.id === user.id) {
				return NYE_DIALOGUE.visitSelf;
			}

			const recipient = await mUserFetch(options.visit.user.id);
			if (await recipient.isBlacklisted()) {
				return NYE_DIALOGUE.visitBlacklisted;
			}

			const dayKey = getNyeEventDayKey(nowMs);
			let errorMessage: string | null = null;
			const visitorLoot = new Bank();
			const recipientLoot = new Bank();
			let recipientCapped = false;

			await withNyeLock(async () => {
				const state = getNyeState();
				const visitorState = getOrCreateNyeUserState(state, user.id);

				if (visitorState.lastVisitAt > 0 && nowMs - visitorState.lastVisitAt < NYE_VISIT_COOLDOWN_MS) {
					const readyUnix = Math.ceil((visitorState.lastVisitAt + NYE_VISIT_COOLDOWN_MS) / 1000);
					errorMessage = NYE_DIALOGUE.visitOnCooldown(readyUnix);
					return;
				}

				const visitedToday = visitorState.visitedByDay[dayKey] ?? [];
				if (visitedToday.includes(recipient.id)) {
					errorMessage = NYE_DIALOGUE.visitAlreadyVisitedToday(recipient.badgedUsername);
					return;
				}

				visitorState.lastVisitAt = nowMs;
				visitorState.visitedByDay[dayKey] = [...visitedToday, recipient.id];
				visitorState.visitsSent += 1;

				visitorLoot.add(NyeVisitGiftTable.roll(1));
				if (roll(NYE_VISIT_CRACKER_RATE)) {
					visitorLoot.add(BSOItem.NEW_YEARS_CRACKER, 1);
				}
				const visitorUnlock = awardNyeSparksAndUnlockStages(visitorState, NYE_VISIT_SENDER_SPARKS);
				if (visitorUnlock.rewardBank.length > 0) {
					visitorLoot.add(visitorUnlock.rewardBank);
				}

				const recipientState = getOrCreateNyeUserState(state, recipient.id);
				const receivedToday = recipientState.receivedVisitsByDay[dayKey] ?? 0;
				recipientCapped = receivedToday >= NYE_DAILY_RECEIVED_VISIT_CAP;
				recipientState.receivedVisitsByDay[dayKey] = receivedToday + 1;
				recipientState.visitsReceived += 1;

				recipientLoot.add(NyeVisitGiftTable.roll(1));
				if (!recipientCapped) {
					if (roll(NYE_VISIT_CRACKER_RATE)) {
						recipientLoot.add(BSOItem.NEW_YEARS_CRACKER, 1);
					}
					const recipientUnlock = awardNyeSparksAndUnlockStages(recipientState, NYE_VISIT_RECIPIENT_SPARKS);
					if (recipientUnlock.rewardBank.length > 0) {
						recipientLoot.add(recipientUnlock.rewardBank);
					}
				}

				saveNyeState(state);
			});

			if (errorMessage) {
				return errorMessage;
			}

			await user.addItemsToBank({ items: visitorLoot, collectionLog: true });
			await recipient.addItemsToBank({ items: recipientLoot, collectionLog: true });

			const flavor = randArrItem(NYE_VISIT_FLAVORS) ?? NYE_VISIT_FLAVORS[0];
			return NYE_DIALOGUE.visitMessage({
				visitorName: user.badgedUsername,
				recipientName: recipient.badgedUsername,
				flavor,
				visitorLootText: visitorLoot.toString(),
				recipientLootText: recipientLoot.toString(),
				visitorSparks: NYE_VISIT_SENDER_SPARKS,
				recipientSparks: NYE_VISIT_RECIPIENT_SPARKS,
				recipientCapped
			});
		}

		const claimedBank = new Bank();
		let justClaimedNewYearsDay = false;
		let sparks = 0;
		let claimedStages: number[] = [];
		let claimedNewYearsDayCracker = false;
		let lastVisitAt = 0;
		let visitsSent = 0;
		let visitsReceived = 0;

		await withNyeLock(async () => {
			const state = getNyeState();
			const uState = getOrCreateNyeUserState(state, user.id);
			let dirty = false;

			const { rewardBank } = awardNyeSparksAndUnlockStages(uState, 0);
			if (rewardBank.length > 0) {
				claimedBank.add(rewardBank);
				dirty = true;
			}

			if (isNewYearsDayOrLater(nowMs) && !uState.claimedNewYearsDayCracker) {
				uState.claimedNewYearsDayCracker = true;
				claimedBank.add(BSOItem.NEW_YEARS_CRACKER, 1);
				justClaimedNewYearsDay = true;
				dirty = true;
			}

			sparks = uState.sparks;
			claimedStages = [...uState.claimedStages];
			claimedNewYearsDayCracker = uState.claimedNewYearsDayCracker;
			lastVisitAt = uState.lastVisitAt;
			visitsSent = uState.visitsSent;
			visitsReceived = uState.visitsReceived;

			if (dirty) {
				saveNyeState(state);
			}
		});

		if (claimedBank.length > 0) {
			await user.addItemsToBank({ items: claimedBank, collectionLog: true });
		}

		const endUnix = Math.floor(NYE_EVENT_END_MS / 1000);
		const midnightUnix = Math.floor(NYE_NEW_YEARS_DAY_MS / 1000);
		const lines: string[] = [
			"**New Year's Event (2026 - 2027)**",
			`Event ends <t:${endUnix}:R> (<t:${endUnix}:F>).`
		];

		if (claimedBank.length > 0) {
			lines.push('', NYE_DIALOGUE.statusClaimedItems(claimedBank.toString()));
			if (justClaimedNewYearsDay) {
				lines.push(NYE_DIALOGUE.statusNewYearsDayReadyNote);
			}
		}

		lines.push(
			'',
			`Sparks: **${sparks.toLocaleString()}/${NYE_MAX_SPARKS.toLocaleString()}** \`${renderProgressBar(sparks, NYE_MAX_SPARKS)}\``,
			'Growing Partyhat Stages:'
		);

		for (const stageDef of NYE_GROWING_PARTYHAT_STAGES) {
			const isUnlocked = claimedStages.includes(stageDef.stage);
			const bonusText = stageDef.bonusCrackers > 0 ? ` (+${stageDef.bonusCrackers} New Year's cracker)` : '';
			const statusText = isUnlocked ? 'Unlocked' : `${stageDef.sparksRequired} Sparks`;
			lines.push(`- Stage ${stageDef.stage}: **${stageDef.name}**${bonusText} (${statusText})`);
		}

		lines.push('');
		if (claimedNewYearsDayCracker) {
			lines.push(NYE_DIALOGUE.statusNewYearsDayClaimed);
		} else {
			lines.push(NYE_DIALOGUE.statusNewYearsDayCountdown(midnightUnix));
		}

		if (lastVisitAt > 0 && nowMs - lastVisitAt < NYE_VISIT_COOLDOWN_MS) {
			const readyUnix = Math.ceil((lastVisitAt + NYE_VISIT_COOLDOWN_MS) / 1000);
			lines.push(NYE_DIALOGUE.statusVisitCooldown(readyUnix));
		} else {
			lines.push(NYE_DIALOGUE.statusVisitReady);
		}
		lines.push(`Visits: **${visitsSent}** sent, **${visitsReceived}** received.`);
		lines.push('', NYE_DIALOGUE.statusFooter);

		return lines.join('\n');
	}
});
