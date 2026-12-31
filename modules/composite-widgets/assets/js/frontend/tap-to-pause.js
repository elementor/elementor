import { PAUSE_REASONS } from './auto-pause';
import { STATE_CLASSES } from './handler-utils';

const PAUSING_POINTERS = [ 'touch', 'pen' ];
const INTERACTIVE_SELECTOR = [
	'a[href]', 'button', 'input', 'select', 'textarea', 'label', 'summary', 'audio', 'video',
	'[role="button"]',
	'[contenteditable]:not([contenteditable="false"])',
	'[tabindex]:not([tabindex="-1"])',
].join( ', ' );

/**
 * Pauses a widget's motion between two taps on a touch screen, which can't hover (WCAG 2.2.2). A tap on a link or a
 * control in it still just does what it does. The element gets `e--paused` while a tap holds it.
 *
 * This suits widgets that are mostly text. One that's full of links leaves little to tap, and needs a pause button.
 *
 * @param {HTMLElement} element
 * @param {Object}      clock          From `createClock()`, or anything with `pause( reason )`, `resume( reason )` and
 *                                     `isPaused( reason )`.
 * @param {Object}      options
 * @param {AbortSignal} options.signal Removes the listeners and the class.
 */
export const bindTapToPause = ( element, clock, { signal } ) => {
	const listen = ( type, listener ) => element.addEventListener( type, listener, { signal } );

	// The click's own `pointerType` can't be trusted: on iOS since Safari 18.2 a tap's click says `mouse` (WebKit bug
	// 282988). The press before it says what it was. A click from the keyboard has no press, so it's reset each time.
	let pressedWith = null;

	listen( 'pointerdown', ( { pointerType } ) => {
		pressedWith = pointerType;
	} );

	listen( 'click', ( { target } ) => {
		const pointerType = pressedWith;

		pressedWith = null;

		// `closest()` also reaches outside the element, and a focusable wrapper isn't a control that was tapped. Nor is
		// the element itself, if it has a `tabindex`.
		const control = target.closest( INTERACTIVE_SELECTOR );
		const isOwnControl = !! control && control !== element && element.contains( control );

		if ( ! PAUSING_POINTERS.includes( pointerType ) || isOwnControl ) {
			return;
		}

		const isPaused = ! clock.isPaused( PAUSE_REASONS.USER );

		if ( isPaused ) {
			clock.pause( PAUSE_REASONS.USER );
		} else {
			clock.resume( PAUSE_REASONS.USER );
		}

		element.classList.toggle( STATE_CLASSES.PAUSED, isPaused );
	} );

	signal.addEventListener( 'abort', () => element.classList.remove( STATE_CLASSES.PAUSED ), { once: true } );
};
