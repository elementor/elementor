const MAX_TILT_DEG = 8;
const TILT_PERSPECTIVE_PX = 900;

// Interactions turn the element's transition off until their animation ends.
const isInteractionRunning = ( element ) => 'none' === element.style.transitionProperty;

/**
 * The card leans towards the pointer. The transition comes from the preset's styles.
 *
 * @param {HTMLElement} card
 * @param {AbortSignal} signal
 */
export const tilt = ( card, signal ) => {
	let ownTransform = null;
	let box = null;

	const reset = () => {
		box = null;
		card.style.transform = '';
	};

	const lean = ( { pointerType, clientX, clientY } ) => {
		if ( 'touch' === pointerType || isInteractionRunning( card ) ) {
			return;
		}

		// Both are read once, while the card is flat: a leaning card would feed back into them.
		if ( null === ownTransform ) {
			const { transform } = window.getComputedStyle( card );

			ownTransform = 'none' === transform ? '' : transform;
		}

		box = box ?? card.getBoundingClientRect();

		const x = ( ( clientX - box.left ) / box.width ) - 0.5;
		const y = ( ( clientY - box.top ) / box.height ) - 0.5;
		const rotateX = ( -y * MAX_TILT_DEG ).toFixed( 2 );
		const rotateY = ( x * MAX_TILT_DEG ).toFixed( 2 );

		card.style.transform = `perspective(${ TILT_PERSPECTIVE_PX }px) rotateX(${ rotateX }deg) rotateY(${ rotateY }deg) ${ ownTransform }`;
	};

	card.addEventListener( 'pointerenter', lean, { signal } );
	card.addEventListener( 'pointermove', lean, { signal } );
	card.addEventListener( 'pointerleave', reset, { signal } );

	return reset;
};
