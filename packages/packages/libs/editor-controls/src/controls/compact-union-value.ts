import {
	iconPropTypeUtil,
	type IconPropValue,
	isTransformable,
	type PropType,
	stringPropTypeUtil,
	svgSrcPropTypeUtil,
	type SvgSrcPropValue,
	urlPropTypeUtil,
} from '@elementor/editor-props';

export function normalizeEmptyUnionValue( raw: unknown ) {
	if ( raw !== null && raw !== undefined && typeof raw === 'object' && ! isTransformable( raw ) ) {
		if ( Object.keys( raw as object ).length === 0 ) {
			return undefined;
		}
	}

	return raw;
}

export const UNION_NONE_VALUE = 'none';

// A union that accepts `{ $$type: 'string', value: 'none' }` can store an explicit "no icon" choice.
// `null`/unset keeps its editor-wide meaning: use the schema default.
export function supportsUnionNoneValue( unionPropType: PropType | undefined ) {
	if ( unionPropType?.kind !== 'union' ) {
		return false;
	}

	const stringPropType = unionPropType.prop_types.string;
	const allowedValues = ( stringPropType?.settings as { enum?: unknown[] } | undefined )?.enum;

	return Array.isArray( allowedValues ) && allowedValues.includes( UNION_NONE_VALUE );
}

export function isUnionNoneValue( value: unknown ) {
	return stringPropTypeUtil.isValid( value ) && stringPropTypeUtil.extract( value ) === UNION_NONE_VALUE;
}

export function createUnionNoneValue() {
	return stringPropTypeUtil.create( UNION_NONE_VALUE );
}

function isPlainSvgSrcInnerValue( value: Record< string, unknown > ) {
	return 'id' in value || 'url' in value;
}

function isPlainIconInnerValue( value: Record< string, unknown > ) {
	return 'value' in value && 'library' in value;
}

function coercePlainUrl( url: unknown ) {
	if ( url === null || url === undefined ) {
		return null;
	}

	if ( isTransformable( url ) ) {
		return url;
	}

	if ( typeof url === 'string' ) {
		return urlPropTypeUtil.create( url );
	}

	if (
		typeof url === 'object' &&
		url !== null &&
		'value' in url &&
		typeof ( url as { value: unknown } ).value === 'string'
	) {
		return urlPropTypeUtil.create( ( url as { value: string } ).value );
	}

	return url;
}

function coerceSvgSrcInnerValue( inner: unknown ): SvgSrcPropValue | null {
	if ( inner === null || inner === undefined || typeof inner !== 'object' ) {
		return null;
	}

	if ( svgSrcPropTypeUtil.isValid( inner ) ) {
		return svgSrcPropTypeUtil.extract( inner );
	}

	const record = inner as Record< string, unknown >;

	if ( ! isPlainSvgSrcInnerValue( record ) ) {
		return null;
	}

	const id = record.id === undefined ? null : record.id;
	const url = coercePlainUrl( record.url );

	return { id, url } as SvgSrcPropValue;
}

function coerceSvgSrcPropValue( inner: unknown ) {
	const shape = coerceSvgSrcInnerValue( inner );

	if ( shape === null ) {
		return null;
	}

	try {
		return svgSrcPropTypeUtil.create( shape );
	} catch {
		return null;
	}
}

export function coerceUnionPropValue( unionPropType: PropType | undefined, raw: unknown ): unknown {
	if ( raw === null || raw === undefined ) {
		return raw;
	}

	if ( isTransformable( raw ) ) {
		return raw;
	}

	if ( unionPropType?.kind !== 'union' || typeof raw !== 'object' ) {
		return raw;
	}

	if ( svgSrcPropTypeUtil.isValid( raw ) || iconPropTypeUtil.isValid( raw ) ) {
		return raw;
	}

	const record = raw as Record< string, unknown >;

	const svgSrcProp = coerceSvgSrcPropValue( record );

	if ( svgSrcProp !== null ) {
		return svgSrcProp;
	}

	if ( isPlainIconInnerValue( record ) ) {
		return iconPropTypeUtil.create( record as IconPropValue[ 'value' ] );
	}

	return raw;
}

export function resolveUnionSchemaDefault( unionPropType: PropType | undefined ): unknown {
	if ( ! unionPropType ) {
		return null;
	}

	const candidates: unknown[] = [ unionPropType.default ];

	if ( unionPropType.kind === 'union' ) {
		candidates.push( unionPropType.prop_types[ 'svg-src' ]?.default, unionPropType.prop_types.icon?.default );
	}

	for ( const candidate of candidates ) {
		if ( candidate === null || candidate === undefined ) {
			continue;
		}

		const coerced = coerceUnionPropValue( unionPropType, candidate );

		if ( coerced !== null && coerced !== undefined && isTransformable( coerced ) ) {
			return coerced;
		}
	}

	return null;
}
