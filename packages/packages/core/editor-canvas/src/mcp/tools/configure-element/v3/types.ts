import { type V1Element } from '@elementor/editor-elements';

export type V3ControlDefinition = {
	name?: string;
	type?: string;
	label?: string;
	description?: string;
	default?: unknown;
	options?: Record< string, unknown >;
	size_units?: string[];
	range?: Record< string, { min?: number; max?: number; step?: number } >;
	fields?: Record< string, V3ControlDefinition >;
	responsive?: boolean | Record< string, unknown >;
	is_responsive?: boolean;
	multiple?: boolean;
	tab?: string;
	section?: string;
	return_value?: string;
	[ key: string ]: unknown;
};

export type V3ControlsMap = Record< string, V3ControlDefinition >;

export type V3StyleMap = Record< string, string | null >;

export type V3TransformPropsResult = {
	settings: Record< string, unknown >;
	remainingProps: Record< string, unknown >;
	warnings?: string[];
};

export type V3TransformStyleResult = {
	settings: Record< string, unknown >;
	remainingStyle: V3StyleMap;
	warnings?: string[];
};

export type V3WidgetTransformer = {
	widgetType: string;
	transformProps?: ( props: Record< string, unknown >, controls: V3ControlsMap ) => V3TransformPropsResult;
	transformStyle?: ( style: V3StyleMap, controls: V3ControlsMap ) => V3TransformStyleResult;
};

export type V3Container = V1Element & {
	type?: string;
	controls?: V3ControlsMap;
	settings?: V1Element[ 'settings' ] & {
		toJSON?: () => Record< string, unknown >;
	};
};

export type V3ElementConfigWindow = {
	elementor?: {
		config?: {
			elements?: Record< string, { controls?: V3ControlsMap } >;
		};
	};
};

export const UI_ONLY_CONTROL_TYPES = new Set( [
	'section',
	'tab',
	'tabs',
	'heading',
	'divider',
	'raw_html',
	'deprecated_notice',
	'alert',
	'notice',
	'popover_toggle',
	'button',
] );

export const RESPONSIVE_SUFFIXES = [
	'_widescreen',
	'_laptop',
	'_tablet_extra',
	'_tablet',
	'_mobile_extra',
	'_mobile',
] as const;

export const V3_LAYOUT_ELEMENT_TYPES = new Set( [ 'container', 'section', 'column' ] );
