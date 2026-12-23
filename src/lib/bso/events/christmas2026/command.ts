import { BSOItem } from '@/lib/bso/BSOItem.js';
import { addDoubleTime } from '@/lib/bso/doubleLoot.js';
import {
	buildAdventCalendarComponents,
	executeAdventClaim,
	getAdventCatchupCheck,
	renderAdventCalendarText
} from '@/lib/bso/events/christmas2026/advent.js';
import {
	ANTI_SANTA_COOLDOWN_MS,
	BAUBLES_PER_RAFFLE_TICKET,
	CHIME_MAX_STARLIGHT_STACKS,
	CHRISTMAS_2026_ENABLED,
	CHRISTMAS_RECYCLE_ITEMS,
	type ChristmasPhase,
	type ChristmasRecycleKey,
	DAILY_KRAMPUS_SCORED_KILL_CAP,
	DAILY_KRAMPUS_TICKET_CAP,
	DAILY_MODIFIERS,
	DAILY_TREE_TICKET_CAP,
	type DailyModifierKey,
	DEFAULT_TREE_TIERS,
	FESTIVE_SURGE_DURATION_MS,
	GIFT_RECIPIENT_COOLDOWN_MS,
	getChristmasESTTime,
	getSmokeyTripBaseRatePerMinute,
	HOLIDAY_SPIRIT_MINUTES_REQUIRED,
	isAfterChristmas2026End,
	KRAMPUS_TIERS,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	ORNAMENT_LIST,
	ORNAMENTS,
	type OrnamentKey,
	PERSONAL_TREE_MILESTONES,
	SMOKEY_GIFT_SEND_RATE,
	SNOWGLOBE_ITEMS,
	WORKSHOP_RECIPE_LIST,
	WORKSHOP_RECIPES,
	type WorkshopRecipeKey
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import { runChristmasDaySmokeyGuarantee } from '@/lib/bso/events/christmas2026/hooks.js';
import {
	calculateKrampusGearBonuses,
	getTotalFeastHealing,
	launchFrozenEchoFight,
	selectFeastFoodToConsume,
	spawnKrampusLobby
} from '@/lib/bso/events/christmas2026/krampus.js';
import {
	buildChristmasLeaderboard,
	type ChristmasEventState,
	computeUserScore,
	countUserChristmas2026CL,
	filterHiddenChristmas2026CLItems,
	getActiveOrnamentsForUser,
	getChristmasState,
	getEffectiveAdventDay,
	getEffectiveModifier,
	getEffectivePhase,
	getEffectiveTreeOverchargeStep,
	getOrCreateUserState,
	getTreeThresholds,
	isAntiSantaUnlocked,
	isChristmasActive,
	isFestiveSurgeActive,
	isModifierActive,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import {
	krampusFeastTable,
	rollChristmasGiftLoot,
	rollChristmasPartyRoomWavePrizes,
	rollGiftSmokeyBonus,
	rollSmokeyWithShinyVariant
} from '@/lib/bso/events/christmas2026/tables.js';
import {
	awardChristmasTrophies,
	getCompetitionRank,
	getProjectedTrophyLabel
} from '@/lib/bso/events/christmas2026/trophies.js';
import { launchChristmasPartyRoom } from '@/lib/bso/partyRoom.js';

import { dateFm, EmbedBuilder, type PaginatedPages } from '@oldschoolgg/discord';
import { Events, formatDuration, miniID, noOp, Time } from '@oldschoolgg/toolkit';
import { percentChance, randArrItem, randInt, roll } from 'node-rng';
import { Bank } from 'oldschooljs';
import { chunk } from 'remeda';

import { GiftBoxStatus } from '@/prisma/main.js';
import chatHeadImage from '@/lib/canvas/chatHeadImage.js';
import { Channel, globalConfig } from '@/lib/constants.js';

function renderProgressBar(current: number, target: number, width = 20): string {
	const ratio = target <= 0 ? 1 : Math.min(1, Math.max(0, current / target));
	const filled = Math.round(ratio * width);
	return `[${'#'.repeat(filled)}${'-'.repeat(width - filled)}] ${Math.floor(ratio * 100)}%`;
}

async function processTreeTierUnlocks(state: ChristmasEventState): Promise<string[]> {
	const thresholds = getTreeThresholds(state);
	const newlyUnlockedMessages: string[] = [];

	for (let i = 0; i < DEFAULT_TREE_TIERS.length; i++) {
		const tierDef = DEFAULT_TREE_TIERS[i];
		const threshold = thresholds[i];
		if (state.treeTotalBaubles < threshold) continue;
		if (state.treeUnlockedTiers.includes(tierDef.tier)) continue;

		state.treeUnlockedTiers.push(tierDef.tier);
		if (tierDef.doubleXpHours > 0) {
			await addDoubleTime({
				amount: Time.Hour * tierDef.doubleXpHours,
				reason: `Community Christmas Tree Tier ${tierDef.tier} (${tierDef.name})`,
				xp: true
			}).catch(err => Logging.logError(err as Error));
		}
		if (tierDef.doubleLootHours > 0) {
			await addDoubleTime({
				amount: Time.Hour * tierDef.doubleLootHours,
				reason: `Community Christmas Tree Tier ${tierDef.tier} (${tierDef.name})`,
				loot: true
			}).catch(err => Logging.logError(err as Error));
		}

		const announcement = CHRISTMAS_DIALOGUE.treeTierAnnouncement(
			tierDef.tier,
			tierDef.name,
			state.treeTotalBaubles,
			tierDef.perkSummary
		);
		newlyUnlockedMessages.push(announcement);

		const headFile = await chatHeadImage({
			head: 'rudolph',
			content: CHRISTMAS_DIALOGUE.treeTierChatHead(tierDef.tier, tierDef.name, tierDef.perkSummary)
		}).catch(() => null);

		await globalClient
			.sendMessage(Channel.ChristmasChannel, {
				content: announcement,
				files: headFile ? [headFile] : undefined
			})
			.catch(noOp);
	}

	const tier5Threshold = thresholds[thresholds.length - 1];
	const step = getEffectiveTreeOverchargeStep(state);
	if (state.treeTotalBaubles > tier5Threshold && step > 0) {
		const targetOvercharges = Math.floor((state.treeTotalBaubles - tier5Threshold) / step);
		while (state.treeOverchargeCount < targetOvercharges) {
			state.treeOverchargeCount += 1;
			const ocNum = state.treeOverchargeCount;
			const isOdd = ocNum % 2 === 1;

			if (isOdd) {
				state.pendingPartyRoomSpawns += 1;
				const giveLoot = ((ocNum + 1) / 2) % 2 === 1;
				const bonusLabel = giveLoot ? 'Double Loot' : 'Double XP';
				await addDoubleTime({
					amount: Time.Hour * 2,
					reason: `Community Tree Overcharge #${ocNum}`,
					loot: giveLoot,
					xp: !giveLoot
				}).catch(err => Logging.logError(err as Error));

				const msg = CHRISTMAS_DIALOGUE.treeOverchargePartyAnnouncement(
					ocNum,
					state.treeTotalBaubles,
					Channel.GeneralChannel,
					bonusLabel
				);
				newlyUnlockedMessages.push(msg);
				await globalClient.sendMessage(Channel.ChristmasChannel, { content: msg }).catch(noOp);
			} else {
				state.festiveSurgeUntil = Date.now() + FESTIVE_SURGE_DURATION_MS;
				const antiSantaOpen = isAntiSantaUnlocked(state);
				if (antiSantaOpen) {
					state.pendingAntiSantaSpawns += 1;
				}
				const bossLabel = antiSantaOpen ? 'Anti-Santa' : 'Enraged Krampus';
				const msg = CHRISTMAS_DIALOGUE.treeOverchargeBossAnnouncement(ocNum, state.treeTotalBaubles, bossLabel);
				newlyUnlockedMessages.push(msg);
				await globalClient.sendMessage(Channel.ChristmasChannel, { content: msg }).catch(noOp);
				if (!antiSantaOpen) {
					void spawnKrampusLobby({
						channelId: Channel.ChristmasChannel,
						summoner: null,
						forceEnraged: true,
						ignoreOverlap: false,
						bossType: 'krampus'
					});
				}
			}
		}
	}

	return newlyUnlockedMessages;
}

export const christmasCommand = defineCommand({
	name: 'christmas',
	flags: ['REQUIRES_LOCK'],
	description: 'Christmas 2026 event commands: Krampus, Anti-Santa, Advent, Tree, Workshop, Ornaments, and Gifting.',
	options: [
		{
			type: 'Subcommand',
			name: 'info',
			description: 'View current Christmas 2026 phase, modifier, Smokey rates, and your progress.'
		},
		{
			type: 'Subcommand',
			name: 'calendar',
			description: 'View your 25-day Advent Calendar and today event modifier.'
		},
		{
			type: 'Subcommand',
			name: 'claim',
			description: 'Claim today Advent door, or catch up a missed past day.',
			options: [
				{
					type: 'Integer',
					name: 'day',
					description: 'Optional missed past day (1-25) to catch up.',
					required: false,
					min_value: 1,
					max_value: 25
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'tree',
			description: 'View Community Christmas Tree progress, overcharges, unlocked tiers, and top donors.'
		},
		{
			type: 'Subcommand',
			name: 'donate',
			description: 'Donate Tree baubles to the Community Tree and earn Christmas raffle tickets.',
			options: [
				{
					type: 'Integer',
					name: 'quantity',
					description: 'Number of Tree baubles to donate (omit to donate all).',
					required: false,
					min_value: 1,
					max_value: 100_000
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'gift',
			description: 'Send a Wrapped parcel to a player, random active player, or view gifted players.',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The player to gift (omit to view everyone you have already gifted).',
					required: false
				},
				{
					type: 'Boolean',
					name: 'random',
					description: 'Send a Wrapped parcel to a random eligible event participant.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'recycle',
			description: 'Recycle dupe Krampus uniques, ornaments, parcels, bells, or extra Frostfire cores.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The Christmas item to recycle.',
					required: true,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						const state = getChristmasState();
						const phase = getEffectivePhase(state);
						const hasCoreInBank = user.bank.amount(BSOItem.FROSTFIRE_CORE) > 0;
						const allIds = new Set(Object.values(CHRISTMAS_RECYCLE_ITEMS).map(def => def.itemId));
						const visibleIds = filterHiddenChristmas2026CLItems(allIds, user.bank);
						const query = (value ?? '').trim().toLowerCase();
						const items = Object.values(CHRISTMAS_RECYCLE_ITEMS)
							.filter(
								def =>
									visibleIds.has(def.itemId) &&
									(!query ||
										def.name.toLowerCase().includes(query) ||
										def.key.toLowerCase().includes(query))
							)
							.sort((a, b) => user.bank.amount(b.itemId) - user.bank.amount(a.itemId));

						return items.map(def => {
							const owned = user.bank.amount(def.itemId);
							const baseReward =
								def.misfitPresents > 0
									? `${def.baubles} baubles, ${def.misfitPresents} ${def.misfitPresents === 1 ? 'present' : 'presents'}`
									: `${def.baubles} baubles`;
							const coreNote =
								(phase >= 2 || hasCoreInBank) && def.frostfireCores > 0
									? ` or ${def.frostfireCores} core`
									: '';
							return {
								name: `${def.name} (Owned: ${owned} | ${baseReward}${coreNote})`,
								value: def.key
							};
						});
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'How many to recycle (default: all dupes, keeping 1 for uniques/ornaments).',
					required: false,
					min_value: 1,
					max_value: 1000
				},
				{
					type: 'String',
					name: 'reward',
					description: 'Choose which reward to receive from recycling.',
					required: false,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						const state = getChristmasState();
						const phase = getEffectivePhase(state);
						const hasCoreInBank = user.bank.amount(BSOItem.FROSTFIRE_CORE) > 0;
						const choices = [{ name: 'Baubles & Misfit presents (Default)', value: 'baubles' }];
						if (phase >= 2 || hasCoreInBank) {
							choices.push({ name: 'Frostfire cores', value: 'cores' });
						}
						const query = (value ?? '').trim().toLowerCase();
						return query
							? choices.filter(
									c => c.name.toLowerCase().includes(query) || c.value.toLowerCase().includes(query)
								)
							: choices;
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'boss',
			description: 'Summon a Christmas boss, fight a Frozen Echo, or check boss stats.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Choose a boss action from autocomplete.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						const st = getChristmasState();
						const choices = [{ name: 'Summon Krampus (Cracked sleigh bell)', value: 'summon' }];
						if (isAntiSantaUnlocked(st)) {
							choices.push({
								name: 'Summon Anti-Santa (Cursed sleigh bell)',
								value: 'summon_antisanta'
							});
						}
						choices.push(
							{ name: 'Fight Frozen Echo (Caught-up boss)', value: 'echo' },
							{ name: 'View Boss stats and gear boosts', value: 'stats' }
						);
						const query = (value ?? '').trim().toLowerCase();
						return choices.filter(
							c => !query || c.name.toLowerCase().includes(query) || c.value.toLowerCase().includes(query)
						);
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'craft',
			description: 'Craft Krampus sabotage items, upgrades, stockings, and crates in Santa Workshop.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The Workshop recipe to craft.',
					required: true,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						const query = (value ?? '').trim().toLowerCase();
						const st = getChristmasState();
						const phase = getEffectivePhase(st);
						const day = getEffectiveAdventDay(st);
						const matches = WORKSHOP_RECIPE_LIST.filter(r => {
							if (r.minDay && day < r.minDay) return false;
							if (r.key === 'aurora_smokey' && user.bank.amount(BSOItem.AURORA_FEATHER) < 1) return false;
							if (r.key === 'ember_smokey' && user.bank.amount(BSOItem.EMBER_FEATHER) < 1) return false;
							return (
								!query || r.name.toLowerCase().includes(query) || r.key.toLowerCase().includes(query)
							);
						});
						return matches.slice(0, 25).map(r => {
							const lockTag = r.minPhase && phase < r.minPhase ? ` [Phase ${r.minPhase}]` : '';
							const baublePart = r.baubleCost > 0 ? `${r.baubleCost} baubles` : '';
							const extraPart = r.extraCost.length > 0 ? r.extraCost.toString() : '';
							const foodPart = r.feastHpCost ? `${r.feastHpCost} HP Feast food` : '';
							const costStr = [baublePart, extraPart, foodPart].filter(Boolean).join(', ');
							const owned = user.bank.amount(r.outputId);
							return {
								name: `${r.name}${lockTag} (${costStr}) [Owned: ${owned}]`.slice(0, 100),
								value: r.key
							};
						});
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'How many to craft (default 1).',
					required: false,
					min_value: 1,
					max_value: 100
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'ornament',
			description: 'View or activate a temporary Holiday Buff Ornament (Phase 3+).',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'Select an ornament to activate, or none to deactivate.',
					required: false,
					choices: [
						{ name: "Dasher's ornament (Trip speed)", value: 'dasher' },
						{ name: "Smokey's ornament (Boxes/Presents/Smokey)", value: 'smokey' },
						{ name: "Scrooge's ornament (Clue/PvM festive loot)", value: 'scrooge' },
						{ name: 'Krampus-Bane ornament (Boss rolls & dry protection)', value: 'krampus_bane' },
						{ name: 'Deactivate ornament slot', value: 'none' }
					]
				},
				{
					type: 'String',
					name: 'slot',
					description: 'Primary slot or Secondary slot (requires North Star ornament).',
					required: false,
					choices: [
						{ name: 'Primary slot (Default)', value: 'primary' },
						{ name: 'Secondary slot (North Star ornament)', value: 'secondary' }
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'shake',
			description: 'Shake your Snowglobe once per day for festive rewards and rare pet chances.'
		},
		{
			type: 'Subcommand',
			name: 'leaderboard',
			description: 'View the Christmas 2026 7-pillar leaderboard and projected cascading trophies.'
		},
		{
			type: 'Subcommand',
			name: 'admin',
			description: 'Admin testing utilities for the Christmas 2026 event.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Admin action to run.',
					required: true,
					choices: [
						{ name: 'status', value: 'status' },
						{ name: 'set_phase (1-4 or auto)', value: 'set_phase' },
						{ name: 'set_day (1-25 or auto)', value: 'set_day' },
						{ name: 'set_modifier (mon..sun, climax, auto)', value: 'set_modifier' },
						{ name: 'spawn_boss (normal or enraged)', value: 'spawn_boss' },
						{ name: 'spawn_antisanta', value: 'spawn_antisanta' },
						{ name: 'add_tree (bauble amount)', value: 'add_tree' },
						{ name: 'set_tree_thresholds (5 comma nums or auto)', value: 'set_tree_thresholds' },
						{ name: 'set_overcharge_step (int or auto)', value: 'set_overcharge_step' },
						{ name: 'trigger_party_room', value: 'trigger_party_room' },
						{ name: 'trigger_smokey_guarantee', value: 'trigger_smokey_guarantee' },
						{ name: 'award_trophies (dry_run, execute, reset_flag)', value: 'award_trophies' },
						{ name: 'give_test_kit', value: 'give_test_kit' },
						{ name: 'reset_user', value: 'reset_user' }
					]
				},
				{
					type: 'String',
					name: 'value',
					description: 'Value argument for the selected admin action.',
					required: false
				},
				{
					type: 'User',
					name: 'user',
					description: 'Target user for give_test_kit or reset_user.',
					required: false
				}
			]
		}
	],
	run: async ({ options, user, channelId, interaction }) => {
		if (!CHRISTMAS_2026_ENABLED) {
			return CHRISTMAS_DIALOGUE.eventInactive;
		}

		if (options.admin) {
			if (!globalConfig.adminUserIDs.includes(user.id)) {
				return 'You do not have permission to use this command.';
			}

			const action = options.admin.action;
			const rawVal = options.admin.value?.trim().toLowerCase() ?? '';
			const targetUser = options.admin.user ? await mUserFetch(options.admin.user.user.id) : user;

			if (action === 'status') {
				const st = getChristmasState();
				const effPhase = getEffectivePhase(st);
				const effDay = getEffectiveAdventDay(st);
				const effMod = getEffectiveModifier(st);
				return [
					'**Christmas 2026 Admin Status**',
					`- Active: ${isChristmasActive(st)}`,
					`- Effective Phase: ${effPhase} (${KRAMPUS_TIERS[effPhase].name}) | Override: ${st.phaseOverride ?? 'auto'}`,
					`- Effective Advent Day: ${effDay} | Override: ${st.dayOverride ?? 'auto'}`,
					`- Effective Modifier: ${effMod} (${DAILY_MODIFIERS[effMod].name}) | Override: ${st.modifierOverride ?? 'auto'}`,
					`- Tree Baubles: ${st.treeTotalBaubles.toLocaleString()} | Tiers Unlocked: [${st.treeUnlockedTiers.join(', ')}] | Overcharges: ${st.treeOverchargeCount} (step: ${getEffectiveTreeOverchargeStep(st)})`,
					`- Tree Thresholds: [${getTreeThresholds(st).join(', ')}]`,
					`- Pending Anti-Santa: ${st.pendingAntiSantaSpawns} | Pending Party Rooms: ${st.pendingPartyRoomSpawns}`,
					`- Aurora Smokey drops: ${st.auroraSmokeyDroppedCount} | Ember Smokey drops: ${st.emberSmokeyDroppedCount} | Guarantee triggered: ${st.christmasDayGuaranteeTriggered}`,
					`- Server Krampus Kills: ${st.totalServerKrampusKills} (Phase 4 counter: ${st.phase4KillMilestoneCounter})`,
					`- Next Scheduled Boss: ${st.nextScheduledBossAt ? dateFm(st.nextScheduledBossAt) : 'Not scheduled yet'}`,
					`- Tracked Users: ${Object.keys(st.users).length} | Trophies Awarded: ${st.trophiesAwarded}`
				].join('\n');
			}

			if (action === 'set_phase') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					if (rawVal === 'auto' || rawVal === '') {
						st.phaseOverride = null;
					} else {
						const num = Number(rawVal);
						if (![1, 2, 3, 4].includes(num)) return 'Value must be 1, 2, 3, 4, or auto.';
						st.phaseOverride = num as ChristmasPhase;
					}
					saveChristmasState(st);
					const eff = getEffectivePhase(st);
					return `Phase override set to **${st.phaseOverride ?? 'auto'}** (effective: Phase ${eff} - ${KRAMPUS_TIERS[eff].name}).`;
				});
			}

			if (action === 'set_day') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					if (rawVal === 'auto' || rawVal === '') {
						st.dayOverride = null;
					} else {
						const num = Number(rawVal);
						if (!Number.isInteger(num) || num < 1 || num > 25) return 'Value must be 1-25 or auto.';
						st.dayOverride = num;
						st.phaseOverride = null;
					}
					saveChristmasState(st);
					const effPhase = getEffectivePhase(st);
					return `Advent day override set to **${st.dayOverride ?? 'auto'}** (effective: Day ${getEffectiveAdventDay(st)}, Phase ${effPhase} - ${KRAMPUS_TIERS[effPhase].name}).`;
				});
			}

			if (action === 'set_modifier') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					const validKeys: DailyModifierKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'climax'];
					if (rawVal === 'auto' || rawVal === '') {
						st.modifierOverride = null;
					} else if (validKeys.includes(rawVal as DailyModifierKey)) {
						st.modifierOverride = rawVal as DailyModifierKey;
					} else {
						return `Value must be one of: ${validKeys.join(', ')}, or auto.`;
					}
					saveChristmasState(st);
					const eff = getEffectiveModifier(st);
					return `Modifier override set to **${st.modifierOverride ?? 'auto'}** (effective: ${DAILY_MODIFIERS[eff].name}).`;
				});
			}

			if (action === 'spawn_boss') {
				const forceEnraged = rawVal === 'enraged' ? true : rawVal === 'normal' ? false : null;
				const res = await spawnKrampusLobby({
					channelId,
					summoner: user,
					forceEnraged,
					ignoreOverlap: true,
					bossType: 'krampus'
				});
				if (!res.ok) return res.reason;
				return `Spawned Krampus test mass in this channel (enraged: ${forceEnraged === null ? 'auto' : String(forceEnraged)}).`;
			}

			if (action === 'spawn_antisanta') {
				const res = await spawnKrampusLobby({
					channelId,
					summoner: user,
					ignoreOverlap: true,
					bossType: 'antisanta'
				});
				if (!res.ok) return res.reason;
				return 'Spawned Anti-Santa test mass in this channel.';
			}

			if (action === 'add_tree') {
				const amount = Number(rawVal);
				if (!Number.isInteger(amount) || amount === 0) return 'Provide a non-zero integer value.';
				return withChristmasLock(async () => {
					const st = getChristmasState();
					st.treeTotalBaubles = Math.max(0, st.treeTotalBaubles + amount);
					const unlocked = await processTreeTierUnlocks(st);
					saveChristmasState(st);
					return `Tree total updated to **${st.treeTotalBaubles.toLocaleString()} baubles**.${unlocked.length > 0 ? `\n${unlocked.join('\n')}` : ''}`;
				});
			}

			if (action === 'set_tree_thresholds') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					if (rawVal === 'auto' || rawVal === '') {
						st.treeThresholdsOverride = null;
					} else {
						const parts = rawVal.split(',').map(s => Number(s.trim()));
						if (parts.length !== 5 || parts.some(n => !Number.isInteger(n) || n < 1)) {
							return 'Provide 5 comma-separated positive integers (e.g. `500,1500,3000,5000,8000`) or `auto`.';
						}
						st.treeThresholdsOverride = parts;
					}
					saveChristmasState(st);
					return `Tree thresholds set to: [${getTreeThresholds(st).join(', ')}].`;
				});
			}

			if (action === 'set_overcharge_step') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					if (rawVal === 'auto' || rawVal === '') {
						st.treeOverchargeStepOverride = null;
					} else {
						const num = Number(rawVal);
						if (!Number.isInteger(num) || num < 100) {
							return 'Provide an integer >= 100 or `auto`.';
						}
						st.treeOverchargeStepOverride = num;
					}
					saveChristmasState(st);
					return `Tree overcharge step set to **${getEffectiveTreeOverchargeStep(st).toLocaleString()}** baubles.`;
				});
			}

			if (action === 'trigger_party_room') {
				const targetChannel = globalConfig.isProduction ? Channel.GeneralChannel : channelId;
				const launched = await launchChristmasPartyRoom({
					channelId: targetChannel,
					title: 'Christmas Party Room',
					wavePrizes: rollChristmasPartyRoomWavePrizes(3, 6)
				});
				if (!launched.ok) return launched.reason;
				return `Launched Christmas Party Room in <#${targetChannel}>.`;
			}

			if (action === 'trigger_smokey_guarantee') {
				const lines = await runChristmasDaySmokeyGuarantee({ force: true });
				if (lines.length === 0) {
					return 'Both Smokey variants have already dropped or no eligible active participants were found.';
				}
				return `Triggered Christmas Day Smokey Guarantee:\n${lines.join('\n')}`;
			}

			if (action === 'award_trophies') {
				if (rawVal === 'reset_flag') {
					return withChristmasLock(async () => {
						const st = getChristmasState();
						st.trophiesAwarded = false;
						saveChristmasState(st);
						return 'Reset trophiesAwarded flag to false.';
					});
				}
				const execute = rawVal === 'execute';
				return awardChristmasTrophies({ dryRun: !execute });
			}

			if (action === 'give_test_kit') {
				const kit = new Bank()
					.add(BSOItem.TREE_BAUBLE, 1000)
					.add(BSOItem.WRAPPED_PARCEL, 5)
					.add(BSOItem.CRACKED_SLEIGH_BELL, 5)
					.add(BSOItem.CURSED_SLEIGH_BELL, 3)
					.add(BSOItem.FROSTFIRE_CORE, 10)
					.add(BSOItem.MISFIT_PRESENT, 5)
					.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 3)
					.add(BSOItem.THERMITE_SNOWBALL, 3)
					.add(BSOItem.OVERCLOCKED_NUTCRACKER, 3)
					.add(BSOItem.FESTIVE_BIRDSEED, 3)
					.add(BSOItem.STUFFED_CHRISTMAS_STOCKING, 3)
					.add(BSOItem.DASHERS_ORNAMENT, 2)
					.add(BSOItem.SMOKEYS_ORNAMENT, 2)
					.add(BSOItem.SCROOGES_ORNAMENT, 2)
					.add(BSOItem.KRAMPUS_BANE_ORNAMENT, 2)
					.add(BSOItem.SLEIGHER_HELM, 1)
					.add(BSOItem.SLEIGHER_BREASTPLATE, 1)
					.add(BSOItem.SLEIGHER_PLATELEGS, 1)
					.add(BSOItem.SLEIGHER_BOOTS, 1)
					.add(BSOItem.SLEIGHER_BRACERS, 1)
					.add(BSOItem.CHRISTMAS_SCYTHE, 1)
					.add(BSOItem.BELL_OF_GOOD_CHEER, 1)
					.add('Smokey', 1)
					.add(BSOItem.AURORA_FEATHER, 1)
					.add(BSOItem.EMBER_FEATHER, 1)
					.add(32_934, 15)
					.add('Coal', 500)
					.add('Fire rune', 500)
					.add('Iron bar', 100)
					.add('Maple logs', 100)
					.add('Silk', 50);
				await targetUser.addItemsToBank({ items: kit, collectionLog: false });
				return `Gave Christmas 2026 test kit to ${targetUser.usernameOrMention}: ${kit}`;
			}

			if (action === 'reset_user') {
				return withChristmasLock(async () => {
					const st = getChristmasState();
					delete st.users[targetUser.id];
					saveChristmasState(st);
					return `Cleared Christmas 2026 state for ${targetUser.usernameOrMention}.`;
				});
			}

			return 'Unknown admin action.';
		}

		if (options.leaderboard) {
			const state = getChristmasState();
			const leaderboard = await buildChristmasLeaderboard(state);
			if (leaderboard.length === 0) {
				return 'No Christmas 2026 points have been recorded yet.';
			}

			const myIdx = leaderboard.findIndex(e => e.userId === user.id);
			let mySummary = 'You do not have any Christmas 2026 points yet.';
			if (myIdx !== -1) {
				const me = leaderboard[myIdx];
				const b = me.breakdown;
				const rank = getCompetitionRank(leaderboard, myIdx);
				mySummary = [
					`**Your Rank:** #${rank} of ${leaderboard.length} (**${b.total} pts**) | Projected Trophy: **${getProjectedTrophyLabel(rank)}**`,
					`Advent ${b.advent}/${LEADERBOARD_CAPS.advent} | Tree ${b.tree}/${LEADERBOARD_CAPS.tree} | Gifting ${b.gifting}/${LEADERBOARD_CAPS.gifting} | Workshop ${b.workshop}/${LEADERBOARD_CAPS.workshop} | CL/Orn ${b.clAndOrnaments}/${LEADERBOARD_CAPS.clAndOrnaments} | Krampus ${b.krampus} | North Pole ${b.northPole}/${LEADERBOARD_CAPS.northPole}`
				].join('\n');
			}

			const pageSize = 10;
			const chunked = chunk(leaderboard, pageSize);
			const pages: PaginatedPages = chunked.map((entries, pageIdx) => async () => {
				const lines = await Promise.all(
					entries.map(async (entry, i) => {
						const rank = pageIdx * pageSize + i + 1;
						const name = await Cache.getBadgedUsername(entry.userId);
						const antiKc = state.users[entry.userId]?.antiSantaKills ?? 0;
						const antiPart = isAntiSantaUnlocked(state) || antiKc > 0 ? `, Anti-Santa: ${antiKc}` : '';
						return `**${rank}.** ${name} - **${entry.breakdown.total} pts** (Krampus: ${entry.krampusKills}${antiPart}, Advent: ${entry.onTimeDays}/25)`;
					})
				);
				return {
					embeds: [
						new EmbedBuilder()
							.setTitle('Christmas 2026 Leaderboard')
							.setColor(0x1f8b4c)
							.setDescription(`${lines.join('\n')}\n\n${mySummary}`)
							.setFooter({
								text: `Page ${pageIdx + 1}/${chunked.length} | ${leaderboard.length} players ranked`
							})
					]
				};
			});

			return interaction.makePaginatedMessage({ pages });
		}

		if (options.ornament) {
			const state = getChristmasState();
			const now = new Date();
			if (state.phaseOverride === null && isAfterChristmas2026End(now)) {
				return CHRISTMAS_DIALOGUE.ornamentsInert;
			}
			if (!isChristmasActive(state, now)) {
				return CHRISTMAS_DIALOGUE.eventInactive;
			}
			const phase = getEffectivePhase(state, now);
			if (phase < 3) {
				return CHRISTMAS_DIALOGUE.phaseLockedOrnaments;
			}

			const choice = options.ornament.name;
			const slot = options.ornament.slot === 'secondary' ? 'secondary' : 'primary';

			if (!choice) {
				const uState = state.users[user.id];
				const activeList = getActiveOrnamentsForUser(user, state, now);
				const primaryText = uState?.activeOrnament
					? `${ORNAMENTS[uState.activeOrnament].name}${activeList.find(a => a.key === uState.activeOrnament)?.gilded ? ' (Gilded)' : ''}`
					: 'None';
				const hasNorthStar = user.bank.amount(BSOItem.NORTH_STAR_ORNAMENT) >= 1;
				const secondaryText = hasNorthStar
					? uState?.secondaryOrnament
						? `${ORNAMENTS[uState.secondaryOrnament].name}${activeList.find(a => a.key === uState.secondaryOrnament)?.gilded ? ' (Gilded)' : ''}`
						: 'None'
					: 'Locked (Craft North Star ornament)';

				const ownedLines = ORNAMENT_LIST.map(o => {
					const hasGilded = user.bank.amount(o.gildedItemId) >= 1;
					const hasBase = user.bank.amount(o.itemId) >= 1 || user.cl.has(o.itemId);
					const status = hasGilded ? 'Gilded Owned' : hasBase ? 'Owned' : 'Not owned';
					const desc = hasGilded ? o.gildedSummary : o.summary;
					return `- **${hasGilded ? o.gildedName : o.name}** (${status}): ${desc}`;
				});
				return `**Holiday Buff Ornaments**\nPrimary Slot: **${primaryText}**\nSecondary Slot: **${secondaryText}**\n\n${ownedLines.join('\n')}\n\nUse \`/christmas ornament name:<ornament> [slot:primary|secondary]\` to switch your active buff.`;
			}

			return withChristmasLock(async () => {
				const fresh = getChristmasState();
				const uState = getOrCreateUserState(fresh, user.id);
				if (slot === 'secondary' && user.bank.amount(BSOItem.NORTH_STAR_ORNAMENT) < 1) {
					return 'You need **1x North Star ornament** in your bank to use the secondary ornament slot.';
				}
				if (choice === 'none') {
					if (slot === 'secondary') {
						uState.secondaryOrnament = null;
					} else {
						uState.activeOrnament = null;
					}
					saveChristmasState(fresh);
					return `Deactivated your ${slot} Holiday Buff Ornament slot.`;
				}
				const key = choice as OrnamentKey;
				const def = ORNAMENTS[key];
				if (!def) return 'Invalid ornament.';
				const hasGilded = user.bank.amount(def.gildedItemId) >= 1;
				const hasBase = user.bank.amount(def.itemId) >= 1;
				if (!hasGilded && !hasBase) {
					return `You need **1x ${def.name}** (or **${def.gildedName}**) in your bank to activate it.`;
				}
				if (slot === 'secondary') {
					if (uState.activeOrnament === key) {
						return `**${def.name}** is already active in your Primary slot. Choose a different ornament for your Secondary slot.`;
					}
					uState.secondaryOrnament = key;
				} else {
					if (uState.secondaryOrnament === key) {
						uState.secondaryOrnament = null;
					}
					uState.activeOrnament = key;
				}
				if (!uState.usedOrnaments.includes(key)) {
					uState.usedOrnaments.push(key);
					uState.lastScoreUpdateAt = Date.now();
				}
				saveChristmasState(fresh);
				const activeName = hasGilded ? def.gildedName : def.name;
				const activeDesc = hasGilded ? def.gildedSummary : def.summary;
				return `Activated **${activeName}** in your **${slot}** slot! Active perk: ${activeDesc}. (Turns into an inert keepsake on Jan 1.)`;
			});
		}

		const currentState = getChristmasState();
		const nowDate = new Date();
		if (!isChristmasActive(currentState, nowDate)) {
			return CHRISTMAS_DIALOGUE.eventInactive;
		}

		const phase = getEffectivePhase(currentState, nowDate);
		const tierInfo = KRAMPUS_TIERS[phase];
		const modKey = getEffectiveModifier(currentState, nowDate);
		const modInfo = DAILY_MODIFIERS[modKey];

		if (options.info) {
			const uState = getOrCreateUserState(currentState, user.id);
			const clCount = countUserChristmas2026CL(user);
			const score = computeUserScore(uState, clCount);
			const thresholds = getTreeThresholds(currentState);
			const currentTier = currentState.treeUnlockedTiers.length;
			const tier5Threshold = thresholds[thresholds.length - 1];
			const overchargeStep = getEffectiveTreeOverchargeStep(currentState);
			const nextThreshold =
				currentTier < thresholds.length
					? thresholds[currentTier]
					: tier5Threshold + (currentState.treeOverchargeCount + 1) * overchargeStep;
			const nextBossText = currentState.nextScheduledBossAt
				? dateFm(currentState.nextScheduledBossAt)
				: 'Spawning soon';
			const activeOrns = getActiveOrnamentsForUser(user, currentState, nowDate);
			const activeText =
				activeOrns.length > 0
					? activeOrns.map(o => `${o.gilded ? 'Gilded ' : ''}${ORNAMENTS[o.key].name}`).join(' + ')
					: 'None';
			const baseSmokeyRate = getSmokeyTripBaseRatePerMinute(phase, modKey === 'climax');
			const surgeText = isFestiveSurgeActive(currentState)
				? `Active until ${dateFm(currentState.festiveSurgeUntil!)}`
				: 'Inactive';
			const estToday = getChristmasESTTime(nowDate).dateKey;
			const spiritStatus =
				uState.dailyHolidaySpiritDate === estToday
					? 'Claimed today (1/1)'
					: `${Math.floor(uState.holidaySpiritMinutes)}/${HOLIDAY_SPIRIT_MINUTES_REQUIRED} mins`;
			const validEchoCount = uState.frozenEchoes.filter(e => e.expiresAt > Date.now()).length;

			const workshopStatus = phase >= 2 ? 'Open (`/christmas craft`)' : 'Unlocks Phase 2 (Dec 8)';
			const antiSantaStatus = isAntiSantaUnlocked(currentState, nowDate) ? ' | **Anti-Santa:** Active' : '';

			return [
				`**Christmas 2026 - Phase ${phase}: ${tierInfo.name}**`,
				`- **Next Scheduled Boss:** ${nextBossText} (${Channel.ChristmasChannel ? `<#${Channel.ChristmasChannel}>` : 'Event Channel'})`,
				`- ${CHRISTMAS_DIALOGUE.modifierLabel(modKey, modInfo.name, modInfo.description)}`,
				`- **Festive Surge:** ${surgeText} | **Base Smokey Trip Rate:** 1/${baseSmokeyRate.toLocaleString()} per min`,
				`- **Community Tree:** Tier ${currentTier}/5 (${currentState.treeTotalBaubles.toLocaleString()}/${nextThreshold.toLocaleString()} baubles) ${renderProgressBar(currentState.treeTotalBaubles, nextThreshold, 14)}`,
				`- **Santa Workshop:** ${workshopStatus}${antiSantaStatus}`,
				`- **Holiday Buff Ornaments:** ${phase >= 3 ? `Active: **${activeText}**` : 'Unlocks Phase 3 (Dec 15)'}`,
				`- **Holiday Spirit Meter:** ${spiritStatus} | **Frozen Echoes:** ${validEchoCount}/2 | **Starlight Pity:** ${uState.starlightPityStacks}/${CHIME_MAX_STARLIGHT_STACKS}`,
				`- **Your Score:** **${score.total} pts** (Advent ${score.advent}/${LEADERBOARD_CAPS.advent} | Tree ${score.tree}/${LEADERBOARD_CAPS.tree} | Gifting ${score.gifting}/${LEADERBOARD_CAPS.gifting} | Workshop ${score.workshop}/${LEADERBOARD_CAPS.workshop} | CL/Orn ${score.clAndOrnaments}/${LEADERBOARD_CAPS.clAndOrnaments} | Krampus ${score.krampus} | North Pole ${score.northPole}/${LEADERBOARD_CAPS.northPole})`
			].join('\n');
		}

		if (options.calendar) {
			const uState = getOrCreateUserState(currentState, user.id);
			return {
				content: renderAdventCalendarText(currentState, uState, nowDate),
				components: buildAdventCalendarComponents(user.id, currentState, uState, nowDate)
			};
		}

		if (options.claim) {
			const todayDay = getEffectiveAdventDay(currentState, nowDate);
			const requestedDay = options.claim.day ?? todayDay;
			const check = getAdventCatchupCheck(user, currentState, requestedDay, nowDate);
			if (check.status === 'error') {
				return check.message;
			}
			if (check.status === 'needs_confirm') {
				await interaction.confirmation(check.confirmPrompt);
			}
			const result = await executeAdventClaim({ user, requestedDay, nowDate });
			return result.response;
		}

		if (options.shake) {
			const ownedGlobes = SNOWGLOBE_ITEMS.filter(sg => user.bank.amount(sg.id) > 0 || user.cl.has(sg.id));
			if (ownedGlobes.length === 0) {
				return 'You need at least one snowglobe (**Christmas snowglobe**, **Smokey snowglobe**, or **Seer snowglobe**) in your bank or Collection Log to shake.';
			}

			const estToday = getChristmasESTTime(nowDate).dateKey;
			return withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				if (uState.lastSnowglobeShakeDate === estToday) {
					return 'You already shook your snowglobe today. Check back after midnight EST!';
				}

				const baubles = randInt(8, 16) + (ownedGlobes.some(g => g.bonusType === 'baubles') ? 5 : 0);
				const loot = new Bank().add(BSOItem.TREE_BAUBLE, baubles).add(krampusFeastTable.roll(randInt(1, 2)));
				if (percentChance(25)) {
					loot.add(BSOItem.MISFIT_PRESENT, 1);
				}

				const rareMsgs: string[] = [];
				let auroraShakeMsg = '';
				if (ownedGlobes.some(g => g.bonusType === 'smokey') && roll(1500)) {
					const smokeyRes = rollSmokeyWithShinyVariant(user, 'aurora');
					loot.add(smokeyRes.itemId, 1);
					if (smokeyRes.variant === 'aurora') {
						st.auroraSmokeyDroppedCount += 1;
						rareMsgs.push(CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokey(user.usernameOrMention));
						auroraShakeMsg = `\n${CHRISTMAS_DIALOGUE.chaseDrops.auroraSmokeyShakeMessage}`;
					} else {
						rareMsgs.push(CHRISTMAS_DIALOGUE.chaseDrops.smokey(user.usernameOrMention));
					}
					uState.chaseDropCount += 1;
				}
				if (ownedGlobes.some(g => g.bonusType === 'seer') && roll(1500)) {
					loot.add('Seer', 1);
					uState.chaseDropCount += 1;
					rareMsgs.push(
						`${user.usernameOrMention} shook their Seer snowglobe and pulled **Seer** straight out of the swirl!`
					);
				}

				uState.lastSnowglobeShakeDate = estToday;
				uState.snowglobeShakes += 1;
				uState.lastScoreUpdateAt = Date.now();
				await user.addItemsToBank({ items: loot, collectionLog: true });
				saveChristmasState(st);

				for (const msg of rareMsgs) {
					globalClient.emit(Events.ServerNotification, msg);
				}

				const globeNames = ownedGlobes.map(g => g.name).join(', ');
				return `You shook your **${globeNames}** and received: **${loot}**! (+${LEADERBOARD_POINTS.part2DailyActivity} North Pole points)${auroraShakeMsg}`;
			});
		}

		if (options.tree) {
			const thresholds = getTreeThresholds(currentState);
			const uState = getOrCreateUserState(currentState, user.id);
			const estToday = getChristmasESTTime(nowDate).dateKey;
			const ticketsToday = uState.dailyTreeTickets[estToday] ?? 0;

			const tierLines = DEFAULT_TREE_TIERS.map((t, i) => {
				const unlocked = currentState.treeUnlockedTiers.includes(t.tier);
				return `- [${unlocked ? 'UNLOCKED' : 'LOCKED'}] **Tier ${t.tier}: ${t.name}** (${thresholds[i].toLocaleString()} baubles) - ${t.perkSummary}`;
			});

			const allDonors = Object.entries(currentState.users)
				.filter(([, u]) => u.treeBaublesDonated > 0)
				.sort((a, b) => b[1].treeBaublesDonated - a[1].treeBaublesDonated);

			const finalTarget = thresholds[thresholds.length - 1];
			const overchargeStep = getEffectiveTreeOverchargeStep(currentState);
			const nextOverchargeTarget = finalTarget + (currentState.treeOverchargeCount + 1) * overchargeStep;
			const nextOcIsParty = (currentState.treeOverchargeCount + 1) % 2 === 1;
			const antiUnlocked = isAntiSantaUnlocked(currentState, nowDate);
			const overchargeLine =
				currentState.treeTotalBaubles >= finalTarget
					? `**Endless Overcharge #${currentState.treeOverchargeCount + 1}:** ${currentState.treeTotalBaubles.toLocaleString()} / ${nextOverchargeTarget.toLocaleString()} (${nextOcIsParty ? 'General Party Room + 2h Double' : antiUnlocked ? 'Anti-Santa + 2h Festive Surge' : 'Enraged Krampus + 2h Festive Surge'})`
					: `Total Donated: **${currentState.treeTotalBaubles.toLocaleString()} / ${finalTarget.toLocaleString()} Tree baubles** ${renderProgressBar(currentState.treeTotalBaubles, finalTarget)}`;

			const headerText = [
				overchargeLine,
				'',
				'**Tiers:**',
				...tierLines,
				'',
				`**Your Donations:** ${uState.treeBaublesDonated.toLocaleString()} baubles (${Math.min(LEADERBOARD_CAPS.tree, uState.treeBaublesDonated)}/${LEADERBOARD_CAPS.tree} Tree pts) | Daily tickets: **${ticketsToday}/${DAILY_TREE_TICKET_CAP}** (${BAUBLES_PER_RAFFLE_TICKET} baubles = 1 ticket)`
			].join('\n');

			if (allDonors.length === 0) {
				return {
					embeds: [
						new EmbedBuilder()
							.setTitle('Community Christmas Tree')
							.setColor(0x1f8b4c)
							.setDescription(`${headerText}\n\n**Top Donors:**\nNo donations yet.`)
					]
				};
			}

			const pageSize = 10;
			const chunked = chunk(allDonors, pageSize);
			const pages: PaginatedPages = chunked.map((entries, pageIdx) => async () => {
				const donorLines = await Promise.all(
					entries.map(async ([uid, u], i) => {
						const rank = pageIdx * pageSize + i + 1;
						const name = await Cache.getBadgedUsername(uid);
						return `**${rank}.** ${name}: ${u.treeBaublesDonated.toLocaleString()} baubles`;
					})
				);
				return {
					embeds: [
						new EmbedBuilder()
							.setTitle('Community Christmas Tree')
							.setColor(0x1f8b4c)
							.setDescription(`${headerText}\n\n**Top Donors:**\n${donorLines.join('\n')}`)
							.setFooter({
								text: `Page ${pageIdx + 1}/${chunked.length} | ${allDonors.length} donors`
							})
					]
				};
			});

			return interaction.makePaginatedMessage({ pages });
		}

		if (options.donate) {
			const ownedBaubles = user.bank.amount(BSOItem.TREE_BAUBLE);
			if (ownedBaubles < 1) {
				return 'You do not have any Tree baubles in your bank to donate.';
			}
			const qty = Math.min(ownedBaubles, options.donate.quantity ?? ownedBaubles);
			if (qty < 1) {
				return 'Specify a valid quantity of Tree baubles to donate.';
			}

			await interaction.confirmation(
				`Are you sure you want to donate **${qty.toLocaleString()}x Tree bauble** to the Community Christmas Tree?`
			);

			return withChristmasLock(async () => {
				if (user.bank.amount(BSOItem.TREE_BAUBLE) < qty) {
					return `You no longer have **${qty.toLocaleString()}x Tree bauble** in your bank.`;
				}
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				const estToday = getChristmasESTTime(nowDate).dateKey;

				await user.removeItemsFromBank(new Bank().add(BSOItem.TREE_BAUBLE, qty));

				const prevBaubles = uState.treeBaublesDonated;
				const prevTicketsTotal = Math.floor(prevBaubles / BAUBLES_PER_RAFFLE_TICKET);
				const newBaubles = prevBaubles + qty;
				const newTicketsTotal = Math.floor(newBaubles / BAUBLES_PER_RAFFLE_TICKET);
				const rawNewTickets = Math.max(0, newTicketsTotal - prevTicketsTotal);

				const ticketsToday = uState.dailyTreeTickets[estToday] ?? 0;
				const grantedTickets = Math.max(0, Math.min(rawNewTickets, DAILY_TREE_TICKET_CAP - ticketsToday));

				uState.treeBaublesDonated = newBaubles;
				uState.dailyTreeTickets[estToday] = ticketsToday + grantedTickets;
				uState.lastScoreUpdateAt = Date.now();
				st.treeTotalBaubles += qty;

				if (grantedTickets > 0) {
					await user.addItemsToBank({
						items: new Bank().add(BSOItem.CHRISTMAS_RAFFLE_TICKET, grantedTickets),
						collectionLog: false
					});
				}

				const personalMilestoneRewards = new Bank();
				const personalMilestoneLabels: string[] = [];
				for (const ms of PERSONAL_TREE_MILESTONES) {
					if (newBaubles >= ms.baubles && !uState.claimedPersonalTreeMilestones.includes(ms.baubles)) {
						uState.claimedPersonalTreeMilestones.push(ms.baubles);
						personalMilestoneRewards.add(ms.rewards());
						personalMilestoneLabels.push(ms.label);
					}
				}
				if (personalMilestoneRewards.length > 0) {
					await user.addItemsToBank({ items: personalMilestoneRewards, collectionLog: true });
				}

				const tierNotices = await processTreeTierUnlocks(st);
				saveChristmasState(st);

				const treePtsNow = Math.min(LEADERBOARD_CAPS.tree, newBaubles);
				const ticketLine =
					grantedTickets > 0
						? `\nYou earned **${grantedTickets}x Christmas raffle ticket** (${uState.dailyTreeTickets[estToday]}/${DAILY_TREE_TICKET_CAP} daily donation ticket cap).`
						: rawNewTickets > 0
							? `\nYou have already reached today's donation ticket cap (${DAILY_TREE_TICKET_CAP}/${DAILY_TREE_TICKET_CAP}), but your baubles still count toward the Community Tree and leaderboard.`
							: '';
				const personalLine =
					personalMilestoneRewards.length > 0
						? `\nPersonal Tree Milestone (${personalMilestoneLabels.join(', ')}): **${personalMilestoneRewards}**!`
						: '';

				return `Donated **${qty.toLocaleString()}x Tree bauble** to the Community Christmas Tree! Server total: **${st.treeTotalBaubles.toLocaleString()} baubles**.\nYour Tree points: **${treePtsNow}/${LEADERBOARD_CAPS.tree}**${ticketLine}${personalLine}${tierNotices.length > 0 ? `\n\n${tierNotices.join('\n')}` : ''}`;
			});
		}

		if (options.gift) {
			if (!options.gift.user && !options.gift.random) {
				const uState = getOrCreateUserState(currentState, user.id);
				const recipients = uState.giftedRecipients;
				const uniqueCount = recipients.length;
				const giftingPts = Math.min(
					LEADERBOARD_CAPS.gifting,
					uniqueCount * LEADERBOARD_POINTS.giftingPerUnique
				);
				const ownedParcels = user.bank.amount(BSOItem.WRAPPED_PARCEL);
				const summaryHeader = `Unique players gifted: **${uniqueCount}/${LEADERBOARD_POINTS.giftingMaxUnique}** (**${giftingPts}/${LEADERBOARD_CAPS.gifting} pts**) | Raffle milestones: **${uState.giftingTicketMilestonesAwarded}/4** | Parcels in bank: **${ownedParcels}**`;

				if (recipients.length === 0) {
					return {
						embeds: [
							new EmbedBuilder()
								.setTitle('Christmas 2026 Gifted Players')
								.setColor(0x1f8b4c)
								.setDescription(
									`${summaryHeader}\n\nYou have not sent any Christmas gifts yet. Use \`/christmas gift user:@player\` or \`/christmas gift random:True\` to send a Wrapped parcel.`
								)
						]
					};
				}

				const now = Date.now();
				const pageSize = 15;
				const chunked = chunk(recipients, pageSize);
				const pages: PaginatedPages = chunked.map((ids, pageIdx) => async () => {
					const lines = await Promise.all(
						ids.map(async (recipientId, i) => {
							const rank = pageIdx * pageSize + i + 1;
							const name = await Cache.getBadgedUsername(recipientId);
							const lastGiftedAt = uState.giftedRecipientTimestamps[recipientId];
							let statusText = 'ready to repeat-gift (no extra pts)';
							if (lastGiftedAt) {
								const readyAt = lastGiftedAt + GIFT_RECIPIENT_COOLDOWN_MS;
								if (readyAt > now) {
									statusText = `cooldown ends ${dateFm(readyAt)}`;
								}
							}
							return `**${rank}.** ${name} - ${statusText}`;
						})
					);

					return {
						embeds: [
							new EmbedBuilder()
								.setTitle('Christmas 2026 Gifted Players')
								.setColor(0x1f8b4c)
								.setDescription(`${summaryHeader}\n\n${lines.join('\n')}`)
								.setFooter({
									text: `Page ${pageIdx + 1}/${chunked.length} | ${uniqueCount} unique players gifted`
								})
						]
					};
				});

				return interaction.makePaginatedMessage({ pages });
			}

			if (user.bank.amount(BSOItem.WRAPPED_PARCEL) < 1) {
				return CHRISTMAS_DIALOGUE.giftErrors.noParcel;
			}

			let recipient: MUser;
			if (options.gift.user) {
				const targetApiUser = options.gift.user.user;
				if (targetApiUser.id === user.id) {
					return CHRISTMAS_DIALOGUE.giftErrors.self;
				}
				if (targetApiUser.bot) {
					return CHRISTMAS_DIALOGUE.giftErrors.bot;
				}
				recipient = await mUserFetch(targetApiUser.id);
				if (!recipient.hasMinion) {
					return CHRISTMAS_DIALOGUE.giftErrors.noMinion;
				}
			} else {
				const uStatePre = getOrCreateUserState(currentState, user.id);
				const nowCheck = Date.now();
				const eligibleIds = Object.keys(currentState.users).filter(uid => {
					if (uid === user.id) return false;
					const last = uStatePre.giftedRecipientTimestamps[uid];
					return !last || nowCheck - last >= GIFT_RECIPIENT_COOLDOWN_MS;
				});
				if (eligibleIds.length === 0) {
					return 'Everyone in the Christmas 2026 roster is currently on your 24h gift cooldown. Pick a specific player or check back later!';
				}
				const pickedId = randArrItem(eligibleIds);
				if (!pickedId) {
					return 'Could not find an active minion to deliver your random gift to. Try again!';
				}
				const candidate = await mUserFetch(pickedId).catch(() => null);
				if (!candidate || !candidate.hasMinion) {
					return 'Could not find an active minion to deliver your random gift to. Try again!';
				}
				recipient = candidate;
			}

			return withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				const now = Date.now();
				const estToday = getChristmasESTTime(nowDate).dateKey;
				const lastGiftedAt = uState.giftedRecipientTimestamps[recipient.id];

				if (lastGiftedAt && now - lastGiftedAt < GIFT_RECIPIENT_COOLDOWN_MS) {
					const remaining = formatDuration(GIFT_RECIPIENT_COOLDOWN_MS - (now - lastGiftedAt), true);
					return CHRISTMAS_DIALOGUE.giftErrors.alreadyGifted(recipient.usernameOrMention, remaining);
				}

				await user.removeItemsFromBank(new Bank().add(BSOItem.WRAPPED_PARCEL, 1));
				const rolledLoot = rollChristmasGiftLoot();

				await prisma.giftBox.create({
					data: {
						id: miniID(5),
						creator_id: null,
						owner_id: recipient.id,
						status: GiftBoxStatus.Sent,
						is_grinch_box: true,
						name: CHRISTMAS_DIALOGUE.giftRecipientBoxName(user.username),
						items: rolledLoot.toJSON()
					}
				});

				const isNewUnique = !uState.giftedRecipients.includes(recipient.id);
				if (isNewUnique) {
					uState.giftedRecipients.push(recipient.id);
				}
				uState.giftedRecipientTimestamps[recipient.id] = now;

				const uniqueCount = uState.giftedRecipients.length;
				const ptsAwarded =
					isNewUnique && uniqueCount <= LEADERBOARD_POINTS.giftingMaxUnique
						? LEADERBOARD_POINTS.giftingPerUnique
						: 0;

				let bonusTicket = false;
				const expectedMilestones = Math.min(4, Math.floor(uniqueCount / 5));
				if (expectedMilestones > uState.giftingTicketMilestonesAwarded) {
					uState.giftingTicketMilestonesAwarded = expectedMilestones;
					bonusTicket = true;
					await user.addItemsToBank({
						items: new Bank().add(BSOItem.CHRISTMAS_RAFFLE_TICKET, 1),
						collectionLog: false
					});
				}

				const kickbackBank = new Bank().add(BSOItem.MISFIT_PRESENT, 1);
				uState.dailyGiftsSent[estToday] = (uState.dailyGiftsSent[estToday] ?? 0) + 1;
				if (uState.dailyGiftsSent[estToday] >= 3 && (uState.dailyGiftCoreClaims[estToday] ?? 0) < 1) {
					uState.dailyGiftCoreClaims[estToday] = 1;
					kickbackBank.add(BSOItem.FROSTFIRE_CORE, 1);
				}
				const smokeyKickback = rollGiftSmokeyBonus(user, SMOKEY_GIFT_SEND_RATE);
				if (smokeyKickback) {
					kickbackBank.add(smokeyKickback.itemId, 1);
					if (smokeyKickback.variant === 'ember') {
						st.emberSmokeyDroppedCount += 1;
					}
					uState.chaseDropCount += 1;
					const notif =
						smokeyKickback.variant === 'ember'
							? CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftServer(user.badgedUsername)
							: CHRISTMAS_DIALOGUE.chaseDrops.smokeyGiftServer(user.badgedUsername);
					globalClient.emit(Events.ServerNotification, notif);
				}

				await user.addItemsToBank({ items: kickbackBank, collectionLog: true });
				uState.lastScoreUpdateAt = now;
				saveChristmasState(st);

				const smokeySendMsg =
					smokeyKickback?.variant === 'ember'
						? `\n${CHRISTMAS_DIALOGUE.chaseDrops.emberSmokeyGiftSendMessage}`
						: '';
				const kickbackText = `\nSpirit of Giving bonus: **${kickbackBank}**!${smokeySendMsg}`;
				return CHRISTMAS_DIALOGUE.giftSentReply(
					recipient.usernameOrMention,
					uniqueCount,
					LEADERBOARD_POINTS.giftingMaxUnique,
					ptsAwarded,
					bonusTicket,
					!isNewUnique,
					kickbackText
				);
			});
		}

		if (options.recycle) {
			const rawItem = options.recycle.item.trim().toLowerCase();
			const def =
				CHRISTMAS_RECYCLE_ITEMS[rawItem as ChristmasRecycleKey] ??
				Object.values(CHRISTMAS_RECYCLE_ITEMS).find(
					d => d.name.toLowerCase() === rawItem || d.key.toLowerCase() === rawItem
				);
			if (!def) {
				return 'Unknown recyclable Christmas item. Please pick an item from the autocomplete list.';
			}

			const rewardMode = options.recycle.reward === 'cores' ? 'cores' : 'baubles';
			if (rewardMode === 'cores') {
				const phase = getEffectivePhase(getChristmasState());
				if (phase < 2 && user.bank.amount(BSOItem.FROSTFIRE_CORE) < 1) {
					return 'Recycling for Frostfire cores unlocks in Phase 2 of the Christmas event (December 8).';
				}
			}
			if (rewardMode === 'cores' && def.frostfireCores < 1) {
				return `**${def.name}** cannot be recycled into Frostfire cores. Recycle it into baubles instead.`;
			}

			const owned = user.bank.amount(def.itemId);
			if (owned < 1) {
				return `You do not have any **${def.name}** in your bank to recycle.`;
			}

			let qty: number;
			if (options.recycle.quantity !== undefined) {
				qty = Math.min(owned, options.recycle.quantity);
			} else if (def.keepOneByDefault) {
				if (owned === 1) {
					return `You only have **1x ${def.name}** in your bank. Specify \`quantity: 1\` if you really want to recycle your last copy.`;
				}
				qty = owned - 1;
			} else {
				qty = owned;
			}

			if (qty < 1) {
				return `Specify a valid quantity of **${def.name}** to recycle.`;
			}

			const reward =
				rewardMode === 'cores'
					? new Bank().add(BSOItem.FROSTFIRE_CORE, def.frostfireCores * qty)
					: new Bank().add(BSOItem.TREE_BAUBLE, def.baubles * qty);
			if (rewardMode === 'baubles' && def.misfitPresents > 0) {
				reward.add(BSOItem.MISFIT_PRESENT, def.misfitPresents * qty);
			}

			if (def.keepOneByDefault && owned - qty === 0) {
				await interaction.confirmation(
					`Are you sure you want to recycle your **last** ${qty}x **${def.name}** into **${reward}**?`
				);
			}

			const toRemove = new Bank().add(def.itemId, qty);
			if (!user.bank.has(toRemove)) {
				return `You no longer have **${toRemove}** in your bank.`;
			}

			await user.transactItems({
				itemsToRemove: toRemove,
				itemsToAdd: reward,
				collectionLog: rewardMode === 'cores'
			});

			let ornamentDeactivatedNote = '';
			if (
				def.ornamentKey &&
				user.bank.amount(def.itemId) < 1 &&
				user.bank.amount(ORNAMENTS[def.ornamentKey].gildedItemId) < 1
			) {
				await withChristmasLock(async () => {
					const st = getChristmasState();
					const uState = getOrCreateUserState(st, user.id);
					if (uState.activeOrnament === def.ornamentKey) {
						uState.activeOrnament = null;
						saveChristmasState(st);
						ornamentDeactivatedNote = `\nYour active **${def.name}** was deactivated because you no longer have one in your bank.`;
					}
					if (uState.secondaryOrnament === def.ornamentKey) {
						uState.secondaryOrnament = null;
						saveChristmasState(st);
						ornamentDeactivatedNote = `\nYour secondary **${def.name}** was deactivated because you no longer have one in your bank.`;
					}
				});
			}

			return `Recycled **${toRemove}** into **${reward}**!${ornamentDeactivatedNote}`;
		}

		if (options.boss) {
			if (!['summon', 'summon_antisanta', 'echo', 'stats'].includes(options.boss.action)) {
				return 'Unknown boss action. Please choose an option from the autocomplete list.';
			}

			if (options.boss.action === 'echo') {
				const res = await launchFrozenEchoFight(user, channelId);
				return res.ok ? res.message : res.reason;
			}

			if (options.boss.action === 'stats') {
				const uState = getOrCreateUserState(currentState, user.id);
				const estToday = getChristmasESTTime(nowDate).dateKey;
				const gear = calculateKrampusGearBonuses(user, 'krampus');
				const antiGear = calculateKrampusGearBonuses(user, 'antisanta');
				const showAntiSanta = isAntiSantaUnlocked(currentState, nowDate) || uState.antiSantaKills > 0;
				const feastHp = getTotalFeastHealing(user.bank);
				const scoredToday = uState.dailyKrampusScoredKills[estToday] ?? 0;
				const ticketsToday = uState.dailyKrampusTickets[estToday] ?? 0;
				const activeOrns = getActiveOrnamentsForUser(user, currentState, nowDate);
				const kbOrn = activeOrns.find(o => o.key === 'krampus_bane');
				const validEchoes = uState.frozenEchoes.filter(e => e.expiresAt > Date.now());

				const boostList: string[] = [];
				if (gear.sleigherCount > 0) {
					const ocNote =
						gear.overchargedSleigherCount > 0 ? ` (${gear.overchargedSleigherCount} Overcharged)` : '';
					boostList.push(
						`Sleigher Armour (${gear.sleigherCount}/5${ocNote}): +${gear.sleigherCount * 4 + gear.overchargedSleigherCount * 2}% unique/chase luck, +${gear.sleigherCount + gear.overchargedSleigherCount} baubles`
					);
				}
				if (gear.hasChristmasScythe) {
					boostList.push(
						`${gear.hasOverchargedScythe ? 'Overcharged christmas scythe' : 'Christmas scythe'}: +${gear.hasOverchargedScythe ? 12 : 10}% unique/chase luck, +${gear.hasOverchargedScythe ? 3 : 2} baubles, +1 Feast roll`
					);
				}
				if (gear.hasChristmasDyedWeapon) {
					boostList.push('Christmas-dyed weapon: +10% unique/chase luck');
				}
				if (gear.hasChimeOfNorthStar) {
					boostList.push(
						`Chime of the north star: +${uState.starlightPityStacks * 2}% Starlight chase luck (${uState.starlightPityStacks}/${CHIME_MAX_STARLIGHT_STACKS} stacks), ${showAntiSanta ? '+1 present on Enraged/Anti-Santa' : '+1 present on Enraged Krampus'}`
					);
				} else if (gear.hasBellOfGoodCheer) {
					boostList.push('Bell of good cheer: 20% dry protection when <= 2 Krampus uniques in CL');
				}
				if (kbOrn) {
					boostList.push(
						kbOrn.gilded
							? 'Gilded Krampus-Bane ornament: +2 boss rolls & +15% Enraged summon chance'
							: 'Krampus-Bane ornament: +1 bonus roll and dry protection'
					);
				}

				const antiCdRemaining =
					currentState.lastAntiSantaSpawnAt &&
					Date.now() - currentState.lastAntiSantaSpawnAt < ANTI_SANTA_COOLDOWN_MS
						? formatDuration(
								ANTI_SANTA_COOLDOWN_MS - (Date.now() - currentState.lastAntiSantaSpawnAt),
								true
							)
						: 'Ready';

				const statLines = [
					`**Boss Stats (${tierInfo.name})**`,
					`- Krampus Kills: **${uState.krampusKills}** (Enraged: ${uState.krampusEnragedKills}) | Summons: ${uState.krampusSummons}/${LEADERBOARD_CAPS.krampusMaxSummons}`
				];
				if (showAntiSanta) {
					statLines.push(
						`- Anti-Santa Kills: **${uState.antiSantaKills}** | Summons: ${uState.antiSantaSummons}/${LEADERBOARD_POINTS.antiSantaMaxSummons} | Cooldown: **${antiCdRemaining}**`
					);
				}
				statLines.push(
					`- Scored kills today: **${scoredToday}/${DAILY_KRAMPUS_SCORED_KILL_CAP}** | Raffle tickets today: **${ticketsToday}/${DAILY_KRAMPUS_TICKET_CAP}**`,
					`- Frozen Echoes held: **${validEchoes.length}/2**`,
					`- Festive Feast HP in bank: **${feastHp} HP** (${showAntiSanta ? `Krampus: **${gear.healingRequired} HP** | Anti-Santa: **${antiGear.healingRequired} HP**` : `Required: **${gear.healingRequired} HP**`})`,
					`- Active boosts: ${boostList.length > 0 ? `\n  - ${boostList.join('\n  - ')}` : 'None equipped'}`
				);
				return statLines.join('\n');
			}

			const isAntiSanta = options.boss.action === 'summon_antisanta';
			if (isAntiSanta && !isAntiSantaUnlocked(currentState, nowDate)) {
				return CHRISTMAS_DIALOGUE.antiSantaLocked;
			}
			if (!user.hasMinion) {
				return `You need a minion to summon ${isAntiSanta ? 'Anti-Santa' : 'Krampus'}.`;
			}
			if (await user.minionIsBusy()) {
				return 'Your minion is busy. Finish your current trip before summoning.';
			}

			const requiredBellId = isAntiSanta ? BSOItem.CURSED_SLEIGH_BELL : BSOItem.CRACKED_SLEIGH_BELL;
			const requiredBellName = isAntiSanta ? 'Cursed sleigh bell' : 'Cracked sleigh bell';
			if (user.bank.amount(requiredBellId) < 1) {
				return `You need **1x ${requiredBellName}** to summon ${isAntiSanta ? 'Anti-Santa' : 'Krampus'}.`;
			}
			const bossType = isAntiSanta ? 'antisanta' : 'krampus';
			const gear = calculateKrampusGearBonuses(user, bossType);
			if (!selectFeastFoodToConsume(user.bank, gear.healingRequired)) {
				return `You need at least **${gear.healingRequired} HP** worth of Festive Feast food in your bank to summon ${isAntiSanta ? 'Anti-Santa' : 'Krampus'}.`;
			}

			const targetChannel = globalConfig.isProduction ? Channel.ChristmasChannel : channelId;
			const res = await spawnKrampusLobby({
				channelId: targetChannel,
				summoner: user,
				ignoreOverlap: false,
				bossType
			});
			if (!res.ok) {
				return res.reason;
			}

			await user.removeItemsFromBank(new Bank().add(requiredBellId, 1));
			await withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				if (isAntiSanta) {
					uState.antiSantaSummons += 1;
				} else {
					uState.krampusSummons += 1;
				}
				uState.lastScoreUpdateAt = Date.now();
				saveChristmasState(st);
			});

			return `You rang a ${requiredBellName} and summoned **${isAntiSanta ? 'Anti-Santa' : tierInfo.name}** in <#${targetChannel}>!`;
		}

		if (options.craft) {
			if (phase < 2) {
				return CHRISTMAS_DIALOGUE.phaseLockedWorkshop;
			}
			const rawRecipe = options.craft.item.trim().toLowerCase();
			const recipe =
				WORKSHOP_RECIPES[rawRecipe as WorkshopRecipeKey] ??
				WORKSHOP_RECIPE_LIST.find(r => r.name.toLowerCase() === rawRecipe || r.key.toLowerCase() === rawRecipe);
			if (!recipe) {
				return 'Unknown Workshop recipe. Please choose a recipe from the autocomplete list.';
			}
			if (recipe.minPhase && phase < recipe.minPhase) {
				return `**${recipe.name}** unlocks in Phase ${recipe.minPhase}.`;
			}
			const effectiveDay = getEffectiveAdventDay(currentState, nowDate);
			if (recipe.minDay && effectiveDay < recipe.minDay) {
				return `**${recipe.name}** unlocks on December ${recipe.minDay}.`;
			}

			const qty = recipe.isPart2Upgrade ? 1 : (options.craft.quantity ?? 1);
			const isWed = isModifierActive(currentState, 'wed', nowDate);
			const baubleEach =
				recipe.baubleCost === 0
					? 0
					: isWed && !recipe.skipWedDiscount
						? Math.max(1, Math.floor(recipe.baubleCost * 0.75))
						: recipe.baubleCost;

			const totalCost = new Bank();
			if (baubleEach > 0) {
				totalCost.add(BSOItem.TREE_BAUBLE, baubleEach * qty);
			}
			for (const [item, amount] of recipe.extraCost.items()) {
				totalCost.add(item.id, amount * qty);
			}

			if (recipe.feastHpCost) {
				const foodBank = selectFeastFoodToConsume(user.bank, recipe.feastHpCost * qty);
				if (!foodBank) {
					return `You need at least **${recipe.feastHpCost * qty} HP** of Festive Feast food in your bank to craft ${qty}x ${recipe.name}.`;
				}
				totalCost.add(foodBank);
			}

			if (!user.bank.has(totalCost)) {
				return `You do not have the required materials to craft ${qty}x ${recipe.name}.\nRequired: **${totalCost}**`;
			}

			if (recipe.smokeyVariant) {
				await interaction.confirmation(
					`Are you sure you want to infuse your **Smokey** into **${recipe.name}**? This will consume **${totalCost}** and permanently transform your Smokey.`
				);
				if (!user.bank.has(totalCost)) {
					return `You no longer have the required materials to craft ${qty}x ${recipe.name}.\nRequired: **${totalCost}**`;
				}
			}

			let bonusYield = 0;
			if (!recipe.isPart2Upgrade && !recipe.skipWedDiscount) {
				const hasTier2 = currentState.treeUnlockedTiers.includes(2);
				for (let i = 0; i < qty; i++) {
					if (isWed && percentChance(25)) bonusYield += 1;
					if (recipe.key === 'festive_workshop_crate' && hasTier2 && percentChance(20)) bonusYield += 1;
				}
			}

			const totalOutput = new Bank().add(recipe.outputId, qty + bonusYield);
			await user.removeItemsFromBank(totalCost);
			await user.addItemsToBank({ items: totalOutput, collectionLog: true });

			let workshopPtsNow = 0;
			await withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				uState.workshopCrafted += qty;
				if (recipe.isPart2Upgrade && !uState.craftedPart2Upgrades.includes(recipe.key)) {
					uState.craftedPart2Upgrades.push(recipe.key);
				}
				if (recipe.smokeyVariant === 'aurora') {
					st.auroraSmokeyDroppedCount += 1;
				} else if (recipe.smokeyVariant === 'ember') {
					st.emberSmokeyDroppedCount += 1;
				}
				uState.lastScoreUpdateAt = Date.now();
				workshopPtsNow = Math.min(
					LEADERBOARD_CAPS.workshop,
					uState.workshopCrafted * LEADERBOARD_POINTS.workshopPerCraft
				);
				saveChristmasState(st);
			});

			const bonusNote = bonusYield > 0 ? ` (including **+${bonusYield}** bonus yield!)` : '';
			const transformNote =
				recipe.smokeyVariant === 'aurora'
					? 'You infused Smokey with the Aurora feather, transforming them into **Aurora Smokey**!\n'
					: recipe.smokeyVariant === 'ember'
						? 'You infused Smokey with the Ember feather, transforming them into **Ember Smokey**!\n'
						: '';
			return `${transformNote}Crafted **${totalOutput}**${bonusNote} in Santa Workshop.\nMaterials used: ${totalCost}\nWorkshop points: **${workshopPtsNow}/${LEADERBOARD_CAPS.workshop}**`;
		}

		return 'Use `/christmas info`, `/christmas calendar`, `/christmas claim`, `/christmas tree`, `/christmas donate`, `/christmas gift`, `/christmas recycle`, `/christmas boss`, `/christmas craft`, `/christmas ornament`, `/christmas shake`, or `/christmas leaderboard`.';
	}
});
