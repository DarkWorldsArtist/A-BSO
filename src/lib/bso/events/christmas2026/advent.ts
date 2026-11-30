import { BSOItem } from '@/lib/bso/BSOItem.js';
import { DAILY_MODIFIERS, FESTIVE_EATABLES, LEADERBOARD_CAPS } from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	type ChristmasEventState,
	type ChristmasUserState,
	getEffectiveAdventDay,
	getEffectiveModifier
} from '@/lib/bso/events/christmas2026/state.js';

import { Bank } from 'oldschooljs';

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
				.add('Magic seed', 1)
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
				.add('Sea turtle', 2)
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

export function renderAdventCalendarText(
	state: ChristmasEventState,
	uState: ChristmasUserState,
	now = new Date()
): string {
	const currentDay = getEffectiveAdventDay(state, now);
	const modKey = getEffectiveModifier(state, now);
	const mod = DAILY_MODIFIERS[modKey];
	const claimedSet = new Set(uState.claimedDays);

	const rows: string[] = [];
	for (let r = 0; r < 5; r++) {
		const cells: string[] = [];
		for (let c = 0; c < 5; c++) {
			const d = r * 5 + c + 1;
			const num = String(d).padStart(2, '0');
			if (claimedSet.has(d)) {
				cells.push(`[${num}:X]`);
			} else if (d === currentDay) {
				cells.push(`[${num}:!]`);
			} else if (d < currentDay) {
				cells.push(`[${num}:-]`);
			} else {
				cells.push(`[${num}:.]`);
			}
		}
		rows.push(cells.join(' '));
	}

	const onTimeCount = uState.onTimeDays.length;
	const nextMilestone = STREAK_MILESTONES.find(m => !uState.claimedStreakMilestones.includes(m.milestone));
	const milestoneLine = nextMilestone
		? `On-time claims: **${onTimeCount}/25** (next streak bonus at ${nextMilestone.milestone} on-time claims)`
		: `On-time claims: **${onTimeCount}/25** (all 5 streak milestones earned)`;

	const lines = [
		'**Christmas 2026 Advent Calendar**',
		`\`\`\`\n${rows.join('\n')}\n\`\`\``,
		'Legend: `X` Claimed | `!` Ready today (`/christmas claim`) | `-` Missed (`/christmas claim day:N`) | `.` Locked',
		`${milestoneLine} | Krampus catch-up credits: **${uState.krampusCatchupCredits}**`,
		`Advent Leaderboard Cap: **${Math.min(LEADERBOARD_CAPS.advent, uState.onTimeDays.length * 15 + uState.claimedDays.filter(d => !uState.onTimeDays.includes(d)).length * 5 + uState.claimedStreakMilestones.length * 25)}/${LEADERBOARD_CAPS.advent} pts**`,
		'',
		CHRISTMAS_DIALOGUE.modifierLabel(modKey, mod.name, mod.description),
		'Schedule: Mon Skilling Snowfall | Tue PvM Blizzard | Wed Workshop Wednesday | Thu Clue/Minigame Cheer | Fri Tame/DG/Island Frost | Sat Krampus Rampage | Sun Community Sunday | Dec 24-26 Christmas Climax'
	];

	return lines.join('\n');
}
