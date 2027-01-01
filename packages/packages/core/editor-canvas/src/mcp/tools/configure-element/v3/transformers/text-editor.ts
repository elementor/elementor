import { buildTypographyPatch, normalizeTextAlignForControl, parseCssSize } from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap, type V3WidgetTransformer } from '../types';
import { mapSimpleColor, remainingStyleAfterClaims } from './style-utils';

const transformTextEditorStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	mapSimpleColor( style, 'color', 'text_color', controls, settings, claimedKeys );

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

	if ( 'columns' in style && 'text_columns' in controls ) {
		claimedKeys.push( 'columns' );
		settings.text_columns = null === style.columns ? '' : style.columns;
	}

	if ( 'column-gap' in style && 'column_gap' in controls ) {
		if ( null === style[ 'column-gap' ] ) {
			claimedKeys.push( 'column-gap' );
			settings.column_gap = '';
		} else {
			const columnGap = style[ 'column-gap' ];
			const parsed = 'string' === typeof columnGap ? parseCssSize( columnGap ) : null;
			if ( parsed ) {
				claimedKeys.push( 'column-gap' );
				settings.column_gap = { size: parsed.size, unit: parsed.unit };
			}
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

export const textEditorV3Transformer: V3WidgetTransformer = {
	widgetType: 'text-editor',
	transformStyle: transformTextEditorStyle,
};
