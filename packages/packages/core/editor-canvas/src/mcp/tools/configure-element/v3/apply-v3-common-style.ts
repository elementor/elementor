import {
	applyDimensionsSideOverrides,
	parseCssBorderShorthand,
	parseCssDimensions,
	parseCssSize,
} from './css-value-parsers';
import { V3_LAYOUT_ELEMENT_TYPES, type V3ControlsMap, type V3StyleMap } from './types';

const DEFAULT_UNIT_FOR_WIDTH = 'px';
const PRO_SKIPPED_CSS_MESSAGE = 'Skipped unmapped CSS properties (custom CSS fallback requires Elementor Pro):';
const SAFE_CSS_PROPERTY_PATTERN = /^-?[a-zA-Z_][a-zA-Z0-9_-]*$/;
const UNSAFE_CSS_VALUE_PATTERN = /[{}@;\r\n]/;
const SELECTOR_BLOCK_PATTERN = /selector\s*\{([^}]*)\}/;

type StyleContext = {
	style: V3StyleMap;
	controls: V3ControlsMap;
	prefix: string;
	existingSettings?: Record< string, unknown >;
	settings: Record< string, unknown >;
	claimedKeys: Set< string >;
	warnings: string[];
};

const isSafeCssDeclaration = ( prop: string, value: string ): boolean => {
	return SAFE_CSS_PROPERTY_PATTERN.test( prop.trim() ) && ! UNSAFE_CSS_VALUE_PATTERN.test( value );
};

const parseSelectorDeclarations = ( blockBody: string ): Record< string, string > => {
	const result: Record< string, string > = {};
	for ( const entry of blockBody.split( ';' ) ) {
		const colonIndex = entry.indexOf( ':' );
		if ( colonIndex <= 0 ) {
			continue;
		}
		const prop = entry.slice( 0, colonIndex ).trim();
		const value = entry.slice( colonIndex + 1 ).trim();
		if ( prop && value ) {
			result[ prop ] = value;
		}
	}
	return result;
};

const formatCustomCssBlock = ( declarations: Record< string, string > ): string => {
	const body = Object.entries( declarations )
		.map( ( [ prop, value ] ) => `  ${ prop }: ${ value };` )
		.join( '\n' );
	return `selector {\n${ body }\n}`;
};

const mergeCustomCssText = ( existing: string | undefined, declarations: Record< string, string > ): string => {
	const trimmedExisting = existing?.trim();
	if ( ! trimmedExisting ) {
		return formatCustomCssBlock( declarations );
	}

	const match = SELECTOR_BLOCK_PATTERN.exec( trimmedExisting );
	if ( ! match ) {
		return `${ trimmedExisting }\n\n${ formatCustomCssBlock( declarations ) }`;
	}

	const mergedDeclarations = {
		...parseSelectorDeclarations( match[ 1 ] ),
		...declarations,
	};
	const replacement = formatCustomCssBlock( mergedDeclarations );

	return trimmedExisting.replace( SELECTOR_BLOCK_PATTERN, replacement );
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

const applySpacingStyles = ( ctx: StyleContext ): void => {
	for ( const prop of [ 'margin', 'padding' ] as const ) {
		const key = `${ ctx.prefix }${ prop }`;
		const patch = applyDimensionsSideOverrides( ctx.style, prop, key, ctx.controls, ctx.existingSettings?.[ key ] );
		if ( patch.value !== undefined ) {
			ctx.settings[ key ] = patch.value;
		}
		patch.claimedKeys.forEach( ( claimed ) => ctx.claimedKeys.add( claimed ) );
	}
};

const applyBackgroundStyles = ( ctx: StyleContext ): void => {
	const bgColorKey = `${ ctx.prefix }background_color`;
	const bgTypeKey = `${ ctx.prefix }background_background`;
	if ( ! ( 'background-color' in ctx.style && bgColorKey in ctx.controls ) ) {
		return;
	}
	ctx.claimedKeys.add( 'background-color' );
	if ( null === ctx.style[ 'background-color' ] ) {
		if ( bgTypeKey in ctx.controls ) {
			ctx.settings[ bgTypeKey ] = '';
		}
		ctx.settings[ bgColorKey ] = '';
		return;
	}
	if ( bgTypeKey in ctx.controls ) {
		ctx.settings[ bgTypeKey ] = 'classic';
	}
	ctx.settings[ bgColorKey ] = ctx.style[ 'background-color' ];
};

const applyBorderStyles = ( ctx: StyleContext ): void => {
	const borderTypeKey = `${ ctx.prefix }border_border`;
	const borderWidthKey = `${ ctx.prefix }border_width`;
	const borderColorKey = `${ ctx.prefix }border_color`;

	if (
		'border' in ctx.style &&
		( borderTypeKey in ctx.controls || borderWidthKey in ctx.controls || borderColorKey in ctx.controls )
	) {
		ctx.claimedKeys.add( 'border' );
		if ( null === ctx.style.border ) {
			if ( borderTypeKey in ctx.controls ) {
				ctx.settings[ borderTypeKey ] = '';
			}
			if ( borderWidthKey in ctx.controls ) {
				ctx.settings[ borderWidthKey ] = {
					top: '',
					right: '',
					bottom: '',
					left: '',
					unit: 'px',
					isLinked: true,
				};
			}
			if ( borderColorKey in ctx.controls ) {
				ctx.settings[ borderColorKey ] = '';
			}
		} else {
			const borderValue = readStyleValue( ctx.style, 'border' );
			const parsed = borderValue ? parseCssBorderShorthand( borderValue ) : null;
			if ( parsed ) {
				if ( parsed.style && borderTypeKey in ctx.controls ) {
					ctx.settings[ borderTypeKey ] = parsed.style;
				}
				if ( parsed.width && borderWidthKey in ctx.controls ) {
					const dim = applyDimensionsSideOverrides(
						{ 'border-width': parsed.width },
						'border-width',
						borderWidthKey,
						ctx.controls
					);
					if ( dim.value !== undefined ) {
						ctx.settings[ borderWidthKey ] = dim.value;
					}
				}
				if ( parsed.color && borderColorKey in ctx.controls ) {
					ctx.settings[ borderColorKey ] = parsed.color;
				}
			}
		}
	}

	if ( 'border-style' in ctx.style && borderTypeKey in ctx.controls ) {
		ctx.claimedKeys.add( 'border-style' );
		ctx.settings[ borderTypeKey ] = null === ctx.style[ 'border-style' ] ? '' : ctx.style[ 'border-style' ];
	}

	if ( 'border-width' in ctx.style && borderWidthKey in ctx.controls ) {
		const dim = applyDimensionsSideOverrides(
			ctx.style,
			'border-width',
			borderWidthKey,
			ctx.controls,
			ctx.existingSettings?.[ borderWidthKey ]
		);
		dim.claimedKeys.forEach( ( key ) => ctx.claimedKeys.add( key ) );
		if ( dim.value !== undefined ) {
			ctx.settings[ borderWidthKey ] = dim.value;
		}
	}

	if ( 'border-color' in ctx.style && borderColorKey in ctx.controls ) {
		ctx.claimedKeys.add( 'border-color' );
		ctx.settings[ borderColorKey ] = null === ctx.style[ 'border-color' ] ? '' : ctx.style[ 'border-color' ];
	}

	const radiusKey = `${ ctx.prefix }border_radius`;
	if ( 'border-radius' in ctx.style && radiusKey in ctx.controls ) {
		ctx.claimedKeys.add( 'border-radius' );
		if ( null === ctx.style[ 'border-radius' ] ) {
			ctx.settings[ radiusKey ] = { top: '', right: '', bottom: '', left: '', unit: 'px', isLinked: true };
		} else {
			const radiusValue = readStyleValue( ctx.style, 'border-radius' );
			const parsed = radiusValue ? parseCssDimensions( radiusValue ) : null;
			if ( parsed ) {
				ctx.settings[ radiusKey ] = parsed;
			}
		}
	}
};

const applyMiscWrapperStyles = ( ctx: StyleContext ): void => {
	const zIndexKey = `${ ctx.prefix }z_index`;
	if ( 'z-index' in ctx.style && zIndexKey in ctx.controls ) {
		ctx.claimedKeys.add( 'z-index' );
		if ( null === ctx.style[ 'z-index' ] ) {
			ctx.settings[ zIndexKey ] = '';
		} else {
			const zIndexValue = readStyleValue( ctx.style, 'z-index' );
			const parsed = zIndexValue ? parseCssSize( zIndexValue, '' ) : null;
			ctx.settings[ zIndexKey ] = parsed ? parsed.size : ctx.style[ 'z-index' ];
		}
	}

	const prefixedOpacityKey = `${ ctx.prefix }opacity`;
	const opacityKey = prefixedOpacityKey in ctx.controls ? prefixedOpacityKey : 'opacity';
	if ( 'opacity' in ctx.style && opacityKey in ctx.controls ) {
		ctx.claimedKeys.add( 'opacity' );
		if ( null === ctx.style.opacity ) {
			ctx.settings[ opacityKey ] = { size: '', unit: 'px' };
		} else {
			const opacityValue = readStyleValue( ctx.style, 'opacity' );
			const parsed = opacityValue ? parseCssSize( opacityValue, '' ) : null;
			ctx.settings[ opacityKey ] = parsed
				? { size: parsed.size, unit: 'px' }
				: { size: ctx.style.opacity, unit: 'px' };
		}
	}
};

const applySizingStyles = ( ctx: StyleContext ): void => {
	if ( 'width' in ctx.style ) {
		if ( '_element_custom_width' in ctx.controls ) {
			ctx.claimedKeys.add( 'width' );
			if ( null === ctx.style.width ) {
				ctx.settings._element_width = '';
				ctx.settings._element_custom_width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( ctx.style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				ctx.settings._element_width = 'initial';
				ctx.settings._element_custom_width = parsed
					? { size: parsed.size, unit: parsed.unit }
					: { size: ctx.style.width, unit: DEFAULT_UNIT_FOR_WIDTH };
			}
		} else if ( 'width' in ctx.controls ) {
			ctx.claimedKeys.add( 'width' );
			if ( null === ctx.style.width ) {
				ctx.settings.width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( ctx.style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				ctx.settings.width = parsed
					? { size: parsed.size, unit: parsed.unit }
					: { size: ctx.style.width, unit: DEFAULT_UNIT_FOR_WIDTH };
			}
		}
	}

	if ( 'max-width' in ctx.style && 'boxed_width' in ctx.controls ) {
		ctx.claimedKeys.add( 'max-width' );
		if ( null === ctx.style[ 'max-width' ] ) {
			ctx.settings.boxed_width = '';
		} else {
			const maxWidthValue = readStyleValue( ctx.style, 'max-width' );
			const parsed = maxWidthValue ? parseCssSize( maxWidthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
			ctx.settings.boxed_width = parsed
				? { size: parsed.size, unit: parsed.unit }
				: { size: ctx.style[ 'max-width' ], unit: DEFAULT_UNIT_FOR_WIDTH };
		}
	}
};

const applyCustomCssFallback = ( ctx: StyleContext ): void => {
	const unmappedNonNull = Object.entries( ctx.style ).filter(
		( [ key, value ] ) => ! ctx.claimedKeys.has( key ) && null !== value
	);
	if ( 0 === unmappedNonNull.length ) {
		return;
	}

	if ( ! ( 'custom_css' in ctx.controls ) ) {
		const skipped = unmappedNonNull.map( ( [ key ] ) => key ).join( ', ' );
		ctx.warnings.push( `${ PRO_SKIPPED_CSS_MESSAGE } ${ skipped }.` );
		return;
	}

	const safeDeclarations: Record< string, string > = {};
	const rejectedKeys: string[] = [];

	for ( const [ key, value ] of unmappedNonNull ) {
		const stringValue = String( value ).trim();
		if ( isSafeCssDeclaration( key, stringValue ) ) {
			safeDeclarations[ key.trim() ] = stringValue;
		} else {
			rejectedKeys.push( key );
		}
	}

	if ( rejectedKeys.length > 0 ) {
		ctx.warnings.push( `Rejected unsafe custom CSS declarations: ${ rejectedKeys.join( ', ' ) }.` );
	}

	if ( Object.keys( safeDeclarations ).length > 0 ) {
		const existing = ctx.existingSettings?.custom_css;
		ctx.settings.custom_css = mergeCustomCssText(
			'string' === typeof existing ? existing : undefined,
			safeDeclarations
		);
	}
};

export const applyV3CommonStyle = (
	style: V3StyleMap,
	controls: V3ControlsMap,
	options: { elementType: string; existingSettings?: Record< string, unknown > }
): { settings: Record< string, unknown >; warnings: string[] } => {
	const ctx: StyleContext = {
		style,
		controls,
		prefix: resolveWrapperPrefix( controls, options.elementType ),
		existingSettings: options.existingSettings,
		settings: {},
		claimedKeys: new Set< string >(),
		warnings: [],
	};

	applySpacingStyles( ctx );
	applyBackgroundStyles( ctx );
	applyBorderStyles( ctx );
	applyMiscWrapperStyles( ctx );
	applySizingStyles( ctx );
	applyCustomCssFallback( ctx );

	return { settings: ctx.settings, warnings: ctx.warnings };
};
