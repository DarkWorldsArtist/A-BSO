import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	isNyeEventActive,
	NYE_CRACKER_OPEN_SPARKS,
	NYE_PATRON_PARTYHAT_RATE
} from '@/lib/bso/events/nye2026/constants.js';
import { NYE_DIALOGUE } from '@/lib/bso/events/nye2026/dialogue.js';
import {
	awardNyeSparksAndUnlockStages,
	getNyeState,
	getOrCreateNyeUserState,
	saveNyeState,
	withNyeLock
} from '@/lib/bso/events/nye2026/state.js';

import { Events } from '@oldschoolgg/toolkit';
import { roll } from 'node-rng';
import { Bank, Items, LootTable } from 'oldschooljs';

import type { UnifiedOpenable } from '@/lib/openables.js';

export const NyePatronPartyhatTable = new LootTable()
	.add(BSOItem.WIZARD_PARTYHAT)
	.add(BSOItem.WEBBED_PARTYHAT)
	.add(BSOItem.GINGERBREAD_HOUSE_PARTYHAT)
	.add(BSOItem.MONKEY_PARTYHAT)
	.add(BSOItem.TARTAN_PARTYHAT);

export const NyeFirelighterTable = new LootTable()
	.add('Red firelighter', [2, 5])
	.add('Green firelighter', [2, 5])
	.add('Blue firelighter', [2, 5])
	.add('Purple firelighter', [2, 5])
	.add('White firelighter', [2, 5]);

export const NyeCrackerFillerTable = new LootTable()
	.add(BSOItem.FIREWORKS, [1, 3], 6)
	.add(BSOItem.SPARKLER, [1, 3], 6)
	.add(BSOItem.PARTY_POPPER, [1, 3], 5)
	.add(BSOItem.PARTY_HORN, [1, 2], 4)
	.add(BSOItem.PARTY_CAKE, [1, 2], 4)
	.add(NyeFirelighterTable, 1, 5)
	.add('Coal', [10, 30], 4)
	.add('Coins', [5_000_000, 25_000_000], 6);

export const NyeVisitGiftTable = new LootTable()
	.add(BSOItem.FIREWORKS, 1, 4)
	.add(BSOItem.SPARKLER, 1, 4)
	.add(BSOItem.PARTY_POPPER, 1, 4)
	.add(BSOItem.PARTY_HORN, 1, 3)
	.add(BSOItem.PARTY_CAKE, 1, 3)
	.add('Red firelighter', [1, 2], 2)
	.add('Green firelighter', [1, 2], 2)
	.add('Blue firelighter', [1, 2], 2)
	.add('Purple firelighter', [1, 2], 2)
	.add('White firelighter', [1, 2], 2)
	.add('Coal', [3, 8], 3);

export const nye2026Openables: UnifiedOpenable[] = [
	{
		name: "New Year's cracker",
		id: BSOItem.NEW_YEARS_CRACKER,
		openedItem: Items.getOrThrow(BSOItem.NEW_YEARS_CRACKER),
		aliases: ["new year's cracker", 'new years cracker', 'nye cracker', 'firework cracker'],
		smokeyApplies: false,
		allItems: [...NyePatronPartyhatTable.allItems, ...NyeCrackerFillerTable.allItems],
		output: async ({ quantity, user, simulated }) => {
			const bank = new Bank();
			const pulledPatronHats: string[] = [];

			for (let i = 0; i < quantity; i++) {
				if (roll(NYE_PATRON_PARTYHAT_RATE)) {
					const hatRoll = NyePatronPartyhatTable.roll(1);
					bank.add(hatRoll);
					for (const [item] of hatRoll.items()) {
						pulledPatronHats.push(item.name);
					}
				} else {
					bank.add(NyeCrackerFillerTable.roll(1));
				}
			}

			if (simulated) {
				return { bank };
			}

			for (const hatName of pulledPatronHats) {
				globalClient.emit(
					Events.ServerNotification,
					NYE_DIALOGUE.patronPartyhatServerNotification(user.badgedUsername, hatName)
				);
			}

			let message: string | undefined;
			if (isNyeEventActive()) {
				const sparksEarned = quantity * NYE_CRACKER_OPEN_SPARKS;
				let unlockedNames: string[] = [];

				await withNyeLock(async () => {
					const state = getNyeState();
					const uState = getOrCreateNyeUserState(state, user.id);
					const { unlockedStages, rewardBank } = awardNyeSparksAndUnlockStages(uState, sparksEarned);
					if (rewardBank.length > 0) {
						bank.add(rewardBank);
						unlockedNames = unlockedStages.map(s => s.name);
					}
					saveNyeState(state);
				});

				message = NYE_DIALOGUE.crackerSparksGain(sparksEarned, unlockedNames);
			}

			return { bank, message };
		}
	}
];
