import type { NewBossOptions } from '@/lib/bso/bsoTypes.js';
import { handleKrampusBossFinish } from '@/lib/bso/events/christmas2026/index.js';

export const bossEventTask: MinionTask = {
	type: 'BossEvent',
	async run(data: NewBossOptions) {
		await handleKrampusBossFinish(data);
	}
};
