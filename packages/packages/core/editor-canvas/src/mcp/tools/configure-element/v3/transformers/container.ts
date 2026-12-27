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

const normalizeFlexKeywordForControl = ( value: string, options?: Record< string, unknown > ): string | null => {
	if ( ! options || 'object' !== typeof options || 0 === Object.keys( options ).length ) {
		return value;
	}
	if ( Object.prototype.hasOwnProperty.call( options, value ) ) {
		return value;
	}
	if ( 'start' === value && Object.prototype.hasOwnProperty.call( options, 'flex-start' ) ) {
		return 'flex-start';
	}
	if ( 'end' === value && Object.prototype.hasOwnProperty.call( options, 'flex-end' ) ) {
		return 'flex-end';
	}
	return null;
};

const transformContainerStyle = ( style: V3StyleMap, controls: V3ControlsMap ) => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];

	for ( const [ cssKey, controlKey ] of Object.entries( FLEX_CSS_MAP ) ) {
		if ( ! ( cssKey in style ) || ! ( controlKey in controls ) ) {
			continue;
		}
		const raw = style[ cssKey ];
		if ( null === raw ) {
			claimedKeys.push( cssKey );
			settings[ controlKey ] = '';
			continue;
		}
		const normalized = normalizeFlexKeywordForControl( raw, controls[ controlKey ]?.options );
		if ( null !== normalized ) {
			claimedKeys.push( cssKey );
			settings[ controlKey ] = normalized;
		}
	}

	if ( 'gap' in style && 'flex_gap' in controls ) {
		if ( null === style.gap ) {
			claimedKeys.push( 'gap' );
			settings.flex_gap = { row: '', column: '', unit: 'px', isLinked: true };
		} else {
			const parsed = parseCssGaps( style.gap );
			if ( parsed ) {
				claimedKeys.push( 'gap' );
				settings.flex_gap = parsed;
			}
		}
	}

	mapSlider( style, 'min-height', 'min_height', controls, settings, claimedKeys );

	if ( 'overflow' in style && 'overflow' in controls ) {
		claimedKeys.push( 'overflow' );
		settings.overflow = null === style.overflow ? '' : style.overflow;
	}

	mapSlider( style, 'max-width', 'boxed_width', controls, settings, claimedKeys );
	const hasBoxedWidth = 'boxed_width' in settings && '' !== settings.boxed_width;
	if ( hasBoxedWidth && 'content_width' in controls ) {
		settings.content_width = 'boxed';
	}

	if ( 'width' in style && 'width' in controls ) {
		if ( null === style.width ) {
			claimedKeys.push( 'width' );
			if ( ! hasBoxedWidth && 'content_width' in controls ) {
				settings.content_width = '';
			}
			settings.width = '';
		} else {
			const parsed = parseCssSize( style.width );
			if ( parsed ) {
				claimedKeys.push( 'width' );
				if ( ! hasBoxedWidth && 'content_width' in controls ) {
					settings.content_width = 'full';
				}
				settings.width = { size: parsed.size, unit: parsed.unit };
			}
		}
	}

	return {
		settings,
		remainingStyle: remainingStyleAfterClaims( style, claimedKeys ),
	};
};

export const containerV3Transformer: V3WidgetTransformer = {
	widgetType: 'container',
	transformStyle: transformContainerStyle,
};
