import { type Unit } from '@elementor/editor-controls';
import { type PropValue, sizePropTypeUtil, type SizePropValue } from '@elementor/editor-props';

import { DEFAULT_TIME_UNIT, TIME_UNITS } from '../configs/time-constants';
import {
	type AnimationPresetPropValue,
	type BooleanPropValue,
	type ConfigPropValue,
	type ElementInteractions,
	type ExcludedBreakpointsPropValue,
	type InteractionBreakpointsPropValue,
	type InteractionItemPropValue,
	type InteractionItemValue,
	type NumberPropValue,
	type SizeStringValue,
	type StringPropValue,
	type TimingConfigPropValue,
} from '../types';
import { formatSizeValue, parseSizeValue } from '../utils/size-transform-utils';
import { type PlainCustomEffect, toCustomEffectPropValue } from './custom-effect-to-prop-value';
import { getInteractionsConfig } from './get-interactions-config';
import { generateTempInteractionId } from './temp-id-utils';

export const CODE_EFFECT = 'code';
export const EVENT_TRIGGER = 'event';

export const createString = ( value: string ): StringPropValue => ( {
	$$type: 'string',
	value,
} );

export const createNumber = ( value: number ): NumberPropValue => ( {
	$$type: 'number',
	value,
} );

export const createTimingConfig = ( duration: SizeStringValue, delay: SizeStringValue ): TimingConfigPropValue => ( {
	$$type: 'timing-config',
	value: {
		duration: sizePropTypeUtil.create( parseSizeValue( duration, TIME_UNITS, undefined, DEFAULT_TIME_UNIT ) ),
		delay: sizePropTypeUtil.create( parseSizeValue( delay, TIME_UNITS, undefined, DEFAULT_TIME_UNIT ) ),
	},
} );

export const createBoolean = ( value: boolean ): BooleanPropValue => ( {
	$$type: 'boolean',
	value,
} );

export const createConfig = ( {
	replay,
	easing = 'easeIn',
	relativeTo = 'viewport',
	repeat = '',
	times = 1,
	start = 85,
	end = 15,
}: {
	replay: boolean;
	easing?: string;
	relativeTo?: string;
	repeat?: string;
	times?: number;
	start?: SizeStringValue;
	end?: SizeStringValue;
} ): ConfigPropValue =>
	( {
		$$type: 'config',
		value: {
			replay: createBoolean( replay ),
			easing: createString( easing ),
			relativeTo: createString( relativeTo ),
			repeat: createString( repeat ),
			times: createNumber( times ),
			start: createSize( start, '%' ),
			end: createSize( end, '%' ),
		},
	} ) as ConfigPropValue;

const createSize = ( value?: SizeStringValue, defaultUnit?: Unit, defaultValue?: SizeStringValue ) => {
	if ( ! value ) {
		return;
	}

	return sizePropTypeUtil.create( parseSizeValue( value, [ '%' ], defaultValue, defaultUnit ) );
};

export const extractBoolean = ( prop: BooleanPropValue | undefined, fallback = false ): boolean => {
	return prop?.value ?? fallback;
};

export const createExcludedBreakpoints = ( breakpoints: string[] ): ExcludedBreakpointsPropValue => ( {
	$$type: 'excluded-breakpoints',
	value: breakpoints.map( createString ),
} );

export const createInteractionBreakpoints = ( excluded: string[] ): InteractionBreakpointsPropValue => ( {
	$$type: 'interaction-breakpoints',
	value: {
		excluded: createExcludedBreakpoints( excluded ),
	},
} );

export const extractExcludedBreakpoints = ( breakpoints: InteractionBreakpointsPropValue | undefined ): string[] => {
	return breakpoints?.value.excluded.value.map( ( bp: StringPropValue ) => bp.value ) ?? [];
};

export const createAnimationPreset = ( {
	effect,
	type,
	direction,
	duration,
	delay,
	replay = false,
	easing = 'easeIn',
	relativeTo,
	repeat,
	times,
	start,
	end,
	customEffects,
	codeEffect,
	firesEvent,
	event,
}: {
	effect: string;
	type: string;
	direction?: string;
	duration: SizeStringValue;
	delay: SizeStringValue;
	replay: boolean;
	easing?: string;
	relativeTo?: string;
	repeat?: string;
	times?: number;
	start?: SizeStringValue;
	end?: SizeStringValue;
	customEffects?: PropValue | PlainCustomEffect;
	codeEffect?: PropValue;
	firesEvent?: string;
	event?: string;
} ): AnimationPresetPropValue => {
	const customEffectProp = toCustomEffectPropValue( customEffects );
	return {
		$$type: 'animation-preset-props',
		value: {
			effect: createString( effect ),
			...( customEffectProp !== undefined && { custom_effect: customEffectProp } ),
			...( effect === CODE_EFFECT && codeEffect !== undefined && { code_effect: codeEffect } ),
			...( effect === CODE_EFFECT && !! firesEvent && { fires_event: createString( firesEvent ) } ),
			...( !! event && { event: createString( event ) } ),
			type: createString( type ),
			direction: createString( direction ?? '' ),
			timing_config: createTimingConfig( duration, delay ),
			config: createConfig( {
				replay,
				easing,
				relativeTo,
				repeat,
				times,
				start,
				end,
			} ),
		},
	};
};

export const createInteractionItem = ( {
	trigger,
	effect,
	type,
	direction,
	duration,
	delay,
	interactionId,
	replay = false,
	easing = 'easeIn',
	relativeTo,
	repeat,
	times,
	start,
	end,
	excludedBreakpoints,
	customEffects,
	codeEffect,
}: {
	trigger?: string;
	effect?: string;
	type?: string;
	direction?: string;
	duration?: SizeStringValue;
	delay?: SizeStringValue;
	interactionId?: string;
	replay?: boolean;
	easing?: string;
	relativeTo?: string;
	repeat?: string;
	times?: number;
	start?: number;
	end?: number;
	excludedBreakpoints?: string[];
	customEffects?: PropValue | PlainCustomEffect;
	codeEffect?: PropValue;
} ): InteractionItemPropValue => ( {
	$$type: 'interaction-item',
	value: {
		...( interactionId && { interaction_id: createString( interactionId ) } ),
		trigger: createString( trigger ?? '' ),
		animation: createAnimationPreset( {
			effect: effect ?? '',
			type: type ?? '',
			direction,
			duration: duration ?? 0,
			delay: delay ?? 0,
			replay,
			easing,
			relativeTo,
			repeat,
			times,
			start,
			end,
			customEffects,
			codeEffect,
		} ),
		...( excludedBreakpoints &&
			excludedBreakpoints.length > 0 && {
				breakpoints: createInteractionBreakpoints( excludedBreakpoints ),
			} ),
	},
} );

export const createDefaultInteractionItem = (): InteractionItemPropValue => {
	const { constants } = getInteractionsConfig();
	return createInteractionItem( {
		trigger: 'load',
		effect: 'fade',
		type: 'in',
		duration: constants.defaultDuration,
		delay: constants.defaultDelay,
		replay: false,
		easing: constants.defaultEasing,
		interactionId: generateTempInteractionId(),
	} );
};

export const createDefaultInteractions = (): ElementInteractions => ( {
	version: 1,
	items: [ createDefaultInteractionItem() ],
} );

export const extractString = ( prop: StringPropValue | undefined, fallback = '' ): string => {
	return prop?.value ?? fallback;
};

export const extractSize = ( prop?: SizePropValue, defaultValue?: SizeStringValue ): SizeStringValue => {
	if ( ! prop?.value ) {
		return defaultValue as SizeStringValue;
	}

	return formatSizeValue( prop.value );
};

const TRIGGER_LABELS: Record< string, string > = {
	load: 'On page load',
	scrollIn: 'Scroll into view',
	scrollOut: 'Scroll out of view',
	scrollOn: 'While scrolling',
};

const capitalize = ( str: string ): string => {
	return str.charAt( 0 ).toUpperCase() + str.slice( 1 );
};

type CodeEffectNames = {
	value?: {
		selected?: NumberPropValue;
		options?: { value?: { value?: { name?: StringPropValue } }[] };
	};
};

export const extractCodeEffectName = ( codeEffect?: PropValue ): string | undefined => {
	const { selected, options } = ( codeEffect as CodeEffectNames )?.value ?? {};
	const optionList = options?.value ?? [];
	const option = optionList[ selected?.value ?? 0 ] ?? optionList[ 0 ];

	return option?.value?.name?.value;
};

export const buildDisplayLabel = ( item: InteractionItemValue ): string => {
	const trigger = extractString( item.trigger );
	const effect = extractString( item.animation.value.effect );
	const type = extractString( item.animation.value.type );

	const triggerLabel = TRIGGER_LABELS[ trigger ] || capitalize( trigger );
	const codeEffectName =
		CODE_EFFECT === effect ? extractCodeEffectName( item.animation.value.code_effect ) : undefined;
	const effectLabel = codeEffectName ?? capitalize( effect );
	const typeLabel = 'custom' === effect || CODE_EFFECT === effect ? '' : capitalize( type );

	return `${ triggerLabel }: ${ effectLabel } ${ typeLabel }`;
};
