import {
	canElementTypeBeInline,
	getElementTypeOf,
	getTagsAllowedInsidePhrasing,
	getTagSettingValue,
	getWidgetsCache,
	type PhrasingAncestor,
	type V1Element,
} from '@elementor/editor-elements';
import { getTagPropType, htmlTagPropTypeUtil, type PropValue, stringPropTypeUtil } from '@elementor/editor-props';

/**
 * Whether the element may keep its tag inside the given phrasing context.
 * @param tag
 * @param context
 */
export function isTagAllowedInside( tag: string | null, context: PhrasingAncestor ): boolean {
	return null !== tag && getTagsAllowedInsidePhrasing( context.insideButton ).includes( tag );
}

export function needsInlineTag( element: V1Element, context: PhrasingAncestor ): boolean {
	if ( ! canElementTypeBeInline( getElementTypeOf( element ) ) ) {
		return false;
	}

	return ! isTagAllowedInside( getTagSettingValue( element ) ?? getDefaultTag( element ), context );
}

export function getDefaultTag( element: V1Element ): string | null {
	const type = getElementTypeOf( element );

	if ( ! type ) {
		return null;
	}

	return getWidgetsCache()?.[ type ]?.default_html_tag ?? null;
}

/**
 * The tag setting value in the shape the element's schema expects (`html-tag` for containers, `string` for text).
 * @param element
 * @param tag
 */
export function createTagValue( element: V1Element, tag: string ): PropValue {
	const type = getElementTypeOf( element );
	const schema = type ? getWidgetsCache()?.[ type ]?.atomic_props_schema : undefined;

	return htmlTagPropTypeUtil.key === getTagPropType( schema?.tag )?.key
		? htmlTagPropTypeUtil.create( tag )
		: stringPropTypeUtil.create( tag );
}
