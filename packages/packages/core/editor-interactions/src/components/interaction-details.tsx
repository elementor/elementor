import * as React from 'react';
import { type ComponentType, useMemo } from 'react';
import { PopoverContent } from '@elementor/editor-controls';
import { type PropValue } from '@elementor/editor-props';
import { Divider, Grid } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getInteractionsControl } from '../interactions-controls-registry';
import {
	type CodeEffectFieldProps,
	type FieldProps,
	type InteractionItemValue,
	type SizeStringValue,
	type TriggerFieldProps,
} from '../types';
import { getInteractionsConfig } from '../utils/get-interactions-config';
import {
	CODE_EFFECT,
	createAnimationPreset,
	createString,
	EVENT_TRIGGER,
	extractBoolean,
	extractSize,
	extractString,
} from '../utils/prop-value-utils';
import { resolveDirection } from '../utils/resolve-direction';
import { resolveTrigger } from '../utils/resolve-trigger';
import { syncGridOverlay } from '../utils/scroll-interaction-event';
import { parseSizeValue } from '../utils/size-transform-utils';
import { TimeFrameIndicator } from './controls/time-frame-indicator';
import { Field } from './field';

type InteractionDetailsProps = {
	elementId?: string;
	interaction: InteractionItemValue;
	onChange: ( interaction: InteractionItemValue ) => void;
	onPlayInteraction: ( interactionId: string ) => void;
};

export const DEFAULT_VALUES = {
	trigger: 'load',
	effect: 'fade',
	type: 'in',
	direction: '',
	duration: 600,
	delay: 0,
	replay: false,
	easing: 'easeIn',
	relativeTo: 'viewport',
	repeat: '',
	times: 1,
	start: 85,
	end: 15,
};

const TRIGGERS_WITHOUT_REPLAY = [ 'load', 'scrollOn', 'hover', 'click' ];

type InteractionsControlType =
	| 'trigger'
	| 'effect'
	| 'effectType'
	| 'direction'
	| 'duration'
	| 'delay'
	| 'replay'
	| 'easing'
	| 'relativeTo'
	| 'start'
	| 'end'
	| 'customEffects'
	| 'codeEffect'
	| 'repeat'
	| 'times';

type InteractionValues = {
	trigger: string;
	effect: string;
	type: string;
	direction: string;
	duration: SizeStringValue;
	delay: SizeStringValue;
	replay: boolean;
	easing: string;
	relativeTo: string;
	start: SizeStringValue;
	end: SizeStringValue;
	customEffects?: PropValue;
	codeEffect?: PropValue;
	repeat: string;
	times: number;
};

type ControlVisibilityConfig = {
	[ key: string ]: ( values: InteractionValues ) => boolean;
};

type VisibilityRule = ( values: InteractionValues ) => boolean;

const isCodeEffect: VisibilityRule = ( values ) =>
	values.effect === CODE_EFFECT &&
	!! getInteractionsConfig().codeInteractionsEnabled &&
	!! getInteractionsControl( 'codeEffect' );

const hiddenWhenEffectOwnsControls =
	( isVisible: VisibilityRule = () => true ): VisibilityRule =>
	( values ) =>
		isVisible( values ) && ! isCodeEffect( values );

const isScrollOn: VisibilityRule = ( values ) => values.trigger === 'scrollOn';

const controlVisibilityConfig: ControlVisibilityConfig = {
	replay: hiddenWhenEffectOwnsControls( ( values ) => ! TRIGGERS_WITHOUT_REPLAY.includes( values.trigger ) ),
	effect: hiddenWhenEffectOwnsControls(),
	custom: ( values ) => values.effect === 'custom',
	codeEffect: isCodeEffect,
	effectType: hiddenWhenEffectOwnsControls( ( values ) => values.effect !== 'custom' ),
	direction: hiddenWhenEffectOwnsControls( ( values ) => values.effect !== 'custom' ),
	easing: hiddenWhenEffectOwnsControls(),
	relativeTo: isScrollOn,
	start: isScrollOn,
	end: isScrollOn,
	repeat: hiddenWhenEffectOwnsControls( ( values ) => ! isScrollOn( values ) ),
	times: hiddenWhenEffectOwnsControls( ( values ) => ! isScrollOn( values ) && values.repeat === 'times' ),
	duration: hiddenWhenEffectOwnsControls( ( values ) => ! isScrollOn( values ) ),
	delay: hiddenWhenEffectOwnsControls( ( values ) => ! isScrollOn( values ) ),
};

function normalizeTimesValue( value: unknown, fallback: number ): number {
	const numericValue = Number( value );
	if ( ! Number.isFinite( numericValue ) ) {
		return fallback;
	}
	return Math.max( 1, Math.floor( numericValue ) );
}

function useControlComponent( controlName: InteractionsControlType, isVisible: boolean = true ) {
	return useMemo( () => {
		if ( ! isVisible ) {
			return null;
		}
		return getInteractionsControl( controlName )?.component ?? null;
	}, [ controlName, isVisible ] );
}

export const InteractionDetails = ( {
	elementId,
	interaction,
	onChange,
	onPlayInteraction,
}: InteractionDetailsProps ) => {
	const trigger = extractString( interaction.trigger, DEFAULT_VALUES.trigger );
	const effect = extractString( interaction.animation.value.effect, DEFAULT_VALUES.effect );
	const customEffects = interaction.animation.value.custom_effect;
	const codeEffect = interaction.animation.value.code_effect;
	const firesEvent = extractString( interaction.animation.value.fires_event );
	const listenedEvent = extractString( interaction.animation.value.event );
	const type = extractString( interaction.animation.value.type, DEFAULT_VALUES.type );
	const direction = extractString( interaction.animation.value.direction, DEFAULT_VALUES.direction );
	const duration = extractSize( interaction.animation.value.timing_config.value.duration );
	const delay = extractSize( interaction.animation.value.timing_config.value.delay );
	const replay = extractBoolean( interaction.animation.value.config?.value.replay, DEFAULT_VALUES.replay );
	const easing = extractString( interaction.animation.value.config?.value.easing, DEFAULT_VALUES.easing );
	const relativeTo = extractString( interaction.animation.value.config?.value.relativeTo, DEFAULT_VALUES.relativeTo );
	const configValue = interaction.animation.value.config?.value;
	const repeat = extractString( configValue?.repeat, DEFAULT_VALUES.repeat );
	const times = normalizeTimesValue( configValue?.times?.value, DEFAULT_VALUES.times );

	const start = extractSize( interaction.animation.value.config?.value.start, DEFAULT_VALUES.start );
	const end = extractSize( interaction.animation.value.config?.value.end, DEFAULT_VALUES.end );

	const interactionValues = {
		trigger,
		effect,
		type,
		direction,
		duration,
		delay,
		easing,
		replay,
		relativeTo,
		repeat,
		times,
		start,
		end,
		customEffects,
		codeEffect,
	};

	const TriggerControl = useControlComponent( 'trigger', true ) as ComponentType< TriggerFieldProps > | null;
	const EffectControl = useControlComponent( 'effect', controlVisibilityConfig.effect( interactionValues ) );
	const ReplayControl = useControlComponent( 'replay', controlVisibilityConfig.replay( interactionValues ) );
	const RelativeToControl = useControlComponent(
		'relativeTo',
		controlVisibilityConfig.relativeTo( interactionValues )
	);
	const StartControl = useControlComponent( 'start', controlVisibilityConfig.start( interactionValues ) );
	const EndControl = useControlComponent( 'end', controlVisibilityConfig.end( interactionValues ) );
	const CustomEffectControl = useControlComponent(
		'customEffects',
		controlVisibilityConfig.custom( interactionValues )
	) as ComponentType< FieldProps< PropValue > >;

	const CodeEffectControl = useControlComponent(
		'codeEffect',
		controlVisibilityConfig.codeEffect( interactionValues )
	) as ComponentType< CodeEffectFieldProps > | null;

	const EffectTypeControl = useControlComponent(
		'effectType',
		controlVisibilityConfig.effectType( interactionValues )
	);
	const DirectionControl = useControlComponent( 'direction', controlVisibilityConfig.direction( interactionValues ) );
	const RepeatControl = useControlComponent(
		'repeat',
		controlVisibilityConfig.repeat( interactionValues )
	) as ComponentType< FieldProps< string > >;
	const TimesControl = useControlComponent(
		'times',
		controlVisibilityConfig.times( interactionValues )
	) as ComponentType< FieldProps< number > >;
	const EasingControl = useControlComponent( 'easing', controlVisibilityConfig.easing( interactionValues ) );

	const updateInteraction = (
		updates: Partial< {
			trigger: string;
			effect: string;
			type: string;
			direction: string;
			duration: SizeStringValue;
			delay: SizeStringValue;
			replay: boolean;
			easing?: string;
			relativeTo: string;
			repeat: string;
			times?: number;
			start: SizeStringValue;
			end: SizeStringValue;
			customEffects?: PropValue;
			codeEffect?: PropValue;
			event?: string;
		} >
	): void => {
		const resolvedDirectionValue = resolveDirection(
			'direction' in updates,
			updates.effect,
			updates.direction,
			direction,
			effect
		);

		const resolvedEffect = updates.effect ?? effect;
		const resolvedTrigger = resolveTrigger( updates.trigger ?? trigger, resolvedEffect, DEFAULT_VALUES.trigger );

		const updatedInteraction = {
			...interaction,
			interaction_id: interaction.interaction_id,
			trigger: createString( resolvedTrigger ),
			animation: createAnimationPreset( {
				effect: resolvedEffect,
				type: updates.type ?? type,
				direction: resolvedDirectionValue,
				duration: updates.duration ?? duration,
				delay: updates.delay ?? delay,
				replay: updates.replay ?? replay,
				easing: updates.easing ?? easing,
				relativeTo: updates.relativeTo ?? relativeTo,
				repeat: updates.repeat ?? repeat,
				times: updates.times ?? times,
				start: updates.start ?? start,
				end: updates.end ?? end,
				customEffects: updates.customEffects ?? customEffects,
				codeEffect: updates.codeEffect ?? codeEffect,
				firesEvent,
				event: resolvedTrigger === EVENT_TRIGGER ? updates.event ?? listenedEvent : undefined,
			} ),
		};

		onChange( updatedInteraction );

		syncGridOverlay(
			resolvedTrigger,
			updates.start ?? start,
			updates.end ?? end,
			updates.relativeTo ?? relativeTo
		);

		const interactionId = extractString( updatedInteraction.interaction_id );

		setTimeout( () => {
			onPlayInteraction( interactionId );
		}, 0 );
	};

	return (
		<PopoverContent p={ 1.5 }>
			<Grid container spacing={ 1.5 }>
				{ TriggerControl && (
					<Field label={ __( 'Trigger', 'elementor' ) }>
						<TriggerControl
							value={ trigger }
							onChange={ ( v ) => updateInteraction( { trigger: v } ) }
							effect={ effect }
						/>
					</Field>
				) }

				{ ReplayControl && (
					<Field label={ __( 'Replay', 'elementor' ) }>
						<ReplayControl
							value={ replay }
							onChange={ ( v ) => updateInteraction( { replay: v } ) }
							disabled={ true }
						/>
					</Field>
				) }
			</Grid>

			<Divider />

			<Grid container spacing={ 1.5 }>
				{ EffectControl && (
					<Field label={ __( 'Effect', 'elementor' ) }>
						<EffectControl value={ effect } onChange={ ( v ) => updateInteraction( { effect: v } ) } />
					</Field>
				) }

				{ CustomEffectControl && (
					<Field label={ __( 'Custom Effect', 'elementor' ) }>
						<CustomEffectControl
							value={ customEffects }
							onChange={ ( v: PropValue ) => updateInteraction( { customEffects: v } ) }
						/>
					</Field>
				) }

				{ CodeEffectControl && (
					<CodeEffectControl
						value={ codeEffect as PropValue }
						onChange={ ( v: PropValue ) => updateInteraction( { codeEffect: v } ) }
						onEventChange={ ( v: string ) => updateInteraction( { event: v } ) }
						interaction={ interaction }
						elementId={ elementId }
					/>
				) }

				{ EffectTypeControl && (
					<Field label={ __( 'Type', 'elementor' ) }>
						<EffectTypeControl value={ type } onChange={ ( v ) => updateInteraction( { type: v } ) } />
					</Field>
				) }

				{ DirectionControl && (
					<Field label={ __( 'Direction', 'elementor' ) }>
						<DirectionControl
							value={ direction }
							onChange={ ( v ) => updateInteraction( { direction: v } ) }
							interactionType={ type }
						/>
					</Field>
				) }

				{ RepeatControl && (
					<Field label={ __( 'Repeat', 'elementor' ) }>
						<RepeatControl value={ repeat } onChange={ ( v ) => updateInteraction( { repeat: v } ) } />
					</Field>
				) }

				{ TimesControl && (
					<Field label={ __( 'Times', 'elementor' ) }>
						<TimesControl
							value={ times }
							onChange={ ( v ) =>
								updateInteraction( {
									times: normalizeTimesValue( v, DEFAULT_VALUES.times ),
								} )
							}
						/>
					</Field>
				) }

				{ controlVisibilityConfig.duration( interactionValues ) && (
					<Field label={ __( 'Duration', 'elementor' ) }>
						<TimeFrameIndicator
							value={ String( duration ) }
							onChange={ ( v ) => updateInteraction( { duration: v as SizeStringValue } ) }
							defaultValue={ DEFAULT_VALUES.duration as SizeStringValue }
						/>
					</Field>
				) }

				{ controlVisibilityConfig.delay( interactionValues ) && (
					<Field label={ __( 'Delay', 'elementor' ) }>
						<TimeFrameIndicator
							value={ String( delay ) }
							onChange={ ( v ) => updateInteraction( { delay: v as SizeStringValue } ) }
							defaultValue={ DEFAULT_VALUES.delay as SizeStringValue }
						/>
					</Field>
				) }
			</Grid>

			{ controlVisibilityConfig.relativeTo( interactionValues ) && RelativeToControl && (
				<>
					<Divider />
					<Grid container spacing={ 1.5 }>
						{ StartControl && (
							<Field label={ __( 'Start', 'elementor' ) }>
								<StartControl
									value={ parseSizeValue( start, [ '%' ] ).size?.toString() ?? '' }
									onChange={ ( v: string ) => updateInteraction( { start: v as SizeStringValue } ) }
								/>
							</Field>
						) }
						{ EndControl && (
							<Field label={ __( 'End', 'elementor' ) }>
								<EndControl
									value={ parseSizeValue( end, [ '%' ] ).size?.toString() ?? '' }
									onChange={ ( v: string ) => updateInteraction( { end: v as SizeStringValue } ) }
								/>
							</Field>
						) }
						<Field label={ __( 'Relative To', 'elementor' ) }>
							<RelativeToControl
								value={ relativeTo }
								onChange={ ( v ) => updateInteraction( { relativeTo: v } ) }
							/>
						</Field>
					</Grid>
					<Divider />
				</>
			) }

			{ EasingControl && (
				<Grid container spacing={ 1.5 }>
					<Field label={ __( 'Easing', 'elementor' ) }>
						<EasingControl
							value={ easing }
							onChange={ ( v ) => {
								updateInteraction( { easing: v } );
							} }
						/>
					</Field>
				</Grid>
			) }
		</PopoverContent>
	);
};
