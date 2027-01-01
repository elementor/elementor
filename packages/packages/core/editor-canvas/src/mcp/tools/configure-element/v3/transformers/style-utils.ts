import {
	applyDimensionsSideOverrides,
	parseCssBorderShorthand,
	parseCssDimensions,
	parseCssSize,
} from '../css-value-parsers';
import { type V3ControlsMap, type V3StyleMap } from '../types';

export const remainingStyleAfterClaims = ( style: V3StyleMap, claimedKeys: string[] ): V3StyleMap => {
	const claimed = new Set( claimedKeys );
	return Object.fromEntries( Object.entries( style ).filter( ( [ key ] ) => ! claimed.has( key ) ) );
};

export const applyBackgroundStyleMappings = (
	style: V3StyleMap,
	controls: V3ControlsMap,
	prefix: string,
	claimedKeys: string[],
	settings: Record< string, unknown >
): void => {
	const bgColorKey = `${ prefix }background_color`;
	const bgTypeKey = `${ prefix }background_background`;
	if ( ! ( 'background-color' in style && bgColorKey in controls ) ) {
		return;
	}
	claimedKeys.push( 'background-color' );
	if ( null === style[ 'background-color' ] ) {
		if ( bgTypeKey in controls ) {
			settings[ bgTypeKey ] = '';
		}
		settings[ bgColorKey ] = '';
		return;
	}
	if ( bgTypeKey in controls ) {
		settings[ bgTypeKey ] = 'classic';
	}
	settings[ bgColorKey ] = style[ 'background-color' ];
};

export const applyBorderStyleMappings = (
	style: V3StyleMap,
	controls: V3ControlsMap,
	prefix: string,
	claimedKeys: string[],
	settings: Record< string, unknown >,
	existingSettings?: Record< string, unknown >
): void => {
	const borderTypeKey = `${ prefix }border_border`;
	const borderWidthKey = `${ prefix }border_width`;
	const borderColorKey = `${ prefix }border_color`;

	if (
		'border' in style &&
		( borderTypeKey in controls || borderWidthKey in controls || borderColorKey in controls )
	) {
		if ( null === style.border ) {
			claimedKeys.push( 'border' );
			if ( borderTypeKey in controls ) {
				settings[ borderTypeKey ] = '';
			}
			if ( borderWidthKey in controls ) {
				settings[ borderWidthKey ] = { top: '', right: '', bottom: '', left: '', unit: 'px', isLinked: true };
			}
			if ( borderColorKey in controls ) {
				settings[ borderColorKey ] = '';
			}
		} else {
			const borderValue = style.border;
			const parsed = 'string' === typeof borderValue ? parseCssBorderShorthand( borderValue ) : null;
			if ( parsed ) {
				claimedKeys.push( 'border' );
				if ( parsed.style && borderTypeKey in controls ) {
					settings[ borderTypeKey ] = parsed.style;
				}
				if ( parsed.width && borderWidthKey in controls ) {
					const dim = applyDimensionsSideOverrides(
						{ 'border-width': parsed.width },
						'border-width',
						borderWidthKey,
						controls
					);
					if ( dim.value !== undefined ) {
						settings[ borderWidthKey ] = dim.value;
					}
				}
				if ( parsed.color && borderColorKey in controls ) {
					settings[ borderColorKey ] = parsed.color;
				}
			}
		}
	}

	if ( 'border-style' in style && borderTypeKey in controls ) {
		claimedKeys.push( 'border-style' );
		settings[ borderTypeKey ] = null === style[ 'border-style' ] ? '' : style[ 'border-style' ];
	}

	if ( 'border-width' in style && borderWidthKey in controls ) {
		const dim = applyDimensionsSideOverrides(
			style,
			'border-width',
			borderWidthKey,
			controls,
			existingSettings?.[ borderWidthKey ]
		);
		claimedKeys.push( ...dim.claimedKeys );
		if ( dim.value !== undefined ) {
			settings[ borderWidthKey ] = dim.value;
		}
	}

	if ( 'border-color' in style && borderColorKey in controls ) {
		claimedKeys.push( 'border-color' );
		settings[ borderColorKey ] = null === style[ 'border-color' ] ? '' : style[ 'border-color' ];
	}

	const radiusKey = `${ prefix }border_radius`;
	if ( 'border-radius' in style && radiusKey in controls ) {
		if ( null === style[ 'border-radius' ] ) {
			claimedKeys.push( 'border-radius' );
			settings[ radiusKey ] = { top: '', right: '', bottom: '', left: '', unit: 'px', isLinked: true };
		} else {
			const radiusValue = style[ 'border-radius' ];
			const parsed = 'string' === typeof radiusValue ? parseCssDimensions( radiusValue ) : null;
			if ( parsed ) {
				claimedKeys.push( 'border-radius' );
				settings[ radiusKey ] = parsed;
			}
		}
	}
};

export const mapSimpleColor = (
	style: V3StyleMap,
	cssKey: string,
	controlKey: string,
	controls: V3ControlsMap,
	settings: Record< string, unknown >,
	claimedKeys: string[]
): void => {
	if ( ! ( cssKey in style ) || ! ( controlKey in controls ) ) {
		return;
	}
	claimedKeys.push( cssKey );
	settings[ controlKey ] = null === style[ cssKey ] ? '' : style[ cssKey ];
};

export const mapSlider = (
	style: V3StyleMap,
	cssKey: string,
	controlKey: string,
	controls: V3ControlsMap,
	settings: Record< string, unknown >,
	claimedKeys: string[],
	unit = 'px'
): void => {
	if ( ! ( cssKey in style ) || ! ( controlKey in controls ) ) {
		return;
	}
	if ( null === style[ cssKey ] ) {
		claimedKeys.push( cssKey );
		settings[ controlKey ] = '';
		return;
	}
	const raw = style[ cssKey ];
	const parsed = 'string' === typeof raw ? parseCssSize( raw, unit ) : null;
	if ( parsed ) {
		claimedKeys.push( cssKey );
		settings[ controlKey ] = { size: parsed.size, unit: parsed.unit || unit };
	}
};
