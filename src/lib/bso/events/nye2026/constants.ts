import { BSOItem } from '@/lib/bso/BSOItem.js';

import { Time } from '@oldschoolgg/toolkit';

export const NYE_2026_ENABLED = true;

export const NYE_EVENT_START_MS = Date.UTC(2026, 11, 31, 5, 0, 0);
export const NYE_NEW_YEARS_DAY_MS = Date.UTC(2027, 0, 1, 5, 0, 0);
export const NYE_EVENT_END_MS = Date.UTC(2027, 0, 2, 5, 0, 0);

export const MIN_NYE_TRIP_DURATION_MS = Time.Minute * 5;
export const NYE_VISIT_COOLDOWN_MS = Time.Hour * 2;
export const NYE_DAILY_RECEIVED_VISIT_CAP = 6;
export const NYE_VISIT_SENDER_SPARKS = 35;
export const NYE_VISIT_RECIPIENT_SPARKS = 20;
export const NYE_VISIT_CRACKER_RATE = 6;
export const NYE_CRACKER_OPEN_SPARKS = 15;
export const NYE_FIRE_BONUS_MULT = 1.5;
export const NYE_TRIP_CRACKER_BASE_MINUTES = 180;
export const NYE_TRIP_CRACKER_FIRE_MINUTES = 120;
export const NYE_PATRON_PARTYHAT_RATE = 18;

export const NYE_FIRE_ACTIVITY_TYPES = new Set<string>(['Firemaking', 'Wintertodt']);

export const NYE_PATRON_PARTYHAT_IDS = [
	BSOItem.WIZARD_PARTYHAT,
	BSOItem.WEBBED_PARTYHAT,
	BSOItem.GINGERBREAD_HOUSE_PARTYHAT,
	BSOItem.MONKEY_PARTYHAT,
	BSOItem.TARTAN_PARTYHAT
] as const;

export interface NyePartyhatStage {
	stage: number;
	sparksRequired: number;
	itemId: number;
	name: string;
	bonusCrackers: number;
}

export const NYE_GROWING_PARTYHAT_STAGES: readonly NyePartyhatStage[] = [
	{
		stage: 1,
		sparksRequired: 0,
		itemId: BSOItem.WEE_PARTYHAT,
		name: 'Wee partyhat',
		bonusCrackers: 0
	},
	{
		stage: 2,
		sparksRequired: 150,
		itemId: BSOItem.SMALL_PARTYHAT,
		name: 'Small partyhat',
		bonusCrackers: 0
	},
	{
		stage: 3,
		sparksRequired: 360,
		itemId: BSOItem.MEDIUM_PARTYHAT,
		name: 'Medium partyhat',
		bonusCrackers: 0
	},
	{
		stage: 4,
		sparksRequired: 720,
		itemId: BSOItem.COMICALLY_LARGE_PARTYHAT,
		name: 'Comically large partyhat',
		bonusCrackers: 1
	}
];

export const NYE_MAX_SPARKS = NYE_GROWING_PARTYHAT_STAGES[NYE_GROWING_PARTYHAT_STAGES.length - 1].sparksRequired;

export function isNyeEventActive(nowMs = Date.now()): boolean {
	if (!NYE_2026_ENABLED) return false;
	return nowMs >= NYE_EVENT_START_MS && nowMs < NYE_EVENT_END_MS;
}

export function isBeforeNyeEventStart(nowMs = Date.now()): boolean {
	return nowMs < NYE_EVENT_START_MS;
}

export function isNewYearsDayOrLater(nowMs = Date.now()): boolean {
	return nowMs >= NYE_NEW_YEARS_DAY_MS;
}

export function getNyeEventDayKey(nowMs = Date.now()): string {
	return nowMs >= NYE_NEW_YEARS_DAY_MS ? '2027-01-01' : '2026-12-31';
}
