import { BSOItem } from '@/lib/bso/BSOItem.js';
import { ASSIGNMENT_TRIP_COSTS, ASSIGNMENT_TRIP_ITEM, getActiveAssignment } from '@/lib/bso/commands/islandUpgrades.js';
import { tearsOfGuthixIronmanReqs, tearsOfGuthixSkillReqs } from '@/lib/bso/commands/tearsOfGuthixCommand.js';
import { isDoubleLootActive } from '@/lib/bso/doubleLoot.js';
import { handleChristmasTripFinish } from '@/lib/bso/events/christmas2026/hooks.js';
import { handleNyeTripFinish } from '@/lib/bso/events/nye2026/hooks.js';
import { gods } from '@/lib/bso/minigames/divineDominion.js';
import { mysteriousStepData } from '@/lib/bso/mysteryTrail.js';
import { MysteryBoxes } from '@/lib/bso/openables/tables.js';
import { chargePortentIfHasCharges, getAllPortentCharges, PortentID } from '@/lib/bso/skills/divination.js';
import { requiredSkills } from '@/lib/bso/skills/dungoneering/dungData.js';
import { calcMaxFloorUserCanDo } from '@/lib/bso/skills/dungoneering/dungDbFunctions.js';
import { calculateZygomiteLoot } from '@/lib/bso/skills/farming/zygomites.js';
import { InventionID, inventionBoosts, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';
import {
	rollBrockLoot,
	rollDoopyLoot,
	rollDougLoot,
	rollObisLoot,
	rollPekyLoot,
	rollWilvusLoot
} from '@/lib/bso/tables/gatheringPetTables.js';

import { type ButtonBuilder, bold } from '@oldschoolgg/discord';
import { getNextUTCReset, notEmpty, Time } from '@oldschoolgg/toolkit';
import { MathRNG, randArrItem, randInt, roll } from 'node-rng';
import { cryptoRng } from 'node-rng/crypto';
import { Bank, convertXPtoLVL, EItem, itemID, toKMB } from 'oldschooljs';

import { activity_type_enum } from '@/prisma/main.js';
import type { MessageBuilderClass } from '@/discord/MessageBuilder.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { buildClueButtons } from '@/lib/clues/clueUtils.js';
import { combatAchievementTripEffect } from '@/lib/combat_achievements/combatAchievements.js';
import { BitField, CONSTANTS, MAX_LEVEL, PerkTier } from '@/lib/constants.js';
import { handleGrowablePetGrowth } from '@/lib/growablePets.js';
import { handlePassiveImplings } from '@/lib/implings.js';
import { marketPriceOfBank } from '@/lib/marketPrices.js';
import { triggerRandomEvent } from '@/lib/randomEvents.js';
import { canShowAutoFarmButton } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { ActivityTaskData } from '@/lib/types/minions.js';
import { MUserClass } from '@/lib/user/MUser.js';
import {
	makeAutoContractButton,
	makeAutoFarmButton,
	makeAutoRummageToggleButton,
	makeAutoSlayButton,
	makeBirdHouseTripButton,
	makeClaimDailyButton,
	makeNewSlayerTaskButton,
	makeOpenCasketButton,
	makeOpenSeedPackButton,
	makeQueueTripButton,
	makeRepeatTripButton,
	makeTearsOfGuthixButton
} from '@/lib/util/interactions.js';
import { hasSkillReqs, perHourChance } from '@/lib/util/smallUtils.js';
import { readState } from '@/mahoji/commands/islandupgrade.js';
import { alching } from '@/mahoji/commands/laps.js';
import { handleTriggerArchon } from '@/mahoji/lib/abstracted_commands/archonCommand.js';
import { isUsersDailyReady } from '@/mahoji/lib/abstracted_commands/dailyCommand.js';
import { canRunAutoContract } from '@/mahoji/lib/abstracted_commands/farmingContractCommand.js';
import { handleTriggerShootingStar } from '@/mahoji/lib/abstracted_commands/shootingStarsCommand.js';

const activitiesToTrackAsPVMGPSource: activity_type_enum[] = [
	'GroupMonsterKilling',
	'MonsterKilling',
	'Raids',
	'ClueCompletion'
];

interface TripFinishEffectOptions {
	data: ActivityTaskData;
	user: MUser;
	loot: Bank | null;
	messages: string[];
	components: ButtonBuilder[];
	lastDailyTimestamp: bigint | null;
	lastTearsOfGuthixTimestamp: bigint | null;
	perkTier: PerkTier;
	rng: RNGProvider;
	message: MessageBuilderClass;

	// BSO
	portents?: Awaited<ReturnType<typeof getAllPortentCharges>>;
}

type TripEffectReturn = {
	itemsToAddWithCL?: Bank;
	itemsToRemove?: Bank;
	contentAppendix?: string;
};

export interface TripFinishEffect {
	name: string;
	requiredPerkTier?: PerkTier;
	fn: (options: TripFinishEffectOptions) => Promise<TripEffectReturn | undefined | void>;
}

const tripFinishEffects: TripFinishEffect[] = [
	{
		name: 'Track GP Analytics',
		fn: async ({ data, loot }) => {
			if (loot && activitiesToTrackAsPVMGPSource.includes(data.type)) {
				const GP = loot.amount(EItem.COINS);
				if (typeof GP === 'number') {
					await ClientSettings.updateClientGPTrackSetting('gp_pvm', GP);
				}
			}
			return {};
		}
	},
	{
		name: 'Implings',
		fn: async ({ data, messages, user }) => {
			const imp = await handlePassiveImplings(user, data, messages);
			if (imp && imp.bank.length > 0) {
				messages.push(`Caught ${imp.bank}`);
				await user.statsBankUpdate('passive_implings_bank', imp.bank);
				return {
					itemsToAddWithCL: imp.bank
				};
			}
			return {};
		}
	},
	{
		name: 'Growable Pets',
		fn: async args => {
			await handleGrowablePetGrowth(args);
		}
	},
	{
		name: 'Christmas 2026',
		fn: handleChristmasTripFinish
	},
	{
		name: 'New Years 2026',
		fn: handleNyeTripFinish
	},
	{
		name: 'Skilling Double Loot',
		fn: async ({ data, loot, messages, user }) => {
			if (!loot || loot.length === 0) return;
			if (data.cantBeDoubled) return;
			if (!isDoubleLootActive(data.duration)) return;
			const skillingActivities: activity_type_enum[] = [
				'Mining',
				'Woodcutting',
				'Fishing',
				'Hunter',
				'Smithing',
				'Smelting',
				'Crafting',
				'Fletching',
				'Runecraft',
				'TiaraRunecraft',
				'Cooking',
				'Pickpocket',
				'Herblore',
				'Birdhouse',
				'ArchaicMining',
				'AncientMycology',
				'MotherlodeMining',
				'VolcanicMine',
				'CamdozaalMining',
				'CamdozaalFishing',
				'CamdozaalSmithing',
				'Sawmill',
				'UnderwaterAgilityThieving',
				'ShootingStars',
				'AerialFishing',
				'DriftNet',
				'GemstoneFishing',
				'OuraniaAltar',
				'Collecting',
				'Plunder',
				'PuroPuro'
			];
			if (!skillingActivities.includes(data.type)) return;

			data.cantBeDoubled = true;
			await user.statsBankUpdate('doubled_loot_bank', loot);
			messages.push('**Double loot activated!**');

			return {
				itemsToAddWithCL: loot
			};
		}
	},
	{
		name: 'Double XP Notice',
		fn: async ({ user, messages, message }) => {
			if (!user.tripDoubleXPApplied) return;
			if (message.message.content?.includes('(2x boost from Double XP)')) return;
			messages.push('**Double XP activated!**');
		}
	},
	{
		name: 'Random Events',
		fn: async ({ data, messages, user, rng }) => {
			return triggerRandomEvent(user, data.type, data.duration, messages, rng);
		}
	},
	{
		name: 'Trip Doubling',
		fn: async ({ data, messages, user, loot, message }) => {
			const cantBeDoubled = [
				'GroupMonsterKilling',
				'KingGoldemar',
				'Ignecarus',
				'Inferno',
				'Alching',
				'Agility',
				'GloryCharging',
				'GloryUncharging',
				'WealthCharging',
				'Buy',
				'TokkulShop',
				'Butler',
				'Sawmill'
			];
			if (data.cantBeDoubled || data.duration < Time.Minute * 20) {
				return;
			}

			const chanceOfDoubling = user.hasEquipped('Mr. E') ? 16 : 20;
			const initialRollSuccess = roll(chanceOfDoubling);
			if (!initialRollSuccess) {
				return;
			}

			const canDoubleLoot = Boolean(loot && loot.length > 0 && !cantBeDoubled.includes(data.type));
			const canDoubleXP = Boolean(user.tripXPGained && user.tripXPGained.length > 0);

			if (!canDoubleLoot && !canDoubleXP) {
				return;
			}

			let giveDoubleLoot = roll(2);
			if (!canDoubleLoot) giveDoubleLoot = false;
			if (!canDoubleXP) giveDoubleLoot = true;

			const otherLoot = new Bank().add(MysteryBoxes.roll());

			if (giveDoubleLoot) {
				const bonusLoot = new Bank().add(loot!).add(otherLoot);

				messages.push(`**You received 2x loot and ${otherLoot}.**`);

				await Promise.all([
					user.statsBankUpdate('doubled_loot_bank', bonusLoot),
					ClientSettings.updateBankSetting('trip_doubling_loot', bonusLoot)
				]);

				const totalDoubledLoot = new Bank().add(loot!).multiply(2).add(otherLoot);
				message.setBankImage({
					bank: totalDoubledLoot,
					title: 'Doubled Loot:',
					user
				});

				return {
					itemsToAddWithCL: bonusLoot
				};
			}

			for (const xp of user.tripXPGained) {
				await user.addXP({
					skillName: xp.skill,
					amount: xp.amount,
					multiplier: false,
					minimal: true
				});
			}

			messages.push(`**You received 2x XP and ${otherLoot}.**`);
			return {
				itemsToAddWithCL: otherLoot
			};
		}
	},
	{
		name: 'Custom Pet Perk',
		fn: async ({ data, messages, user }) => {
			const pet = user.user.minion_equippedPet;
			const minutes =
				data.type === 'Farming'
					? Math.max(5, Math.ceil(data.duration / Time.Minute))
					: Math.floor(data.duration / Time.Minute);
			if (minutes < 5) return;

			const bonusLoot = new Bank();

			switch (pet) {
				case itemID('Peky'): {
					const rolls = Math.max(data.type === 'Farming' ? 1 : 0, Math.floor(minutes / 5));
					bonusLoot.add(rollPekyLoot(user.skillLevel('farming'), rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('peky_loot_bank', bonusLoot);
						messages.push(
							`<:peky:1560880908729581588> Peky flew off and got you some seeds and nests during this trip: ${bonusLoot}.`
						);
					}
					break;
				}
				case itemID('Obis'): {
					const rolls = Math.floor(minutes / 4);
					bonusLoot.add(rollObisLoot(user.skillLevel('runecraft'), rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('obis_loot_bank', bonusLoot);
						messages.push(
							`<:obis:1560880915326963726> Obis did some runecrafting during this trip and got you: ${bonusLoot}.`
						);
					}
					break;
				}
				case itemID('Brock'): {
					const rolls = Math.floor(minutes / 4);
					bonusLoot.add(rollBrockLoot(user.skillLevel('woodcutting'), rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('brock_loot_bank', bonusLoot);
						messages.push(
							`<:brock:1560880869655191594> Brock did some woodcutting during this trip and got you: ${bonusLoot}.`
						);
					}
					break;
				}
				case itemID('Wilvus'): {
					const rolls = Math.max(1, Math.floor(minutes / 6));
					bonusLoot.add(rollWilvusLoot(user.skillLevel('thieving'), rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('wilvus_loot_bank', bonusLoot);
						messages.push(
							`<:wilvus:1560880920339419198> Wilvus did some pickpocketing during this trip and got you: ${bonusLoot}.`
						);
					}
					break;
				}
				case itemID('Smokey'): {
					for (let i = 0; i < minutes; i++) {
						if (roll(450)) {
							bonusLoot.add(MysteryBoxes.roll());
						}
					}
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('smokey_loot_bank', bonusLoot);
						messages.push(
							`<:smokey:1560872757007360020> Smokey did some walking around while you were on your trip and found you ${bonusLoot}.`
						);
					}
					break;
				}
				case BSOItem.AURORA_SMOKEY:
				case BSOItem.EMBER_SMOKEY: {
					const variantName =
						user.user.minion_equippedPet === BSOItem.AURORA_SMOKEY ? 'Aurora Smokey' : 'Ember Smokey';
					for (let i = 0; i < minutes; i++) {
						if (roll(375)) {
							bonusLoot.add(MysteryBoxes.roll());
						}
					}
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('smokey_loot_bank', bonusLoot);
						messages.push(`${variantName} soared ahead during your trip and found you ${bonusLoot}.`);
					}
					break;
				}
				case itemID('Doug'): {
					const rolls = Math.floor(minutes / 3);
					bonusLoot.add(rollDougLoot(user.skillLevel('mining'), rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('doug_loot_bank', bonusLoot);
						messages.push(`Doug mined you these items: ${bonusLoot}.`);
					}
					break;
				}
				case itemID('Doopy'): {
					const rolls = Math.floor(minutes / 3);
					bonusLoot.add(rollDoopyLoot(user, rolls));
					if (bonusLoot.length > 0) {
						await user.statsBankUpdate('doopy_loot_bank', bonusLoot);
						messages.push(`Doopy harvested this energy for you: ${bonusLoot}.`);
					}
					break;
				}
				case itemID('Harry'): {
					for (let i = 0; i < minutes; i++) {
						bonusLoot.add('Banana', randInt(1, 3));
					}
					await user.statsBankUpdate('harry_loot_bank', bonusLoot);
					messages.push(`<:harry:1560880926743863326>: ${bonusLoot}.`);
					break;
				}
				default: {
				}
			}

			return {
				itemsToAddWithCL: bonusLoot
			};
		}
	},
	{
		name: 'Elder Knowledge',
		fn: async ({ data, messages, user, rng }) => {
			if (!user.bitfield.includes(BitField.HasConsumedElderKnowledge)) return;
			if (data.duration < Time.Minute * 25) return;
			if (rng.roll(100)) {
				messages.push('Your minion found an Elder scroll piece during the trip!');
				return {
					itemsToAddWithCL: new Bank().add('Elder scroll piece')
				};
			}
		}
	},
	{
		name: 'Voidling',
		fn: async ({ data, messages, user }) => {
			if (!user.allItemsOwned.has('Voidling')) return;
			const voidlingEquipped = user.usingPet('Voidling');
			const alchResult = alching({
				user,
				tripLength: voidlingEquipped
					? data.duration * (user.hasEquipped('Magic master cape') ? 3 : 1)
					: data.duration / (user.hasEquipped('Magic master cape') ? 1 : randInt(6, 7)),
				isUsingVoidling: true
			});
			if (alchResult !== null) {
				if (!user.owns(alchResult.bankToRemove)) {
					messages.push(
						`Your Voidling couldn't do any alching because you don't own ${alchResult.bankToRemove}.`
					);
				}

				await Promise.all([
					ClientSettings.updateBankSetting('magic_cost_bank', alchResult.bankToRemove),
					ClientSettings.updateClientGPTrackSetting('gp_alch', alchResult.bankToAdd.amount('Coins'))
				]);
				const hasMasterCape = user.hasEquipped('Magic master cape');
				messages.push(
					`<:Voidling:1560880931454062632> ${alchResult.maxCasts}x ${
						alchResult.itemToAlch.name
					} ${toKMB(alchResult.bankToAdd.amount('Coins'))} GP ${
						!voidlingEquipped && !hasMasterCape ? '<:bank:1560873202912206919>⏬' : ''
					}${hasMasterCape ? '<:Magicmastercape:1560880936256540745>⏫' : ''}`
				);
				return {
					itemsToAddWithCL: alchResult.bankToAdd,
					itemsToRemove: alchResult.bankToRemove
				};
			} else if (user.favAlchs(Time.Minute * 30).length !== 0) {
				messages.push(
					"Your Voidling didn't alch anything because you either don't have any nature runes or fire runes."
				);
			}
		}
	},
	{
		name: 'Invention Effects',
		fn: async ({ data, messages, user }) => {
			if (user.hasEquippedOrInBank('Silverhawk boots') && data.duration >= Time.Minute * 5) {
				const costRes = await inventionItemBoost({
					user,
					inventionID: InventionID.SilverHawkBoots,
					duration: data.duration
				});
				if (costRes.success) {
					const xpToReceive = inventionBoosts.silverHawks.passiveXPCalc(
						data.duration,
						user.skillLevel('agility')
					);
					await user.statsUpdate({
						silverhawk_boots_passive_xp: {
							increment: xpToReceive
						}
					});
					await user.addXP({
						skillName: 'agility',
						amount: xpToReceive,
						multiplier: false,
						duration: data.duration
					});
					messages.push(`+${toKMB(xpToReceive)} Agility XP from Silverhawk boots (${costRes.messages})`);
				}
			}
		}
	},
	{
		name: 'Message in a Bottle',
		fn: async ({ data, messages }) => {
			const underwaterTrips: activity_type_enum[] = [
				activity_type_enum.UnderwaterAgilityThieving,
				activity_type_enum.DepthsOfAtlantis
			];
			if (!underwaterTrips.includes(data.type)) return;
			if (!roll(500)) return;
			messages.push('You found a message in a bottle!');
			const bottleLoot = new Bank().add('Message in a bottle');
			return {
				itemsToAddWithCL: bottleLoot
			};
		}
	},

	{
		name: 'God Favour',
		fn: async ({ data, user }) => {
			if (!('mi' in data)) return;
			if (data.type !== 'MonsterKilling') return;
			const favourableGod = gods.find(g => g.friendlyMonsters.includes(data.mi as number));
			if (!favourableGod) return;
			const unfavorableGods = gods.filter(g => g.name !== favourableGod.name);
			await user.addToGodFavour(
				unfavorableGods.map(g => g.name).filter(g => g !== 'Guthix'),
				data.duration
			);
		}
	},
	{
		name: 'Combat Achievements',
		fn: combatAchievementTripEffect
	},
	{
		name: 'Mysterious trail',
		fn: async ({ data, user, messages }) => {
			if (user.skillsAsLevels.hunter < 100) return;
			if (!user.owns('Mysterious clue (1)')) return;
			if (user.user.bso_mystery_trail_current_step_id === null) return;
			const { step, stepData, previousStepData, nextStep } = user.getMysteriousTrailData();
			if (!step || !(await step.didPass(data))) {
				return;
			}
			if (stepData.loot) {
				if (user.cl.has(stepData.loot)) return;
				await user.addItemsToBank({ items: stepData.loot, collectionLog: true });
			}
			if (previousStepData?.clueItem && user.owns(previousStepData.clueItem.id)) {
				await user.removeItemsFromBank(new Bank().add(previousStepData.clueItem.id));
			}
			if (nextStep) {
				await user.update({
					bso_mystery_trail_current_step_id: user.user.bso_mystery_trail_current_step_id + 1
				});
				messages.push(`❔You found ${stepData.loot}.`);
			} else {
				if (user.bitfield.includes(BitField.HasUnlockedYeti)) return;
				await user.update({
					bitfield: {
						push: BitField.HasUnlockedYeti
					}
				});
				for (const item of [
					...Object.values(mysteriousStepData).map(i => i.clueItem?.id),
					itemID('Mysterious clue (1)')
				].filter(notEmpty)) {
					if (user.owns(item)) {
						try {
							await user.removeItemsFromBank(new Bank().add(item));
						} catch (err) {
							Logging.logError(err as Error);
						}
					}
				}
				const message = `${
					user.minionName
				} arrives at the snowy area north of rellekka, finding a giant, monstrous Yeti. At his feet, lay a slain animal. The Yeti looks at ${
					user.minionName
				}, and prepares to attack. Use ${globalClient.mentionCommand('k')} to fight the yeti!.`;
				messages.push(bold(message));
			}
		}
	},
	{
		name: 'Divine eggs',
		fn: async ({ data, user, portents, messages, rng }) => {
			const skillingTypes: activity_type_enum[] = [
				activity_type_enum.Fishing,
				activity_type_enum.Mining,
				activity_type_enum.Woodcutting,
				activity_type_enum.MemoryHarvest,
				activity_type_enum.Farming,
				activity_type_enum.Hunter
			];
			if (!skillingTypes.includes(data.type)) return;
			const fiveMinuteSegments = Math.floor(data.duration / (Time.Minute * 5));
			if (fiveMinuteSegments < 1) return;
			if (!portents) return;
			const charges = portents[PortentID.RebirthPortent];
			if (!charges) return;
			let eggsReceived = 0;
			for (let i = 0; i < fiveMinuteSegments; i++) {
				perHourChance(
					Time.Minute * 5,
					2,
					() => {
						eggsReceived += 1;
					},
					rng
				);
			}
			eggsReceived = Math.min(eggsReceived, charges);
			if (eggsReceived === 0) return;
			const loot = new Bank().add('Divine egg', eggsReceived);
			const chargeResult = await chargePortentIfHasCharges({
				user,
				portentID: PortentID.RebirthPortent,
				charges: eggsReceived
			});
			if (chargeResult.didCharge) {
				messages.push(
					`You received ${loot}, your Rebirth portent has ${chargeResult.portent.charges_remaining}x charges remaining.`
				);
				return {
					itemsToAddWithCL: loot
				};
			}
		}
	},
	{
		name: 'Moonlight mutator',
		fn: async ({ data, user, messages }) => {
			if (!user.bank.has('Moonlight mutator')) return;
			if (user.user.disabled_inventions.includes(InventionID.MoonlightMutator)) return;

			const minutes = Math.floor(data.duration / Time.Minute);
			if (minutes < 1) return;
			const { loot, cost } = calculateZygomiteLoot(minutes, user.bank);

			if (cost.length > 0 || loot.length > 0) {
				if (cost.length > 0 && !user.bank.has(cost)) {
					console.error(`User ${user.id} doesn't ML ${cost.toString()}`);
					return;
				}

				if (cost.length > 0 && loot.length === 0) {
					messages.push(`<:moonlightMutator:1560880941587505162> Mutated ${cost}, but all died`);
				} else if (loot.length > 0) {
					messages.push(`<:moonlightMutator:1560880941587505162> Mutated ${cost}; ${loot} survived`);
				}

				return {
					itemsToAddWithCL: loot,
					itemsToRemove: cost
				};
			}
		}
	},
	{
		name: 'Shooting Stars',
		fn: async ({ user, data, components, rng }) => {
			await handleTriggerShootingStar({ user, data, components, rng });
		}
	},
	{
		name: 'Archon',
		fn: async ({ user, data, components }) => {
			await handleTriggerArchon(user, data, components);
		}
	},
	{
		name: 'Open Casket Button',
		fn: async ({ loot, components }) => {
			const casketReceived = loot ? ClueTiers.find(i => loot?.has(i.id)) : undefined;
			if (casketReceived) components.push(makeOpenCasketButton(casketReceived));
		}
	},
	{
		name: 'Birdhouse Button',
		fn: async ({ user, components }) => {
			const birdHousedetails = user.fetchBirdhouseData();
			if (birdHousedetails.isReady && !user.bitfield.includes(BitField.DisableBirdhouseRunButton)) {
				components.push(makeBirdHouseTripButton());
			}
		}
	},
	{
		name: 'Autocontract Button',
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableAutoFarmContractButton)) return;
			const canRun = Boolean(await canRunAutoContract(user));
			if (!canRun) return;
			components.push(makeAutoContractButton());
		}
	},
	{
		name: 'Autofarm Button',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableAutoFarmButton)) return;
			const canShow = await canShowAutoFarmButton(user);
			if (!canShow) return;
			components.push(makeAutoFarmButton());
		}
	},
	{
		name: 'Claim Daily Button',
		fn: async ({ user, components }) => {
			if (user.bitfield.includes(BitField.DisableDailyButton)) return;

			const { isReady } = await isUsersDailyReady(user);
			if (isReady) {
				components.push(makeClaimDailyButton());
			}
		}
	},
	{
		name: 'Tears of Guthix Button',
		fn: async ({ user, components, lastTearsOfGuthixTimestamp }) => {
			if (user.bitfield.includes(BitField.DisableTearsOfGuthixButton)) return;
			const lastPlayedDate = Number(lastTearsOfGuthixTimestamp);
			const nextReset = getNextUTCReset(lastPlayedDate, CONSTANTS.TEARS_OF_GUTHIX_CD);
			const ready = nextReset < Date.now();
			const meetsSkillReqs = hasSkillReqs(user, tearsOfGuthixSkillReqs)[0];
			const meetsIronmanReqs = user.user.minion_ironman ? hasSkillReqs(user, tearsOfGuthixIronmanReqs)[0] : true;

			if (user.QP >= 43 && ready && meetsSkillReqs && meetsIronmanReqs) {
				components.push(makeTearsOfGuthixButton());
			}
		}
	},
	{
		name: 'Clue Buttons',
		fn: async ({ user, components, loot }) => {
			components.push(...buildClueButtons(loot ?? null, user));
		}
	},
	{
		name: 'Slayer Task Button',
		fn: async ({ user, components, data }) => {
			const { currentTask } = await user.fetchSlayerInfo();
			if (
				(currentTask === null || currentTask.quantity_remaining <= 0) &&
				['MonsterKilling', 'Inferno', 'FightCaves'].includes(data.type)
			) {
				components.push(makeNewSlayerTaskButton());
			} else if (!user.bitfield.includes(BitField.DisableAutoSlayButton)) {
				components.push(makeAutoSlayButton());
			}
		}
	},
	{
		name: 'Open Seed Pack Button',
		fn: async ({ components, loot }) => {
			if (loot?.has('Seed pack')) {
				components.push(makeOpenSeedPackButton());
			}
		}
	},
	{
		name: 'Vale Offerings - Toggle Auto Rummage',
		fn: async ({ components, data }) => {
			if (data.type === 'ValeTotems') {
				components.push(makeAutoRummageToggleButton());
			}
		}
	},
	{
		name: 'Yeti Clue',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, messages }) => {
			if (user.owns('Mysterious clue (1)') || user.bitfield.includes(BitField.HasUnlockedYeti)) return;
			if (!MathRNG.roll(10)) return;
			const mysteriousMessage = randArrItem([
				'Traveller, I need your help... Use this clue to guide you.',
				'I have a task for you.... Use this clue to guide you.',
				'I have a quest for you... Use this clue to guide you.',
				'Duty calls. Use this clue to guide you.'
			]);

			const mysteriousLoot = new Bank().add('Mysterious clue (1)');
			if (user.user.bso_mystery_trail_current_step_id === null) {
				await user.update({
					bso_mystery_trail_current_step_id: 1
				});
			}
			messages.push(
				`${bold('A mysterious figure approaches you...')} ${mysteriousMessage} (You received ${mysteriousLoot})`
			);
			return {
				itemsToAddWithCL: mysteriousLoot
			};
		}
	},
	{
		name: 'Trip Loot Value Summary',
		requiredPerkTier: PerkTier.Two,
		fn: async ({ user, loot, messages }) => {
			if (!user.bitfield.includes(BitField.ShowTripLootValue)) return;
			if (!loot || loot.length === 0) return;
			const val = loot.value();
			const mv = marketPriceOfBank(loot);
			if (val === 0 && mv === 0) return;
			messages.push(`Loot Value: ${toKMB(val)} (MV: ${toKMB(mv)})`);
		}
	},
	{
		name: 'Island Worker Focus Cost',
		fn: async ({ user, data, messages }) => {
			const { maintenance, assignment } = readState(user);
			if (!assignment) return;
			const active = getActiveAssignment(assignment, maintenance, Date.now());
			if (!active) return;

			const isBoss =
				active === 'boss' &&
				[
					'MonsterKilling',
					'GroupMonsterKilling',
					'BossEvent',
					'BurningDominion',
					'Archon',
					'KalphiteKing',
					'Moktang',
					'Naxxus',
					'VasaMagus',
					'Ignecarus',
					'KingGoldemar'
				].includes(data.type);

			const isMinigame =
				active === 'minigame' &&
				[
					'Minigame',
					'BarbarianAssault',
					'GiantsFoundry',
					'GuardiansOfTheRift',
					'PestControl',
					'FistOfGuthix',
					'MonkeyRumble',
					'StealingCreation',
					'TinkeringWorkshop',
					'BaxtorianBathhouses',
					'OuraniaDeliveryService',
					'TuraelsTrials'
				].includes(data.type);

			const isGathering =
				active === 'gathering' &&
				['Mining', 'ArchaicMining', 'Woodcutting', 'AncientMycology', 'Fishing', 'GemstoneFishing'].includes(
					data.type
				);

			if (!isBoss && !isMinigame && !isGathering) return;

			const costItem = ASSIGNMENT_TRIP_ITEM[active];
			const costQty = ASSIGNMENT_TRIP_COSTS[active];
			const costBank = new Bank().add(costItem, costQty);

			if (user.owns(costBank)) {
				messages.push(`Focused workers: Removed ${costQty}x ${costItem}`);
				return {
					itemsToRemove: costBank
				};
			}
		}
	},
	{
		name: 'Dungeoneering Floor Unlock',
		fn: async ({ user, data, messages }) => {
			if (data.type === 'Dungeoneering') return;
			if (!user.tripXPGained || user.tripXPGained.length === 0) return;
			const maxFloorAfter = calcMaxFloorUserCanDo(user);
			if (maxFloorAfter <= 1) return;

			const xpGainedBySkill: Partial<Record<string, number>> = {};
			for (const entry of user.tripXPGained) {
				xpGainedBySkill[entry.skill] = (xpGainedBySkill[entry.skill] ?? 0) + entry.amount;
			}

			const levelsBefore: Record<string, number> = {};
			for (const [skill, xp] of Object.entries(user.skillsAsXP)) {
				const gained = xpGainedBySkill[skill] ?? 0;
				levelsBefore[skill] = convertXPtoLVL(Math.max(0, Math.floor(xp - gained)), MAX_LEVEL);
			}

			const maxFloorBefore =
				[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].find(floor =>
					Object.entries(requiredSkills(floor)).every(([skill, req]) => (levelsBefore[skill] ?? 1) >= req)
				) || 1;

			if (maxFloorAfter > maxFloorBefore) {
				const unlockedFloors = Array.from(
					{ length: maxFloorAfter - maxFloorBefore },
					(_, i) => maxFloorBefore + 1 + i
				);
				messages.push(
					unlockedFloors.length === 1
						? `🎉 You unlocked **Dungeoneering Floor ${unlockedFloors[0]}**!`
						: `🎉 You unlocked **Dungeoneering Floors ${unlockedFloors.join(', ')}**!`
				);
			}
		}
	}
];

type OSBSendableMessage = string | MessageBuilderClass | BaseSendableMessage;

export async function handleTripFinish(
	user: MUser,
	_channelId: string,
	_message: OSBSendableMessage,
	_data: ActivityTaskData,
	_loot?: Bank | null,
	_messages?: string[]
): Promise<void>;

export async function handleTripFinish(params: {
	user: MUser;
	channelId: string;
	message: OSBSendableMessage;
	data: ActivityTaskData;
	loot?: Bank | null;
	messages?: string[];
}): Promise<void>;

export async function handleTripFinish(
	userOrParams:
		| MUser
		| {
				user: MUser;
				channelId: string;
				message: OSBSendableMessage;
				data: ActivityTaskData;
				loot?: Bank | null;
				messages?: string[];
		  },
	_channelId?: string,
	_message?: OSBSendableMessage,
	_data?: ActivityTaskData,
	_loot?: Bank | null,
	_messages?: string[]
) {
	const {
		data,
		user,
		loot,
		channelId,
		messages: inputMessages,
		message: inputMessage
	} = userOrParams instanceof MUserClass
		? {
				user: userOrParams as MUser,
				channelId: _channelId!,
				message: _message!,
				data: _data!,
				loot: _loot!,
				messages: _messages
			}
		: userOrParams;

	Logging.logDebug(`Handling trip finish for ${user.logName} (${data.type})`);
	const message =
		inputMessage instanceof MessageBuilder
			? inputMessage
			: typeof inputMessage === 'string'
				? new MessageBuilder().setContent(inputMessage)
				: new MessageBuilder(inputMessage);

	const perkTier = await user.fetchPerkTier();

	const { last_tears_of_guthix_timestamp, last_daily_timestamp } = await user.fetchStats();

	const messages: string[] = inputMessages ?? [];

	const components: ButtonBuilder[] = [];
	components.push(makeRepeatTripButton());
	if (perkTier >= PerkTier.Four && !user.bitfield.includes(BitField.DisableQueueRepeatButton)) {
		components.push(makeQueueTripButton());
	}

	const portents = await getAllPortentCharges(user);
	const itemsToAddWithCL = new Bank();
	const itemsToRemove = new Bank();
	const contentAppendices: string[] = [];
	for (const effect of tripFinishEffects) {
		if (effect.requiredPerkTier && perkTier < effect.requiredPerkTier) continue;
		const start = performance.now();
		const res = await effect.fn({
			data,
			user,
			loot: loot ?? null,
			components,
			messages,
			portents,
			lastDailyTimestamp: last_daily_timestamp,
			lastTearsOfGuthixTimestamp: last_tears_of_guthix_timestamp,
			perkTier,
			rng: cryptoRng,
			message
		});
		if (res?.itemsToAddWithCL) itemsToAddWithCL.add(res.itemsToAddWithCL);
		if (res?.itemsToRemove) itemsToRemove.add(res.itemsToRemove);
		if (res?.contentAppendix) contentAppendices.push(res.contentAppendix);
		const end = performance.now();
		const duration = end - start;
		Logging.logPerf({
			text: `TripEffect.${effect.name}`,
			duration
		});
	}

	if (itemsToAddWithCL.length > 0 || itemsToRemove.length > 0) {
		await user.transactItems({ itemsToAdd: itemsToAddWithCL, collectionLog: true, itemsToRemove });
	}

	if (messages.length > 0) {
		message.addContent(`\n**Messages:** ${messages.join(', ')}`);
	}

	if (contentAppendices.length > 0) {
		message.addContent(contentAppendices.join(''));
	}

	if (components.length > 0) {
		message.addComponents(components);
	}

	message.addAllowedUserMentions([user.id]);
	if ('users' in data) {
		message.addAllowedUserMentions(data.users);
	}

	await globalClient.sendMessageOrWebhook(channelId, message);
}
