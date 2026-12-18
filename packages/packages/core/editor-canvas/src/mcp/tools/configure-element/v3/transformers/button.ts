import { applyDimensionsSideOverrides, buildTypographyPatch, normalizeTextAlignForControl } from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap, type V3WidgetTransformer } from '../types';
import { applyBorderStyleMappings, mapSimpleColor, remainingStyleAfterClaims } from './style-utils';

const transformButtonStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	mapSimpleColor( style, 'color', 'button_text_color', controls, settings, claimedKeys );

	if ( 'background-color' in style && 'background_color' in controls ) {
		claimedKeys.push( 'background-color' );
		if ( null === style[ 'background-color' ] ) {
			if ( 'background_background' in controls ) {
				settings.background_background = '';
			}
			settings.background_color = '';
		} else {
			if ( 'background_background' in controls ) {
				settings.background_background = 'classic';
			}
			settings.background_color = style[ 'background-color' ];
		}
	}

	if ( 'text_padding' in controls ) {
		const padding = applyDimensionsSideOverrides( style, 'padding', 'text_padding', controls );
		claimedKeys.push( ...padding.claimedKeys );
		if ( padding.value !== undefined ) {
			settings.text_padding = padding.value;
		}
	}

	applyBorderStyleMappings( style, controls, '', claimedKeys, settings );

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

	const typography = buildTypographyPatch( style, controls, 'typography' );
	claimedKeys.push( ...typography.claimedKeys );
	Object.assign( settings, typography.settings );

	return {
		settings,
		remainingStyle: remainingStyleAfterClaims( style, claimedKeys ),
	};
};

export const buttonV3Transformer: V3WidgetTransformer = {
	widgetType: 'button',
	transformStyle: transformButtonStyle,
};
