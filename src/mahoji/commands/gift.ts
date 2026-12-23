import { isSuperUntradeable } from '@/lib/bso/bsoUtil.js';
import { SMOKEY_GIFT_OPEN_BASE_RATE } from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import { getChristmasState, isChristmasActive, recordSmokeyVariantDrop } from '@/lib/bso/events/christmas2026/state.js';
import { rollGiftSmokeyBonus } from '@/lib/bso/events/christmas2026/tables.js';

import { Events, miniID, truncateString } from '@oldschoolgg/toolkit';
import { Bank, type ItemBank } from 'oldschooljs';

import { GiftBoxStatus } from '@/prisma/main.js';
import { flagSuspiciousBondEconomyActivity } from '@/lib/bonds.js';
import { BOT_TYPE } from '@/lib/constants.js';
import itemIsTradeable from '@/lib/util/itemIsTradeable.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { parseBank } from '@/lib/util/parseStringBank.js';
import { containsBlacklistedWord, isValidNickname } from '@/lib/util/smallUtils.js';

export const giftCommand = defineCommand({
	name: 'gift',
	flags: ['REQUIRES_LOCK'],
	description: 'Create gifts for other users, or open one you received.',
	options: [
		{
			type: 'Subcommand',
			name: 'open',
			description: 'Open one or all of the gifts you have.',
			options: [
				{
					type: 'String',
					name: 'gift',
					description: 'The gift to open, or "all" to open all of your gifts.',
					required: true,
					autocomplete: async ({ value, userId, user }: StringAutoComplete) => {
						const gifts = await prisma.giftBox.findMany({
							where: {
								owner_id: userId,
								status: GiftBoxStatus.Sent,
								...(user.isIronman ? { is_grinch_box: true } : {})
							}
						});
						const lowerValue = value.toLowerCase();
						const results = gifts
							.filter(g => {
								if (!value) return true;
								const str = g.name ?? g.id;
								return (
									str.toLowerCase().includes(lowerValue) || g.id.toLowerCase().includes(lowerValue)
								);
							})
							.map(g => ({ name: g.name ? `${g.name} (${g.id})` : g.id, value: g.id }));

						if (gifts.length > 0 && (!value || 'all gifts'.includes(lowerValue))) {
							results.unshift({ name: `All Gifts (${gifts.length}x)`, value: 'all' });
						}

						return results.slice(0, 25);
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'list',
			description: 'List the boxes you have.',
			options: []
		},
		{
			type: 'Subcommand',
			name: 'create',
			description: 'Create a gift.',
			options: [
				{
					type: 'String',
					name: 'items',
					description: 'The items to put in this gift.',
					required: true
				},
				{
					type: 'String',
					name: 'name',
					description: 'A name for your gift (optional).',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'send',
			description: 'Send someone a gift.',
			options: [
				{
					type: 'String',
					name: 'gift',
					description: 'The gift to send.',
					required: true,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						const gifts = await prisma.giftBox.findMany({
							where: {
								creator_id: user.id,
								status: GiftBoxStatus.Created
							}
						});
						return gifts
							.filter(g => {
								if (!value) return true;
								const str = g.name ?? g.id;
								return str.toLowerCase().includes(value.toLowerCase());
							})
							.map(g => ({ name: g.name ? `${g.name} (${g.id})` : g.id, value: g.id }));
					}
				},
				{
					type: 'User',
					name: 'user',
					description: 'The user to send it to.',
					required: true
				}
			]
		}
	],
	run: async ({ options, user, interaction }) => {
		if (options.list) {
			const giftsCreatedNotSent = user.isIronman
				? []
				: await prisma.giftBox.findMany({
						where: {
							creator_id: user.id,
							status: GiftBoxStatus.Created
						}
					});

			const giftsOwnedButNotOpened = await prisma.giftBox.findMany({
				where: {
					owner_id: user.id,
					status: GiftBoxStatus.Sent,
					...(user.isIronman ? { is_grinch_box: true } : {})
				}
			});

			return `**Gifts You Haven't Sent Yet:**
${giftsCreatedNotSent.map(g => `${g.name ? `${g.name} (${g.id})` : g.id}: ${new Bank(g.items as ItemBank)}`).join('\n')}

**Gifts You Haven't Opened Yet:**
${truncateString(giftsOwnedButNotOpened.map(g => `${g.name ? `${g.name} (${g.id})` : g.id}`).join('\n'), 1000)}`;
		}

		if (options.open) {
			const giftWhere = {
				owner_id: user.id,
				status: GiftBoxStatus.Sent,
				...(user.isIronman ? { is_grinch_box: true } : {})
			};

			if (options.open.gift.trim().toLowerCase() === 'all') {
				const initialGifts = await prisma.giftBox.findMany({ where: giftWhere });
				if (initialGifts.length === 0) {
					return "You don't have any gift boxes to open.";
				}

				if (initialGifts.length > 1) {
					const playerGiftCount = initialGifts.filter(g => !g.is_grinch_box).length;
					const playerGiftNote =
						playerGiftCount > 0
							? ` (including ${playerGiftCount} player-sent gift${playerGiftCount === 1 ? '' : 's'})`
							: '';
					await interaction.confirmation(
						`Are you sure you want to open all **${initialGifts.length}** of your gift boxes${playerGiftNote}?`
					);
				}

				const giftIds = initialGifts.map(g => g.id);
				const openedGifts = await prisma.$transaction(async tx => {
					const current = await tx.giftBox.findMany({
						where: {
							...giftWhere,
							id: { in: giftIds }
						}
					});
					if (current.length === 0) return [];
					const currentIds = current.map(g => g.id);
					const updated = await tx.giftBox.updateMany({
						where: {
							id: { in: currentIds },
							owner_id: user.id,
							status: GiftBoxStatus.Sent
						},
						data: {
							status: GiftBoxStatus.Opened
						}
					});
					if (updated.count !== current.length) {
						throw new Error('Gift box state changed while opening, please try again.');
					}
					return current;
				});

				if (openedGifts.length === 0) {
					return "You don't have any gift boxes to open.";
				}

				const clLoot = new Bank();
				const nonClLoot = new Bank();
				for (const gift of openedGifts) {
					const items = new Bank(gift.items as ItemBank);
					if (gift.is_grinch_box) {
						clLoot.add(items);
					} else {
						nonClLoot.add(items);
					}
				}

				if (clLoot.length > 0) {
					await user.addItemsToBank({ items: clLoot, collectionLog: true });
				}
				if (nonClLoot.length > 0) {
					await user.addItemsToBank({ items: nonClLoot, collectionLog: false });
				}

				const totalLoot = new Bank().add(clLoot).add(nonClLoot);
				const smokeyMessages: string[] = [];
				const christmasActive = isChristmasActive(getChristmasState());
				if (christmasActive) {
					for (const gift of openedGifts) {
						if (gift.is_grinch_box && gift.name?.startsWith('Xmas Gift:')) {
							const smokeyRes = rollGiftSmokeyBonus(user, SMOKEY_GIFT_OPEN_BASE_RATE);
							if (smokeyRes) {
								const smokeyBank = new Bank().add(smokeyRes.itemId, 1);
								await user.addItemsToBank({ items: smokeyBank, collectionLog: true });
								totalLoot.add(smokeyBank);
								await recordSmokeyVariantDrop(smokeyRes.variant, user.id, true);
								const serverMsg =
									smokeyRes.variant === 'ember'
										? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftServer(user.badgedUsername)
										: CHRISTMAS_DIALOGUE.chaseDrops.smokeyGiftServer(user.badgedUsername);
								globalClient.emit(Events.ServerNotification, serverMsg);
								smokeyMessages.push(
									smokeyRes.variant === 'ember'
										? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftOpenMessage
										: `You found **${smokeyRes.itemName}** inside!`
								);
							}
						}
					}
				}

				const baseContent =
					openedGifts.length === 1
						? 'You opened the gift box!'
						: `You opened **${openedGifts.length}** gift boxes!`;
				const content =
					smokeyMessages.length > 0 ? `${baseContent}\n${smokeyMessages.join('\n')}` : baseContent;

				const image = await makeBankImage({
					bank: totalLoot,
					title:
						openedGifts.length === 1
							? (openedGifts[0].name ?? 'Gift Box')
							: `Loot from ${openedGifts.length}x Gift Boxes`,
					background: 33
				});
				return {
					content,
					files: [image]
				};
			}

			const gift = await prisma.giftBox.findFirst({
				where: {
					...giftWhere,
					id: options.open.gift
				}
			});
			if (!gift) {
				return 'Invalid gift box.';
			}
			const loot = new Bank(gift.items as ItemBank);
			await prisma.giftBox.update({
				where: {
					id: gift.id
				},
				data: {
					status: GiftBoxStatus.Opened
				}
			});
			await user.addItemsToBank({
				items: loot,
				collectionLog: gift.is_grinch_box
			});
			let bonusContent = 'You opened the gift box!';
			if (gift.is_grinch_box && gift.name?.startsWith('Xmas Gift:') && isChristmasActive(getChristmasState())) {
				const smokeyRes = rollGiftSmokeyBonus(user, SMOKEY_GIFT_OPEN_BASE_RATE);
				if (smokeyRes) {
					const smokeyBank = new Bank().add(smokeyRes.itemId, 1);
					await user.addItemsToBank({ items: smokeyBank, collectionLog: true });
					loot.add(smokeyBank);
					await recordSmokeyVariantDrop(smokeyRes.variant, user.id, true);
					const serverMsg =
						smokeyRes.variant === 'ember'
							? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftServer(user.badgedUsername)
							: CHRISTMAS_DIALOGUE.chaseDrops.smokeyGiftServer(user.badgedUsername);
					globalClient.emit(Events.ServerNotification, serverMsg);
					bonusContent =
						smokeyRes.variant === 'ember'
							? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftOpenMessage
							: `You opened the gift box and found **${smokeyRes.itemName}** inside!`;
				}
			}
			const image = await makeBankImage({
				bank: loot,
				title: gift.name ?? 'Gift Box',
				background: 33
			});
			return {
				content: bonusContent,
				files: [image]
			};
		}

		if (user.isIronman) {
			return 'Ironmen cannot create or send player gift boxes.';
		}

		if (options.create) {
			if (
				options.create.name &&
				(!isValidNickname(options.create.name) || containsBlacklistedWord(options.create.name))
			) {
				return 'That name cannot be used for your gift box; no special characters, less than 30 characters and no inappropriate words.';
			}
			const items = parseBank({
				inputBank: user.bankWithGP,
				inputStr: options.create.items,
				maxSize: 30
			});

			if (items.length === 0 || items.length > 20) {
				return 'You must provide at least one item, and no more than 20.';
			}

			for (const [item] of items.items()) {
				if (BOT_TYPE === 'OSB') {
					if (!itemIsTradeable(item.id, true)) {
						return `You cannot put ${item.name} in a gift box.`;
					}
				}

				if (isSuperUntradeable(item.id)) {
					return `You cannot put ${item.name} in a gift box.`;
				}
			}

			if (!user.bankWithGP.has(items)) {
				return 'You do not have the required items to create this gift box.';
			}

			await interaction.confirmation(
				`Are you sure you want to create this gift box? You will **lose these items**, and you **cannot get the items back**!

${items}`
			);

			await user.removeItemsFromBank(items);
			const gift = await prisma.giftBox.create({
				data: {
					id: miniID(5),
					creator_id: user.id,
					items: items.toJSON(),
					name: options.create.name,
					status: GiftBoxStatus.Created
				}
			});

			return `You wrapped up your items into a gift box! You can send it to someone with ${globalClient.mentionCommand(
				'gift',
				'send'
			)}. This gift box has an id of ${gift.id}${gift.name ? `, and is called \`${gift.name}\`` : ''}.`;
		}

		if (options.send) {
			if (!options.send.gift) {
				return 'You must provide a gift box to send.';
			}
			if (!options.send.user || options.send.user.user.id === user.id || options.send.user.user.bot) {
				return 'You must provide a valid user to send the gift box to.';
			}
			const recipient = await mUserFetch(options.send.user.user.id);
			if (recipient.isIronman || (await recipient.isBlacklisted())) {
				return 'This person cannot receive gift boxes.';
			}
			const giftBox = await prisma.giftBox.findFirst({
				where: {
					id: options.send.gift,
					creator_id: user.id,
					status: GiftBoxStatus.Created
				}
			});
			if (!giftBox || giftBox.status !== GiftBoxStatus.Created) {
				return 'Invalid gift box.';
			}

			await interaction.confirmation(
				`Are you sure you want to send this gift box (${giftBox.id}) to ${recipient.badgedUsername}? You cannot get it back.`
			);
			await prisma.giftBox.update({
				where: {
					id: giftBox.id
				},
				data: {
					owner_id: recipient.id,
					status: GiftBoxStatus.Sent
				}
			});

			await prisma.economyTransaction.create({
				data: {
					guild_id: interaction.guildId ? BigInt(interaction.guildId) : undefined,
					sender: BigInt(user.id),
					recipient: BigInt(recipient.id),
					items_sent: giftBox.items as string,
					items_received: undefined,
					type: 'gift'
				},
				select: { id: true }
			});
			await flagSuspiciousBondEconomyActivity(user.id, recipient.id, 'gift', `GiftBox ${giftBox.id}`);
			return `You sent the gift box to ${recipient.badgedUsername}!`;
		}

		return 'Invalid options.';
	}
});
