import { registerBySelector } from '@elementor/frontend-handlers';

const PART_CLASS_PREFIX = 'e-w-elementor_core_card__';
// `data-e-handler` is printed only for widgets with settings, and the card has none.
const CARD_SELECTOR = `.${ PART_CLASS_PREFIX }root`;
const ROOT_HOVERED_CLASS = 'e--root-hovered';

const prefersReducedMotion = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

// A slot can hold another card, whose image has the same class.
const getOwnImage = ( card ) =>
	[ ...card.querySelectorAll( `.${ PART_CLASS_PREFIX }image` ) ]
		.find( ( image ) => image.closest( CARD_SELECTOR ) === card );

/**
 * Styles can't react to the card being hovered from another part, so the image gets a state for the Zoom option. The
 * image is looked up on every change, because the editor can render it again while the card stays.
 */
registerBySelector( {
	id: 'e-card-handler',
	selector: CARD_SELECTOR,
	callback: ( { element: card, signal } ) => {
		if ( prefersReducedMotion() ) {
			return;
		}

		const setHovered = ( isHovered ) => getOwnImage( card )?.classList.toggle( ROOT_HOVERED_CLASS, isHovered );

		card.addEventListener( 'pointerenter', ( { pointerType } ) => setHovered( 'touch' !== pointerType ), { signal } );
		card.addEventListener( 'pointerleave', () => setHovered( false ), { signal } );

		return () => setHovered( false );
	},
} );
