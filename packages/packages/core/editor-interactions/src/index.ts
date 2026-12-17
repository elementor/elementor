export * from './components/empty-state';
export * from './components/interactions-tab';
export * from './utils/get-interactions-config';

export { interactionsRepository } from './interactions-repository';
export {
	createInteractionsProvider,
	type CreateInteractionsProviderOptions,
} from './utils/create-interactions-provider';

export { ELEMENTS_INTERACTIONS_PROVIDER_KEY_PREFIX } from './providers/document-elements-interactions-provider';
export { init } from './init';
export { injectIntoInteractionsHeader, type InteractionsHeaderProps } from './components/interactions-header-location';
export { registerInteractionsControl } from './interactions-controls-registry';
export type {
	CodeEffectFieldProps,
	CodeEffectOption,
	CodeEffectParam,
	CodeEffectParamControl,
	CodeEffectParamValue,
	CodeEffectProp,
	FieldProps,
	InteractionItemPropValue,
	ReplayFieldProps,
	TriggerFieldProps,
} from './types';
export { TRIGGER_OPTIONS, BASE_TRIGGERS } from './components/controls/trigger';
export { EASING_OPTIONS, BASE_EASINGS } from './components/controls/easing';
export { REPLAY_OPTIONS, BASE_REPLAY } from './components/controls/replay';
export { EFFECT_OPTIONS, BASE_EFFECTS } from './components/controls/effect';
export { REPEAT_OPTIONS, REPEAT_TOOLTIPS } from './components/controls/repeat';
export { DEFAULT_VALUES } from './components/interaction-details';

export {
	createString,
	createNumber,
	createBoolean,
	createTimingConfig,
	createConfig,
	createExcludedBreakpoints,
	createInteractionBreakpoints,
	createAnimationPreset,
	createInteractionItem,
	createDefaultInteractionItem,
	createDefaultInteractions,
	extractString,
	extractBoolean,
	extractSize,
	extractExcludedBreakpoints,
	buildDisplayLabel,
	extractCodeEffectName,
	CODE_EFFECT,
	EVENT_TRIGGER,
} from './utils/prop-value-utils';
export { getDocumentFiredEvents, getReachableFiredEvents } from './utils/interaction-events';

export { generateTempInteractionId, isTempId } from './utils/temp-id-utils';
export { regenerateInteractionIds } from './utils/regenerate-interaction-ids';
export { getCodeEffectEntityName, getCodeEffectRef } from './utils/code-effect-utils';
export {
	codeEffectsApiClient,
	type CodeEffectCreatePayload,
	type CodeEffectEntity,
	type CodeEffectUpdatePayload,
} from './api/code-effects-api';
export {
	useCodeEffects,
	useCreateCodeEffect,
	useDeleteCodeEffect,
	useUpdateCodeEffect,
} from './hooks/use-code-effects';
export { resolveDirection } from './utils/resolve-direction';
export { isCodeEffectOnlyTrigger, resolveTrigger } from './utils/resolve-trigger';
export { Field } from './components/field';
export { parseSizeValue, formatSizeValue } from './utils/size-transform-utils';
export { useElementInteractions } from './hooks/use-element-interactions';
export {
	SCROLL_INTERACTION_EVENT,
	dispatchScrollInteraction,
	syncGridOverlay,
	extractScrollOverlayParams,
	type ActiveScrollInteraction,
} from './utils/scroll-interaction-event';
