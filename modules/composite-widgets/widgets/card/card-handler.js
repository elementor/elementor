import { registerBySelector } from '@elementor/frontend-handlers';

import { tilt } from './card-tilt';

const PART_CLASS_PREFIX = 'e-w-elementor_core_card__';
// `data-e-handler` is printed only for widgets with settings, and the card has none.
const CARD_SELECTOR = `.${ PART_CLASS_PREFIX }root`;
const TILT_CLASS = `${ PART_CLASS_PREFIX }root--hover--tilt`;
const ROOT_HOVERED_CLASS = 'e--root-hovered';
const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, iframe, video, audio, [role="button"], [tabindex], [contenteditable]';

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );
const prefersReducedMotion = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

// Core's link styles drop the browser's focus outline, and the whole card is the link anyway.
const FOCUS_STYLES = { outline: '2px solid #375efb', outlineOffset: '3px' };

const hasSelectedText = ( { ownerDocument } ) => Boolean( ownerDocument.defaultView.getSelection()?.toString() );

// A slot can hold another card, whose parts have the same classes.
const getOwnPart = ( card, part ) =>
	[ ...card.querySelectorAll( `.${ PART_CLASS_PREFIX }${ part }` ) ]
		.find( ( element ) => element.closest( CARD_SELECTOR ) === card );

/**
 * Sets inline styles and returns a function that puts back what was there.
 *
 * @param {HTMLElement}            element
 * @param {Record<string, string>} styles
 */
const setInlineStyles = ( element, styles ) => {
	const previous = Object.fromEntries( Object.keys( styles ).map( ( name ) => [ name, element.style[ name ] ] ) );

	Object.assign( element.style, styles );

	return () => Object.assign( element.style, previous );
};

/**
 * The title holds the card's link: a click anywhere else on the card is passed on to it.
 *
 * @param {HTMLElement} card
 * @param {AbortSignal} signal
 */
const followTitleLink = ( card, signal ) => {
	const link = getOwnPart( card, 'title' )?.querySelector( 'a, button' );

	if ( ! link ) {
		return () => {};
	}

	card.addEventListener( 'click', ( event ) => {
		const { target, ctrlKey, metaKey, shiftKey, altKey } = event;
		const interactive = target.closest( INTERACTIVE_SELECTOR );
		const isOwnControl = interactive && interactive !== card && card.contains( interactive );
		const isInNestedCard = target.closest( CARD_SELECTOR ) !== card;

		if ( event.defaultPrevented || isOwnControl || isInNestedCard || hasSelectedText( card ) ) {
			return;
		}

		link.dispatchEvent( new MouseEvent( 'click', {
			bubbles: true,
			cancelable: true,
			view: window,
			ctrlKey,
			metaKey,
			shiftKey,
			altKey,
		} ) );
	}, { signal } );

	let restoreOutline = () => {};

	link.addEventListener( 'focus', () => {
		if ( link.matches( ':focus-visible' ) ) {
			restoreOutline = setInlineStyles( card, FOCUS_STYLES );
		}
	}, { signal } );

	link.addEventListener( 'blur', () => {
		restoreOutline();
		restoreOutline = () => {};
	}, { signal } );

	const hasOwnCursor = 'auto' !== window.getComputedStyle( card ).cursor;
	const restoreCursor = hasOwnCursor ? () => {} : setInlineStyles( card, { cursor: 'pointer' } );

	return () => {
		restoreOutline();
		restoreCursor();
	};
};

/**
 * Styles can't react to the card being hovered from another part, so the image gets a state for the Zoom option. The
 * image is looked up on every change, because the editor can render it again while the card stays.
 *
 * @param {HTMLElement} card
 * @param {AbortSignal} signal
 */
const markImageOnHover = ( card, signal ) => {
	const setHovered = ( isHovered ) => getOwnPart( card, 'image' )?.classList.toggle( ROOT_HOVERED_CLASS, isHovered );

	card.addEventListener( 'pointerenter', ( { pointerType } ) => setHovered( 'touch' !== pointerType ), { signal } );
	card.addEventListener( 'pointerleave', () => setHovered( false ), { signal } );

	return () => setHovered( false );
};

registerBySelector( {
	id: 'e-card-handler',
	selector: CARD_SELECTOR,
	callback: ( { element: card, signal } ) => {
		const isEditor = isEditMode();
		const cleanups = [];

		if ( ! isEditor ) {
			cleanups.push( followTitleLink( card, signal ) );
		}

		if ( ! prefersReducedMotion() ) {
			cleanups.push( markImageOnHover( card, signal ) );

			// In the editor a card that follows the pointer is hard to click.
			if ( ! isEditor && card.classList.contains( TILT_CLASS ) ) {
				cleanups.push( tilt( card, signal ) );
			}
		}

		return () => cleanups.reverse().forEach( ( cleanup ) => cleanup() );
	},
} );
