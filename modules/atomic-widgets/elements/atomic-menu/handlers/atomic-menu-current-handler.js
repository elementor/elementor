import { register } from '@elementor/frontend-handlers';
import AnchorLinks from './anchor-links';
import { getAnchorId, isCurrentPageLink } from './url-matcher';

const MENU_ELEMENT_TYPE = 'e-menu';
const ITEM_ELEMENT_TYPE = 'e-menu-item';
const MENU_SELECTOR = '[data-element_type="e-menu"]';
const ITEM_SELECTOR = '[data-element_type="e-menu-item"]';
const ENTRY_SELECTOR = '[data-element_type="e-menu-entry"]';
const SUBMENU_SELECTOR = '[data-element_type="e-menu-submenu"]';
const CURRENT_CLASS = 'e--current';
const CURRENT_ANCESTOR_CLASS = 'e--current-ancestor';
const PREVIEW_STATE_ATTRIBUTE = 'data-e-preview-state';
const CURRENT_CHANGE_EVENT = 'elementor/menu/current-change';
// Fired by @elementor/frontend-handlers for every element; `listenToChildren` needs a fixed list of types, but a Submenu accepts any element.
const ELEMENT_LIFECYCLE_EVENTS = [ 'elementor/element/rendered', 'elementor/element/destroyed' ];

function getOwnItems( menu ) {
	return [ ...menu.querySelectorAll( ITEM_SELECTOR ) ].filter( ( item ) => item.closest( MENU_SELECTOR ) === menu );
}

function isItem( link ) {
	return link.matches( ITEM_SELECTOR );
}

function isOwnedBy( menu, node ) {
	return node.closest( MENU_SELECTOR ) === menu;
}

// Links authored inside a Submenu (a paragraph, a heading, a button...) instead of on an e-menu-item.
function getContentLinks( menu ) {
	return [ ...menu.querySelectorAll( `${ SUBMENU_SELECTOR } a[href]` ) ].filter( ( link ) => ! isItem( link ) && isOwnedBy( menu, link ) );
}

function getLinks( menu ) {
	return [ ...getOwnItems( menu ).filter( ( item ) => item.matches( 'a[href]' ) ), ...getContentLinks( menu ) ];
}

function findAnchorEntries( links ) {
	return links.flatMap( ( link ) => {
		const anchorId = getAnchorId( link.getAttribute( 'href' ) );
		const target = anchorId ? document.getElementById( anchorId ) : null;

		return target ? [ { item: link, target } ] : [];
	} );
}

function getEntryItem( entry ) {
	return [ ...entry.children ].find( ( child ) => child.matches( ITEM_SELECTOR ) ) ?? null;
}

// The entries a current link sits under, innermost first. A link on an item belongs to its own entry, which is not its ancestor;
// a link inside a Submenu belongs to the entry that owns that Submenu, which is.
function getAncestorEntries( link ) {
	const ownEntry = link.closest( ENTRY_SELECTOR );

	if ( ! ownEntry ) {
		return [];
	}

	const isInOwnSubmenu = link.closest( SUBMENU_SELECTOR )?.closest( ENTRY_SELECTOR ) === ownEntry;
	const entries = [];
	let entry = isInOwnSubmenu ? ownEntry : ownEntry.parentElement?.closest( ENTRY_SELECTOR );

	while ( entry ) {
		entries.push( entry );
		entry = entry.parentElement?.closest( ENTRY_SELECTOR );
	}

	return entries;
}

function setCurrentAncestors( menu ) {
	const ancestorItems = new Set();

	menu.querySelectorAll( `${ ITEM_SELECTOR }[aria-current], ${ SUBMENU_SELECTOR } a[aria-current]` ).forEach( ( link ) => {
		getAncestorEntries( link )
			.filter( ( entry ) => menu.contains( entry ) )
			.forEach( ( entry ) => ancestorItems.add( getEntryItem( entry ) ) );
	} );

	getOwnItems( menu ).forEach( ( item ) => {
		item.classList.toggle( CURRENT_ANCESTOR_CLASS, ancestorItems.has( item ) );
	} );
}

function setCurrent( link, ariaCurrent ) {
	// Only an item has a Current style state; any other link just reports it to assistive technology.
	if ( isItem( link ) ) {
		const isPreviewed = link.hasAttribute( PREVIEW_STATE_ATTRIBUTE );

		link.classList.toggle( CURRENT_CLASS, !! ariaCurrent || isPreviewed );
	}

	if ( ariaCurrent ) {
		link.setAttribute( 'aria-current', ariaCurrent );
	} else {
		link.removeAttribute( 'aria-current' );
	}
}

function isScrollable() {
	return document.documentElement.scrollHeight > window.innerHeight;
}

// The browser can scroll to a hash before this handler attaches its listeners, so that first scroll is never observed.
function hasLeftTopOfPage() {
	return window.scrollY > 0 || '' !== window.location.hash;
}

register( {
	elementType: MENU_ELEMENT_TYPE,
	id: 'e-menu-current-handler',
	callback: ( { element, signal, listenToChildren } ) => {
		let anchorLinks = null;
		let hasScrolled = hasLeftTopOfPage();
		let renderCurrentState = () => {};

		const setup = () => {
			anchorLinks?.destroy();
			anchorLinks = null;

			const links = getLinks( element );
			const pageLinks = new Set( links.filter( ( link ) => isCurrentPageLink( link.getAttribute( 'href' ) ) ) );
			const holdsPageLink = () => pageLinks.size > 0 && ! hasScrolled && isScrollable();

			const render = ( activeAnchorLinks ) => {
				const effectiveAnchorLinks = holdsPageLink() ? new Set() : activeAnchorLinks;

				links.forEach( ( link ) => {
					if ( effectiveAnchorLinks.has( link ) ) {
						setCurrent( link, 'location' );
					} else if ( ! effectiveAnchorLinks.size && pageLinks.has( link ) ) {
						setCurrent( link, 'page' );
					} else {
						setCurrent( link, null );
					}
				} );

				setCurrentAncestors( element );
				element.dispatchEvent( new CustomEvent( CURRENT_CHANGE_EVENT, { bubbles: true } ) );
			};

			renderCurrentState = () => render( anchorLinks?.getActiveItems() ?? new Set() );

			render( new Set() );

			const anchorEntries = findAnchorEntries( links );

			if ( ! anchorEntries.length ) {
				return;
			}

			anchorLinks = new AnchorLinks( anchorEntries, render );
			anchorLinks.initialize();
		};

		element.addEventListener( CURRENT_CHANGE_EVENT, ( event ) => {
			if ( event.target !== element ) {
				setCurrentAncestors( element );
			}
		}, { signal } );

		setup();

		const releaseHold = () => {
			if ( hasScrolled ) {
				return;
			}

			hasScrolled = true;
			renderCurrentState();
		};

		window.addEventListener( 'scroll', releaseHold, { once: true, passive: true, signal } );
		window.addEventListener( 'hashchange', releaseHold, { once: true, signal } );

		signal.addEventListener( 'abort', () => anchorLinks?.destroy(), { once: true } );

		listenToChildren( [ ITEM_ELEMENT_TYPE ] ).render( ( event ) => {
			if ( event.detail.element.closest( MENU_SELECTOR ) === element ) {
				setup();
			}
		} );

		// Anything else rendered inside a Submenu can hold a link. Several can render at once, so refresh once.
		let isRefreshPending = false;

		const refreshForContent = ( event ) => {
			const rendered = event.detail?.element;

			if ( ! rendered || rendered === element || isItem( rendered ) || ! isOwnedBy( element, rendered ) || ! rendered.closest( SUBMENU_SELECTOR ) || isRefreshPending ) {
				return;
			}

			isRefreshPending = true;

			queueMicrotask( () => {
				isRefreshPending = false;

				if ( ! signal.aborted ) {
					setup();
				}
			} );
		};

		ELEMENT_LIFECYCLE_EVENTS.forEach( ( name ) => element.addEventListener( name, refreshForContent, { signal } ) );
	},
} );
