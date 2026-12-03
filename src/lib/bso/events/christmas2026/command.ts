import { BSOItem } from '@/lib/bso/BSOItem.js';
import { addDoubleTime } from '@/lib/bso/doubleLoot.js';
import {
	buildAdventCalendarComponents,
	executeAdventClaim,
	getAdventCatchupCheck,
	renderAdventCalendarText
} from '@/lib/bso/events/christmas2026/advent.js';
import {
	BAUBLES_PER_RAFFLE_TICKET,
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
	GIFT_RECIPIENT_COOLDOWN_MS,
	getChristmasESTTime,
	isAfterChristmas2026End,
	KRAMPUS_TIERS,
	LEADERBOARD_CAPS,
	LEADERBOARD_POINTS,
	ORNAMENT_LIST,
	ORNAMENTS,
	type OrnamentKey,
	WORKSHOP_RECIPES,
	type WorkshopRecipeKey
} from '@/lib/bso/events/christmas2026/constants.js';
import { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
import {
	calculateKrampusGearBonuses,
	getTotalFeastHealing,
	selectFeastFoodToConsume,
	spawnKrampusLobby
} from '@/lib/bso/events/christmas2026/krampus.js';
import {
	buildChristmasLeaderboard,
	type ChristmasEventState,
	computeUserScore,
	countUserChristmas2026CL,
	getChristmasState,
	getEffectiveAdventDay,
	getEffectiveModifier,
	getEffectivePhase,
	getOrCreateUserState,
	getTreeThresholds,
	isChristmasActive,
	isModifierActive,
	saveChristmasState,
	withChristmasLock
} from '@/lib/bso/events/christmas2026/state.js';
import { rollChristmasGiftLoot } from '@/lib/bso/events/christmas2026/tables.js';
import { awardChristmasTrophies, getProjectedTrophyLabel } from '@/lib/bso/events/christmas2026/trophies.js';

import { dateFm, EmbedBuilder, type PaginatedPages } from '@oldschoolgg/discord';
import { formatDuration, miniID, noOp, Time } from '@oldschoolgg/toolkit';
import { percentChance } from 'node-rng';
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

	return newlyUnlockedMessages;
}

export const christmasCommand = defineCommand({
	name: 'christmas',
	flags: ['REQUIRES_LOCK'],
	description: 'Christmas 2026 event commands: Krampus, Advent Calendar, Tree, Workshop, and Gifting.',
	options: [
		{
			type: 'Subcommand',
			name: 'info',
			description: 'View current Christmas 2026 phase, modifier, next Krampus spawn, and your progress.'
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
			description: 'View Community Christmas Tree progress, unlocked tiers, and top donors.'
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
			description: 'Send a Wrapped parcel to a player, or omit user to view who you have gifted.',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The player to gift (omit to view everyone you have already gifted).',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'recycle',
			description: 'Recycle dupe Krampus uniques, ornaments, or extra Wrapped parcels.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The Christmas item to recycle.',
					required: true,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						const query = (value ?? '').trim().toLowerCase();
						const items = Object.values(CHRISTMAS_RECYCLE_ITEMS)
							.filter(
								def =>
									!query ||
									def.name.toLowerCase().includes(query) ||
									def.key.toLowerCase().includes(query)
							)
							.sort((a, b) => user.bank.amount(b.itemId) - user.bank.amount(a.itemId));

						return items.map(def => {
							const owned = user.bank.amount(def.itemId);
							const rewardText =
								def.misfitPresents > 0
									? `${def.baubles} baubles, ${def.misfitPresents} presents`
									: `${def.baubles} baubles`;
							return {
								name: `${def.name} (Owned: ${owned} | ${rewardText})`,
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
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'boss',
			description: 'Summon Krampus with a Cracked sleigh bell or check your Krampus stats.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Choose summon or stats.',
					required: true,
					choices: [
						{ name: 'Summon Krampus (Cracked sleigh bell)', value: 'summon' },
						{ name: 'View Krampus stats and gear boosts', value: 'stats' }
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'craft',
			description: 'Craft Krampus sabotage items and crates in Santa Workshop (Phase 2+).',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The Workshop recipe to craft.',
					required: true,
					choices: [
						{ name: 'Thermite snowball (10 baubles, 25 coal, 50 fire rune)', value: 'thermite_snowball' },
						{
							name: 'Overclocked nutcracker (15 baubles, 10 iron bar, 10 maple logs)',
							value: 'overclocked_nutcracker'
						},
						{ name: 'Festive workshop crate (20 baubles, 5 silk)', value: 'festive_workshop_crate' }
					]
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
						{ name: "Dasher's ornament (+10% solo trip speed)", value: 'dasher' },
						{ name: "Smokey's ornament (+15% bonus box/present chance)", value: 'smokey' },
						{ name: "Scrooge's ornament (+15% clue/PvM bonus loot)", value: 'scrooge' },
						{ name: 'Krampus-Bane ornament (+1 Krampus roll and dry protection)', value: 'krampus_bane' },
						{ name: 'Deactivate current ornament', value: 'none' }
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'leaderboard',
			description: 'View the Christmas 2026 6-pillar leaderboard and projected cascading trophies.'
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
						{ name: 'add_tree (bauble amount)', value: 'add_tree' },
						{ name: 'set_tree_thresholds (5 comma nums or auto)', value: 'set_tree_thresholds' },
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
					`- Tree Baubles: ${st.treeTotalBaubles.toLocaleString()} | Tiers Unlocked: [${st.treeUnlockedTiers.join(', ')}]`,
					`- Tree Thresholds: [${getTreeThresholds(st).join(', ')}]`,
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
					ignoreOverlap: true
				});
				if (!res.ok) return res.reason;
				return `Spawned Krampus test mass in this channel (enraged: ${forceEnraged === null ? 'auto' : String(forceEnraged)}).`;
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
					.add(BSOItem.TREE_BAUBLE, 100)
					.add(BSOItem.WRAPPED_PARCEL, 5)
					.add(BSOItem.CRACKED_SLEIGH_BELL, 3)
					.add(BSOItem.MISFIT_PRESENT, 5)
					.add(BSOItem.FESTIVE_WORKSHOP_CRATE, 3)
					.add(BSOItem.THERMITE_SNOWBALL, 3)
					.add(BSOItem.OVERCLOCKED_NUTCRACKER, 3)
					.add(BSOItem.DASHERS_ORNAMENT, 1)
					.add(BSOItem.SMOKEYS_ORNAMENT, 1)
					.add(BSOItem.SCROOGES_ORNAMENT, 1)
					.add(BSOItem.KRAMPUS_BANE_ORNAMENT, 1)
					.add(BSOItem.SLEIGHER_HELM, 1)
					.add(BSOItem.SLEIGHER_BREASTPLATE, 1)
					.add(BSOItem.SLEIGHER_PLATELEGS, 1)
					.add(BSOItem.SLEIGHER_BOOTS, 1)
					.add(BSOItem.SLEIGHER_BRACERS, 1)
					.add(BSOItem.CHRISTMAS_SCYTHE, 1)
					.add(BSOItem.BELL_OF_GOOD_CHEER, 1)
					.add(32_934, 10)
					.add('Coal', 250)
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
				const rank = myIdx + 1;
				mySummary = [
					`**Your Rank:** #${rank} of ${leaderboard.length} (**${b.total} pts**) | Projected Trophy: **${getProjectedTrophyLabel(rank)}**`,
					`Advent ${b.advent}/${LEADERBOARD_CAPS.advent} | Tree ${b.tree}/${LEADERBOARD_CAPS.tree} | Gifting ${b.gifting}/${LEADERBOARD_CAPS.gifting} | Workshop ${b.workshop}/${LEADERBOARD_CAPS.workshop} | CL/Ornaments ${b.clAndOrnaments}/${LEADERBOARD_CAPS.clAndOrnaments} | Krampus ${b.krampus}`
				].join('\n');
			}

			const pageSize = 10;
			const chunked = chunk(leaderboard, pageSize);
			const pages: PaginatedPages = chunked.map((entries, pageIdx) => async () => {
				const lines = await Promise.all(
					entries.map(async (entry, i) => {
						const rank = pageIdx * pageSize + i + 1;
						const name = await Cache.getBadgedUsername(entry.userId);
						return `**${rank}.** ${name} - **${entry.breakdown.total} pts** (Krampus: ${entry.krampusKills} kc, On-time Advent: ${entry.onTimeDays}/25)`;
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
			if (!choice) {
				const uState = state.users[user.id];
				const active = uState?.activeOrnament ? ORNAMENTS[uState.activeOrnament].name : 'None';
				const ownedLines = ORNAMENT_LIST.map(o => {
					const owned = user.bank.amount(o.itemId) > 0 || user.cl.has(o.itemId);
					return `- **${o.name}** (${owned ? 'Owned' : 'Not owned'}): ${o.summary}`;
				});
				return `**Holiday Buff Ornaments**\nActive Ornament: **${active}**\n\n${ownedLines.join('\n')}\n\nUse \`/christmas ornament name:<ornament>\` to switch your active buff.`;
			}

			return withChristmasLock(async () => {
				const fresh = getChristmasState();
				const uState = getOrCreateUserState(fresh, user.id);
				if (choice === 'none') {
					uState.activeOrnament = null;
					saveChristmasState(fresh);
					return 'Deactivated your Holiday Buff Ornament.';
				}
				const key = choice as OrnamentKey;
				const def = ORNAMENTS[key];
				if (!def) return 'Invalid ornament.';
				if (user.bank.amount(def.itemId) < 1) {
					return `You need **1x ${def.name}** in your bank to activate it.`;
				}
				uState.activeOrnament = key;
				if (!uState.usedOrnaments.includes(key)) {
					uState.usedOrnaments.push(key);
					uState.lastScoreUpdateAt = Date.now();
				}
				saveChristmasState(fresh);
				return `Activated **${def.name}**! Active perk: ${def.summary}. (Turns into an inert keepsake on Jan 1.)`;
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
			const nextThreshold = thresholds[currentTier] ?? thresholds[thresholds.length - 1];
			const nextBossText = currentState.nextScheduledBossAt
				? dateFm(currentState.nextScheduledBossAt)
				: 'Spawning soon';
			const activeOrnament = uState.activeOrnament ? ORNAMENTS[uState.activeOrnament].name : 'None';

			return [
				`**Christmas 2026 - Phase ${phase}: ${tierInfo.name}**`,
				`- **Next Scheduled Krampus:** ${nextBossText} (${Channel.ChristmasChannel ? `<#${Channel.ChristmasChannel}>` : 'Event Channel'})`,
				`- ${CHRISTMAS_DIALOGUE.modifierLabel(modKey, modInfo.name, modInfo.description)}`,
				`- **Community Tree:** Tier ${currentTier}/5 (${currentState.treeTotalBaubles.toLocaleString()}/${nextThreshold.toLocaleString()} baubles) ${renderProgressBar(currentState.treeTotalBaubles, nextThreshold, 14)}`,
				`- **Santa Workshop:** ${phase >= 2 ? 'Open (`/christmas craft`)' : 'Unlocks Phase 2 (Dec 8)'}`,
				`- **Holiday Buff Ornaments:** ${phase >= 3 ? `Active: **${activeOrnament}**` : 'Unlocks Phase 3 (Dec 15)'}`,
				`- **Your Score:** **${score.total} pts** (Advent ${score.advent}/${LEADERBOARD_CAPS.advent} | Tree ${score.tree}/${LEADERBOARD_CAPS.tree} | Gifting ${score.gifting}/${LEADERBOARD_CAPS.gifting} | Workshop ${score.workshop}/${LEADERBOARD_CAPS.workshop} | CL/Ornaments ${score.clAndOrnaments}/${LEADERBOARD_CAPS.clAndOrnaments} | Krampus ${score.krampus})`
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
			const headerText = [
				`Total Donated: **${currentState.treeTotalBaubles.toLocaleString()} / ${finalTarget.toLocaleString()} Tree baubles** ${renderProgressBar(currentState.treeTotalBaubles, finalTarget)}`,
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

			return withChristmasLock(async () => {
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

				const tierNotices = await processTreeTierUnlocks(st);
				saveChristmasState(st);

				const treePtsNow = Math.min(LEADERBOARD_CAPS.tree, newBaubles);
				const ticketLine =
					grantedTickets > 0
						? `\nYou earned **${grantedTickets}x Christmas raffle ticket** (${uState.dailyTreeTickets[estToday]}/${DAILY_TREE_TICKET_CAP} daily donation ticket cap).`
						: rawNewTickets > 0
							? `\nYou have already reached today's donation ticket cap (${DAILY_TREE_TICKET_CAP}/${DAILY_TREE_TICKET_CAP}), but your baubles still count toward the Community Tree and leaderboard.`
							: '';

				return `Donated **${qty.toLocaleString()}x Tree bauble** to the Community Christmas Tree! Server total: **${st.treeTotalBaubles.toLocaleString()} baubles**.\nYour Tree points: **${treePtsNow}/${LEADERBOARD_CAPS.tree}**${ticketLine}${tierNotices.length > 0 ? `\n\n${tierNotices.join('\n')}` : ''}`;
			});
		}

		if (options.gift) {
			if (!options.gift.user) {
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
									`${summaryHeader}\n\nYou have not sent any Christmas gifts yet. Use \`/christmas gift user:@player\` to send a Wrapped parcel.`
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

			const targetApiUser = options.gift.user.user;
			if (targetApiUser.id === user.id) {
				return CHRISTMAS_DIALOGUE.giftErrors.self;
			}
			if (targetApiUser.bot) {
				return CHRISTMAS_DIALOGUE.giftErrors.bot;
			}
			if (user.bank.amount(BSOItem.WRAPPED_PARCEL) < 1) {
				return CHRISTMAS_DIALOGUE.giftErrors.noParcel;
			}

			const recipient = await mUserFetch(targetApiUser.id);
			if (!recipient.hasMinion) {
				return CHRISTMAS_DIALOGUE.giftErrors.noMinion;
			}

			return withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				const now = Date.now();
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

				uState.lastScoreUpdateAt = now;
				saveChristmasState(st);

				return CHRISTMAS_DIALOGUE.giftSentReply(
					recipient.usernameOrMention,
					uniqueCount,
					LEADERBOARD_POINTS.giftingMaxUnique,
					ptsAwarded,
					bonusTicket,
					!isNewUnique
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

			const reward = new Bank().add(BSOItem.TREE_BAUBLE, def.baubles * qty);
			if (def.misfitPresents > 0) {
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
				collectionLog: false
			});

			let ornamentDeactivatedNote = '';
			if (def.ornamentKey && user.bank.amount(def.itemId) < 1) {
				await withChristmasLock(async () => {
					const st = getChristmasState();
					const uState = getOrCreateUserState(st, user.id);
					if (uState.activeOrnament === def.ornamentKey) {
						uState.activeOrnament = null;
						saveChristmasState(st);
						ornamentDeactivatedNote = `\nYour active **${def.name}** was deactivated because you no longer have one in your bank.`;
					}
				});
			}

			return `Recycled **${toRemove}** into **${reward}**!${ornamentDeactivatedNote}`;
		}

		if (options.boss) {
			if (options.boss.action === 'stats') {
				const uState = getOrCreateUserState(currentState, user.id);
				const estToday = getChristmasESTTime(nowDate).dateKey;
				const gear = calculateKrampusGearBonuses(user);
				const feastHp = getTotalFeastHealing(user.bank);
				const scoredToday = uState.dailyKrampusScoredKills[estToday] ?? 0;
				const ticketsToday = uState.dailyKrampusTickets[estToday] ?? 0;

				const boostList: string[] = [];
				if (gear.sleigherCount > 0) {
					boostList.push(
						`Sleigher Armour (${gear.sleigherCount}/5): +${gear.sleigherCount * 4}% unique luck, +${gear.sleigherCount} baubles${gear.hasFullSleigher ? ', 40 HP food cost, 15% extra Misfit present' : ''}`
					);
				}
				if (gear.hasChristmasScythe) {
					boostList.push('Christmas scythe: +10% unique luck, +2 baubles, +1 Feast roll');
				}
				if (gear.hasChristmasDyedWeapon) {
					boostList.push('Christmas-dyed weapon: +10% unique luck');
				}
				if (gear.hasBellOfGoodCheer) {
					boostList.push('Bell of good cheer: 20% dry protection when <= 2 Krampus uniques in CL');
				}
				if (uState.activeOrnament === 'krampus_bane') {
					boostList.push('Krampus-Bane ornament: +1 bonus roll and dry protection');
				}

				return [
					`**Krampus Stats (${tierInfo.name})**`,
					`- Kills: **${uState.krampusKills}** (Enraged: ${uState.krampusEnragedKills}) | Summons: ${uState.krampusSummons}/${LEADERBOARD_CAPS.krampusMaxSummons}`,
					`- Scored kills today: **${scoredToday}/${DAILY_KRAMPUS_SCORED_KILL_CAP}** | Raffle tickets today: **${ticketsToday}/${DAILY_KRAMPUS_TICKET_CAP}**`,
					`- Festive Feast HP in bank: **${feastHp} HP** (required per kill: **${gear.healingRequired} HP**)`,
					`- Active boosts: ${boostList.length > 0 ? `\n  - ${boostList.join('\n  - ')}` : 'None equipped'}`
				].join('\n');
			}

			if (!user.hasMinion) {
				return 'You need a minion to summon Krampus.';
			}
			if (await user.minionIsBusy()) {
				return 'Your minion is busy. Finish your current trip before summoning Krampus.';
			}
			if (user.bank.amount(BSOItem.CRACKED_SLEIGH_BELL) < 1) {
				return 'You need **1x Cracked sleigh bell** to summon Krampus.';
			}
			const gear = calculateKrampusGearBonuses(user);
			if (!selectFeastFoodToConsume(user.bank, gear.healingRequired)) {
				return `You need at least **${gear.healingRequired} HP** worth of Festive Feast food in your bank to summon Krampus.`;
			}

			const targetChannel = globalConfig.isProduction ? Channel.ChristmasChannel : channelId;
			const res = await spawnKrampusLobby({
				channelId: targetChannel,
				summoner: user,
				ignoreOverlap: false
			});
			if (!res.ok) {
				return res.reason;
			}

			await user.removeItemsFromBank(new Bank().add(BSOItem.CRACKED_SLEIGH_BELL, 1));
			await withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				uState.krampusSummons += 1;
				uState.lastScoreUpdateAt = Date.now();
				saveChristmasState(st);
			});

			return `You rang a Cracked sleigh bell and summoned **${tierInfo.name}** in <#${targetChannel}>!`;
		}

		if (options.craft) {
			if (phase < 2) {
				return CHRISTMAS_DIALOGUE.phaseLockedWorkshop;
			}
			const recipeKey = options.craft.item as WorkshopRecipeKey;
			const recipe = WORKSHOP_RECIPES[recipeKey];
			if (!recipe) {
				return 'Unknown Workshop recipe.';
			}
			const qty = options.craft.quantity ?? 1;
			const isWed = isModifierActive(currentState, 'wed', nowDate);
			const baubleEach = isWed ? Math.max(1, Math.floor(recipe.baubleCost * 0.75)) : recipe.baubleCost;

			const totalCost = new Bank().add(BSOItem.TREE_BAUBLE, baubleEach * qty);
			for (const [item, amount] of recipe.extraCost.items()) {
				totalCost.add(item.id, amount * qty);
			}

			if (!user.bank.has(totalCost)) {
				return `You do not have the required materials to craft ${qty}x ${recipe.name}.\nRequired: **${totalCost}**`;
			}

			let bonusYield = 0;
			const hasTier2 = currentState.treeUnlockedTiers.includes(2);
			for (let i = 0; i < qty; i++) {
				if (isWed && percentChance(25)) bonusYield += 1;
				if (recipeKey === 'festive_workshop_crate' && hasTier2 && percentChance(20)) bonusYield += 1;
			}

			const totalOutput = new Bank().add(recipe.outputId, qty + bonusYield);
			await user.removeItemsFromBank(totalCost);
			await user.addItemsToBank({ items: totalOutput, collectionLog: true });

			let workshopPtsNow = 0;
			await withChristmasLock(async () => {
				const st = getChristmasState();
				const uState = getOrCreateUserState(st, user.id);
				uState.workshopCrafted += qty;
				uState.lastScoreUpdateAt = Date.now();
				workshopPtsNow = Math.min(
					LEADERBOARD_CAPS.workshop,
					uState.workshopCrafted * LEADERBOARD_POINTS.workshopPerCraft
				);
				saveChristmasState(st);
			});

			const bonusNote = bonusYield > 0 ? ` (including **+${bonusYield}** bonus yield!)` : '';
			return `Crafted **${totalOutput}**${bonusNote} in Santa Workshop.\nMaterials used: ${totalCost}\nWorkshop points: **${workshopPtsNow}/${LEADERBOARD_CAPS.workshop}**`;
		}

		return 'Use `/christmas info`, `/christmas calendar`, `/christmas claim`, `/christmas tree`, `/christmas donate`, `/christmas gift`, `/christmas recycle`, `/christmas boss`, `/christmas craft`, `/christmas ornament`, or `/christmas leaderboard`.';
	}
});
