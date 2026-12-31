import { type V3ControlDefinition, type V3ControlsMap, type V3StyleMap } from './types';

export const DEFAULT_UNIT = 'px';

const CSS_SIZE_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

export const parseCssSize = ( raw: string, fallbackUnit?: string ): { size: number; unit: string } | null => {
	const trimmed = raw.trim();
	if ( ! trimmed ) {
		return null;
	}
	const match = trimmed.match( CSS_SIZE_PATTERN );
	if ( ! match ) {
		return null;
	}
	const size = Number( match[ 1 ] );
	if ( ! Number.isFinite( size ) ) {
		return null;
	}
	let unit = match[ 2 ] ?? '';
	if ( ! unit ) {
		if ( '' === fallbackUnit ) {
			unit = '';
		} else {
			unit = fallbackUnit ?? DEFAULT_UNIT;
		}
	}
	return { size, unit };
};

const EMPTY_DIMENSIONS = { top: '', right: '', bottom: '', left: '', unit: DEFAULT_UNIT, isLinked: true };

export const parseCssDimensions = (
	raw: string
): { top: string; right: string; bottom: string; left: string; unit: string; isLinked: boolean } | null => {
	const parts = raw.trim().split( /\s+/ ).filter( Boolean );
	if ( parts.length < 1 || parts.length > 4 ) {
		return null;
	}
	const parsed = parts.map( ( part ) => parseCssSize( part, '' ) );
	if ( parsed.some( ( item ) => ! item ) ) {
		return null;
	}
	const sizes = parsed as { size: number; unit: string }[];
	const explicitUnits = new Set( sizes.map( ( item ) => item.unit ).filter( Boolean ) );
	if ( explicitUnits.size > 1 ) {
		return null;
	}
	const unit = [ ...explicitUnits ][ 0 ] ?? DEFAULT_UNIT;
	const toSide = ( index: number ) => String( sizes[ index ].size );
	let top: string;
	let right: string;
	let bottom: string;
	let left: string;
	if ( 1 === parts.length ) {
		top = right = bottom = left = toSide( 0 );
	} else if ( 2 === parts.length ) {
		top = bottom = toSide( 0 );
		right = left = toSide( 1 );
	} else if ( 3 === parts.length ) {
		top = toSide( 0 );
		right = left = toSide( 1 );
		bottom = toSide( 2 );
	} else {
		top = toSide( 0 );
		right = toSide( 1 );
		bottom = toSide( 2 );
		left = toSide( 3 );
	}
	const isLinked = top === right && right === bottom && bottom === left;
	return { top, right, bottom, left, unit, isLinked };
};

export const parseCssGaps = (
	raw: string
): { row: string; column: string; unit: string; isLinked: boolean } | null => {
	const parts = raw.trim().split( /\s+/ ).filter( Boolean );
	if ( 1 !== parts.length && 2 !== parts.length ) {
		return null;
	}
	const firstPart = parts[ 0 ];
	if ( ! firstPart ) {
		return null;
	}
	const first = parseCssSize( firstPart, '' );
	if ( ! first ) {
		return null;
	}
	if ( 1 === parts.length ) {
		const row = String( first.size );
		return { row, column: row, unit: first.unit || DEFAULT_UNIT, isLinked: true };
	}
	const secondPart = parts[ 1 ];
	if ( ! secondPart ) {
		return null;
	}
	const second = parseCssSize( secondPart, '' );
	if ( ! second ) {
		return null;
	}
	if ( first.unit && second.unit && first.unit !== second.unit ) {
		return null;
	}
	const unit = first.unit || second.unit || DEFAULT_UNIT;
	return {
		row: String( first.size ),
		column: String( second.size ),
		unit,
		isLinked: false,
	};
};

const BORDER_STYLE_KEYWORDS = new Set( [
	'none',
	'hidden',
	'dotted',
	'dashed',
	'solid',
	'double',
	'groove',
	'ridge',
	'inset',
	'outset',
] );

export const parseCssBorderShorthand = ( raw: string ): { width?: string; style?: string; color?: string } | null => {
	const trimmed = raw.trim();
	if ( ! trimmed ) {
		return null;
	}
	if ( 'none' === trimmed.toLowerCase() ) {
		return { style: 'none' };
	}
	const tokens = trimmed.split( /\s+/ );
	let width: string | undefined;
	let style: string | undefined;
	let color: string | undefined;
	const colorTokens: string[] = [];
	for ( const token of tokens ) {
		const lower = token.toLowerCase();
		if ( ! style && BORDER_STYLE_KEYWORDS.has( lower ) ) {
			style = lower;
			continue;
		}
		if ( ! width && parseCssSize( token ) ) {
			width = token;
			continue;
		}
		colorTokens.push( token );
	}
	if ( colorTokens.length ) {
		color = colorTokens.join( ' ' );
	}
	if ( ! width && ! style && ! color ) {
		return null;
	}
	return { width, style, color };
};

export const normalizeTextAlignForControl = ( cssAlign: string, control?: V3ControlDefinition ): string => {
	const options = control?.options;
	if ( ! options || 'object' !== typeof options ) {
		return cssAlign;
	}
	const keys = Object.keys( options );
	if ( 'left' === cssAlign && keys.includes( 'start' ) && ! keys.includes( 'left' ) ) {
		return 'start';
	}
	if ( 'right' === cssAlign && keys.includes( 'end' ) && ! keys.includes( 'right' ) ) {
		return 'end';
	}
	return cssAlign;
};

const TYPOGRAPHY_CSS_MAP: Record< string, string > = {
	'font-family': 'font_family',
	'font-size': 'font_size',
	'font-weight': 'font_weight',
	'line-height': 'line_height',
	'letter-spacing': 'letter_spacing',
	'word-spacing': 'word_spacing',
	'text-transform': 'text_transform',
	'font-style': 'font_style',
	'text-decoration': 'text_decoration',
};

const FONT_WEIGHT_MAP: Record< string, string > = {
	bold: '700',
	normal: '400',
};

export const buildTypographyPatch = (
	style: V3StyleMap,
	controls: V3ControlsMap,
	prefix = 'typography'
): { settings: Record< string, unknown >; claimedKeys: string[] } => {
	const settings: Record< string, unknown > = {};
	const claimedKeys: string[] = [];
	let hasTypographyValue = false;

	for ( const [ cssKey, suffix ] of Object.entries( TYPOGRAPHY_CSS_MAP ) ) {
		if ( ! ( cssKey in style ) ) {
			continue;
		}
		const controlKey = `${ prefix }_${ suffix }`;
		if ( ! ( controlKey in controls ) ) {
			continue;
		}
		const raw = style[ cssKey ];
		if ( null === raw ) {
			claimedKeys.push( cssKey );
			settings[ controlKey ] = '';
			continue;
		}
		if ( 'font_weight' === suffix ) {
			claimedKeys.push( cssKey );
			hasTypographyValue = true;
			const mapped = FONT_WEIGHT_MAP[ raw.toLowerCase() ] ?? raw;
			settings[ controlKey ] = mapped;
			continue;
		}
		if (
			'font_size' === suffix ||
			'line_height' === suffix ||
			'letter_spacing' === suffix ||
			'word_spacing' === suffix
		) {
			const parsed = parseCssSize( raw, 'line_height' === suffix ? 'em' : DEFAULT_UNIT );
			if ( ! parsed ) {
				continue;
			}
			claimedKeys.push( cssKey );
			hasTypographyValue = true;
			if ( 'line_height' === suffix && ! raw.match( /[a-z%]+$/i ) ) {
				settings[ controlKey ] = { size: parsed.size, unit: 'em' };
			} else {
				settings[ controlKey ] = { size: parsed.size, unit: parsed.unit || DEFAULT_UNIT };
			}
			continue;
		}
		claimedKeys.push( cssKey );
		hasTypographyValue = true;
		settings[ controlKey ] = raw;
	}

	const typographySwitch = `${ prefix }_typography`;
	if ( hasTypographyValue && typographySwitch in controls ) {
		settings[ typographySwitch ] = 'custom';
	}

	return { settings, claimedKeys };
};

export const applyDimensionsSideOverrides = (
	style: V3StyleMap,
	cssBase: string,
	controlKey: string,
	controls: V3ControlsMap,
	existingValue?: unknown
): { value?: unknown; claimedKeys: string[] } => {
	if ( ! ( controlKey in controls ) ) {
		return { claimedKeys: [] };
	}
	const claimedKeys: string[] = [];
	const shorthandKey = cssBase;
	const topKey = `${ cssBase }-top`;
	const rightKey = `${ cssBase }-right`;
	const bottomKey = `${ cssBase }-bottom`;
	const leftKey = `${ cssBase }-left`;

	const hasShorthand = shorthandKey in style;
	const hasSides = topKey in style || rightKey in style || bottomKey in style || leftKey in style;

	if ( ! hasShorthand && ! hasSides ) {
		return { claimedKeys: [] };
	}

	if ( hasShorthand && null === style[ shorthandKey ] ) {
		claimedKeys.push( shorthandKey );
		return { value: { ...EMPTY_DIMENSIONS }, claimedKeys };
	}

	let base = existingValue as Record< string, unknown > | undefined;
	if ( base && 'object' === typeof base ) {
		base = { ...base };
	} else {
		base = { ...EMPTY_DIMENSIONS };
	}

	let shorthandClaimed = false;
	if ( hasShorthand && null !== style[ shorthandKey ] ) {
		const shorthandValue = style[ shorthandKey ];
		const parsed = 'string' === typeof shorthandValue ? parseCssDimensions( shorthandValue ) : null;
		if ( parsed ) {
			claimedKeys.push( shorthandKey );
			shorthandClaimed = true;
			base = { ...parsed };
		}
	}

	if ( ! hasSides ) {
		return claimedKeys.length > 0 ? { value: base, claimedKeys } : { claimedKeys: [] };
	}

	const sideMap: [ string, string ][] = [
		[ topKey, 'top' ],
		[ rightKey, 'right' ],
		[ bottomKey, 'bottom' ],
		[ leftKey, 'left' ],
	];
	const parsedSides: { cssKey: string; side: string; size: string; unit: string }[] = [];
	const explicitUnits = new Set< string >();

	if ( shorthandClaimed && base.unit ) {
		explicitUnits.add( String( base.unit ) );
	}

	for ( const [ cssKey, side ] of sideMap ) {
		if ( ! ( cssKey in style ) ) {
			continue;
		}
		const raw = style[ cssKey ];
		if ( null === raw ) {
			parsedSides.push( { cssKey, side, size: '', unit: '' } );
			continue;
		}
		const parsed = 'string' === typeof raw ? parseCssSize( raw, '' ) : null;
		if ( ! parsed ) {
			continue;
		}
		parsedSides.push( { cssKey, side, size: String( parsed.size ), unit: parsed.unit } );
		if ( parsed.unit ) {
			explicitUnits.add( parsed.unit );
		}
	}

	if ( explicitUnits.size <= 1 ) {
		for ( const sideEntry of parsedSides ) {
			claimedKeys.push( sideEntry.cssKey );
			base[ sideEntry.side ] = sideEntry.size;
		}
		const resolvedUnit = [ ...explicitUnits ][ 0 ];
		if ( resolvedUnit ) {
			base.unit = resolvedUnit;
		}
	}

	if ( 0 === claimedKeys.length ) {
		return { claimedKeys: [] };
	}

	const top = String( base.top ?? '' );
	const right = String( base.right ?? '' );
	const bottom = String( base.bottom ?? '' );
	const left = String( base.left ?? '' );
	base.isLinked = top === right && right === bottom && bottom === left;
	return { value: base, claimedKeys };
};
