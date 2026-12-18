import {
	applyDimensionsSideOverrides,
	parseCssBorderShorthand,
	parseCssDimensions,
	parseCssSize,
} from './css-value-parsers';
import { V3_LAYOUT_ELEMENT_TYPES, type V3ControlsMap, type V3StyleMap } from './types';

const PRO_SKIPPED_CSS_MESSAGE = 'Skipped unmapped CSS properties (custom CSS fallback requires Elementor Pro):';

const formatCustomCssBlock = ( declarations: Record< string, string > ): string => {
	const body = Object.entries( declarations )
		.map( ( [ prop, value ] ) => `  ${ prop }: ${ value };` )
		.join( '\n' );
	return `selector {\n${ body }\n}`;
};

const resolveWrapperPrefix = ( controls: V3ControlsMap, elementType: string ): string => {
	if ( '_margin' in controls || '_padding' in controls ) {
		return '_';
	}
	if ( V3_LAYOUT_ELEMENT_TYPES.has( elementType ) ) {
		return '';
	}
	return '_';
};

const readStyleValue = ( style: V3StyleMap, key: string ): string | undefined => {
	const value = style[ key ];
	return null === value || undefined === value ? undefined : value;
};

const mergeCustomCssText = ( existing: string | undefined, block: string ): string => {
	const trimmedExisting = existing?.trim();
	if ( ! trimmedExisting ) {
		return block;
	}
	return `${ trimmedExisting }\n\n${ block }`;
};

export const applyV3CommonStyle = (
	style: V3StyleMap,
	controls: V3ControlsMap,
	options: { elementType: string; existingSettings?: Record< string, unknown > }
): { settings: Record< string, unknown >; warnings: string[] } => {
	const settings: Record< string, unknown > = {};
	const warnings: string[] = [];
	const claimedKeys = new Set< string >();

	const prefix = resolveWrapperPrefix( controls, options.elementType );

	const marginKey = `${ prefix }margin`;
	const paddingKey = `${ prefix }padding`;

	const marginPatch = applyDimensionsSideOverrides(
		style,
		'margin',
		marginKey,
		controls,
		options.existingSettings?.[ marginKey ]
	);
	if ( marginPatch.value !== undefined ) {
		settings[ marginKey ] = marginPatch.value;
	}
	marginPatch.claimedKeys.forEach( ( key ) => claimedKeys.add( key ) );

	const paddingPatch = applyDimensionsSideOverrides(
		style,
		'padding',
		paddingKey,
		controls,
		options.existingSettings?.[ paddingKey ]
	);
	if ( paddingPatch.value !== undefined ) {
		settings[ paddingKey ] = paddingPatch.value;
	}
	paddingPatch.claimedKeys.forEach( ( key ) => claimedKeys.add( key ) );

	const bgColorKey = `${ prefix }background_color`;
	const bgTypeKey = `${ prefix }background_background`;
	if ( 'background-color' in style && bgColorKey in controls ) {
		claimedKeys.add( 'background-color' );
		if ( null === style[ 'background-color' ] ) {
			if ( bgTypeKey in controls ) {
				settings[ bgTypeKey ] = '';
			}
			settings[ bgColorKey ] = '';
		} else {
			if ( bgTypeKey in controls ) {
				settings[ bgTypeKey ] = 'classic';
			}
			settings[ bgColorKey ] = style[ 'background-color' ];
		}
	}

	const borderTypeKey = `${ prefix }border_border`;
	const borderWidthKey = `${ prefix }border_width`;
	const borderColorKey = `${ prefix }border_color`;

	if (
		'border' in style &&
		( borderTypeKey in controls || borderWidthKey in controls || borderColorKey in controls )
	) {
		claimedKeys.add( 'border' );
		if ( null === style.border ) {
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
			const borderValue = readStyleValue( style, 'border' );
			const parsed = borderValue ? parseCssBorderShorthand( borderValue ) : null;
			if ( parsed ) {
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
		claimedKeys.add( 'border-style' );
		settings[ borderTypeKey ] = null === style[ 'border-style' ] ? '' : style[ 'border-style' ];
	}

	if ( 'border-width' in style && borderWidthKey in controls ) {
		const dim = applyDimensionsSideOverrides(
			style,
			'border-width',
			borderWidthKey,
			controls,
			options.existingSettings?.[ borderWidthKey ]
		);
		dim.claimedKeys.forEach( ( key ) => claimedKeys.add( key ) );
		if ( dim.value !== undefined ) {
			settings[ borderWidthKey ] = dim.value;
		}
	}

	if ( 'border-color' in style && borderColorKey in controls ) {
		claimedKeys.add( 'border-color' );
		settings[ borderColorKey ] = null === style[ 'border-color' ] ? '' : style[ 'border-color' ];
	}

	const radiusKey = `${ prefix }border_radius`;
	if ( 'border-radius' in style && radiusKey in controls ) {
		claimedKeys.add( 'border-radius' );
		if ( null === style[ 'border-radius' ] ) {
			settings[ radiusKey ] = { top: '', right: '', bottom: '', left: '', unit: 'px', isLinked: true };
		} else {
			const radiusValue = readStyleValue( style, 'border-radius' );
			const parsed = radiusValue ? parseCssDimensions( radiusValue ) : null;
			if ( parsed ) {
				settings[ radiusKey ] = parsed;
			}
		}
	}

	const zIndexKey = `${ prefix }z_index`;
	if ( 'z-index' in style && zIndexKey in controls ) {
		claimedKeys.add( 'z-index' );
		if ( null === style[ 'z-index' ] ) {
			settings[ zIndexKey ] = '';
		} else {
			const zIndexValue = readStyleValue( style, 'z-index' );
			const parsed = zIndexValue ? parseCssSize( zIndexValue, '' ) : null;
			settings[ zIndexKey ] = parsed ? parsed.size : style[ 'z-index' ];
		}
	}

	if ( 'opacity' in style && 'opacity' in controls ) {
		claimedKeys.add( 'opacity' );
		if ( null === style.opacity ) {
			settings.opacity = { size: '', unit: 'px' };
		} else {
			const opacityValue = readStyleValue( style, 'opacity' );
			const parsed = opacityValue ? parseCssSize( opacityValue, '' ) : null;
			settings.opacity = parsed ? { size: parsed.size, unit: 'px' } : { size: style.opacity, unit: 'px' };
		}
	}

	if ( 'width' in style ) {
		if ( '_element_custom_width' in controls ) {
			claimedKeys.add( 'width' );
			if ( null === style.width ) {
				settings._element_width = '';
				settings._element_custom_width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				settings._element_width = 'initial';
				settings._element_custom_width = parsed
					? { size: parsed.size, unit: parsed.unit }
					: { size: style.width, unit: 'px' };
			}
		} else if ( 'width' in controls ) {
			claimedKeys.add( 'width' );
			if ( null === style.width ) {
				settings.width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				settings.width = parsed ? { size: parsed.size, unit: parsed.unit } : { size: style.width, unit: 'px' };
			}
		}
	}

	if ( 'max-width' in style && 'boxed_width' in controls ) {
		claimedKeys.add( 'max-width' );
		if ( null === style[ 'max-width' ] ) {
			settings.boxed_width = '';
		} else {
			const maxWidthValue = readStyleValue( style, 'max-width' );
			const parsed = maxWidthValue ? parseCssSize( maxWidthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
			settings.boxed_width = parsed
				? { size: parsed.size, unit: parsed.unit }
				: { size: style[ 'max-width' ], unit: 'px' };
		}
	}

	const unmapped = Object.entries( style ).filter( ( [ key ] ) => ! claimedKeys.has( key ) );
	const unmappedNonNull = unmapped.filter( ( [ , value ] ) => null !== value );

	if ( unmappedNonNull.length > 0 ) {
		if ( 'custom_css' in controls ) {
			const declarations = Object.fromEntries(
				unmappedNonNull.map( ( [ key, value ] ) => [ key, value as string ] )
			);
			const block = formatCustomCssBlock( declarations );
			const existing = options.existingSettings?.custom_css;
			settings.custom_css = mergeCustomCssText( 'string' === typeof existing ? existing : undefined, block );
		} else {
			const skipped = unmappedNonNull.map( ( [ key ] ) => key ).join( ', ' );
			warnings.push( `${ PRO_SKIPPED_CSS_MESSAGE } ${ skipped }.` );
		}
	}

	return { settings, warnings };
};

const DEFAULT_UNIT_FOR_WIDTH = 'px';
