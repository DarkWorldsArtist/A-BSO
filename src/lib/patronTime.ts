import { findGroupOfUser } from '@/lib/bso/util/findGroupOfUser.js';

import { formatDuration, Time } from '@oldschoolgg/toolkit';

import { globalConfig, PatronRoles, PerkTier } from '@/lib/constants.js';
import { getUsersPerkTier, RobochimpBitfieldEnum } from '@/lib/perkTiers.js';
import { getESTMonthKey } from '@/lib/util/estTime.js';

const PATRON_GIFT_TIERS = [
	{
		donorTierNumber: 7,
		donorBit: RobochimpBitfieldEnum.PatronTier7,
		donorRoleId: PatronRoles.Tier7,
		giftDisplayTier: 5,
		giftPerkTier: PerkTier.Six
	},
	{
		donorTierNumber: 6,
		donorBit: RobochimpBitfieldEnum.PatronTier6,
		donorRoleId: PatronRoles.Tier6,
		giftDisplayTier: 4,
		giftPerkTier: PerkTier.Five
	},
	{
		donorTierNumber: 5,
		donorBit: RobochimpBitfieldEnum.PatronTier5,
		donorRoleId: PatronRoles.Tier5,
		giftDisplayTier: 3,
		giftPerkTier: PerkTier.Four
	}
] as const;

function hasUsedPatronGiftThisMonth(lastGift: bigint | null | undefined, now = Date.now()): boolean {
	if (lastGift === null || lastGift === undefined) return false;
	return getESTMonthKey(new Date(Number(lastGift))) === getESTMonthKey(new Date(now));
}

export async function giftMonthlyPatronTime(
	donor: MUser,
	targetDiscordUser: { id: string; bot?: boolean },
	interaction: MInteraction
): Promise<string> {
	if (targetDiscordUser.bot) {
		return 'You cannot gift patron time to a bot.';
	}
	if (targetDiscordUser.id === donor.id) {
		return 'You cannot gift patron time to yourself.';
	}

	const group = await findGroupOfUser(donor.id);
	const groupBigInts = group.map(id => BigInt(id));

	const [groupRecords, supportMember] = await Promise.all([
		roboChimpClient.user.findMany({
			where: { id: { in: groupBigInts } },
			select: { id: true, bits: true, last_patreon_gift: true }
		}),
		Cache.getMember({ guildId: globalConfig.supportServerID, userId: donor.id }).catch(() => null)
	]);

	const donorRecord = groupRecords.find(r => r.id.toString() === donor.id);
	const donorBits = donorRecord?.bits ?? [];
	const supportRoles = supportMember?.roles ?? [];

	const giftConfig = PATRON_GIFT_TIERS.find(
		cfg => donorBits.includes(cfg.donorBit) || supportRoles.includes(cfg.donorRoleId)
	);

	if (!giftConfig) {
		const effectiveTier = await donor.fetchPerkTier();
		if (effectiveTier >= PerkTier.Six) {
			return 'Temporary patron time cannot be used to gift patron time to other players. An active Tier 5+ Patreon membership is required.';
		}
		return 'Only active Tier 5, Tier 6, or Tier 7 Patreon supporters can gift monthly patron time.';
	}

	const now = Date.now();
	if (groupRecords.some(r => hasUsedPatronGiftThisMonth(r.last_patreon_gift, now))) {
		return 'You have already gifted patron time this month. You can gift again on the 1st of next month.';
	}

	const targetUser = await mUserFetch(targetDiscordUser.id);
	const existingTarget = await roboChimpClient.user.findUnique({
		where: { id: BigInt(targetUser.id) },
		select: { premium_balance_tier: true, premium_balance_expiry_date: true }
	});

	const existingExpiry =
		existingTarget?.premium_balance_expiry_date !== null &&
		existingTarget?.premium_balance_expiry_date !== undefined
			? Number(existingTarget.premium_balance_expiry_date)
			: null;
	const hasActiveTargetBalance = existingExpiry !== null && existingExpiry > now;

	if (
		hasActiveTargetBalance &&
		existingTarget?.premium_balance_tier !== null &&
		existingTarget?.premium_balance_tier !== undefined &&
		existingTarget.premium_balance_tier > giftConfig.giftPerkTier
	) {
		return `You cannot gift Tier ${giftConfig.giftDisplayTier} patron time to ${targetUser} because they already have an active Tier ${existingTarget.premium_balance_tier - 1} temporary patron balance.`;
	}

	await interaction.confirmation(
		`Are you sure you want to gift **1 week of Tier ${giftConfig.giftDisplayTier} patron** to ${targetUser}? This uses your monthly Tier ${giftConfig.donorTierNumber} Patreon gift.`
	);

	const txResult = await roboChimpClient.$transaction(async tx => {
		const freshNow = Date.now();
		const freshGroup = await tx.user.findMany({
			where: { id: { in: groupBigInts } },
			select: { id: true, last_patreon_gift: true }
		});
		if (freshGroup.some(r => hasUsedPatronGiftThisMonth(r.last_patreon_gift, freshNow))) {
			return {
				ok: false as const,
				message: 'You have already gifted patron time this month. You can gift again on the 1st of next month.'
			};
		}

		const targetRow = await tx.user.upsert({
			where: { id: BigInt(targetUser.id) },
			create: { id: BigInt(targetUser.id) },
			update: {}
		});

		const curExpiry =
			targetRow.premium_balance_expiry_date === null ? null : Number(targetRow.premium_balance_expiry_date);
		const curTier = targetRow.premium_balance_tier;
		const isActive = curExpiry !== null && curExpiry > freshNow;

		if (isActive && curTier !== null && curTier > giftConfig.giftPerkTier) {
			return {
				ok: false as const,
				message: `You cannot gift Tier ${giftConfig.giftDisplayTier} patron time to ${targetUser} because they already have an active Tier ${curTier - 1} temporary patron balance.`
			};
		}

		const baseExpiry = isActive && curTier === giftConfig.giftPerkTier ? curExpiry : freshNow;
		const newExpiry = baseExpiry + Time.Week;

		const updatedTarget = await tx.user.update({
			where: { id: BigInt(targetUser.id) },
			data: {
				premium_balance_tier: giftConfig.giftPerkTier,
				premium_balance_expiry_date: BigInt(newExpiry)
			}
		});

		const updatedDonor = await tx.user.upsert({
			where: { id: BigInt(donor.id) },
			create: {
				id: BigInt(donor.id),
				last_patreon_gift: BigInt(freshNow)
			},
			update: {
				last_patreon_gift: BigInt(freshNow)
			}
		});

		if (groupBigInts.length > 1) {
			await tx.user.updateMany({
				where: { id: { in: groupBigInts } },
				data: { last_patreon_gift: BigInt(freshNow) }
			});
		}

		return {
			ok: true as const,
			updatedTarget,
			updatedDonor,
			newExpiry
		};
	});

	if (!txResult.ok) {
		return txResult.message;
	}

	await Promise.all([
		Cache.setRoboChimpUser(targetUser.id, txResult.updatedTarget),
		Cache.setRoboChimpUser(donor.id, txResult.updatedDonor)
	]);
	await getUsersPerkTier({ user: targetUser, forceNoCache: true });

	return `You gifted **1 week of Tier ${giftConfig.giftDisplayTier} patron** to ${targetUser}! They now have **${formatDuration(
		txResult.newExpiry - Date.now()
	)}** of Tier ${giftConfig.giftDisplayTier} temporary patron time remaining.`;
}

export async function grantPatronTime(
	timeMs: number,
	tier: number,
	userToGive: MUser,
	interaction: MInteraction | null
) {
	if (![1, 2, 3, 4, 5, 6, 7, 8].includes(tier)) return 'Invalid input.';
	if (timeMs < Time.Second || timeMs > Time.Year * 3) return 'Invalid input.';

	const displayTier = Math.max(1, tier - 1);
	const currentUser = await roboChimpClient.user.upsert({
		where: {
			id: BigInt(userToGive.id)
		},
		create: {
			id: BigInt(userToGive.id)
		},
		update: {}
	});
	const now = Date.now();
	const currentBalanceTier = currentUser.premium_balance_tier;
	const currentBalanceTime =
		currentUser.premium_balance_expiry_date === null ? null : Number(currentUser.premium_balance_expiry_date);
	const hasActiveBalance = currentBalanceTime !== null && currentBalanceTime > now;

	if (interaction && hasActiveBalance && currentBalanceTier !== null && currentBalanceTier !== tier) {
		await interaction.confirmation(
			`They already have Tier ${Math.max(1, currentBalanceTier - 1)}; this will replace the existing balance entirely, are you sure?`
		);
	}

	if (interaction) {
		await interaction.confirmation(
			`Are you sure you want to add ${formatDuration(timeMs)} of Tier ${displayTier} patron to ${userToGive}?`
		);
	}

	const newBalanceExpiryTime =
		hasActiveBalance && tier === currentBalanceTier ? currentBalanceTime + timeMs : Date.now() + timeMs;

	const updatedUser = await roboChimpClient.user.update({
		where: {
			id: BigInt(userToGive.id)
		},
		data: {
			premium_balance_tier: tier,
			premium_balance_expiry_date: BigInt(newBalanceExpiryTime)
		}
	});
	await Cache.setRoboChimpUser(userToGive.id, updatedUser);
	await getUsersPerkTier({ user: userToGive, forceNoCache: true });

	return `Gave ${formatDuration(timeMs)} of Tier ${displayTier} patron to ${userToGive}. They have ${formatDuration(
		newBalanceExpiryTime - Date.now()
	)} remaining.`;
}
