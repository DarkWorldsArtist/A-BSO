import { syncDoubleLoot, syncDoubleXP, syncPrescence } from '@/lib/bso/doubleLoot.js';
import { restoreActiveKrampusLobbies } from '@/lib/bso/events/christmas2026/index.js';
import { refundPendingPartyRooms } from '@/lib/bso/partyRoom.js';
import { syncSlayerMaskLeaderboardCache } from '@/lib/bso/skills/slayer/slayerMaskLeaderboard.js';

import { Time } from '@oldschoolgg/toolkit';
import { TimerManager } from '@sapphire/timer-manager';

import { bulkUpdateCommands } from '@/discord/utils.js';
import { Channel, globalConfig, META_CONSTANTS } from '@/lib/constants.js';
import { startInternalRpcServer } from '@/lib/internalRpc.js';
import { initTickers } from '@/lib/tickers.js';
import { syncApplicationEmojis } from '@/lib/util/applicationEmojis.js';

export const onStartup = async () => {
	startInternalRpcServer();
	await Promise.all([
		syncDoubleLoot(),
		syncDoubleXP(),
		syncApplicationEmojis(),
		refundPendingPartyRooms(),
		restoreActiveKrampusLobbies()
	]);
	syncSlayerMaskLeaderboardCache();
	await syncPrescence();

	// Wait 10 seconds before starting tickers to reduce lag on startup
	TimerManager.setTimeout(
		() => {
			initTickers();
		},
		globalConfig.isProduction ? Time.Second * 10 : 0
	);

	try {
		await bulkUpdateCommands();
	} catch (err) {
		Logging.logError(err as Error, { msg: 'Failed to sync slash commands with Discord' });
	}

	if (globalConfig.isProduction) {
		globalClient
			.sendMessage(Channel.GeneralChannel, {
				content: `I have just turned on!\n\n${META_CONSTANTS.RENDERED_STR}`
			})
			.catch(err => Logging.logError(err));
	}
};
