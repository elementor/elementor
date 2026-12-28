import { type LinkPropValue } from '@elementor/editor-props';

import { getElementSetting } from './sync/get-element-setting';
import { getPreviewElementDOM } from './sync/get-preview-element-dom';

// A container whose HTML Tag is Button counts too: it's a button without a link, and nothing interactive may sit inside it.
const ANCHOR_SELECTOR = 'a, button.e-con, [data-action-link]';
const MENU_SELECTOR = '[data-element_type="e-menu"]';

type LinkValue = LinkPropValue[ 'value' ];

export type LinkInLinkRestriction =
	| {
			shouldRestrict: true;
			reason: 'ancestor' | 'descendant' | 'menu';
			elementId: string | null;
	  }
	| {
			shouldRestrict: false;
			reason?: never;
			elementId?: never;
	  };

export function getLinkInLinkRestriction( elementId: string, resolvedValue?: LinkValue ): LinkInLinkRestriction {
	const anchoredDescendantId = getAnchoredDescendantId( elementId );

	if ( anchoredDescendantId ) {
		return {
			shouldRestrict: true as const,
			reason: 'descendant' as const,
			elementId: anchoredDescendantId,
		};
	}

	const hasInlineLink = checkForInlineLink( elementId, resolvedValue );

	if ( hasInlineLink ) {
		return {
			shouldRestrict: true as const,
			reason: 'descendant' as const,
			elementId,
		};
	}

	const menuDescendantId = getMenuDescendantId( elementId );

	if ( menuDescendantId ) {
		return {
			shouldRestrict: true as const,
			reason: 'menu' as const,
			elementId: menuDescendantId,
		};
	}

	const ancestor = getAnchoredAncestorId( elementId );

	if ( ancestor ) {
		return {
			shouldRestrict: true as const,
			reason: 'ancestor' as const,
			elementId: ancestor,
		};
	}

	return {
		shouldRestrict: false,
	};
}

export function getAnchoredDescendantId( elementId: string ): string | null {
	const element = getElementDOM( elementId );

	if ( ! element ) {
		return null;
	}

	for ( const childAnchorElement of Array.from( element.querySelectorAll( ANCHOR_SELECTOR ) ) ) {
		// Ensure the child is not in the current element's scope
		const childElementId = findElementIdOf( childAnchorElement );

		if ( childElementId !== elementId ) {
			return childElementId;
		}
	}

	return null;
}

function getMenuDescendantId( elementId: string ): string | null {
	const menu = getElementDOM( elementId )?.querySelector( MENU_SELECTOR );

	return menu ? findElementIdOf( menu ) : null;
}

export function getAnchoredAncestorId( elementId: string ): string | null {
	const element = getElementDOM( elementId );

	if ( ! element || element.parentElement === null ) {
		return null;
	}

	const parentAnchor = element.parentElement.closest( ANCHOR_SELECTOR );

	return parentAnchor ? findElementIdOf( parentAnchor ) : null;
}

export function isElementAnchored( elementId: string ): boolean {
	const element = getElementDOM( elementId ) as HTMLElement;

	if ( ! element ) {
		return false;
	}

	if ( element.matches( ANCHOR_SELECTOR ) ) {
		return true;
	}

	return doesElementContainAnchor( element );
}

function doesElementContainAnchor( element: Element ): boolean {
	for ( const child of Array.from( element.children ) as HTMLElement[] ) {
		if ( isElementorElement( child ) ) {
			continue;
		}

		if ( child.matches( ANCHOR_SELECTOR ) ) {
			return true;
		}

		if ( doesElementContainAnchor( child ) ) {
			return true;
		}
	}

	return false;
}

function findElementIdOf( element: Element ): string | null {
	return element.closest< HTMLElement >( '[data-id]' )?.dataset.id || null;
}

function checkForInlineLink( elementId: string, resolvedValue?: LinkValue ): boolean {
	const element = getElementDOM( elementId );

	if ( ! element ) {
		return false;
	}

	if ( element.matches( ANCHOR_SELECTOR ) ) {
		return false;
	}

	const linkSetting = resolvedValue ?? getElementSetting< LinkPropValue >( elementId, 'link' )?.value;

	if ( linkSetting?.destination ) {
		return false;
	}

	return element.querySelector( ANCHOR_SELECTOR ) !== null;
}

function getElementDOM( id: string ) {
	return getPreviewElementDOM( id );
}

function isElementorElement( element: Element ): boolean {
	return element.hasAttribute( 'data-id' );
}
