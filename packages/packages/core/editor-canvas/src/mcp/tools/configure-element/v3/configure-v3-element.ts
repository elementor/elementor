import { updateElementSettings, type UpdateElementSettingsArgs } from '@elementor/editor-elements';
import { dispatchMcpStylesAppliedEvent } from '@elementor/editor-mcp';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { applyV3CommonStyle } from './apply-v3-common-style';
import { getV3ElementControls } from './build-v3-controls-schema';
import { normalizeV3Props } from './normalize-v3-control-value';
import { getV3WidgetTransformer } from './transformers/registry';
import { RESPONSIVE_SUFFIXES, type V3Container, type V3ControlsMap, type V3StyleMap } from './types';

const VALID_RESPONSIVE_SUFFIXES = new Set< string >( RESPONSIVE_SUFFIXES );
const DESKTOP_DEPENDENT_SWITCHER_SUFFIXES = [ 'border_border', 'background_background' ] as const;

const isTypographySwitcherControl = ( key: string ): boolean =>
	'typography_typography' === key || key.endsWith( '_typography_typography' );

const isDesktopDependentSwitcherControl = ( key: string ): boolean =>
	DESKTOP_DEPENDENT_SWITCHER_SUFFIXES.some( ( suffix ) => key === suffix || key.endsWith( `_${ suffix }` ) );

const normalizeBreakpoint = ( breakpoint?: string ): string | undefined => {
	if ( ! breakpoint || 'desktop' === breakpoint ) {
		return undefined;
	}
	if ( ! VALID_RESPONSIVE_SUFFIXES.has( `_${ breakpoint }` ) ) {
		throw new Error( `Unknown breakpoint "${ breakpoint }"` );
	}
	return breakpoint;
};

const resolveExistingSettingsForBreakpoint = (
	existingSettings: Record< string, unknown > | undefined,
	breakpoint: string | undefined
): Record< string, unknown > | undefined => {
	if ( ! existingSettings || ! breakpoint ) {
		return existingSettings;
	}
	const suffix = `_${ breakpoint }`;
	const scoped: Record< string, unknown > = {};
	for ( const [ key, value ] of Object.entries( existingSettings ) ) {
		if ( key.endsWith( suffix ) ) {
			scoped[ key.slice( 0, -suffix.length ) ] = value;
		}
	}
	return scoped;
};

export const scopeStyleSettingsToBreakpoint = (
	styleSettings: Record< string, unknown >,
	controls: V3ControlsMap,
	breakpoint: string | undefined,
	existingBaseSettings?: Record< string, unknown >
): { settings: Record< string, unknown >; warnings: string[] } => {
	if ( ! breakpoint ) {
		return { settings: styleSettings, warnings: [] };
	}
	const settings: Record< string, unknown > = {};
	const warnings: string[] = [];
	for ( const [ key, value ] of Object.entries( styleSettings ) ) {
		const responsiveKey = `${ key }_${ breakpoint }`;
		if ( responsiveKey in controls ) {
			settings[ responsiveKey ] = value;
		} else if ( isTypographySwitcherControl( key ) && Boolean( value ) && key in controls ) {
			settings[ key ] = value;
		} else if ( isDesktopDependentSwitcherControl( key ) && ! existingBaseSettings?.[ key ] ) {
			warnings.push(
				`Control "${ key }" does not support breakpoint "${ breakpoint }" and was skipped. Dependent responsive styles will not apply unless "${ key }" is enabled on desktop.`
			);
		} else {
			warnings.push( `Control "${ key }" does not support breakpoint "${ breakpoint }" and was skipped.` );
		}
	}
	return { settings, warnings };
};

export const configureV3Element = ( opts: {
	container: V3Container;
	elementId: string;
	elementType: string;
	propertiesToChange: Record< string, unknown >;
	style: V3StyleMap;
	breakpoint?: string;
} ): { success: boolean; warnings?: string } => {
	const { container, elementId, elementType, propertiesToChange, style, breakpoint } = opts;

	const resolvedBreakpoint = normalizeBreakpoint( breakpoint );

	const controls = getV3ElementControls( elementType, container );
	if ( ! controls || 0 === Object.keys( controls ).length ) {
		throw new Error( `No controls found for V3 element type: ${ elementType }` );
	}

	const transformer = getV3WidgetTransformer( elementType );
	const warnings: string[] = [];

	const transformPropsResult = transformer?.transformProps?.( propertiesToChange, controls ) ?? {
		settings: {},
		remainingProps: propertiesToChange,
	};
	if ( transformPropsResult.warnings?.length ) {
		warnings.push( ...transformPropsResult.warnings );
	}

	const transformStyleResult = transformer?.transformStyle?.( style, controls ) ?? {
		settings: {},
		remainingStyle: style,
	};
	if ( transformStyleResult.warnings?.length ) {
		warnings.push( ...transformStyleResult.warnings );
	}

	const { settings: normalizedPropSettings, warnings: propWarnings } = normalizeV3Props(
		transformPropsResult.remainingProps,
		controls
	);
	warnings.push( ...propWarnings );

	const baseExistingSettings = container.settings?.toJSON?.();
	const existingSettings = resolveExistingSettingsForBreakpoint( baseExistingSettings, resolvedBreakpoint );
	const { settings: rawCommonStyleSettings, warnings: styleWarnings } = applyV3CommonStyle(
		transformStyleResult.remainingStyle,
		controls,
		{
			elementType,
			existingSettings,
		}
	);
	warnings.push( ...styleWarnings );

	const { settings: commonStyleSettings, warnings: breakpointWarnings } = scopeStyleSettingsToBreakpoint(
		rawCommonStyleSettings,
		controls,
		resolvedBreakpoint,
		baseExistingSettings
	);
	warnings.push( ...breakpointWarnings );

	const overlappingKeys = Object.keys( commonStyleSettings ).filter( ( key ) => key in normalizedPropSettings );
	if ( overlappingKeys.length > 0 ) {
		warnings.push( `Style overrides propertiesToChange for control(s): ${ overlappingKeys.join( ', ' ) }.` );
	}

	const mergedSettings = {
		...normalizedPropSettings,
		...commonStyleSettings,
		...transformPropsResult.settings,
		...transformStyleResult.settings,
	};

	const hasStyleUpdates =
		Object.keys( commonStyleSettings ).length > 0 || Object.keys( transformStyleResult.settings ).length > 0;

	if ( Object.keys( mergedSettings ).length > 0 ) {
		updateElementSettings( {
			id: elementId,
			props: mergedSettings as UpdateElementSettingsArgs[ 'props' ],
			withHistory: true,
		} );
		runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
		if ( hasStyleUpdates ) {
			dispatchMcpStylesAppliedEvent( {
				styleValue: { ...commonStyleSettings, ...transformStyleResult.settings },
			} );
		}
	}

	return {
		success: true,
		warnings: warnings.length ? warnings.join( ' ' ) : undefined,
	};
};
