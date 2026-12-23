import type { ChristmasPhase, DailyModifierKey } from '@/lib/bso/events/christmas2026/constants.js';

import { randArrItem } from 'node-rng';

export const KRAMPUS_EPITHET_FIRST = [
	'Chimney',
	'Sleigh',
	'Gift',
	'Coal',
	'Stocking',
	'Reindeer',
	'Workshop',
	'Tinsel',
	'Snowman',
	'Bauble'
] as const;

export const KRAMPUS_EPITHET_SECOND = [
	'Clogging',
	'Wrecking',
	'Hoarding',
	'Snatching',
	'Freezing',
	'Crushing',
	'Stomping',
	'Pillaging',
	'Ransacking',
	'Shattering'
] as const;

export const KRAMPUS_EPITHET_NOUN = ['Menace', 'Fiend', 'Scourge', 'Terror', 'Raider', 'Nightmare'] as const;

export function getKrampusEpithet(): string {
	const a = `${randArrItem(KRAMPUS_EPITHET_FIRST)}-${randArrItem(KRAMPUS_EPITHET_SECOND)}`;
	const b = `${randArrItem(KRAMPUS_EPITHET_FIRST)}-${randArrItem(KRAMPUS_EPITHET_SECOND)}`;
	const noun = randArrItem(KRAMPUS_EPITHET_NOUN);
	return `${a} ${b} ${noun}`;
}

export const CHRISTMAS_DIALOGUE = {
	eventInactive: 'The Christmas 2026 event is not currently active.',
	phaseLockedWorkshop: "Santa's Workshop has not opened yet. Check back when Phase 2 begins on December 8.",
	phaseLockedOrnaments: 'Holiday Buff Ornaments are not unlocked yet. Check back when Phase 3 begins on December 15.',
	antiSantaLocked: "Who? I don't believe he's around.",
	ornamentsInert:
		'The holiday magic has faded with the new year. Your ornaments remain in your bank as keepsakes, but their buffs are no longer active.',

	wrappedParcelSelfOpen:
		'You tug at the ribbon on your Wrapped parcel, but your minion swats your hand away. Christmas is about giving. Use `/christmas gift` to send it to another player (24-hour cooldown per recipient), or recycle extra parcels with `/christmas recycle`.',

	santaDay1ChatHead:
		"Ho ho ho! Krampus has rolled into town and made off with half the workshop. Won't you help me knock some sense into him?.",
	antiSantaDay13ChatHead:
		"Thirteenth of December? My lucky number! Santa's sleigh is mine and so are your gifts! See if you think you can stop me.",
	santaDay25ChatHead:
		"Merry Christmas, adventurer! You kept the workshop standing all month long. Help yourself to the final day, you've earned every reward.",

	treeTierChatHead: (tier: number, tierName: string, perkSummary: string) =>
		`The Community Christmas Tree just reached Tier ${tier}: ${tierName}! ${perkSummary}. Keep those baubles coming!`,

	treeTierAnnouncement: (tier: number, tierName: string, totalBaubles: number, perkSummary: string) =>
		`**Community Christmas Tree - Tier ${tier} Unlocked: ${tierName}!**\nThe server has donated **${totalBaubles.toLocaleString()} Tree baubles**.\nUnlocked: ${perkSummary}.`,

	treeOverchargePartyAnnouncement: (
		overchargeNum: number,
		totalBaubles: number,
		generalChannelId: string,
		bonusLabel: string
	) =>
		`**Community Tree Overcharge #${overchargeNum}!** (${totalBaubles.toLocaleString()} Tree baubles)\nA **Christmas Party Room** is launching in <#${generalChannelId}>, plus 2 hours of global **${bonusLabel}**!`,

	treeOverchargeBossAnnouncement: (overchargeNum: number, totalBaubles: number, bossLabel: string) =>
		`**Community Tree Overcharge #${overchargeNum}!** (${totalBaubles.toLocaleString()} Tree baubles)\n**${bossLabel}** is descending alongside a 2-hour **Festive Surge** (+50% Smokey trip rate and 2x passive baubles)!`,

	antiSantaQueuedAnnouncement:
		'Anti-Santa is circling overhead and is preparing to descend the moment Krampus Falls!',

	krampusSpawnIntro: (phase: ChristmasPhase, bossTitle: string, enraged: boolean, summonerTag?: string): string => {
		const prefix = enraged ? '[ENRAGED] ' : '';
		const byLine = summonerTag ? `Summoned by ${summonerTag} with a Cracked sleigh bell. ` : '';
		switch (phase) {
			case 1:
				return `${prefix}${byLine}A bitter draft sweeps across the workshop. **${bossTitle}** has arrived!`;
			case 2:
				return `${prefix}${byLine}Stolen steel bangs in the snow. **${bossTitle}** has marched out of the blizzard!`;
			case 3:
				return enraged
					? `${prefix}${byLine}The frost turns blinding white! **${bossTitle}** is furious and carrying double the loot!`
					: `${prefix}${byLine}Freezing gales tear through the north. **${bossTitle}** stalks onto the field!`;
			case 4:
				return enraged
					? `${prefix}${byLine}The air shatters like glass! **${bossTitle}** has broken loose at full strength with double the loot!`
					: `${prefix}${byLine}The temperature plummets far past freezing. **${bossTitle}** descends upon you!`;
		}
	},

	antiSantaSpawnIntro: (summonerTag?: string): string => {
		const byLine = summonerTag ? `Summoned by ${summonerTag} with a Cursed sleigh bell. ` : '';
		return `${byLine}**Anti-Santa** has hijacked the sleigh! Bring Thermite snowballs and Overclocked nutcrackers to sabotage his run!`;
	},

	krampusDepart: (bossName: string, count: number, durationText: string) =>
		`A mass of **${count}** minion${count === 1 ? '' : 's'} marched off to fight **${bossName}**! They will return in ${durationText}.`,

	krampusNoValidJoiners: (bossName: string) =>
		`**${bossName}** waited around, saw nobody brave enough to face him, and wandered back into the blizzard.`,

	krampusDefeatedHeader: (bossName: string, count: number, enraged: boolean) =>
		`**${enraged ? 'Enraged ' : ''}${bossName}** has been driven back by **${count}** minion${count === 1 ? '' : 's'}!`,

	antiSantaDefeatedHeader: (count: number, sabotageTier: 0 | 1 | 2) => {
		const sabotageNote =
			sabotageTier >= 2
				? " Sleigh Sabotage OVERLOADED: everyone earned +2 Anti-Santa's coal boxes, +10 Tree baubles, and +25% chase drop luck!"
				: sabotageTier === 1
					? " Sleigh Sabotage succeeded: everyone earned an extra Anti-Santa's coal box!"
					: '';
		return `**Anti-Santa** has been knocked off the hijacked sleigh by **${count}** minion${count === 1 ? '' : 's'}!${sabotageNote}`;
	},

	krampusSubzeroMilestone: (kills: number, bonusType: string) =>
		`Subzero Krampus has been defeated ${kills} times across the server! Some of the ice melts away giving 1 hour of global **${bonusType}**!`,

	chaseDrops: {
		caduceus: (userTag: string) =>
			`From the depths of Krampus' sack, **Caduceus** trots over and decides to follow ${userTag}!`,
		smokey: (userTag: string) =>
			`Even the most joyless spirits couldn't keep him down! **Smokey** leapt straight out of the coal pile into ${userTag}'s bank!`,
		auroraSmokey: (userTag: string) =>
			`Northern light shimmers across the workshop as **Aurora Smokey** glides straight into ${userTag}'s bank!`,
		emberSmokey: (userTag: string) =>
			`Sparks fly out of the furnace as **Ember Smokey** swoops straight into ${userTag}'s bank!`,
		auroraFeather: (userTag: string) =>
			`A shimmering **Aurora feather** drifted down from Krampus straight into ${userTag}'s bank!`,
		emberFeather: (userTag: string) =>
			`A smoldering **Ember feather** fluttered off Anti-Santa's sleigh into ${userTag}'s bank!`,
		smokeyTripServer: (userTag: string) =>
			`During ${userTag}'s expedition into the snow, they purchased **Smokey** from a shady exotic pets dealer!`,
		auroraSmokeyTripServer: (userTag: string) =>
			`During ${userTag}'s expedition beneath the northern lights, they bonded with **Aurora Smokey**!`,
		smokeyTripMessage:
			'Your minion met with a strange wizard on their trip and decided to buy a suspiciously festive bird from them (**Smokey**).',
		auroraSmokeyTripMessage:
			"Beneath the northern lights, a glowing **Aurora Smokey** hopped right into your minion's pack!",
		smokeyGiftServer: (userTag: string) =>
			`${userTag} tore open a festive gift and found **Smokey** hiding inside!`,
		emberSmokeyGiftServer: (userTag: string) =>
			`${userTag} popped open a festive gift and unleashed a glowing **Ember Smokey**!`,
		auroraSmokeyOpenableMessage:
			'A ribbon of northern light bursts from the box as a glowing **Aurora Smokey** hops straight into your bank!',
		emberSmokeyOpenableMessage:
			'Hot cinders spill out of the box as a glowing **Ember Smokey** swoops straight into your bank!',
		emberSmokeyGiftOpenMessage:
			'You tore open the gift box and out leapt a glowing **Ember Smokey**, scattering warm embers everywhere!',
		emberSmokeyGiftSendMessage:
			'As you tied the ribbon, a glowing **Ember Smokey** fell out of a nearby chimney and fluttered into your bank!',
		auroraSmokeyShakeMessage:
			'The snow inside the globe swirls into brilliant northern lights, and a glowing **Aurora Smokey** glides right into your bank!',
		auroraSantaHat: (userTag: string) =>
			`The northern lights shimmer over the battlefield as ${userTag} snags an **Aurora santa hat** from Krampus!`,
		emberSantaHat: (userTag: string) =>
			`Cinders crackle over the snow as ${userTag} wrestled an **Ember santa hat** off Anti-Santa!`,
		bottomlessCoalBox: (userTag: string) =>
			`${userTag} looted Anti-Santa's prized **Bottomless coal box** right off the hijacked sleigh!`,
		christmasScythe: (userTag: string) =>
			`${userTag} wrestled a **Christmas scythe** straight out of Krampus's frozen grip!`,
		christmasDayGuarantee: (userTag: string, variantName: string) =>
			`It's a Christmas miracle! Santa noticed **${variantName}** had not dropped yet this December and gifted it directly to ${userTag}!`
	},

	giftSentReply: (
		recipientTag: string,
		uniqueCount: number,
		maxUnique: number,
		ptsAwarded: number,
		bonusTicket: boolean,
		isRepeatRecipient = false,
		kickbackText = ''
	) =>
		`Your minion wrapped up a Christmas Gift and dropped it under ${recipientTag}'s tree! They can open it with \`/gift open\`.\nUnique players gifted: **${uniqueCount}/${maxUnique}** (${isRepeatRecipient ? 'repeat gift, no extra event points' : `+${ptsAwarded} event points`})${bonusTicket ? '\nMilestone bonus: You received **1x Christmas raffle ticket**!' : ''}${kickbackText}`,

	giftRecipientBoxName: (senderName: string) => `Xmas Gift: ${senderName}`.slice(0, 29),

	giftErrors: {
		self: 'You cannot gift a Wrapped parcel to yourself. Pick another player.',
		bot: 'Bots do not celebrate Christmas, and they do not have banks.',
		noMinion: 'That user does not have a minion yet, so your minion refused to leave the parcel on their doorstep.',
		alreadyGifted: (recipientTag: string, remainingTime?: string) =>
			remainingTime
				? `You have already sent a Christmas gift to ${recipientTag} recently. You can gift them again in **${remainingTime}**, or spread the cheer to someone else!`
				: `You have already sent a Christmas gift to ${recipientTag} today. Spread the cheer to someone new!`,
		noParcel:
			'You do not have any Wrapped parcels in your bank. Earn them from trips, Krampus, and the Advent Calendar.'
	},

	adventFlavor: {
		1: 'On the 1st day of Christmas, Santa sent to me: a partridge in a pear tree (close enough).',
		2: 'On the 2nd day of Christmas, Santa sent to me: two turtle doves that seem to be dead.',
		3: 'On the 3rd day of Christmas, Santa sent to me: three French hens... actually, seed packs work better.',
		4: 'On the 4th day of Christmas, Santa sent to me: four calling birds (or their nests, at least).',
		5: 'On the 5th day of Christmas, Santa sent to me: FIVE GOLD RINGS!',
		6: "On the 6th day of Christmas, Santa sent to me: six geese a-laying, and some kibble for your tame you don't yet have!",
		7: 'On the 7th day of Christmas, Santa sent to me: seven rocktails a-swimming right into your fishing net.',
		8: "On the 8th day of Christmas, Santa sent to me: eight maids a-milking and the keys to Santa's Workshop!",
		9: 'On the 9th day of Christmas, Santa sent to me: nine ladies dancing (they definitely needed stamina potions).',
		10: 'On the 10th day of Christmas, Santa sent to me: ten lords a-leaping down into the mines.',
		11: 'On the 11th day of Christmas, Santa sent to me: eleven pipers piping and plenty of prayer.',
		12: 'On the 12th day of Christmas, Santa sent to me: twelve drummers drumming straight out of Prifddinas.',
		13: 'On the 13th day of Christmas, Anti-Santa hijacked the sleigh, dumped 13 Coal on your porch, and dropped a Cursed sleigh bell!',
		14: 'On the 14th day of Christmas, Santa sent to me: fourteen stocky logs to keep the furnace roaring.',
		15: 'On the 15th day of Christmas, Santa sent to me: fifteen baubles and your first Holiday Buff Ornament!',
		16: 'On the 16th day of Christmas, Santa sent to me: sixteen brews for surviving adventures.',
		17: 'On the 17th day of Christmas, Santa sent to me: seventeen dragon bones and one very spicy sweater.',
		18: 'On the 18th day of Christmas, Santa sent to me: eighteen elven elixirs fresh for Divination.',
		19: 'On the 19th day of Christmas, Santa sent to me: nineteen stone spirits and a pile of keys.',
		20: 'On the 20th day of Christmas, Santa sent to me: twenty tame treats and the final Nutcracker piece.',
		21: 'On the 21st day of Christmas, Santa sent to me: twenty-one winter wisps for the solstice.',
		22: 'On the 22nd day of Christmas, Santa sent to me: twenty-two subzero shards and a fresh Christmas dye.',
		23: 'On the 23rd day of Christmas, Santa sent to me: twenty-three baubles and a mystery impling.',
		24: 'On the 24th day of Christmas, Santa sent to me: twenty-four rocktails for the Christmas Eve feast.',
		25: 'On the 25th day of Christmas, Santa emptied the entire sleigh into your bank. Merry Christmas!'
	} as Record<number, string>,

	modifierLabel: (_key: DailyModifierKey, name: string, desc: string) =>
		`**Today's Event Modifier (${name}):** ${desc}`,

	trophyAnnouncement: (lines: string[]) =>
		`**Christmas 2026 Event Concluded - Trophy Winners!**\nThank you everyone for defending the workshop all December. Cascading Xmas trophies have been awarded:\n\n${lines.join('\n')}`
};
