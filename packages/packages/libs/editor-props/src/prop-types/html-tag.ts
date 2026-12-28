import { z } from '@elementor/schema';

import { type PropType, type TransformablePropType } from '../types';
import { createPropUtils } from '../utils/create-prop-utils';

/**
 * The HTML tag of an atomic container (flexbox, div block, grid). Its own type lets older versions
 * migrate the heading, paragraph and inline tags back to `div`.
 */
export const htmlTagPropTypeUtil = createPropUtils( 'html-tag', z.string().nullable() );

export type HtmlTagPropValue = z.infer< typeof htmlTagPropTypeUtil.schema >;

export const PHRASING_HTML_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'button' ] as const;

export function isPhrasingHtmlTag( tag: string | null | undefined ): boolean {
	return !! tag && ( PHRASING_HTML_TAGS as readonly string[] ).includes( tag );
}

const TAG_PROP_TYPE_KEYS = [ 'html-tag', 'string' ];

/**
 * The prop type of an element's `tag` setting. The schema may wrap it in a union (overridable, dynamic), so this
 * returns the `html-tag` or `string` variant.
 * @param propType
 */
export function getTagPropType( propType: PropType | null | undefined ): TransformablePropType | null {
	if ( ! propType ) {
		return null;
	}

	if ( 'union' !== propType.kind ) {
		return propType;
	}

	const key = TAG_PROP_TYPE_KEYS.find( ( typeKey ) => propType.prop_types[ typeKey ] );

	return key ? propType.prop_types[ key ] : null;
}
