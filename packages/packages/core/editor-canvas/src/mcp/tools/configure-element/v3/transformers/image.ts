import { normalizeTextAlignForControl } from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap, type V3WidgetTransformer } from '../types';
import { applyBorderStyleMappings, mapSlider, remainingStyleAfterClaims } from './style-utils';

const transformImageStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	if ( 'text-align' in style && 'align' in controls ) {
		claimedKeys.push( 'text-align' );
		if ( null === style[ 'text-align' ] ) {
			settings.align = '';
		} else {
			const textAlign = style[ 'text-align' ];
			settings.align = normalizeTextAlignForControl(
				'string' === typeof textAlign ? textAlign : '',
				controls.align
			);
		}
	}

	mapSlider( style, 'width', 'width', controls, settings, claimedKeys );
	mapSlider( style, 'max-width', 'space', controls, settings, claimedKeys );
	mapSlider( style, 'height', 'height', controls, settings, claimedKeys );

	if ( 'object-fit' in style && 'object-fit' in controls ) {
		claimedKeys.push( 'object-fit' );
		settings[ 'object-fit' ] = null === style[ 'object-fit' ] ? '' : style[ 'object-fit' ];
	}

	if ( 'object-position' in style && 'object-position' in controls ) {
		claimedKeys.push( 'object-position' );
		settings[ 'object-position' ] = null === style[ 'object-position' ] ? '' : style[ 'object-position' ];
	}

	mapSlider( style, 'opacity', 'opacity', controls, settings, claimedKeys, 'px' );

	applyBorderStyleMappings( style, controls, 'image_', claimedKeys, settings );

	return {
		settings,
		remainingStyle: remainingStyleAfterClaims( style, claimedKeys ),
	};
};

export const imageV3Transformer: V3WidgetTransformer = {
	widgetType: 'image',
	transformStyle: transformImageStyle,
};
