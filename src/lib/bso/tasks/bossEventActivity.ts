import type { NewBossOptions } from '@/lib/bso/bsoTypes.js';
import { handleKrampusBossFinish } from '@/lib/bso/events/christmas2026/krampus.js';

export const bossEventTask: MinionTask = {
	type: 'BossEvent',
	async run(data: NewBossOptions) {
		await handleKrampusBossFinish(data);
	}
};
