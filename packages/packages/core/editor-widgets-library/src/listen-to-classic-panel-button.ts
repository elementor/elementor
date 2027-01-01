import { openLibrary } from './library-open-state';

const OPEN_BUTTON_SELECTOR = '[data-widgets-library-open]';

// The classic panel re-renders its templates, so the listener can't be attached to the button itself.
export function listenToClassicPanelButton() {
	document.addEventListener( 'click', ( { target } ) => {
		if ( target instanceof Element && target.closest( OPEN_BUTTON_SELECTOR ) ) {
			openLibrary();
		}
	} );
}
