/**
 * The count: the motion of the widget, kept apart from its setup in the handler. It plays the part an entrance
 * interaction would, which free interactions can't do, so it runs in the handler: once a quarter of the widget is in
 * view, it counts from the start number to the end number, then leaves the number as the server printed it.
 */

const MS_IN_SECOND = 1000;
const IN_VIEW_THRESHOLD = 0.25;
const RESIZE_DEBOUNCE_MS = 150;

const BEZIER_ITERATIONS = 8;
const BEZIER_EPSILON = 1e-6;

// Interactions can listen to these on the widget. Their names are permanent, as in the definition.
const EVENT_COUNT_START = 'count-start';
const EVENT_COUNT_END = 'count-end';

const SPOKEN_ATTRIBUTE = 'data-e-animated-stat-spoken';
const SPOKEN_CSS = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0';

const clamp = ( value, min, max ) => Math.min( max, Math.max( min, value ) );

/**
 * A CSS `cubic-bezier()` timing function.
 *
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @return {function(number): number}
 */
export const cubicBezier = ( x1, y1, x2, y2 ) => {
	const curve = ( t, a, b ) => ( ( ( ( ( 1 - ( 3 * b ) + ( 3 * a ) ) * t ) + ( ( 3 * b ) - ( 6 * a ) ) ) * t ) + ( 3 * a ) ) * t;
	const slope = ( t, a, b ) => ( 3 * ( 1 - ( 3 * b ) + ( 3 * a ) ) * t * t ) + ( 2 * ( ( 3 * b ) - ( 6 * a ) ) * t ) + ( 3 * a );

	return ( progress ) => {
		if ( progress <= 0 || progress >= 1 ) {
			return clamp( progress, 0, 1 );
		}

		let t = progress;

		for ( let i = 0; i < BEZIER_ITERATIONS; i++ ) {
			const error = curve( t, x1, x2 ) - progress;
			const derivative = slope( t, x1, x2 );

			if ( Math.abs( error ) < BEZIER_EPSILON || Math.abs( derivative ) < BEZIER_EPSILON ) {
				break;
			}

			t -= error / derivative;
		}

		return curve( clamp( t, 0, 1 ), y1, y2 );
	};
};

// CSS `ease-in-out`: it starts and ends slowly.
export const ease = cubicBezier( 0.42, 0, 0.58, 1 );

/**
 * Layout pixels, not `getBoundingClientRect()`, which changes when the widget is rotated or scaled.
 *
 * @param {HTMLElement} row
 * @return {{width: number, height: number}}
 */
const measure = ( row ) => {
	const style = getComputedStyle( row );

	return { width: parseFloat( style.width ) || 0, height: parseFloat( style.height ) || 0 };
};

/**
 * While it counts, screen readers get a hidden copy of the final number and the counting one is hidden from them, and
 * the row holds the size it ends at, so nothing around it moves.
 *
 * @param {Object}                   params
 * @param {HTMLElement}              params.element   The widget, watched for coming into view.
 * @param {HTMLElement}              params.row
 * @param {HTMLElement}              params.number
 * @param {number}                   params.start
 * @param {number}                   params.end
 * @param {function(number): string} params.format
 * @param {number}                   params.duration  Seconds.
 * @param {number}                   params.delay     Seconds.
 * @param {AbortSignal}              params.signal
 * @param {Function}                 params.fireEvent The handler's `fireEvent()`. The count doesn't wait for effects.
 * @return {function(): void} Stops the count and puts the number back as the server printed it.
 */
export const startCount = ( { element, row, number, start, end, format, duration, delay, signal, fireEvent } ) => {
	const durationMs = duration * MS_IN_SECOND;
	const delayMs = delay * MS_IN_SECOND;

	let frame = null;
	let resizeTimer = null;
	let paint = null;
	let spoken = null;
	let isPrepared = false;
	let hasPlayed = false;

	const show = ( value ) => {
		const text = format( value );

		if ( number.textContent !== text ) {
			number.textContent = text;
		}
	};

	// Same-width digits, so the number doesn't shake while it counts. It stays on after, so the end doesn't jump.
	number.style.fontVariantNumeric = 'tabular-nums';

	const finish = () => {
		if ( null !== frame ) {
			cancelAnimationFrame( frame );
			frame = null;
		}

		if ( ! isPrepared ) {
			return;
		}

		show( end );
		number.removeAttribute( 'aria-hidden' );
		spoken?.remove();
		spoken = null;
		row.style.minWidth = '';
		row.style.minHeight = '';
		isPrepared = false;
	};

	// A number that grows holds the width it ends at from the start; one that shrinks slides to it. Never wider than the
	// row may be: the widths are measured once, and the window can get narrower meanwhile.
	const measurePaint = () => {
		const startSize = ( show( start ), measure( row ) );
		const endSize = ( show( end ), measure( row ) );
		const extraWidth = Math.max( 0, startSize.width - endSize.width );
		const holdWidth = ( width ) => {
			row.style.minWidth = `min(${ width }px, 100%)`;
		};

		// A long suffix can drop to a second line at the end: its place is kept from the start.
		if ( endSize.height > startSize.height ) {
			row.style.minHeight = `${ endSize.height }px`;
		}

		if ( endSize.width > startSize.width ) {
			holdWidth( endSize.width );
		}

		return ( progress ) => {
			show( start + ( ( end - start ) * progress ) );

			if ( extraWidth ) {
				holdWidth( endSize.width + ( extraWidth * ( 1 - progress ) ) );
			}
		};
	};

	// Puts the start number in place.
	const prepare = () => {
		paint = measurePaint();

		spoken = document.createElement( 'span' );
		spoken.setAttribute( SPOKEN_ATTRIBUTE, '' );
		spoken.style.cssText = SPOKEN_CSS;
		spoken.textContent = format( end );
		number.setAttribute( 'aria-hidden', 'true' );
		number.after( spoken );

		paint( 0 );
		isPrepared = true;
	};

	const play = () => {
		if ( ! isPrepared ) {
			prepare();
		}

		const startedAt = performance.now() + delayMs;
		let hasStarted = false;

		const step = ( now ) => {
			// The start number is already in place for the delay.
			if ( now < startedAt ) {
				frame = requestAnimationFrame( step );

				return;
			}

			if ( ! hasStarted ) {
				hasStarted = true;
				fireEvent( element, EVENT_COUNT_START );
			}

			const progress = clamp( ( now - startedAt ) / durationMs, 0, 1 );

			paint( ease( progress ) );

			if ( progress < 1 ) {
				frame = requestAnimationFrame( step );

				return;
			}

			frame = null;
			finish();
			fireEvent( element, EVENT_COUNT_END );
		};

		frame = requestAnimationFrame( step );
	};

	// It counts once, when a quarter of it is in view. Until then, out of view, it waits on the start number.
	const observer = new IntersectionObserver( ( entries ) => {
		const entry = entries[ entries.length - 1 ];

		// A report already on its way when it stopped watching.
		if ( hasPlayed ) {
			return;
		}

		if ( entry.isIntersecting && entry.intersectionRatio >= IN_VIEW_THRESHOLD ) {
			hasPlayed = true;
			observer.disconnect();
			window.removeEventListener( 'resize', remeasure );
			play();

			return;
		}

		if ( ! entry.isIntersecting && ! isPrepared ) {
			prepare();
		}
	}, { threshold: IN_VIEW_THRESHOLD } );

	// A count that waits out of view measured its sizes at the old window size.
	function remeasure() {
		clearTimeout( resizeTimer );
		resizeTimer = setTimeout( () => {
			if ( isPrepared && null === frame ) {
				finish();
				prepare();
			}
		}, RESIZE_DEBOUNCE_MS );
	}

	observer.observe( element );
	window.addEventListener( 'resize', remeasure, { signal } );

	return () => {
		observer.disconnect();
		clearTimeout( resizeTimer );
		finish();
		number.style.fontVariantNumeric = '';
	};
};
