export const NYE_VISIT_FLAVORS = [
	'a lump of coal to keep the hearth warm through the new year',
	'a bundle of sparklers to brighten the new year',
	'a handful of fireworks for the midnight sky',
	'a slice of party cake for good fortune',
	'a party popper to ring in 2027',
	'a party horn to welcome the new year'
] as const;

export const NYE_DIALOGUE = {
	eventInactive: "The New Year's event is not currently active.",
	eventNotStarted: (startUnix: number) =>
		`The New Year's event has not started yet. It begins <t:${startUnix}:R> (<t:${startUnix}:F>).`,
	eventEnded:
		"The New Year's event has ended. Any New Year's crackers in your bank can still be opened with `/open`.",

	visitSelf: "You can't visit yourself.",
	visitBot: "You can't visit a bot.",
	visitBlacklisted: "You can't visit a blacklisted player.",
	visitOnCooldown: (readyUnix: number) =>
		`You need to wait before making another visit. You can visit someone again <t:${readyUnix}:R>.`,
	visitAlreadyVisitedToday: (targetName: string) =>
		`You have already visited **${targetName}** today. Try visiting someone else, or check back tomorrow.`,

	visitMessage: ({
		visitorName,
		recipientName,
		flavor,
		visitorLootText,
		recipientLootText,
		visitorSparks,
		recipientSparks,
		recipientCapped
	}: {
		visitorName: string;
		recipientName: string;
		flavor: string;
		visitorLootText: string;
		recipientLootText: string;
		visitorSparks: number;
		recipientSparks: number;
		recipientCapped: boolean;
	}) => {
		const lines = [
			`**${visitorName}** dropped by to wish **${recipientName}** a happy new year, bringing ${flavor}.`,
			`${visitorName} received: **+${visitorSparks} Sparks** and ${visitorLootText}.`
		];
		if (recipientCapped) {
			lines.push(`${recipientName} received: ${recipientLootText} (daily visit spark cap reached).`);
		} else {
			lines.push(`${recipientName} received: **+${recipientSparks} Sparks** and ${recipientLootText}.`);
		}
		return lines.join('\n');
	},

	patronPartyhatServerNotification: (username: string, hatName: string) =>
		`**${username}** just pulled a **${hatName}** from a New Year's cracker!`,

	crackerSparksGain: (sparks: number, unlockedNames: string[]) => {
		if (unlockedNames.length > 0) {
			return `You earned **+${sparks} Sparks** and unlocked: **${unlockedNames.join(', ')}**!`;
		}
		return `You earned **+${sparks} Sparks** toward your growing partyhat.`;
	},

	tripRewards: (rewardText: string) => `New Year's event: ${rewardText}`,
	tripGroupRewards: (summaryText: string, extraNote: string) => `New Year's event: ${summaryText}${extraNote}`,
	tripGroupExtraNote: ' (other party members received rewards in their banks)',
	tripSparksAndFireNote: (sparks: number, isFire: boolean) =>
		isFire ? `+${sparks} Sparks (Firemaking bonus)` : `+${sparks} Sparks`,

	statusClaimedItems: (itemsText: string) => `Claimed: **${itemsText}**`,
	statusNewYearsDayReadyNote: "Your free New Year's Day cracker has been added to your bank!",
	statusNewYearsDayCountdown: (midnightUnix: number) => `Free New Year's Day cracker unlocks <t:${midnightUnix}:R>.`,
	statusNewYearsDayClaimed: "Free New Year's Day cracker: Claimed.",

	statusVisitReady: 'Visit cooldown: Ready. Use `/nye visit` to bring a friend New Year luck.',
	statusVisitCooldown: (readyUnix: number) => `Visit cooldown: Ready <t:${readyUnix}:R>.`,

	statusFooter:
		"Earn Sparks and New Year's crackers from any 5+ minute trip (Firemaking and Wintertodt give 1.5x Sparks and better cracker odds), from `/nye visit`, and from opening crackers."
};
