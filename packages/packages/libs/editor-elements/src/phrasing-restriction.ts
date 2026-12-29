import { getTagPropType, isPhrasingHtmlTag } from '@elementor/editor-props';

import { getWidgetsCache } from './sync/get-widgets-cache';
import { type V1Element } from './sync/types';
import { type ElementID } from './types';

/*
 * A container whose tag is h1–h6, p, span or button may hold only inline (phrasing) content.
 * These helpers read the element tree (settings and element config), not the canvas DOM, because
 * the editor wraps elements in its own divs.
 */

export const INLINE_HTML_TAG = 'span';

export const LINK_HTML_TAG = 'a';

export const BUTTON_HTML_TAG = 'button';

const TAG_SETTING_KEY = 'tag';

const LINK_SETTING_KEY = 'link';

const ACTION_LINK_GROUP = 'action';

export type PhrasingAncestor = {
	elementId: ElementID;
	tag: string;
	insideButton: boolean;
};

type TagSettingValue = { $$type?: string; value?: unknown } | null | undefined;

type LinkSettingValue = {
	value?: {
		destination?: { value?: unknown } | null;
	} | null;
} | null;

export function getElementTypeOf( element: V1Element | null | undefined ): string | null {
	if ( ! element ) {
		return null;
	}

	return (
		( element.model.get( 'widgetType' ) as string | undefined ) ||
		( element.model.get( 'elType' ) as string ) ||
		null
	);
}

/**
 * Whether the element type has a `tag` setting that can be switched to `span` (containers, e-heading, e-paragraph).
 * @param type
 */
export function canElementTypeBeInline( type: string | null | undefined ): boolean {
	if ( ! type ) {
		return false;
	}

	const tagPropType = getTagPropType( getWidgetsCache()?.[ type ]?.atomic_props_schema?.[ TAG_SETTING_KEY ] );
	const tagEnum = ( tagPropType?.settings as { enum?: unknown } | undefined )?.enum;

	return Array.isArray( tagEnum ) && tagEnum.includes( INLINE_HTML_TAG );
}

export function getTagSettingValue( element: V1Element | null | undefined ): string | null {
	const tag = element?.settings?.get( TAG_SETTING_KEY ) as TagSettingValue;
	const value = tag?.value;

	return typeof value === 'string' && value ? value : null;
}

/**
 * The tag the element renders with: an active link wins (`a`, or `button` for an action), then the tag setting,
 * then the element type's default tag.
 * @param element
 */
export function getRenderedHtmlTag( element: V1Element | null | undefined ): string | null {
	if ( ! element ) {
		return null;
	}

	return (
		getFollowedLinkHtmlTag( element ) ??
		getTagSettingValue( element ) ??
		getElementConfig( element )?.default_html_tag ??
		null
	);
}

type HtmlTagConfig = { default_html_tag?: string; html_tag_follows_link?: boolean };

function getElementConfig( element: V1Element ): HtmlTagConfig | undefined {
	const type = getElementTypeOf( element );

	return type ? ( getWidgetsCache()?.[ type ] as HtmlTagConfig | undefined ) : undefined;
}

/**
 * The tag an active link gives the element (`a`, or `button` for an action), when its tag follows its link.
 * @param element
 */
function getFollowedLinkHtmlTag( element: V1Element ): string | null {
	if ( false === getElementConfig( element )?.html_tag_follows_link ) {
		return null;
	}

	return getLinkHtmlTag( element.settings?.get( LINK_SETTING_KEY ) as LinkSettingValue );
}

function getLinkHtmlTag( link: LinkSettingValue ): string | null {
	const destination = link?.value?.destination;

	if ( ! destination ) {
		return null;
	}

	const destinationValue = destination.value as { group?: unknown } | undefined;
	const group = isRecord( destinationValue?.group ) ? destinationValue?.group.value : destinationValue?.group;

	return ACTION_LINK_GROUP === group ? BUTTON_HTML_TAG : LINK_HTML_TAG;
}

/**
 * Whether the element's content must be inline: its tag is a heading, paragraph, inline or button tag that the user
 * chose. A linked element renders as `a` (or `button` for an action) and keeps the content it has, as before.
 * @param element
 */
export function isPhrasingContainer( element: V1Element | null | undefined ): boolean {
	if ( ! element || getFollowedLinkHtmlTag( element ) ) {
		return false;
	}

	return isPhrasingHtmlTag( getRenderedHtmlTag( element ) );
}

/**
 * The closest ancestor (from `start` up) whose content must be inline, and whether any ancestor on the way is a
 * button (nothing interactive may sit inside a button).
 * @param start
 */
export function findPhrasingAncestor( start: V1Element | null | undefined ): PhrasingAncestor | null {
	let closest: { elementId: ElementID; tag: string } | null = null;
	let insideButton = false;

	for ( let ancestor = start; ancestor; ancestor = ancestor.parent ) {
		const tag = getRenderedHtmlTag( ancestor );

		if ( ! tag ) {
			continue;
		}

		if ( BUTTON_HTML_TAG === tag ) {
			insideButton = true;
		}

		if ( ! closest && isPhrasingContainer( ancestor ) ) {
			closest = { elementId: ancestor.id, tag };
		}
	}

	return closest ? { ...closest, insideButton } : null;
}

/**
 * The tags an element may keep inside a phrasing ancestor: `span`, plus a link or a button when no ancestor is a button.
 * @param insideButton
 */
export function getTagsAllowedInsidePhrasing( insideButton: boolean ): string[] {
	return insideButton ? [ INLINE_HTML_TAG ] : [ INLINE_HTML_TAG, LINK_HTML_TAG, BUTTON_HTML_TAG ];
}

function isRecord( value: unknown ): value is Record< string, unknown > {
	return typeof value === 'object' && null !== value && ! Array.isArray( value );
}
