import { buildTypographyPatch, normalizeTextAlignForControl } from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap, type V3WidgetTransformer } from '../types';
import { mapSimpleColor, remainingStyleAfterClaims } from './style-utils';

const transformHeadingStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	mapSimpleColor( style, 'color', 'title_color', controls, settings, claimedKeys );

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

	if ( 'mix-blend-mode' in style && 'blend_mode' in controls ) {
		claimedKeys.push( 'mix-blend-mode' );
		settings.blend_mode = null === style[ 'mix-blend-mode' ] ? '' : style[ 'mix-blend-mode' ];
	}

	const typography = buildTypographyPatch( style, controls, 'typography' );
	claimedKeys.push( ...typography.claimedKeys );
	Object.assign( settings, typography.settings );

	return {
		settings,
		remainingStyle: remainingStyleAfterClaims( style, claimedKeys ),
	};
};

export const headingV3Transformer: V3WidgetTransformer = {
	widgetType: 'heading',
	transformStyle: transformHeadingStyle,
};
