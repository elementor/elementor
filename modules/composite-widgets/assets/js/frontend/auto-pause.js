export const PAUSE_REASONS = Object.freeze( {
	OFF_SCREEN: 'off-screen',
	HIDDEN_TAB: 'hidden-tab',
	HOVER: 'hover',
	FOCUS: 'focus',
	USER: 'user',
} );

/**
 * Pauses a widget's motion whenever nobody should see it move: while it's off screen or its tab is hidden, while a
 * mouse hovers it (if `hover`), and while something in it has keyboard focus. Focus from a click or a tap doesn't
 * count, or a followed link would leave the widget frozen.
 *
 * Touch screens can't hover, so a widget also needs a way to pause there (WCAG 2.2.2), such as `bindTapToPause()`.
 *
 * @param {HTMLElement} element
 * @param {Object}      clock           From `createClock()`, or anything with `pause( reason )` and `resume( reason )`.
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

	listen( element, 'focusin', ( { target } ) => pauseWhile( target.matches( ':focus-visible' ), PAUSE_REASONS.FOCUS ) );
	// Focus that only moves inside the element is followed by a `focusin`, which decides again.
	listen( element, 'focusout', () => clock.resume( PAUSE_REASONS.FOCUS ) );
};
