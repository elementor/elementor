import { parseCssGaps, parseCssSize } from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap, type V3WidgetTransformer } from '../types';
import { mapSlider, remainingStyleAfterClaims } from './style-utils';

const FLEX_CSS_MAP: Record< string, string > = {
	'flex-direction': 'flex_direction',
	'justify-content': 'flex_justify_content',
	'align-items': 'flex_align_items',
	'align-content': 'flex_align_content',
	'flex-wrap': 'flex_wrap',
};

const transformContainerStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	for ( const [ cssKey, controlKey ] of Object.entries( FLEX_CSS_MAP ) ) {
		if ( ! ( cssKey in style ) || ! ( controlKey in controls ) ) {
			continue;
		}
		claimedKeys.push( cssKey );
		settings[ controlKey ] = null === style[ cssKey ] ? '' : style[ cssKey ];
	}

	if ( 'gap' in style && 'flex_gap' in controls ) {
		claimedKeys.push( 'gap' );
		if ( null === style.gap ) {
			settings.flex_gap = { row: '', column: '', unit: 'px', isLinked: true };
		} else {
			const parsed = parseCssGaps( style.gap );
			settings.flex_gap = parsed ?? { row: style.gap, column: style.gap, unit: 'px', isLinked: true };
		}
	}

	mapSlider( style, 'min-height', 'min_height', controls, settings, claimedKeys );

	if ( 'overflow' in style && 'overflow' in controls ) {
		claimedKeys.push( 'overflow' );
		settings.overflow = null === style.overflow ? '' : style.overflow;
	}

	if ( 'width' in style && 'width' in controls ) {
		claimedKeys.push( 'width' );
		if ( null === style.width ) {
			if ( 'content_width' in controls ) {
				settings.content_width = '';
			}
			settings.width = '';
		} else {
			if ( 'content_width' in controls ) {
				settings.content_width = 'full';
			}
			const parsed = parseCssSize( style.width );
			settings.width = parsed ? { size: parsed.size, unit: parsed.unit } : { size: style.width, unit: 'px' };
		}
	}

	mapSlider( style, 'max-width', 'boxed_width', controls, settings, claimedKeys );

	return {
		settings,
		remainingStyle: remainingStyleAfterClaims( style, claimedKeys ),
	};
};

export const containerV3Transformer: V3WidgetTransformer = {
	widgetType: 'container',
	transformStyle: transformContainerStyle,
};
