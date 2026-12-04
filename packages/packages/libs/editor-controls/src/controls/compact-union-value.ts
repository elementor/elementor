import {
	iconPropTypeUtil,
	type IconPropValue,
	isTransformable,
	type PropType,
	svgSrcPropTypeUtil,
	type SvgSrcPropValue,
} from '@elementor/editor-props';

export function resolveCompactUnionSource(
	unionRawValue: unknown,
	unionSchemaDefault: unknown,
	isExplicitlyCleared: boolean
) {
	if ( isExplicitlyCleared ) {
		return null;
	}

	if ( unionRawValue === undefined ) {
		return unionSchemaDefault ?? null;
	}

	return unionRawValue ?? null;
}

function isPlainSvgSrcInnerValue( value: Record< string, unknown > ) {
	return 'id' in value || 'url' in value;
}

function isPlainIconInnerValue( value: Record< string, unknown > ) {
	return 'value' in value && 'library' in value;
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

	if ( isPlainSvgSrcInnerValue( record ) ) {
		return svgSrcPropTypeUtil.create( record as SvgSrcPropValue );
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
