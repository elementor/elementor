import { updateElementSettings, type UpdateElementSettingsArgs } from '@elementor/editor-elements';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { applyV3CommonStyle } from './apply-v3-common-style';
import { getV3ElementControls } from './build-v3-controls-schema';
import { normalizeV3Props } from './normalize-v3-control-value';
import { getV3WidgetTransformer } from './transformers/registry';
import { type V3Container, type V3StyleMap } from './types';

export const configureV3Element = ( opts: {
	container: V3Container;
	elementId: string;
	elementType: string;
	propertiesToChange: Record< string, unknown >;
	style: V3StyleMap;
} ): { success: boolean; warnings?: string } => {
	const { container, elementId, elementType, propertiesToChange, style } = opts;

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

	const existingSettings = container.settings?.toJSON?.();
	const { settings: commonStyleSettings, warnings: styleWarnings } = applyV3CommonStyle(
		transformStyleResult.remainingStyle,
		controls,
		{ elementType, existingSettings }
	);
	warnings.push( ...styleWarnings );

	const mergedSettings = {
		...normalizedPropSettings,
		...commonStyleSettings,
		...transformPropsResult.settings,
		...transformStyleResult.settings,
	};

	if ( Object.keys( mergedSettings ).length > 0 ) {
		updateElementSettings( {
			id: elementId,
			props: mergedSettings as UpdateElementSettingsArgs[ 'props' ],
			withHistory: false,
		} );
		runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
	}

	return {
		success: true,
		warnings: warnings.length ? warnings.join( ' ' ) : undefined,
	};
};
