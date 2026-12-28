import { STATE_CLASSES } from './handler-utils';

export const PAUSE_REASONS = Object.freeze( {
	OFF_SCREEN: 'off-screen',
	HIDDEN_TAB: 'hidden-tab',
	HOVER: 'hover',
	FOCUS: 'focus',
	USER: 'user',
} );

const PAUSING_POINTERS = [ 'touch', 'pen' ];
const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, [tabindex], [contenteditable]';

/**
 * Pauses a widget's clock whenever nobody should see it move: while it's off screen or its tab is hidden, while a
 * mouse hovers it (if `hover`), while something in it has focus, and between two taps on a touch screen, which can't
 * hover (WCAG 2.2.2). A tap on a link or a control in it still just does what it does. The element gets `e--paused`
 * while a tap holds it.
 *
 * @param {HTMLElement} element
 * @param {Object}      clock           From `createClock()`.
 * @param {Object}      options
 * @param {AbortSignal} options.signal  Removes the listeners and the observer.
 * @param {boolean}     [options.hover] Whether a mouse over it pauses it.
 */
export const bindAutoPause = ( element, clock, { signal, hover = true } ) => {
	const pauseWhile = ( isPaused, reason ) => ( isPaused ? clock.pause( reason ) : clock.resume( reason ) );
	const listen = ( target, type, listener ) => target.addEventListener( type, listener, { signal } );

	// Until the observer first reports, it isn't known to be on screen.
	clock.pause( PAUSE_REASONS.OFF_SCREEN );
	pauseWhile( document.hidden, PAUSE_REASONS.HIDDEN_TAB );

	const observer = new IntersectionObserver( ( entries ) => {
		pauseWhile( ! entries[ entries.length - 1 ].isIntersecting, PAUSE_REASONS.OFF_SCREEN );
	}, { threshold: 0 } );

	observer.observe( element );
	signal.addEventListener( 'abort', () => observer.disconnect(), { once: true } );

	listen( document, 'visibilitychange', () => pauseWhile( document.hidden, PAUSE_REASONS.HIDDEN_TAB ) );

	if ( hover ) {
		listen( element, 'pointerenter', ( { pointerType } ) => pauseWhile( 'mouse' === pointerType, PAUSE_REASONS.HOVER ) );
		listen( element, 'pointerleave', () => clock.resume( PAUSE_REASONS.HOVER ) );
	}

	listen( element, 'focusin', () => clock.pause( PAUSE_REASONS.FOCUS ) );
	listen( element, 'focusout', ( { relatedTarget } ) => pauseWhile( element.contains( relatedTarget ), PAUSE_REASONS.FOCUS ) );

	// The click's own `pointerType` can't be trusted: on iOS since Safari 18.2 a tap's click says `mouse` (WebKit bug
	// 282988). The press before it says what it was. A click from the keyboard has no press, so it's reset each time.
	let pressedWith = null;

	listen( element, 'pointerdown', ( { pointerType } ) => {
		pressedWith = pointerType;
	} );

	listen( element, 'click', ( { target } ) => {
		const pointerType = pressedWith;

		pressedWith = null;

		// `closest()` also reaches outside the element, and a focusable wrapper such as `<main tabindex="-1">` isn't a
		// control that was tapped. Nor is the element itself, if it has a `tabindex`.
		const control = target.closest( INTERACTIVE_SELECTOR );
		const isOwnControl = !! control && control !== element && element.contains( control );

		if ( ! PAUSING_POINTERS.includes( pointerType ) || isOwnControl ) {
			return;
		}

		const isPaused = ! clock.isPaused( PAUSE_REASONS.USER );

		pauseWhile( isPaused, PAUSE_REASONS.USER );
		element.classList.toggle( STATE_CLASSES.PAUSED, isPaused );
	} );

	signal.addEventListener( 'abort', () => element.classList.remove( STATE_CLASSES.PAUSED ), { once: true } );
};
