import { BSOItem } from '@/lib/bso/BSOItem.js';
import { FESTIVE_EATABLES, ORNAMENT_LIST, SLEIGHER_ARMOUR_IDS } from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import { recordSmokeyVariantDrop } from '@/lib/bso/events/christmas2026/state.js';

import { Events } from '@oldschoolgg/toolkit';
import { randInt, roll } from 'node-rng';
import { Bank, Items, itemID, LootTable } from 'oldschooljs';

import type { UnifiedOpenable } from '@/lib/openables.js';

export const discontinuedChristmasCommonsTable = new LootTable()
	.add('Smokey bbq sauce', [1, 3])
	.add('Pumpkinhead pie', [1, 3])
	.add('Roasted ham', [1, 3])
	.add('Corn on the cob', [1, 3])
	.add("Dougs' chocolate mud", [1, 3])
	.add("Shepherd's pie", [1, 3])
	.add('Flappy meal', [1, 3])
	.add('Yule log', [1, 3])
	.add('Gr-egg-oyle special', [1, 3])
	.add('Roast potatoes', [1, 5])
	.add('Ratatouille', [1, 3])
	.add('Fish n chips', [1, 3])
	.add('Pretzel', [1, 5])
	.add('Bacon', [1, 5])
	.add('Prawns', [1, 5])
	.add('Pavlova', [1, 3])
	.add('Christmas pudding', [1, 3])
	.add('Christmas cake', [1, 3])
	.add('Pumpkinhead praline', [1, 3])
	.add('Takon truffle', [1, 3])
	.add('Seer sweet', [1, 3])
	.add('Cob cup', [1, 3])
	.add('Craig creme', [1, 3])
	.add('Moktang mint', [1, 3])
	.add('Festive treats', [1, 5])
	.add('Pork sausage', [1, 5])
	.add('Pork crackling', [1, 5])
	.add('Reinbeer', [1, 5])
	.add('Festive wrapping paper', [1, 5])
	.add('Snowdream rune', [5, 25]);

export const discontinuedChristmasUniquesTable = new LootTable()
	.add('Smokey painting')
	.add('Christmas tree hat')
	.add('Christmas pudding amulet')
	.add('Festive mistletoe')
	.add('Christmas tree kite')
	.add('Festive jumper (2021)')
	.add('Festive jumper (2022)')
	.add('Christmas snowglobe')
	.add('Christmas cape')
	.add('Christmas socks')
	.add('Tinsel scarf')
	.add('Frosted wreath')
	.add('Edible yoyo')
	.add('Snowman plushie')
	.add('Snowman top hat')
	.add('Festive scarf')
	.add('Santa costume top (male)')
	.add('Santa costume top (female)')
	.add('Santa costume skirt')
	.add('Santa costume pants')
	.add('Santa costume gloves')
	.add('Santa costume boots')
	.add('Tinsel twirler')
	.add('Grinch head')
	.add('Grinch top')
	.add('Grinch legs')
	.add('Grinch feet')
	.add('Grinch hands')
	.add('Snowdream robe legs')
	.add('Snowdream wizard hat')
	.add('Snowdream robe top')
	.add('Snowdream wizard socks')
	.add('Black santa top')
	.add('Black santa legs')
	.add('Black santa gloves')
	.add('Black santa boots')
	.add('Snowdream pillow')
	.add('Snowdream staff')
	.add('Chef-touched heart (choc)')
	.add('Sungod slippers')
	.add('Smokey snowglobe')
	.add('Seer snowglobe');

export const discontinuedChristmasRaresTable = new LootTable()
	.add('Candy partyhat')
	.add('Frozen santa hat')
	.add('Grinch santa hat')
	.add('Icey santa hat')
	.add('Snowglobe santa hat')
	.add('Christmas dye')
	.add('Frosty')
	.add('Rudolph')
	.add('Grinchling')
	.add('Shrimpy')
	.add('Ember');

export const krampusFeastTable = new LootTable()
	.add(FESTIVE_EATABLES[0].id, [1, 2], 40)
	.add(FESTIVE_EATABLES[1].id, [1, 2], 35)
	.add(FESTIVE_EATABLES[2].id, [1, 2], 30)
	.add(FESTIVE_EATABLES[3].id, 1, 20)
	.add(FESTIVE_EATABLES[4].id, 1, 15);

export const MisfitPresentTable = new LootTable()
	.tertiary(7500, 'Seer')
	.tertiary(125, discontinuedChristmasRaresTable)
	.tertiary(300, BSOItem.CRACKED_SLEIGH_BELL)
	.tertiary(50, 'Christmas box')
	.tertiary(50, 'Festive present')
	.add(BSOItem.TREE_BAUBLE, [2, 5], 12)
	.add(krampusFeastTable, [1, 2], 12)
	.add(BSOItem.WRAPPED_PARCEL, 1, 3)
	.add('Christmas cracker', 1, 1)
	.add('Coins', [2_500_000, 25_000_000], 10)
	.add(discontinuedChristmasCommonsTable, 1, 20)
	.add(discontinuedChristmasUniquesTable, 1, 4);

export const FestiveWorkshopCrateTable = new LootTable()
	.tertiary(60, discontinuedChristmasRaresTable)
	.tertiary(150, BSOItem.CRACKED_SLEIGH_BELL)
	.add(BSOItem.MISFIT_PRESENT, [1, 3], 10)
	.add('Tradeable mystery box', [2, 4], 8)
	.add('Untradeable mystery box', [2, 4], 8)
	.add('Clothing Mystery Box', [1, 3], 6)
	.add('Equippable mystery box', [1, 2], 4)
	.add(BSOItem.WRAPPED_PARCEL, 1, 4)
	.add(23_516, 1, 4)
	.add(22_320, 1, 2)
	.add('Christmas cracker', 1, 2)
	.add(discontinuedChristmasUniquesTable, 1, 4);

export const AntiSantaCoalBoxTable = new LootTable()
	.tertiary(400, BSOItem.EMBER_FEATHER)
	.tertiary(12, BSOItem.FROSTFIRE_CORE)
	.tertiary(45, 'Christmas dye')
	.tertiary(140, BSOItem.CRACKED_SLEIGH_BELL)
	.add(BSOItem.MISFIT_PRESENT, [1, 3], 12)
	.add('Coal', [150, 400], 10)
	.add('Tradeable mystery box', [2, 4], 8)
	.add('Untradeable mystery box', [2, 4], 8)
	.add('Equippable mystery box', [1, 2], 4)
	.add(BSOItem.WRAPPED_PARCEL, [1, 2], 5)
	.add('Reward casket (elite)', [1, 2], 4)
	.add(23_516, 1, 4)
	.add(22_320, 1, 2)
	.add(BSOItem.TREE_BAUBLE, [8, 16], 8);

export const StuffedChristmasStockingTable = new LootTable()
	.tertiary(18, BSOItem.FROSTFIRE_CORE)
	.tertiary(100, BSOItem.CRACKED_SLEIGH_BELL)
	.tertiary(75, 'Christmas dye')
	.tertiary(120, 'Holiday Mystery Box')
	.add('Coal', [25, 100], 24)
	.add(BSOItem.TREE_BAUBLE, [10, 25], 18)
	.add(krampusFeastTable, [2, 4], 16)
	.add(BSOItem.MISFIT_PRESENT, [1, 2], 16)
	.add(BSOItem.WRAPPED_PARCEL, 1, 8)
	.add('Tradeable mystery box', [1, 3], 7)
	.add('Untradeable mystery box', [1, 3], 7)
	.add('Pet Mystery Box', 1, 2);

export const SMOKEY_CL_MULTIPLIER = 2;

export function getSmokeyClCount(user: MUser): number {
	return (
		user.cl.amount(itemID('Smokey')) + user.cl.amount(BSOItem.AURORA_SMOKEY) + user.cl.amount(BSOItem.EMBER_SMOKEY)
	);
}

export function getSmokeyClAdjustedRate(user: MUser, baseRate: number, extraClCount = 0): number {
	const count = getSmokeyClCount(user) + extraClCount;
	if (count <= 0) return Math.max(1, Math.floor(baseRate));
	return Math.max(1, Math.floor(baseRate * Math.pow(SMOKEY_CL_MULTIPLIER, count)));
}

export interface SmokeyRollResult {
	itemId: number;
	itemName: string;
	variant: 'aurora' | 'ember' | null;
}

export function rollSmokeyWithShinyVariant(user: MUser, preferVariant: 'aurora' | 'ember'): SmokeyRollResult {
	const shinyDenom = getSmokeyClCount(user) > 0 ? 4 : 10;
	if (roll(shinyDenom)) {
		if (preferVariant === 'aurora') {
			return {
				itemId: BSOItem.AURORA_SMOKEY,
				itemName: 'Aurora Smokey',
				variant: 'aurora'
			};
		}
		return {
			itemId: BSOItem.EMBER_SMOKEY,
			itemName: 'Ember Smokey',
			variant: 'ember'
		};
	}
	return {
		itemId: itemID('Smokey'),
		itemName: 'Smokey',
		variant: null
	};
}

async function rollOpenableSmokeyWithClScaling({
	bank,
	user,
	rolls,
	baseRate,
	preferVariant,
	simulated = false
}: {
	bank: Bank;
	user: MUser;
	rolls: number;
	baseRate: number;
	preferVariant: 'aurora' | 'ember';
	simulated?: boolean;
}): Promise<'aurora' | 'ember' | null> {
	let rolledVariant: 'aurora' | 'ember' | null = null;
	let droppedInBatch = 0;

	for (let i = 0; i < rolls; i++) {
		const effectiveRate = getSmokeyClAdjustedRate(user, baseRate, droppedInBatch);
		if (!roll(effectiveRate)) continue;
		const res = rollSmokeyWithShinyVariant(user, preferVariant);
		bank.add(res.itemId, 1);
		droppedInBatch += 1;
		if (res.variant) {
			rolledVariant = res.variant;
			if (!simulated) {
				await recordSmokeyVariantDrop(res.variant, user.id, true);
				const msg =
					res.variant === 'aurora'
						? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokey(user.badgedUsername)
						: CHRISTMAS_DIALOGUE.chaseDrops.emberSmokey(user.badgedUsername);
				globalClient.emit(Events.ServerNotification, msg);
			}
		}
	}
	return rolledVariant;
}

export const christmas2026Openables: UnifiedOpenable[] = [
	{
		name: 'Misfit present',
		id: BSOItem.MISFIT_PRESENT,
		openedItem: Items.getOrThrow(BSOItem.MISFIT_PRESENT),
		aliases: ['misfit present', 'misfit box', 'misfit'],
		output: async ({ quantity, user, simulated }) => {
			const bank = MisfitPresentTable.roll(quantity * 2);
			const variant = await rollOpenableSmokeyWithClScaling({
				bank,
				user,
				rolls: quantity * 2,
				baseRate: 7500,
				preferVariant: 'aurora',
				simulated
			});
			const message =
				variant === 'aurora'
					? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyOpenableMessage
					: variant === 'ember'
						? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyOpenableMessage
						: undefined;
			return { bank, message };
		},
		allItems: [...MisfitPresentTable.allItems, itemID('Smokey'), BSOItem.AURORA_SMOKEY]
	},
	{
		name: 'Festive workshop crate',
		id: BSOItem.FESTIVE_WORKSHOP_CRATE,
		openedItem: Items.getOrThrow(BSOItem.FESTIVE_WORKSHOP_CRATE),
		aliases: ['festive workshop crate', 'workshop crate'],
		output: async ({ quantity, user, simulated }) => {
			const bank = FestiveWorkshopCrateTable.roll(quantity);
			const variant = await rollOpenableSmokeyWithClScaling({
				bank,
				user,
				rolls: quantity,
				baseRate: 1750,
				preferVariant: 'aurora',
				simulated
			});
			const message =
				variant === 'aurora'
					? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyOpenableMessage
					: variant === 'ember'
						? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyOpenableMessage
						: undefined;
			return { bank, message };
		},
		allItems: [...FestiveWorkshopCrateTable.allItems, itemID('Smokey'), BSOItem.AURORA_SMOKEY]
	},
	{
		name: "Anti-Santa's coal box",
		id: BSOItem.ANTI_SANTAS_COAL_BOX,
		openedItem: Items.getOrThrow(BSOItem.ANTI_SANTAS_COAL_BOX),
		aliases: ['antisantas coal box', 'anti-santas coal box', 'coal box', 'anti santa coal box'],
		output: async ({ quantity, user, simulated }) => {
			const bank = AntiSantaCoalBoxTable.roll(quantity);
			const variant = await rollOpenableSmokeyWithClScaling({
				bank,
				user,
				rolls: quantity,
				baseRate: 1200,
				preferVariant: 'ember',
				simulated
			});
			const message =
				variant === 'aurora'
					? CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyOpenableMessage
					: variant === 'ember'
						? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyOpenableMessage
						: undefined;
			return { bank, message };
		},
		allItems: [...AntiSantaCoalBoxTable.allItems, itemID('Smokey'), BSOItem.EMBER_SMOKEY]
	},
	{
		name: 'Stuffed christmas stocking',
		id: BSOItem.STUFFED_CHRISTMAS_STOCKING,
		openedItem: Items.getOrThrow(BSOItem.STUFFED_CHRISTMAS_STOCKING),
		aliases: ['stuffed christmas stocking', 'stuffed stocking', 'xmas stocking'],
		output: async ({ quantity, user, simulated }) => {
			const bank = StuffedChristmasStockingTable.roll(quantity);
			const variant = await rollOpenableSmokeyWithClScaling({
				bank,
				user,
				rolls: quantity,
				baseRate: 1500,
				preferVariant: 'ember',
				simulated
			});
			let message: string | undefined;
			if (variant === 'aurora') {
				message = CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyOpenableMessage;
			} else if (variant === 'ember') {
				message = CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyOpenableMessage;
			} else if (bank.amount('Coal') > 0 && bank.length === 1) {
				message = 'Anti-Santa stuffed your stocking full of Coal. Better luck next pull.';
			}
			return { bank, message };
		},
		allItems: [...StuffedChristmasStockingTable.allItems, itemID('Smokey'), BSOItem.EMBER_SMOKEY]
	}
];

export const krampusPhase1UniqueTable = new LootTable()
	.add(BSOItem.SLEIGHER_BOOTS, 1, 2)
	.add(BSOItem.SLEIGHER_BRACERS, 1, 2)
	.add(BSOItem.SLEIGHER_PLATELEGS, 1, 2)
	.add(BSOItem.BELL_OF_GOOD_CHEER, 1, 2);

export const krampusPhase2UniqueTable = new LootTable()
	.add(BSOItem.SLEIGHER_BOOTS, 1, 2)
	.add(BSOItem.SLEIGHER_BRACERS, 1, 2)
	.add(BSOItem.SLEIGHER_PLATELEGS, 1, 2)
	.add(BSOItem.SLEIGHER_BREASTPLATE, 1, 2)
	.add(BSOItem.SLEIGHER_HELM, 1, 2)
	.add(BSOItem.BELL_OF_GOOD_CHEER, 1, 1)
	.add(BSOItem.CHRISTMAS_SCYTHE, 1, 1);

export const krampusOrnamentTable = new LootTable();
for (const ornament of ORNAMENT_LIST) {
	krampusOrnamentTable.add(ornament.itemId, 1, 1);
}

const giftClassicHatsTable = new LootTable()
	.add('Santa hat', 1, 3)
	.add("Wise old man's santa hat", 1, 3)
	.add('Red partyhat', 1, 2)
	.add('Yellow partyhat', 1, 2)
	.add('White partyhat', 1, 2)
	.add('Green partyhat', 1, 2)
	.add('Blue partyhat', 1, 2)
	.add('Purple partyhat', 1, 2);

const giftJackpotHatsTable = new LootTable()
	.add(BSOItem.AURORA_SANTA_HAT, 1, 2)
	.add(BSOItem.EMBER_SANTA_HAT, 1, 1)
	.add('Black santa hat', 1, 2)
	.add('Inverted santa hat', 1, 2)
	.add('BSO santa hat', 1, 2)
	.add('Frozen santa hat', 1, 2)
	.add('Grinch santa hat', 1, 2)
	.add('Icey santa hat', 1, 2)
	.add('Snowglobe santa hat', 1, 2)
	.add('Black partyhat', 1, 2)
	.add('Rainbow partyhat', 1, 2)
	.add('Silver partyhat', 1, 2)
	.add('Pink partyhat', 1, 2)
	.add('Candy partyhat', 1, 2)
	.add('Festive partyhat', 1, 2)
	.add('Golden partyhat', 1, 1)
	.add('Partyhat & specs', 1, 1);

const giftGuaranteedFestiveSlot = new LootTable()
	.tertiary(200, BSOItem.CRACKED_SLEIGH_BELL)
	.add(BSOItem.MISFIT_PRESENT, [1, 3], 55)
	.add(BSOItem.TREE_BAUBLE, [5, 12], 24)
	.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 1, 14)
	.add(962, 1, 6)
	.add(giftJackpotHatsTable, 1, 1);

const giftCommonCalendarPool = new LootTable()
	.add('Tradeable mystery box', [3, 6], 5)
	.add('Untradeable mystery box', [3, 6], 5)
	.add('Clothing Mystery Box', [2, 5], 4)
	.add('Reward casket (medium)', [2, 4], 4)
	.add('Reward casket (hard)', [2, 3], 4)
	.add(21_642, [1, 2], 3)
	.add(23_516, 1, 3)
	.add('Brimstone key', [2, 4], 4)
	.add('Crystal key', [3, 5], 4)
	.add("Larran's key", [2, 4], 3)
	.add('Dragon impling jar', [2, 4], 3)
	.add(BSOItem.DAEMONHEIM_RESOURCE_CACHE, [1, 3], 3)
	.add(BSOItem.SIMPLE_KIBBLE, [8, 15], 3)
	.add(BSOItem.DELICIOUS_KIBBLE, [6, 12], 3)
	.add(BSOItem.RUNITE_STONE_SPIRIT, [10, 20], 3)
	.add('Crystal shard', [10, 20], 3)
	.add('Saradomin brew(4)', [10, 16], 3)
	.add('Super restore(4)', [8, 12], 3)
	.add('Superior dragon bones', [10, 18], 3)
	.add(5073, [3, 6], 3)
	.add(22_993, [2, 4], 3)
	.add(BSOItem.TREE_BAUBLE, [8, 16], 4);

const giftUncommonCalendarPool = new LootTable()
	.add('Equippable mystery box', [2, 4], 5)
	.add('Reward casket (elite)', [2, 3], 5)
	.add(22_320, 1, 4)
	.add('Lucky impling jar', [1, 2], 4)
	.add(BSOItem.MYSTERY_IMPLING_JAR, [1, 2], 4)
	.add(BSOItem.GUTHIXIAN_CACHE_BOOST, [1, 2], 3)
	.add(BSOItem.ATHELAS_SEED, [2, 4], 3)
	.add('Christmas box', 1, 1)
	.add('Festive present', 1, 1)
	.add(BSOItem.MISFIT_PRESENT, [1, 2], 5)
	.add(962, 1, 2);

const giftRarePool = new LootTable()
	.add(giftClassicHatsTable, 1, 2)
	.add('Reward casket (master)', [2, 3], 5)
	.add('Pet Mystery Box', [1, 2], 4);

const giftJackpotPool = new LootTable()
	.add(giftJackpotHatsTable, 1, 2)
	.add(BSOItem.REWARD_CASKET_GRANDMASTER, [1, 3], 4)
	.add('Holiday Mystery Box', [1, 2], 4);

const giftExpandedRollTable = new LootTable()
	.add(giftCommonCalendarPool, 1, 58)
	.add(giftUncommonCalendarPool, 1, 30)
	.add(giftRarePool, 1, 10)
	.add(giftJackpotPool, 1, 2);

export function rollChristmasGiftLoot(): Bank {
	const bank = new Bank();
	bank.add(giftGuaranteedFestiveSlot.roll(1));
	bank.add(giftExpandedRollTable.roll(2));
	return bank;
}

export const scroogeBonusPvMLootTable = new LootTable()
	.add(BSOItem.TREE_BAUBLE, [2, 5], 8)
	.add(BSOItem.MISFIT_PRESENT, 1, 4)
	.add('Brimstone key', 1, 3)
	.add('Crystal key', 1, 3)
	.add('Reward casket (hard)', 1, 2)
	.add('Reward casket (elite)', 1, 1);

export const gildedScroogeBonusPvMLootTable = new LootTable()
	.tertiary(80, BSOItem.CRACKED_SLEIGH_BELL)
	.add(BSOItem.TREE_BAUBLE, [4, 8], 7)
	.add(BSOItem.MISFIT_PRESENT, [1, 2], 5)
	.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 1, 3)
	.add('Reward casket (elite)', 1, 3)
	.add('Reward casket (master)', 1, 2);

export const smokeyBonusBoxTable = new LootTable()
	.add(BSOItem.MISFIT_PRESENT, 1, 6)
	.add('Tradeable mystery box', 1, 3)
	.add('Untradeable mystery box', 1, 3)
	.add('Clothing Mystery Box', 1, 2);

const christmasPartyRoomCommonPool = new LootTable()
	.add(BSOItem.MISFIT_PRESENT, [2, 4], 10)
	.add(BSOItem.FESTIVE_WORKSHOP_CRATE, [1, 2], 7)
	.add(BSOItem.FROSTFIRE_CORE, 1, 5)
	.add(BSOItem.CRACKED_SLEIGH_BELL, 1, 1)
	.add('Tradeable mystery box', [3, 6], 7)
	.add('Untradeable mystery box', [3, 6], 7)
	.add('Equippable mystery box', [1, 3], 5)
	.add('Christmas cracker', [1, 2], 4)
	.add(BSOItem.WRAPPED_PARCEL, [2, 4], 5);

const christmasPartyRoomJackpotPool = new LootTable()
	.add('Holiday Mystery Box', 1, 4)
	.add('Pet Mystery Box', 1, 4)
	.add('Christmas dye', 1, 3)
	.add(BSOItem.AURORA_SANTA_HAT, 1, 1)
	.add(BSOItem.EMBER_SANTA_HAT, 1, 1)
	.add('Smokey', 1, 1);

export function rollChristmasPartyRoomWavePrizes(waves = 3, prizesPerWave = 6): Bank[][] {
	const result: Bank[][] = [];
	for (let w = 0; w < waves; w++) {
		const wave: Bank[] = [];
		for (let p = 0; p < prizesPerWave; p++) {
			if (p === 0 && (w === waves - 1 || randInt(1, 3) === 1)) {
				wave.push(christmasPartyRoomJackpotPool.roll(1));
			} else {
				wave.push(christmasPartyRoomCommonPool.roll(1));
			}
		}
		result.push(wave);
	}
	return result;
}

export function isSleigherPiece(itemId: number): boolean {
	return SLEIGHER_ARMOUR_IDS.includes(itemId);
}

export function rollGiftSmokeyBonus(user: MUser, rate: number): SmokeyRollResult | null {
	const adjRate = getSmokeyClAdjustedRate(user, rate);
	if (!roll(adjRate)) return null;
	return rollSmokeyWithShinyVariant(user, 'ember');
}
