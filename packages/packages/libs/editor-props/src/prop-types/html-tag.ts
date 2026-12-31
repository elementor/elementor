import { z } from '@elementor/schema';

import { type PropType, type TransformablePropType } from '../types';
import { createPropUtils, type PropTypeUtil } from '../utils/create-prop-utils';
import { stringPropTypeUtil } from './string';

export const htmlTagPropTypeUtil = createPropUtils( 'html-tag', z.string().nullable() );

export type HtmlTagPropValue = z.infer< typeof htmlTagPropTypeUtil.schema >;

export const headingHtmlTagPropTypeUtil = createPropUtils( 'heading-html-tag', z.string().nullable() );

export type HeadingHtmlTagPropValue = z.infer< typeof headingHtmlTagPropTypeUtil.schema >;

const TAG_PROP_TYPE_UTILS: Record< string, PropTypeUtil< string, string | null > > = {
	[ htmlTagPropTypeUtil.key ]: htmlTagPropTypeUtil,
	[ headingHtmlTagPropTypeUtil.key ]: headingHtmlTagPropTypeUtil,
};

const TAG_PROP_TYPE_KEYS = [ htmlTagPropTypeUtil.key, headingHtmlTagPropTypeUtil.key, stringPropTypeUtil.key ];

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

export function getTagPropTypeUtil( propType: PropType | null | undefined ): PropTypeUtil< string, string | null > {
	const resolvedKey = getTagPropType( propType )?.key;

	return ( resolvedKey && TAG_PROP_TYPE_UTILS[ resolvedKey ] ) || stringPropTypeUtil;
}
