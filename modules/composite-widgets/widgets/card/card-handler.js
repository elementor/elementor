import { registerWidgetHandler } from '@elementor/frontend-handlers';

const WIDGET_ID = 'elementor/core/card';
const ROOT_HOVERED_CLASS = 'e--root-hovered';

const prefersReducedMotion = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

/**
 * Styles can't react to the card being hovered from another part, so the image gets a state for the Zoom option. The
 * image is looked up on every change, because the editor can render it again while the card stays. `getParts` leaves
 * out the image of a card inside the slot.
 */
registerWidgetHandler( WIDGET_ID, ( { element: card, signal, getParts } ) => {
	if ( prefersReducedMotion() ) {
		return;
	}

	const setHovered = ( isHovered ) =>
		getParts( 'image' ).forEach( ( image ) => image.classList.toggle( ROOT_HOVERED_CLASS, isHovered ) );

	card.addEventListener( 'pointerenter', ( { pointerType } ) => setHovered( 'touch' !== pointerType ), { signal } );
	card.addEventListener( 'pointerleave', () => setHovered( false ), { signal } );

	return () => setHovered( false );
} );
