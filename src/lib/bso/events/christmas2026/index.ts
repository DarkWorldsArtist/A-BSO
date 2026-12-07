export { CHRISTMAS_2026_ENABLED } from '@/lib/bso/events/christmas2026/constants.js';
export { CHRISTMAS_DIALOGUE } from '@/lib/bso/events/christmas2026/dialogue.js';
export {
	christmasEventTicker,
	handleChristmasTripFinish,
	runChristmasDaySmokeyGuarantee
} from '@/lib/bso/events/christmas2026/hooks.js';
export {
	handleKrampusBossFinish,
	handleKrampusButton,
	isUserInActiveChristmasLobby,
	type KrampusActivityMeta,
	launchFrozenEchoFight,
	restoreActiveKrampusLobbies
} from '@/lib/bso/events/christmas2026/krampus.js';
export { applyChristmasTripSpeedBonus } from '@/lib/bso/events/christmas2026/state.js';
export { christmas2026Openables } from '@/lib/bso/events/christmas2026/tables.js';
