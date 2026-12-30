import { type RefObject } from 'react';
import { type Unit } from '@elementor/editor-controls';
import type {
	AnimationPresetPropValue,
	BooleanPropValue,
	ConfigPropValue,
	ElementInteractions,
	ExcludedBreakpointsPropValue,
	InteractionBreakpointsPropValue,
	InteractionItemPropValue,
	NumberPropValue,
	StringPropValue,
	TimingConfigPropValue,
} from '@elementor/editor-elements';
import { type PropValue, type SizePropValue, type TransformablePropValue } from '@elementor/editor-props';

export type {
	BooleanPropValue,
	ConfigPropValue,
	StringPropValue,
	NumberPropValue,
	TimingConfigPropValue,
	AnimationPresetPropValue,
	InteractionItemPropValue,
	ElementInteractions,
	ExcludedBreakpointsPropValue,
	InteractionBreakpointsPropValue,
};

export type InteractionConstants = {
	defaultDuration: number;
	defaultDelay: number;
	slideDistance: number;
	scaleStart: number;
	defaultEasing: string;
	relativeTo: string;
	start: number;
	end: number;
	codeEffectOnlyTriggers?: string[];
};

export type InteractionsConfig = {
	constants: InteractionConstants;
	codeInteractionsEnabled?: boolean;
	eventTriggerSupported?: boolean;
};

export type FieldProps< T = string > = {
	value: T;
	onChange: ( value: T ) => void;
	label?: string;
	disabled?: boolean;
	anchorRef?: RefObject< HTMLElement | null >;
};

export type ReplayFieldProps = FieldProps< boolean >;
export type RepeatFieldProps = FieldProps< string >;
export type TimesFieldProps = FieldProps< number >;
export type TriggerFieldProps = FieldProps< string > & {
	effect: string;
};
export type CodeEffectFieldProps = FieldProps< PropValue > & {
	interaction: InteractionItemValue;
	elementId?: string;
	onEventChange?: ( value: string ) => void;
};
export type DirectionFieldProps = FieldProps< string > & {
	interactionType: string;
};

export type ElementInteractionData = {
	elementId: string;
	dataId: string; // The data-id attribute for DOM selection
	interactions: ElementInteractions;
};

export type InteractionsCollection = ElementInteractionData[];

export type InteractionsProvider = {
	getKey: () => string;
	priority: number;
	subscribe: ( callback: () => void ) => () => void;
	actions: {
		all: () => ElementInteractionData[];
	};
};

export type InteractionItemValue = InteractionItemPropValue[ 'value' ];

export type SizeStringValue = `${ number }${ Unit }` | number;

export type CodeEffectParamControl = 'size' | 'text' | 'select' | 'color' | 'switch' | 'number';

export type CodeEffectParamValue = TransformablePropValue<
	'size' | 'string' | 'color' | 'boolean' | 'number',
	string | boolean | number | SizePropValue[ 'value' ]
>;

type CodeEffectNumberProp = TransformablePropValue< 'number', number >;

type CodeEffectStringProp< T extends string = string > = TransformablePropValue< 'string', T >;

export type CodeEffectParam = {
	$$type: 'code-effect-param';
	value: {
		key: CodeEffectStringProp;
		label: CodeEffectStringProp;
		control: CodeEffectStringProp< CodeEffectParamControl >;
		value?: CodeEffectParamValue;
		default?: CodeEffectParamValue;
		min?: CodeEffectNumberProp;
		max?: CodeEffectNumberProp;
		step?: CodeEffectNumberProp;
		units?: TransformablePropValue< 'string-array', CodeEffectStringProp[] >;
		options?: TransformablePropValue< 'string-array', CodeEffectStringProp[] >;
	};
};

export type CodeEffectOption = {
	$$type: 'code-effect-option';
	value: {
		name: CodeEffectStringProp;
		code: TransformablePropValue< 'code', string > | TransformablePropValue< 'code-ref', string >;
		fx_version?: CodeEffectNumberProp;
		params?: TransformablePropValue< 'code-effect-params', CodeEffectParam[] >;
	};
};

export type CodeEffectProp = {
	$$type: 'code-effect';
	value: {
		selected?: CodeEffectNumberProp;
		options: TransformablePropValue< 'code-effect-options', CodeEffectOption[] >;
	};
};
