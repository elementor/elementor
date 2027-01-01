import { applyDimensionsSideOverrides, parseCssSize } from './css-value-parsers';
import { applyBackgroundStyleMappings, applyBorderStyleMappings } from './transformers/style-utils';
import { V3_LAYOUT_ELEMENT_TYPES, type V3ControlsMap, type V3StyleMap } from './types';

const DEFAULT_UNIT_FOR_WIDTH = 'px';
const PRO_SKIPPED_CSS_MESSAGE = 'Skipped unmapped CSS properties (custom CSS fallback requires Elementor Pro):';
const SAFE_CSS_PROPERTY_PATTERN = /^-?[a-zA-Z_][a-zA-Z0-9_-]*$/;
const UNSAFE_CSS_VALUE_PATTERN = /[{}@;<\r\n]|expression\s*\(|javascript\s*:/i;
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

const mergeCustomCssText = (
	existing: string | undefined,
	declarations: Record< string, string >,
	keysToRemove: string[] = []
): string => {
	const trimmedExisting = existing?.trim();
	const hasDeclarations = Object.keys( declarations ).length > 0;
	if ( ! trimmedExisting ) {
		return hasDeclarations ? formatCustomCssBlock( declarations ) : '';
	}

	const match = SELECTOR_BLOCK_PATTERN.exec( trimmedExisting );
	if ( ! match ) {
		return hasDeclarations ? `${ trimmedExisting }\n\n${ formatCustomCssBlock( declarations ) }` : trimmedExisting;
	}

	const removalSet = new Set( keysToRemove );
	const mergedDeclarations = Object.fromEntries(
		Object.entries( {
			...parseSelectorDeclarations( match[ 1 ] ),
			...declarations,
		} ).filter( ( [ key ] ) => ! removalSet.has( key ) )
	);

	if ( 0 === Object.keys( mergedDeclarations ).length ) {
		return trimmedExisting.replace( SELECTOR_BLOCK_PATTERN, '' ).trim();
	}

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
	const claimed: string[] = [];
	applyBackgroundStyleMappings( ctx.style, ctx.controls, ctx.prefix, claimed, ctx.settings );
	claimed.forEach( ( key ) => ctx.claimedKeys.add( key ) );
};

const applyBorderStyles = ( ctx: StyleContext ): void => {
	const claimed: string[] = [];
	applyBorderStyleMappings( ctx.style, ctx.controls, ctx.prefix, claimed, ctx.settings, ctx.existingSettings );
	claimed.forEach( ( key ) => ctx.claimedKeys.add( key ) );
};

const applyMiscWrapperStyles = ( ctx: StyleContext ): void => {
	const zIndexKey = `${ ctx.prefix }z_index`;
	if ( 'z-index' in ctx.style && zIndexKey in ctx.controls ) {
		if ( null === ctx.style[ 'z-index' ] ) {
			ctx.claimedKeys.add( 'z-index' );
			ctx.settings[ zIndexKey ] = '';
		} else {
			const zIndexValue = readStyleValue( ctx.style, 'z-index' );
			const parsed = zIndexValue ? parseCssSize( zIndexValue, '' ) : null;
			if ( parsed ) {
				ctx.claimedKeys.add( 'z-index' );
				ctx.settings[ zIndexKey ] = parsed.size;
			}
		}
	}

	const prefixedOpacityKey = `${ ctx.prefix }opacity`;
	const opacityKey = prefixedOpacityKey in ctx.controls ? prefixedOpacityKey : 'opacity';
	if ( 'opacity' in ctx.style && opacityKey in ctx.controls ) {
		if ( null === ctx.style.opacity ) {
			ctx.claimedKeys.add( 'opacity' );
			ctx.settings[ opacityKey ] = { size: '', unit: 'px' };
		} else {
			const opacityValue = readStyleValue( ctx.style, 'opacity' );
			const parsed = opacityValue ? parseCssSize( opacityValue, '' ) : null;
			if ( parsed && ( '' === parsed.unit || '%' === parsed.unit ) ) {
				const normalizedOpacity = '%' === parsed.unit ? parsed.size / 100 : parsed.size;
				ctx.claimedKeys.add( 'opacity' );
				ctx.settings[ opacityKey ] = { size: normalizedOpacity, unit: 'px' };
			}
		}
	}
};

const applySizingStyles = ( ctx: StyleContext ): void => {
	if ( 'width' in ctx.style ) {
		if ( '_element_custom_width' in ctx.controls ) {
			if ( null === ctx.style.width ) {
				ctx.claimedKeys.add( 'width' );
				ctx.settings._element_width = '';
				ctx.settings._element_custom_width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( ctx.style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				if ( parsed ) {
					ctx.claimedKeys.add( 'width' );
					ctx.settings._element_width = 'initial';
					ctx.settings._element_custom_width = { size: parsed.size, unit: parsed.unit };
				}
			}
		} else if ( 'width' in ctx.controls ) {
			if ( null === ctx.style.width ) {
				ctx.claimedKeys.add( 'width' );
				ctx.settings.width = { size: '', unit: DEFAULT_UNIT_FOR_WIDTH };
			} else {
				const widthValue = readStyleValue( ctx.style, 'width' );
				const parsed = widthValue ? parseCssSize( widthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
				if ( parsed ) {
					ctx.claimedKeys.add( 'width' );
					ctx.settings.width = { size: parsed.size, unit: parsed.unit };
				}
			}
		}
	}

	if ( 'max-width' in ctx.style && 'boxed_width' in ctx.controls ) {
		if ( null === ctx.style[ 'max-width' ] ) {
			ctx.claimedKeys.add( 'max-width' );
			ctx.settings.boxed_width = '';
		} else {
			const maxWidthValue = readStyleValue( ctx.style, 'max-width' );
			const parsed = maxWidthValue ? parseCssSize( maxWidthValue, DEFAULT_UNIT_FOR_WIDTH ) : null;
			if ( parsed ) {
				ctx.claimedKeys.add( 'max-width' );
				ctx.settings.boxed_width = { size: parsed.size, unit: parsed.unit };
			}
		}
	}
};

const applyCustomCssFallback = ( ctx: StyleContext ): void => {
	const unmappedEntries = Object.entries( ctx.style ).filter( ( [ key ] ) => ! ctx.claimedKeys.has( key ) );
	const unmappedNonNull = unmappedEntries.filter( ( [ , value ] ) => null !== value );
	const unmappedNullKeys = unmappedEntries
		.filter( ( [ , value ] ) => null === value )
		.map( ( [ key ] ) => key.trim() );

	if ( 0 === unmappedNonNull.length && 0 === unmappedNullKeys.length ) {
		return;
	}

	if ( ! ( 'custom_css' in ctx.controls ) ) {
		if ( unmappedNonNull.length > 0 ) {
			const skipped = unmappedNonNull.map( ( [ key ] ) => key ).join( ', ' );
			ctx.warnings.push( `${ PRO_SKIPPED_CSS_MESSAGE } ${ skipped }.` );
		}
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

	if ( Object.keys( safeDeclarations ).length > 0 || unmappedNullKeys.length > 0 ) {
		const existing =
			'string' === typeof ctx.existingSettings?.custom_css ? ctx.existingSettings.custom_css : undefined;
		const merged = mergeCustomCssText( existing, safeDeclarations, unmappedNullKeys );
		if ( Object.keys( safeDeclarations ).length > 0 || merged !== ( existing?.trim() ?? '' ) ) {
			ctx.settings.custom_css = merged;
		}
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
