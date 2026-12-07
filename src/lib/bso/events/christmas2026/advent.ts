import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	ADVENT_CATCHUP_BAUBLE_COST,
	CHRISTMAS_2026_ENABLED,
	DAILY_MODIFIERS,
	FESTIVE_EATABLES,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	type ChristmasEventState,
	type ChristmasUserState,
	getChristmasState,
	getEffectiveAdventDay,
	getEffectiveModifier,
	getOrCreateUserState,
	isChristmasActive,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';

import { ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';
import { noOp } from '@oldschoolgg/toolkit';
import { Bank } from 'oldschooljs';

import chatHeadImage from '@/lib/canvas/chatHeadImage.js';

export interface AdventDayDef {
	day: number;
	title: string;
	flavor: string;
	rewards: () => Bank;
	chatHead?: 'santa' | 'antiSanta';
	chatHeadText?: string;
}

export const ADVENT_DAYS: AdventDayDef[] = [
	{
		day: 1,
		title: 'A Partridge in a Pear Tree',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[1],
		chatHead: 'santa',
		chatHeadText: CHRISTMAS_DIALOGUE.santaDay1ChatHead,
		rewards: () =>
			new Bank()
				.add('Apple tree seed', 1)
				.add(5073, 1)
				.add(FESTIVE_EATABLES[4].id, 2)
				.add(FESTIVE_EATABLES[0].id, 3)
				.add(BSOItem.TREE_BAUBLE, 10)
				.add(BSOItem.MISFIT_PRESENT, 3)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 2,
		title: 'Two Turtle Doves',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[2],
		rewards: () =>
			new Bank()
				.add('Raw chicken', 2)
				.add('Magpie impling jar', 2)
				.add(6796, 2)
				.add('Tradeable mystery box', 10)
				.add(BSOItem.TREE_BAUBLE, 5)
	},
	{
		day: 3,
		title: 'Three French Hens',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[3],
		rewards: () =>
			new Bank()
				.add(22_993, 3)
				.add(BSOItem.FESTIVE_SCARF, 1)
				.add(BSOItem.GINGERBREAD, 4)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 4,
		title: 'Four Calling Birds',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[4],
		rewards: () =>
			new Bank()
				.add(5073, 4)
				.add('Eclectic impling jar', 8)
				.add(BSOItem.MISFIT_PRESENT, 3)
				.add(BSOItem.TREE_BAUBLE, 10)
	},
	{
		day: 5,
		title: 'Five Gold Rings',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[5],
		rewards: () =>
			new Bank()
				.add('Gold ring', 5)
				.add('Crystal key', 5)
				.add(27_576, 1)
				.add('Untradeable mystery box', 10)
				.add(962, 3)
	},
	{
		day: 6,
		title: 'Six Geese a-Laying',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[6],
		rewards: () =>
			new Bank()
				.add(BSOItem.SIMPLE_KIBBLE, 6)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 1)
				.add(21_642, 2)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 7,
		title: 'Seven Swans a-Swimming',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[7],
		rewards: () =>
			new Bank()
				.add(BSOItem.RAW_ROCKTAIL, 7)
				.add(BSOItem.CRACKED_SLEIGH_BELL, 1)
				.add(FESTIVE_EATABLES[3].id, 3)
				.add(BSOItem.MISFIT_PRESENT, 3)
	},
	{
		day: 8,
		title: 'Eight Maids a-Milking',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[8],
		rewards: () =>
			new Bank()
				.add('Bucket of milk', 8)
				.add('Chocolate bar', 8)
				.add(BSOItem.TREE_BAUBLE, 20)
				.add(BSOItem.THERMITE_SNOWBALL, 3)
				.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 3)
	},
	{
		day: 9,
		title: 'Nine Ladies Dancing',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[9],
		rewards: () =>
			new Bank()
				.add('Stamina potion(4)', 9)
				.add('Clothing Mystery Box', 10)
				.add('Reward casket (medium)', 4)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 10,
		title: 'Ten Lords a-Leaping',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[10],
		rewards: () =>
			new Bank()
				.add(BSOItem.RUNITE_STONE_SPIRIT, 10)
				.add(27_572, 1)
				.add('Brimstone key', 5)
				.add(BSOItem.MISFIT_PRESENT, 4)
	},
	{
		day: 11,
		title: 'Eleven Pipers Piping',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[11],
		rewards: () =>
			new Bank()
				.add('Prayer potion(4)', 11)
				.add(28_786, 1)
				.add('Tradeable mystery box', 15)
				.add(BSOItem.TREE_BAUBLE, 10)
	},
	{
		day: 12,
		title: 'Twelve Drummers Drumming',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[12],
		rewards: () =>
			new Bank()
				.add('Crystal shard', 12)
				.add(BSOItem.MISFIT_PRESENT, 5)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add('Reward casket (hard)', 6)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 13,
		title: 'Unlucky 13',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[13],
		chatHead: 'antiSanta',
		chatHeadText: CHRISTMAS_DIALOGUE.antiSantaDay13ChatHead,
		rewards: () =>
			new Bank()
				.add('Coal', 13)
				.add(27_558, 1)
				.add(BSOItem.CURSED_SLEIGH_BELL, 1)
				.add('Untradeable mystery box', 15)
				.add(23_516, 2)
				.add(BSOItem.DAEMONHEIM_RESOURCE_CACHE, 3)
	},
	{
		day: 14,
		title: 'Fourteen Frosty Flames',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[14],
		rewards: () =>
			new Bank()
				.add(BSOItem.ELDER_LOGS, 14)
				.add(BSOItem.CRACKED_SLEIGH_BELL, 1)
				.add(BSOItem.OVERCLOCKED_NUTCRACKER, 3)
				.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 4)
	},
	{
		day: 15,
		title: 'Fifteen Speedy Sleighs',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[15],
		rewards: () =>
			new Bank()
				.add(BSOItem.TREE_BAUBLE, 15)
				.add(27_574, 1)
				.add(BSOItem.DASHERS_ORNAMENT, 1)
				.add(BSOItem.MISFIT_PRESENT, 5)
				.add('Dragon impling jar', 5)
	},
	{
		day: 16,
		title: 'Sixteen Barrows Brews',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[16],
		rewards: () =>
			new Bank()
				.add('Saradomin brew(4)', 16)
				.add('Super restore(4)', 10)
				.add(FESTIVE_EATABLES[4].id, 3)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 17,
		title: 'Seventeen Spicy Sweaters',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[17],
		rewards: () =>
			new Bank().add('Superior dragon bones', 17).add(32_932, 1).add('Clothing Mystery Box', 15).add(23_516, 3)
	},
	{
		day: 18,
		title: 'Eighteen Elf Elixirs',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[18],
		rewards: () =>
			new Bank()
				.add(BSOItem.DIVINATION_POTION, 18)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 5)
				.add(962, 3)
	},
	{
		day: 19,
		title: 'Nineteen Naughty Treasures',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[19],
		rewards: () =>
			new Bank()
				.add(BSOItem.ADAMANTITE_STONE_SPIRIT, 19)
				.add('Equippable mystery box', 10)
				.add("Larran's key", 5)
				.add(BSOItem.MISFIT_PRESENT, 6)
	},
	{
		day: 20,
		title: 'Twenty Tame Treats',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[20],
		rewards: () =>
			new Bank()
				.add(BSOItem.DELICIOUS_KIBBLE, 20)
				.add(27_578, 1)
				.add('Untradeable mystery box', 20)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 21,
		title: 'Twenty-One Winter Wisps',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[21],
		rewards: () =>
			new Bank()
				.add(BSOItem.RADIANT_ENERGY, 21)
				.add(BSOItem.GUTHIXIAN_CACHE_BOOST, 2)
				.add(BSOItem.CRACKED_SLEIGH_BELL, 1)
				.add(22_320, 2)
				.add(BSOItem.MISFIT_PRESENT, 6)
				.add('Reward casket (elite)', 8)
	},
	{
		day: 22,
		title: 'Twenty-Two Subzero Shards',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[22],
		rewards: () =>
			new Bank()
				.add('Crystal shard', 22)
				.add('Christmas dye', 1)
				.add(BSOItem.MISFIT_PRESENT, 8)
				.add(BSOItem.OVERCLOCKED_NUTCRACKER, 4)
				.add('Lucky impling jar', 3)
	},
	{
		day: 23,
		title: 'Twenty-Three Festive Seeds',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[23],
		rewards: () =>
			new Bank()
				.add(BSOItem.TREE_BAUBLE, 23)
				.add(BSOItem.ATHELAS_SEED, 4)
				.add(30_479, 1)
				.add(BSOItem.MYSTERY_IMPLING_JAR, 4)
				.add('Tradeable mystery box', 25)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		day: 24,
		title: 'Twenty-Four Eve Feasts',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[24],
		rewards: () =>
			new Bank()
				.add(BSOItem.ROCKTAIL, 24)
				.add('Pet Mystery Box', 5)
				.add('Reward casket (master)', 8)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(962, 5)
				.add(BSOItem.MISFIT_PRESENT, 8)
	},
	{
		day: 25,
		title: 'Twenty-Five Days of Christmas',
		flavor: CHRISTMAS_DIALOGUE.adventFlavor[25],
		chatHead: 'santa',
		chatHeadText: CHRISTMAS_DIALOGUE.santaDay25ChatHead,
		rewards: () =>
			new Bank()
				.add(BSOItem.TREE_BAUBLE, 25)
				.add(11_157, 1)
				.add('Holiday Mystery Box', 5)
				.add(BSOItem.REWARD_CASKET_GRANDMASTER, 10)
				.add(BSOItem.MISFIT_PRESENT, 12)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 3)
				.add(BSOItem.WRAPPED_PARCEL, 3)
				.add(962, 5)
	}
];

export interface StreakMilestoneDef {
	milestone: number;
	rewards: () => Bank;
}

export const STREAK_MILESTONES: StreakMilestoneDef[] = [
	{
		milestone: 5,
		rewards: () =>
			new Bank()
				.add(BSOItem.CRACKED_SLEIGH_BELL, 1)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.MISFIT_PRESENT, 3)
				.add(BSOItem.WRAPPED_PARCEL, 1)
	},
	{
		milestone: 10,
		rewards: () =>
			new Bank()
				.add(BSOItem.CRACKED_SLEIGH_BELL, 2)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.MISFIT_PRESENT, 5)
				.add(BSOItem.WRAPPED_PARCEL, 2)
	},
	{
		milestone: 15,
		rewards: () =>
			new Bank()
				.add(BSOItem.CRACKED_SLEIGH_BELL, 2)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.MISFIT_PRESENT, 6)
				.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 2)
	},
	{
		milestone: 20,
		rewards: () =>
			new Bank()
				.add(BSOItem.CRACKED_SLEIGH_BELL, 2)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.MISFIT_PRESENT, 8)
				.add(BSOItem.WRAPPED_PARCEL, 3)
				.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 2)
	},
	{
		milestone: 25,
		rewards: () =>
			new Bank()
				.add(BSOItem.CRACKED_SLEIGH_BELL, 3)
				.add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 2)
				.add(BSOItem.MISFIT_PRESENT, 12)
				.add('Holiday Mystery Box', 3)
				.add(BSOItem.WRAPPED_PARCEL, 3)
	}
];

export function buildAdventCalendarComponents(
	ownerId: string,
	state: ChristmasEventState,
	uState: ChristmasUserState,
	now = new Date()
): ButtonBuilder[] {
	const currentDay = getEffectiveAdventDay(state, now);
	const claimedSet = new Set(uState.claimedDays);
	const buttons: ButtonBuilder[] = [];

	for (let d = 1; d <= 25; d++) {
		const btn = new ButtonBuilder().setCustomId(`XMAS_ADVENT_DAY_${ownerId}_${d}`).setLabel(`${d}`);

		if (claimedSet.has(d)) {
			btn.setStyle(ButtonStyle.Secondary).setEmoji({ name: '✅' }).setDisabled(true);
		} else if (d === currentDay) {
			btn.setStyle(ButtonStyle.Success).setEmoji({ name: '🎁' });
		} else if (d < currentDay) {
			btn.setStyle(ButtonStyle.Primary).setEmoji({ name: '❄️' });
		} else {
			btn.setStyle(ButtonStyle.Secondary).setEmoji({ name: '🔒' }).setDisabled(true);
		}

		buttons.push(btn);
	}

	return buttons;
}

export function renderAdventCalendarText(
	state: ChristmasEventState,
	uState: ChristmasUserState,
	now = new Date()
): string {
	const modKey = getEffectiveModifier(state, now);
	const mod = DAILY_MODIFIERS[modKey];
	const onTimeCount = uState.onTimeDays.length;
	const nextMilestone = STREAK_MILESTONES.find(m => !uState.claimedStreakMilestones.includes(m.milestone));
	const milestoneLine = nextMilestone
		? `On-time claims: **${onTimeCount}/25** (next streak bonus at ${nextMilestone.milestone} on-time claims)`
		: `On-time claims: **${onTimeCount}/25** (all 5 streak milestones earned)`;

	const adventPts = Math.min(
		LEADERBOARD_CAPS.advent,
		uState.onTimeDays.length * LEADERBOARD_POINTS.adventOnTime +
			uState.claimedDays.filter(d => !uState.onTimeDays.includes(d)).length * LEADERBOARD_POINTS.adventCatchup +
			uState.claimedStreakMilestones.length * LEADERBOARD_POINTS.adventStreakMilestone
	);

	const lines = [
		'**Christmas 2026 Advent Calendar**',
		'Click a door below to claim today or catch up a missed day.',
		'✅ Claimed | 🎁 Ready today | ❄️ Missed (click to catch up) | 🔒 Locked',
		`${milestoneLine} | Krampus catch-up credits: **${uState.krampusCatchupCredits}**`,
		`Advent Leaderboard Cap: **${adventPts}/${LEADERBOARD_CAPS.advent} pts**`,
		'',
		CHRISTMAS_DIALOGUE.modifierLabel(modKey, mod.name, mod.description),
		'Schedule: Mon Skilling Snowfall | Tue PvM Blizzard | Wed Workshop Wednesday | Thu Clue/Minigame Cheer | Fri Tame/DG/Island Frost | Sat Krampus Rampage | Sun Community Sunday | Dec 24-26 Christmas Climax'
	];

	return lines.join('\n');
}

export type AdventCatchupCheck =
	| { status: 'error'; message: string }
	| { status: 'ready_today'; day: number }
	| { status: 'needs_confirm'; day: number; costLabel: string; confirmPrompt: string };

export function getAdventCatchupCheck(
	user: MUser,
	state: ChristmasEventState,
	requestedDay: number,
	now = new Date()
): AdventCatchupCheck {
	const todayDay = getEffectiveAdventDay(state, now);
	if (todayDay < 1) {
		return { status: 'error', message: 'The Advent Calendar has not opened yet.' };
	}
	if (!Number.isInteger(requestedDay) || requestedDay < 1 || requestedDay > 25) {
		return { status: 'error', message: 'Choose a valid Advent day between 1 and 25.' };
	}
	if (requestedDay > todayDay) {
		return { status: 'error', message: `Day ${requestedDay} is still locked. Today is Day ${todayDay}.` };
	}

	const uState = state.users[user.id];
	if (uState?.claimedDays.includes(requestedDay)) {
		return { status: 'error', message: `You have already claimed Advent Day ${requestedDay}.` };
	}

	if (requestedDay === todayDay) {
		return { status: 'ready_today', day: requestedDay };
	}

	const dayDef = ADVENT_DAYS[requestedDay - 1];
	const credits = uState?.krampusCatchupCredits ?? 0;
	if (credits >= 1) {
		return {
			status: 'needs_confirm',
			day: requestedDay,
			costLabel: '1 Krampus catch-up credit',
			confirmPrompt: `Are you sure you want to catch up **Advent Day ${requestedDay}: ${dayDef.title}**?\nCost: **1 Krampus catch-up credit** (you have **${credits}**).\nCatch-up claims award **+${LEADERBOARD_POINTS.adventCatchup} event points** and do not count toward on-time streak milestones.`
		};
	}

	const ownedBaubles = user.bank.amount(BSOItem.TREE_BAUBLE);
	if (ownedBaubles >= ADVENT_CATCHUP_BAUBLE_COST) {
		return {
			status: 'needs_confirm',
			day: requestedDay,
			costLabel: `${ADVENT_CATCHUP_BAUBLE_COST}x Tree bauble`,
			confirmPrompt: `Are you sure you want to catch up **Advent Day ${requestedDay}: ${dayDef.title}**?\nCost: **${ADVENT_CATCHUP_BAUBLE_COST}x Tree bauble** (you have **${ownedBaubles.toLocaleString()}**).\nCatch-up claims award **+${LEADERBOARD_POINTS.adventCatchup} event points** and do not count toward on-time streak milestones.`
		};
	}

	return {
		status: 'error',
		message: `To catch up missed Day ${requestedDay}, you need either **1 Krampus catch-up credit** (earned from Krampus kills) or **${ADVENT_CATCHUP_BAUBLE_COST}x Tree bauble** in your bank.`
	};
}

export async function executeAdventClaim({
	user,
	requestedDay,
	nowDate = new Date()
}: {
	user: MUser;
	requestedDay?: number;
	nowDate?: Date;
}): Promise<{
	ok: boolean;
	response: Awaited<CommandResponse>;
	updatedState?: ChristmasEventState;
	updatedUserState?: ChristmasUserState;
}> {
	return withChristmasLock(async () => {
		const st = getChristmasState();
		const uState = getOrCreateUserState(st, user.id);
		const todayDay = getEffectiveAdventDay(st, nowDate);
		if (todayDay < 1) {
			return { ok: false, response: 'The Advent Calendar has not opened yet.' };
		}

		const day = requestedDay ?? todayDay;
		if (!Number.isInteger(day) || day < 1 || day > 25) {
			return { ok: false, response: 'Choose a valid Advent day between 1 and 25.' };
		}
		if (day > todayDay) {
			return { ok: false, response: `Day ${day} is still locked. Today is Day ${todayDay}.` };
		}
		if (uState.claimedDays.includes(day)) {
			return { ok: false, response: `You have already claimed Advent Day ${day}.` };
		}

		const dayDef = ADVENT_DAYS[day - 1];
		const isOnTime = day === todayDay;
		let catchupNote = '';

		if (!isOnTime) {
			if (uState.krampusCatchupCredits >= 1) {
				uState.krampusCatchupCredits -= 1;
				catchupNote = ' (Caught up using 1 Krampus catch-up credit)';
			} else if (user.bank.amount(BSOItem.TREE_BAUBLE) >= ADVENT_CATCHUP_BAUBLE_COST) {
				await user.removeItemsFromBank(new Bank().add(BSOItem.TREE_BAUBLE, ADVENT_CATCHUP_BAUBLE_COST));
				catchupNote = ` (Caught up by spending ${ADVENT_CATCHUP_BAUBLE_COST}x Tree bauble)`;
			} else {
				return {
					ok: false,
					response: `To catch up missed Day ${day}, you need either **1 Krampus catch-up credit** (earned from Krampus kills) or **${ADVENT_CATCHUP_BAUBLE_COST}x Tree bauble** in your bank.`
				};
			}
		}

		const totalLoot = dayDef.rewards();
		uState.claimedDays.push(day);
		if (isOnTime) {
			uState.onTimeDays.push(day);
		}

		const streakLines: string[] = [];
		if (isOnTime) {
			for (const ms of STREAK_MILESTONES) {
				if (
					uState.onTimeDays.length >= ms.milestone &&
					!uState.claimedStreakMilestones.includes(ms.milestone)
				) {
					const bonus = ms.rewards();
					totalLoot.add(bonus);
					uState.claimedStreakMilestones.push(ms.milestone);
					streakLines.push(`**${ms.milestone} On-Time Claims Milestone Bonus (+25 pts):** ${bonus}`);
				}
			}
		}

		uState.lastScoreUpdateAt = Date.now();
		await user.addItemsToBank({ items: totalLoot, collectionLog: true });
		saveChristmasState(st);

		const ptsEarned = isOnTime ? LEADERBOARD_POINTS.adventOnTime : LEADERBOARD_POINTS.adventCatchup;
		const content = [
			`**Advent Day ${day}: ${dayDef.title}**${catchupNote}`,
			dayDef.flavor,
			`You received: **${totalLoot}** (+${ptsEarned} event points)`,
			...streakLines
		].join('\n');

		if (dayDef.chatHead && dayDef.chatHeadText) {
			const headFile = await chatHeadImage({
				head: dayDef.chatHead,
				content: dayDef.chatHeadText
			}).catch(() => null);
			if (headFile) {
				return {
					ok: true,
					response: { content, files: [headFile] },
					updatedState: st,
					updatedUserState: uState
				};
			}
		}

		return { ok: true, response: content, updatedState: st, updatedUserState: uState };
	});
}

export async function handleAdventButton(
	user: MUser,
	customId: string,
	interaction: OSInteraction
): Promise<CommandResponse> {
	if (!CHRISTMAS_2026_ENABLED) {
		return { content: CHRISTMAS_DIALOGUE.eventInactive, ephemeral: true };
	}
	if (await user.getIsLocked()) {
		return { content: 'You cannot use a command right now.', ephemeral: true };
	}

	const parts = customId.split('_');
	const action = parts[2];
	const ownerId = parts[3];

	if (!ownerId || user.id !== ownerId) {
		return {
			content: 'This is not your Advent Calendar. Run `/christmas calendar` to open your own.',
			ephemeral: true
		};
	}

	if (action === 'CANCEL') {
		return { content: 'Advent catch-up cancelled.', ephemeral: true };
	}

	const day = Number(parts[4]);
	const nowDate = new Date();
	const state = getChristmasState();
	if (!isChristmasActive(state, nowDate)) {
		return { content: CHRISTMAS_DIALOGUE.eventInactive, ephemeral: true };
	}

	if (action === 'DAY') {
		const check = getAdventCatchupCheck(user, state, day, nowDate);
		if (check.status === 'error') {
			return { content: check.message, ephemeral: true };
		}

		if (check.status === 'needs_confirm') {
			const calendarMsgId = interaction.kind === 'Button' ? interaction.messageId : 'none';
			const confirmBtn = new ButtonBuilder()
				.setCustomId(`XMAS_ADVENT_BUY_${ownerId}_${day}_${calendarMsgId}`)
				.setLabel(`Confirm (${check.costLabel})`)
				.setStyle(ButtonStyle.Success);
			const cancelBtn = new ButtonBuilder()
				.setCustomId(`XMAS_ADVENT_CANCEL_${ownerId}_${day}`)
				.setLabel('Cancel')
				.setStyle(ButtonStyle.Secondary);

			return {
				content: check.confirmPrompt,
				components: [confirmBtn, cancelBtn],
				ephemeral: true
			};
		}

		const result = await executeAdventClaim({ user, requestedDay: day, nowDate });
		if (result.ok && result.updatedState && result.updatedUserState && interaction.kind === 'Button') {
			await globalClient
				.editMessage(interaction.channelId, interaction.messageId, {
					content: renderAdventCalendarText(result.updatedState, result.updatedUserState, nowDate),
					components: buildAdventCalendarComponents(
						ownerId,
						result.updatedState,
						result.updatedUserState,
						nowDate
					)
				})
				.catch(noOp);
		}
		if (!result.ok) {
			return {
				content: typeof result.response === 'string' ? result.response : 'Could not claim that Advent day.',
				ephemeral: true
			};
		}
		return result.response;
	}

	if (action === 'BUY') {
		const calendarMsgId = parts[5];
		const result = await executeAdventClaim({ user, requestedDay: day, nowDate });
		if (result.ok && result.updatedState && result.updatedUserState && calendarMsgId && calendarMsgId !== 'none') {
			await globalClient
				.editMessage(interaction.channelId, calendarMsgId, {
					content: renderAdventCalendarText(result.updatedState, result.updatedUserState, nowDate),
					components: buildAdventCalendarComponents(
						ownerId,
						result.updatedState,
						result.updatedUserState,
						nowDate
					)
				})
				.catch(noOp);
		}
		if (!result.ok) {
			return {
				content: typeof result.response === 'string' ? result.response : 'Could not catch up that Advent day.',
				ephemeral: true
			};
		}
		return result.response;
	}

	return { content: 'Unknown Advent Calendar button.', ephemeral: true };
}
