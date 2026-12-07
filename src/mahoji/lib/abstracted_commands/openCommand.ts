import { BSOItem } from '@/lib/bso/BSOItem.js';
import { checkElderClueRequirements } from '@/lib/bso/elderClueRequirements.js';
import { applyClueCodexToLoot } from '@/lib/bso/skills/invention/effects/clueCodexEffect.js';

import type { ButtonBuilder } from '@oldschoolgg/discord';
import { Emoji, notEmpty, stringMatches, sumArr, uniqueArr } from '@oldschoolgg/toolkit';
import { percentChance } from 'node-rng';
import { cryptoRng } from 'node-rng/crypto';
import { Bank, Items, itemID, resolveItems } from 'oldschooljs';

import type { MessageBuilderClass } from '@/discord/MessageBuilder.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { buildClueButtons } from '@/lib/clues/clueUtils.js';
import { BitField } from '@/lib/constants.js';
import type { UnifiedOpenable } from '@/lib/openables.js';
import { allOpenables, getOpenableLoot } from '@/lib/openables.js';
import { assert } from '@/lib/util/logError.js';
import { addToOpenablesScores } from '@/mahoji/mahojiSettings.js';

const regex = /^(.*?)( \([0-9]+x Owned\))?$/;

export async function checkElderCasketOpenable(
	user: MUser,
	openables: UnifiedOpenable | UnifiedOpenable[]
): Promise<string | null> {
	const list = Array.isArray(openables) ? openables : [openables];

	if (!list.some(o => o.openedItem.id === itemID('Reward casket (elder)'))) {
		return null;
	}

	const result = await checkElderClueRequirements(user);
	if (result.unmetRequirements.length > 0) {
		return `You don't have the requirements to open Elder caskets: ${result.unmetRequirements.join(', ')}`;
	}

	return null;
}

export const OpenUntilItems = uniqueArr(allOpenables.map(i => i.allItems).flat(2))
	.map(id => Items.getOrThrow(id))
	.sort((a, b) => {
		if (b.name.includes('Clue')) return 1;
		if (a.name.includes('Clue')) return -1;
		return 0;
	});

export async function abstractedOpenUntilCommand(
	rng: RNGProvider,
	user: MUser,
	name: string,
	openUntilItem: string,
	maxOpenQuantity?: number,
	result_quantity?: number,
	disable_pets?: boolean | undefined
) {
	const targetQuantity = result_quantity ?? 1;
	if (targetQuantity < 1 || !Number.isInteger(targetQuantity)) {
		return 'The result quantity must be a positive integer.';
	}
	if (maxOpenQuantity !== undefined && (maxOpenQuantity < 1 || !Number.isInteger(maxOpenQuantity))) {
		return 'The quantity must be a positive integer.';
	}

	if (!maxOpenQuantity) {
		if (user.bitfield.includes(BitField.UnlimitedOpenUntil)) {
			maxOpenQuantity = 100_000_000;
		} else {
			maxOpenQuantity = 1;
		}
	}
	name = name.replace(regex, '$1');
	const openableItem = allOpenables.find(o => o.aliases.some(alias => stringMatches(alias, name)));
	if (!openableItem) return "That's not a valid item.";
	const openable = allOpenables.find(i => i.openedItem === openableItem.openedItem);
	if (!openable) return "That's not a valid item.";
	const openUntil = Items.getItem(openUntilItem);
	if (!openUntil) {
		return `That's not a valid item to open until, you can only do it with items that you can get from ${openable.openedItem.name}.`;
	}
	if (!openable.allItems.includes(openUntil.id)) {
		return `${openable.openedItem.name} doesn't drop ${openUntil.name}.`;
	}

	let amountOfThisOpenableOwned = user.bank.amount(openableItem.id);
	if (amountOfThisOpenableOwned === 0) return "You don't own any of that item.";

	const elderError = await checkElderCasketOpenable(user, openable);
	if (elderError) return elderError;

	// Calculate how many we have keys to open:
	if (openable.extraCostPerOpen) {
		const howManyCanOpen = user.bank.fits(openable.extraCostPerOpen);
		if (howManyCanOpen === 0) return `You need ${openable.extraCostPerOpen} per crate.`;
		amountOfThisOpenableOwned = Math.min(amountOfThisOpenableOwned, howManyCanOpen);
	}

	const cost = new Bank();
	const loot = new Bank();
	const codexUpgradedBank = new Bank();
	let amountOpened = 0;
	let targetCount = 0;
	const maxOpenLimit = maxOpenQuantity ?? amountOfThisOpenableOwned;
	const max = Math.min(10000, amountOfThisOpenableOwned, maxOpenLimit);
	const totalLeaguesPoints = (await Cache.getRoboChimpUser(user.id)).leagues_points_total;
	for (let i = 0; i < max; i++) {
		cost.add(openable.openedItem.id);
		const thisLoot = await getOpenableLoot({ openable, quantity: 1, user, rng, totalLeaguesPoints });
		const upgradeRes = applyClueCodexToLoot({ user, loot: thisLoot.bank, rng });
		if (upgradeRes) {
			codexUpgradedBank.add(upgradeRes.upgradedClues);
		}
		loot.add(thisLoot.bank);
		amountOpened++;
		targetCount = loot.amount(openUntil.id);
		if (targetCount >= targetQuantity) break;
	}

	// Now that we have the final total, we add the key cost:
	if (openable.extraCostPerOpen) {
		cost.add(openable.extraCostPerOpen.clone().multiply(amountOpened));
	}

	return finalizeOpening({
		user,
		cost,
		loot,
		messages: [
			`You opened ${amountOpened}x ${openable.openedItem.name} ${
				targetCount === 0
					? `but you didn't get a ${openUntil.name}!`
					: targetCount >= targetQuantity
						? `and successfully obtained ${targetCount}x ${openUntil.name}.`
						: `but only received ${targetCount}/${targetQuantity}x ${openUntil.name}.`
			}`
		],
		openables: [openable],
		kcBank: new Bank().add(openable.openedItem.id, amountOpened),
		disable_pets: Boolean(disable_pets),
		alreadyUpgradedCodexBank: codexUpgradedBank
	});
}

const itemsThatDontAddToTempCL = resolveItems([
	'Clothing Mystery Box',
	'Equippable mystery box',
	'Tester Gift box',
	'Untradeable Mystery box',
	'Pet Mystery box',
	'Holiday Mystery box',
	'Tradeable Mystery box',
	'Monkey crate',
	'Magic crate',
	'Chimpling jar',
	'Mystery impling jar',
	'Eternal impling jar',
	'Infernal impling jar',
	'Shrimpling',
	...ClueTiers.flatMap(t => [t.id, t.scrollID])
]);

async function finalizeOpening({
	user,
	cost,
	loot,
	messages,
	openables,
	kcBank,
	disable_pets,
	alreadyUpgradedCodexBank
}: {
	kcBank: Bank;
	user: MUser;
	cost: Bank;
	loot: Bank;
	messages: string[];
	openables: UnifiedOpenable[];
	disable_pets: boolean;
	alreadyUpgradedCodexBank?: Bank;
}) {
	const { bank } = user;
	if (!bank.has(cost)) return new MessageBuilder().setContent(`You don't have ${cost}.`);
	const newOpenableScores = await addToOpenablesScores(user, kcBank);

	const hasAuroraSmokey = !disable_pets && user.allItemsOwned.has(BSOItem.AURORA_SMOKEY);
	const hasEmberSmokey = !disable_pets && user.allItemsOwned.has(BSOItem.EMBER_SMOKEY);
	const hasVariantSmokey = hasAuroraSmokey || hasEmberSmokey;
	const hasSmokey = !disable_pets && user.allItemsOwned.has('Smokey');
	const hasOcto = !disable_pets && user.allItemsOwned.has('Octo');
	let smokeyMsg: string | null = null;

	if (hasVariantSmokey || hasSmokey || hasOcto) {
		const bonuses = [];
		const totalLeaguesPoints = (await Cache.getRoboChimpUser(user.id)).leagues_points_total;
		for (const openable of openables) {
			if (!openable.smokeyApplies) continue;
			const bonusChancePercent = hasVariantSmokey ? 12 : hasSmokey ? 10 : 8;

			let smokeyBonus = 0;
			const amountOfThisOpenable = cost.amount(openable.openedItem.id);
			assert(amountOfThisOpenable > 0, `>0 ${openable.name}`);
			for (let i = 0; i < amountOfThisOpenable; i++) {
				if (percentChance(bonusChancePercent)) smokeyBonus++;
			}
			await user.statsBankUpdate(
				hasVariantSmokey || hasSmokey ? 'smokey_loot_bank' : 'octo_loot_bank',
				new Bank().add(openable.openedItem.id, smokeyBonus)
			);
			const bonusLoot = (
				await getOpenableLoot({
					rng: cryptoRng,
					user,
					openable,
					quantity: smokeyBonus,
					totalLeaguesPoints
				})
			).bank;
			if (alreadyUpgradedCodexBank) {
				const bonusUpgrade = applyClueCodexToLoot({ user, loot: bonusLoot, rng: cryptoRng });
				if (bonusUpgrade) {
					alreadyUpgradedCodexBank.add(bonusUpgrade.upgradedClues);
				}
			}
			loot.add(bonusLoot);
			bonuses.push(`${smokeyBonus}x ${openable.name}`);
		}
		const bonusLabel = hasAuroraSmokey
			? 'Aurora Smokey Bonus Rolls'
			: hasEmberSmokey
				? 'Ember Smokey Bonus Rolls'
				: hasSmokey
					? `${Emoji.Smokey} Bonus Rolls`
					: '<:Octo:1560880956204916796> Bonus Rolls';
		smokeyMsg = bonuses.length > 0 ? `${bonusLabel}: ${bonuses.join(', ')}` : null;
	}
	if (smokeyMsg) messages.push(smokeyMsg);

	if (alreadyUpgradedCodexBank) {
		if (alreadyUpgradedCodexBank.length > 0) {
			await ClientSettings.updateBankSetting('clue_upgrader_loot', alreadyUpgradedCodexBank);
			await user.statsBankUpdate('clue_upgrader_bank', alreadyUpgradedCodexBank);
			const totalCluesUpgraded = sumArr(alreadyUpgradedCodexBank.items().map(i => i[1]));
			messages.push(`Upgraded ${totalCluesUpgraded} clues via Clue codex`);
		}
	} else {
		const codexRes = applyClueCodexToLoot({ user, loot, rng: cryptoRng });
		if (codexRes) {
			await ClientSettings.updateBankSetting('clue_upgrader_loot', codexRes.upgradedClues);
			await user.statsBankUpdate('clue_upgrader_bank', codexRes.upgradedClues);
			messages.push(codexRes.message);
		}
	}

	const { previousCL } = await user.transactItems({
		itemsToRemove: cost,
		itemsToAdd: loot,
		collectionLog: true,
		filterLoot: false,
		dontAddToTempCL: openables.some(i => itemsThatDontAddToTempCL.includes(i.id))
	});

	if (loot.has('Coins')) {
		await ClientSettings.updateClientGPTrackSetting('gp_open', loot.amount('Coins'));
	}

	const openedStr = openables
		.map(({ openedItem }) => `${newOpenableScores.amount(openedItem.id)}x ${openedItem.name}`)
		.join(', ');

	const components: ButtonBuilder[] = buildClueButtons(loot, user);

	const response = new MessageBuilder()
		.setContent(
			`You have now opened a total of ${openedStr}
${messages.join(', ')}`.trim()
		)
		.addBankImage({
			bank: loot,
			title:
				openables.length === 1
					? `Loot from ${cost.amount(openables[0].openedItem.id)}x ${openables[0].name}`
					: 'Loot From Opening',
			user,
			previousCL,
			mahojiFlags: user.bitfield.includes(BitField.DisableOpenableNames) ? undefined : ['show_names']
		})
		.addComponents(components);

	return response;
}

export async function abstractedOpenCommand(
	rng: RNGProvider,
	interaction: MInteraction | null,
	user: MUser,
	_names: string[],
	_quantity: number | 'auto',
	disable_pets: boolean | undefined
): Promise<string | MessageBuilderClass> {
	const favorites = user.user.favoriteItems;

	const names = _names.map(i => i.replace(regex, '$1'));
	const openables = names.includes('all')
		? allOpenables.filter(
				({ openedItem, excludeFromOpenAll }) =>
					user.bank.has(openedItem.id) && !favorites.includes(openedItem.id) && excludeFromOpenAll !== true
			)
		: names
				.map(name => allOpenables.find(o => o.aliases.some(alias => stringMatches(alias, name))))
				.filter(notEmpty);

	if (names.includes('all')) {
		if (openables.length === 0) return 'You have no openable items.';
		if (interaction) await interaction.confirmation('Are you sure you want to open ALL your items?');
	}

	if (openables.length === 0) return "That's not a valid item.";
	// This code will only execute if we're not in auto/all mode:
	if (typeof _quantity === 'number') {
		for (const openable of openables) {
			const tmpCost = new Bank().add(openable.id, _quantity);
			if (!user.owns(tmpCost)) return `You don't own ${tmpCost}`;
		}
	}

	const elderError = await checkElderCasketOpenable(user, openables);
	if (elderError) return elderError;

	const cost = new Bank();
	const kcBank = new Bank();
	const loot = new Bank();
	const messages: string[] = [];

	const totalLeaguesPoints = (await Cache.getRoboChimpUser(user.id)).leagues_points_total;

	for (const openable of openables) {
		const { openedItem } = openable;
		const quantity = typeof _quantity === 'string' ? user.bank.amount(openedItem.id) : _quantity;
		cost.add(openedItem.id, quantity);
		if (openable.extraCostPerOpen) {
			const extraCost = openable.extraCostPerOpen.clone().multiply(quantity);
			cost.add(extraCost);
			messages.push(`Removed ${extraCost} from your bank.`);
		}
		kcBank.add(openedItem.id, quantity);
		const thisLoot = await getOpenableLoot({
			rng,
			openable,
			quantity,
			user,
			totalLeaguesPoints
		});
		loot.add(thisLoot.bank);
		if (thisLoot.message) messages.push(thisLoot.message);
	}

	return finalizeOpening({ user, cost, loot, messages, openables, kcBank, disable_pets: Boolean(disable_pets) });
}
