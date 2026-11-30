import { BSOItem } from '@/lib/bso/BSOItem.js';
import { FESTIVE_EATABLES, ORNAMENT_LIST, SLEIGHER_ARMOUR_IDS } from '@/lib/bso/events/christmas2026/constants.js';

import { Bank, Items, LootTable } from 'oldschooljs';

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
	.tertiary(7500, 'Smokey')
	.tertiary(7500, 'Seer')
	.add(BSOItem.TREE_BAUBLE, [3, 8], 5)
	.add(krampusFeastTable, [1, 2], 4)
	.add(BSOItem.WRAPPED_PARCEL, 1, 2)
	.add(BSOItem.CRACKED_SLEIGH_BELL, 1, 1)
	.add('Christmas box', 1, 3)
	.add('Festive present', 1, 2)
	.add('Christmas cracker', 1, 2)
	.add('Coins', [5_000_000, 50_000_000], 5)
	.add(discontinuedChristmasCommonsTable, 1, 10)
	.add(discontinuedChristmasUniquesTable, 1, 3)
	.add(discontinuedChristmasRaresTable, 1, 1);

export const FestiveWorkshopCrateTable = new LootTable()
	.add(BSOItem.MISFIT_PRESENT, [2, 4], 8)
	.add('Tradeable mystery box', [3, 6], 6)
	.add('Untradeable mystery box', [3, 6], 6)
	.add('Clothing Mystery Box', [2, 4], 4)
	.add('Equippable mystery box', [2, 3], 3)
	.add(BSOItem.CRACKED_SLEIGH_BELL, 1, 4)
	.add(BSOItem.WRAPPED_PARCEL, [1, 2], 4)
	.add(23_516, [1, 2], 4)
	.add(22_320, 1, 2)
	.add('Christmas cracker', [1, 2], 3)
	.add(discontinuedChristmasUniquesTable, 1, 3)
	.add(discontinuedChristmasRaresTable, 1, 1);

export const christmas2026Openables: UnifiedOpenable[] = [
	{
		name: 'Misfit present',
		id: BSOItem.MISFIT_PRESENT,
		openedItem: Items.getOrThrow(BSOItem.MISFIT_PRESENT),
		aliases: ['misfit present', 'misfit box', 'misfit'],
		output: async ({ quantity }) => ({
			bank: MisfitPresentTable.roll(quantity * 3)
		}),
		allItems: MisfitPresentTable.allItems,
		excludeFromOpenAll: true
	},
	{
		name: 'Festive workshop crate',
		id: BSOItem.FESTIVE_WORKSHOP_CRATE,
		openedItem: Items.getOrThrow(BSOItem.FESTIVE_WORKSHOP_CRATE),
		aliases: ['festive workshop crate', 'workshop crate'],
		output: async ({ quantity }) => ({
			bank: FestiveWorkshopCrateTable.roll(quantity * 2)
		}),
		allItems: FestiveWorkshopCrateTable.allItems,
		excludeFromOpenAll: true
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
	.add(BSOItem.MISFIT_PRESENT, [2, 5], 45)
	.add(962, [2, 4], 22)
	.add(BSOItem.FESTIVE_WORKSHOP_CRATE, [2, 3], 15)
	.add(BSOItem.CRACKED_SLEIGH_BELL, 1, 10)
	.add(giftJackpotHatsTable, 1, 8);

const giftCommonCalendarPool = new LootTable()
	.add('Tradeable mystery box', [4, 8], 5)
	.add('Untradeable mystery box', [4, 8], 5)
	.add('Clothing Mystery Box', [3, 6], 4)
	.add('Reward casket (medium)', [3, 5], 4)
	.add('Reward casket (hard)', [2, 4], 4)
	.add(21_642, [1, 2], 3)
	.add(23_516, [1, 2], 3)
	.add('Brimstone key', [2, 4], 4)
	.add('Crystal key', [3, 5], 4)
	.add("Larran's key", [2, 4], 3)
	.add('Dragon impling jar', [2, 4], 3)
	.add(BSOItem.DAEMONHEIM_RESOURCE_CACHE, [2, 3], 3)
	.add(BSOItem.SIMPLE_KIBBLE, [8, 15], 3)
	.add(BSOItem.DELICIOUS_KIBBLE, [6, 12], 3)
	.add(BSOItem.RUNITE_STONE_SPIRIT, [10, 20], 3)
	.add('Crystal shard', [10, 20], 3)
	.add('Saradomin brew(4)', [10, 16], 3)
	.add('Super restore(4)', [8, 12], 3)
	.add('Superior dragon bones', [10, 18], 3)
	.add(5073, [3, 6], 3)
	.add(22_993, [2, 4], 3)
	.add(BSOItem.TREE_BAUBLE, [10, 20], 4);

const giftUncommonCalendarPool = new LootTable()
	.add('Equippable mystery box', [3, 6], 5)
	.add('Reward casket (elite)', [2, 4], 5)
	.add(22_320, [1, 2], 4)
	.add('Lucky impling jar', [2, 3], 4)
	.add(BSOItem.MYSTERY_IMPLING_JAR, [2, 3], 4)
	.add(BSOItem.GUTHIXIAN_CACHE_BOOST, [1, 2], 3)
	.add(BSOItem.ATHELAS_SEED, [2, 4], 3)
	.add('Christmas box', [2, 3], 4)
	.add('Festive present', [2, 3], 4)
	.add(BSOItem.MISFIT_PRESENT, [2, 4], 5)
	.add(962, [1, 3], 4)
	.add('Christmas dye', 1, 2);

const giftRarePool = new LootTable()
	.add(giftClassicHatsTable, 1, 6)
	.add('Reward casket (master)', [2, 4], 5)
	.add('Pet Mystery Box', [1, 3], 4);

const giftJackpotPool = new LootTable()
	.add(giftJackpotHatsTable, 1, 6)
	.add(BSOItem.REWARD_CASKET_GRANDMASTER, [2, 4], 3)
	.add('Holiday Mystery Box', [1, 3], 3);

const giftExpandedRollTable = new LootTable()
	.add(giftCommonCalendarPool, 1, 45)
	.add(giftUncommonCalendarPool, 1, 32)
	.add(giftRarePool, 1, 16)
	.add(giftJackpotPool, 1, 7);

export function rollChristmasGiftLoot(): Bank {
	const bank = new Bank();
	bank.add(giftGuaranteedFestiveSlot.roll(1));
	bank.add(giftExpandedRollTable.roll(3));
	return bank;
}

export const scroogeBonusPvMLootTable = new LootTable()
	.add(BSOItem.TREE_BAUBLE, [2, 5], 8)
	.add(BSOItem.MISFIT_PRESENT, 1, 4)
	.add('Brimstone key', 1, 3)
	.add('Crystal key', 1, 3)
	.add('Reward casket (hard)', 1, 2)
	.add('Reward casket (elite)', 1, 1);

export const smokeyBonusBoxTable = new LootTable()
	.add(BSOItem.MISFIT_PRESENT, 1, 6)
	.add('Tradeable mystery box', 1, 3)
	.add('Untradeable mystery box', 1, 3)
	.add('Clothing Mystery Box', 1, 2);

export function isSleigherPiece(itemId: number): boolean {
	return SLEIGHER_ARMOUR_IDS.includes(itemId);
}
