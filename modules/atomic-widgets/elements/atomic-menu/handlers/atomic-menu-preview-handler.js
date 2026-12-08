import { register } from '@elementor/frontend-handlers';
import { Alpine, refreshTree } from '@elementor/alpinejs';
import {
	ELEMENT_RENDERED_EVENT,
	SUBMENU_ELEMENT_TYPE,
	SUBMENU_REPLACE_EVENT,
	TOGGLE_CLOSED_ELEMENT_TYPE,
	TOGGLE_OPEN_ELEMENT_TYPE,
} from './utils';

register( {
	elementType: 'e-menu',
	id: 'e-menu-preview-handler',
	callback: ( { element, signal } ) => {
		refreshTree( element );

		window?.parent.addEventListener( 'elementor/navigator/item/click', ( event ) => {
			const { id, type } = event.detail;

			if ( type !== TOGGLE_CLOSED_ELEMENT_TYPE && type !== TOGGLE_OPEN_ELEMENT_TYPE ) {
				return;
			}

			const target = element.querySelector( `[data-id="${ id }"]` );

			if ( ! target ) {
				return;
			}

			const data = Alpine.$data( element );

			if ( ! data ) {
				return;
			}

			data.open = type === TOGGLE_OPEN_ELEMENT_TYPE;
		}, { signal } );
	},
} );

// Editor only. The canvas re-renders into the same node, so an open Submenu keeps its stale inline placement.
// Ask the placement owner (Pro) to recompute it, once per frame, whenever a descendant re-renders, the preview
// <head> gets new styles (they land after the style event, so the tags are observed) or the menu is resized.
const createReplaceRequester = ( element ) => {
	let frame = null;

	const flush = () => {
		frame = null;

		// Without a Submenu there is nothing to place (and without Pro nobody to ask).
		if ( element.querySelector( `[data-element_type="${ SUBMENU_ELEMENT_TYPE }"]` ) ) {
			element.dispatchEvent( new CustomEvent( SUBMENU_REPLACE_EVENT, {
				detail: { element, elementId: element.dataset.id },
			} ) );
		}
	};

	return {
		request: () => {
			if ( null === frame ) {
				frame = requestAnimationFrame( flush );
			}
		},
		cancel: () => {
			cancelAnimationFrame( frame );
			frame = null;
		},
	};
};

// One observer per preview document, shared by every menu, because any style mutation on the page wakes all of them.
const headWatchers = new WeakMap();

const watchHead = ( doc, onChange, signal ) => {
	let watcher = headWatchers.get( doc );

	if ( ! watcher ) {
		const listeners = new Set();
		const observer = new MutationObserver( () => listeners.forEach( ( listener ) => listener() ) );

		observer.observe( doc.head, { childList: true, characterData: true, subtree: true } );
		watcher = { listeners, observer };
		headWatchers.set( doc, watcher );
	}

	watcher.listeners.add( onChange );

	signal.addEventListener( 'abort', () => {
		watcher.listeners.delete( onChange );

		if ( ! watcher.listeners.size ) {
			watcher.observer.disconnect();

			if ( headWatchers.get( doc ) === watcher ) {
				headWatchers.delete( doc );
			}
		}
	}, { once: true } );
};

register( {
	elementType: 'e-menu',
	id: 'e-menu-submenu-placement-preview-handler',
	callback: ( { element, signal } ) => {
		const { request, cancel } = createReplaceRequester( element );

		// The menu itself just re-rendered: its handlers re-ran on fresh nodes, so place whatever Submenu is open.
		request();

		element.addEventListener( ELEMENT_RENDERED_EVENT, ( event ) => {
			// The menu's own render is covered above, and its event can arrive after it because the canvas defers it
			// until the view is attached to the DOM.
			if ( event.detail?.element !== element ) {
				request();
			}
		}, { signal } );

		watchHead( element.ownerDocument, request, signal );

		if ( 'function' === typeof ResizeObserver ) {
			const resizeObserver = new ResizeObserver( request );

			resizeObserver.observe( element );
			signal.addEventListener( 'abort', () => resizeObserver.disconnect(), { once: true } );
		}

		signal.addEventListener( 'abort', cancel, { once: true } );
	},
} );
