import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { MathRNG } from 'node-rng';
import { Items } from 'oldschooljs';

(globalThis as unknown as { MathRNG: typeof MathRNG }).MathRNG = MathRNG;

await import('@/lib/customItems/customItems.js');
await import('@/lib/data/itemAliases.js');

const { isGEUntradeable, isSuperUntradeable } = await import('@/lib/bso/bsoUtil.js');

const outPath = resolve(process.argv[2] ?? '../bot-dev-panel/data/manifests/bso-items.json');
mkdirSync(dirname(outPath), { recursive: true });

const manifest: Record<
	string,
	{
		id: number;
		name: string;
		price: number;
		tradeable: boolean;
		tradeable_on_ge: boolean;
		custom: boolean;
		superUntradeable: boolean;
	}
> = {};

for (const [id, item] of Items.entries()) {
	const superUntradeable = isSuperUntradeable(item);
	const geUntradeable = isGEUntradeable(item);
	manifest[String(id)] = {
		id,
		name: item.name,
		price: typeof item.price === 'number' ? item.price : 0,
		tradeable: !superUntradeable,
		tradeable_on_ge: !geUntradeable,
		custom: Boolean(item.customItemData || id >= 40_000),
		superUntradeable
	};
}

writeFileSync(outPath, JSON.stringify(manifest));
console.log(`Exported ${Object.keys(manifest).length} BSO items to ${outPath}`);
