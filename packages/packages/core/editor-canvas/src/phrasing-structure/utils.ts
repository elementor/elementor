import {
	canElementTypeBeInline,
	findPhrasingAncestor,
	getElementTypeOf,
	getTagsAllowedInsidePhrasing,
	getTagSettingValue,
	getWidgetsCache,
	INLINE_HTML_TAG,
	isPhrasingContainer,
	isPhrasingSafeElementType,
	type PhrasingAncestor,
	type V1Element,
} from '@elementor/editor-elements';
import { getTagPropType, htmlTagPropTypeUtil, type PropValue, stringPropTypeUtil } from '@elementor/editor-props';

export type ElementModel = {
	elType?: string;
	widgetType?: string;
	elements?: ElementModel[];
};

/**
 * The phrasing context an element placed inside `target` would get: `target` itself, or one of its ancestors.
 * @param target
 */
export function getPhrasingContextOf( target: V1Element | null | undefined ): PhrasingAncestor | null {
	if ( ! target ) {
		return null;
	}

	return findPhrasingAncestor( target );
}

export function findBlockOnlyModel( models: ElementModel[] ): ElementModel | null {
	for ( const model of models ) {
		if ( ! isPhrasingSafeElementType( model.widgetType || model.elType ) ) {
			return model;
		}

		const nested = findBlockOnlyModel( model.elements ?? [] );

		if ( nested ) {
			return nested;
		}
	}

	return null;
}

export function getElementTitle( type: string | null | undefined ): string {
	if ( ! type ) {
		return '';
	}

	return getWidgetsCache()?.[ type ]?.title ?? type;
}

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

export { INLINE_HTML_TAG, isPhrasingContainer };
