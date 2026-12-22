import { updateElementSettings, type UpdateElementSettingsArgs } from '@elementor/editor-elements';
import { dispatchMcpStylesAppliedEvent } from '@elementor/editor-mcp';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { applyV3CommonStyle } from './apply-v3-common-style';
import { getV3ElementControls } from './build-v3-controls-schema';
import { normalizeV3Props } from './normalize-v3-control-value';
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

	const warnings: string[] = [];

	const { settings: normalizedPropSettings, warnings: propWarnings } = normalizeV3Props(
		propertiesToChange,
		controls
	);
	warnings.push( ...propWarnings );

	const existingSettings = container.settings?.toJSON?.();
	const { settings: commonStyleSettings, warnings: styleWarnings } = applyV3CommonStyle( style, controls, {
		elementType,
		existingSettings,
	} );
	warnings.push( ...styleWarnings );

	const overlappingKeys = Object.keys( commonStyleSettings ).filter( ( key ) => key in normalizedPropSettings );
	if ( overlappingKeys.length > 0 ) {
		warnings.push(
			`Style overrides propertiesToChange for control(s): ${ overlappingKeys.join( ', ' ) }.`
		);
	}

	const mergedSettings = {
		...normalizedPropSettings,
		...commonStyleSettings,
	};

	if ( Object.keys( mergedSettings ).length > 0 ) {
		updateElementSettings( {
			id: elementId,
			props: mergedSettings as UpdateElementSettingsArgs[ 'props' ],
			withHistory: true,
		} );
		runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
		if ( Object.keys( commonStyleSettings ).length > 0 ) {
			dispatchMcpStylesAppliedEvent( { styleValue: commonStyleSettings } );
		}
	}

	return {
		success: true,
		warnings: warnings.length ? warnings.join( ' ' ) : undefined,
	};
};
