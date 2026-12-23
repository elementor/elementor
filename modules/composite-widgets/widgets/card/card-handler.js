import { registerBySelector } from '@elementor/frontend-handlers';

const CARD_SELECTOR = '[data-e-handler="elementor/card"]';
const PART_CLASS_PREFIX = 'e-w-elementor_card__';
const ROOT_HOVERED_CLASS = 'e--root-hovered';
const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, iframe, video, audio, [role="button"], [tabindex], [contenteditable]';

const EASING = 'cubic-bezier(.2, .7, .3, 1)';
const MS_IN_SECOND = 1000;
const DEFAULT_SPEED_MS = 400; // The duration of the transition in the card's default styles.
const MAX_TILT_DEG = 8;
const TILT_PERSPECTIVE_PX = 900;

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );
const matches = ( query ) => window.matchMedia( query ).matches;

// Core's link styles drop the browser's focus outline, and the whole card is the link anyway.
const FOCUS_STYLES = { outline: '2px solid #375efb', outlineOffset: '3px' };

const hasSelectedText = ( { ownerDocument } ) => Boolean( ownerDocument.defaultView.getSelection()?.toString() );

// A slot can hold another card, whose parts have the same classes.
const getOwnPart = ( card, part ) =>
	[ ...card.querySelectorAll( `.${ PART_CLASS_PREFIX }${ part }` ) ]
		.find( ( element ) => element.closest( CARD_SELECTOR ) === card );

const getSpeedMs = ( speed ) => {
	const { size, unit } = speed ?? {};
	const duration = Number( size );

	if ( ! Number.isFinite( duration ) || duration <= 0 ) {
		return DEFAULT_SPEED_MS;
	}

	return 'ms' === unit ? duration : duration * MS_IN_SECOND;
};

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

const onHover = ( card, signal, { enter, leave } ) => {
	card.addEventListener( 'pointerenter', ( event ) => {
		if ( 'touch' !== event.pointerType ) {
			enter( event );
		}
	}, { signal } );

	card.addEventListener( 'pointerleave', leave, { signal } );
};

const getTransitionStyles = ( speedMs ) => ( {
	transitionTimingFunction: EASING,
	// The default speed is left to the styles, so a transition set in the Style tab still applies.
	...( DEFAULT_SPEED_MS === speedMs ? {} : { transitionDuration: `${ speedMs }ms` } ),
} );

const applyTransition = ( element, speedMs ) => setInlineStyles( element, getTransitionStyles( speedMs ) );

// Interactions turn the element's transition off until their animation ends.
const isInteractionRunning = ( element ) => 'none' === element.style.transitionProperty;

/**
 * An interaction that ended on the element leaves `transform: none` behind, which wins over the hovered state's
 * transform, and drops the inline transition.
 *
 * @param {HTMLElement} element
 * @param {number}      speedMs
 */
const recoverFromInteraction = ( element, speedMs ) => {
	if ( 'none' === element.style.transform ) {
		element.style.transform = '';
	}

	Object.assign( element.style, getTransitionStyles( speedMs ) );
};

/**
 * The look of the hovered part is in the card's styles, as the `e--root-hovered` state. The part is looked up on every
 * toggle, because the editor can render it again while the card stays.
 *
 * @param {HTMLElement} card
 * @param {Function}    getMovedPart
 * @param {number}      speedMs
 * @param {AbortSignal} signal
 */
const toggleHoveredState = ( card, getMovedPart, speedMs, signal ) => {
	const setHovered = ( isHovered ) => getMovedPart()?.classList.toggle( ROOT_HOVERED_CLASS, isHovered );
	const movedPart = getMovedPart();
	const restoreTransition = movedPart ? applyTransition( movedPart, speedMs ) : () => {};
	const recover = () => {
		const part = getMovedPart();

		if ( part && ! isInteractionRunning( part ) ) {
			recoverFromInteraction( part, speedMs );
		}
	};

	onHover( card, signal, {
		enter: () => {
			recover();
			setHovered( true );
		},
		leave: () => setHovered( false ),
	} );

	// The card can slide in under a resting pointer, and then its interaction ends while it is already hovered.
	card.addEventListener( 'pointermove', recover, { signal } );

	return () => {
		setHovered( false );
		restoreTransition();
	};
};

const tilt = ( card, speedMs, signal ) => {
	const ownTransform = window.getComputedStyle( card ).transform;
	const suffix = 'none' === ownTransform ? '' : ` ${ ownTransform }`;
	const getTransform = ( rotateX, rotateY ) =>
		`perspective(${ TILT_PERSPECTIVE_PX }px) rotateX(${ rotateX.toFixed( 2 ) }deg) rotateY(${ rotateY.toFixed( 2 ) }deg)${ suffix }`;

	const restoreTransition = applyTransition( card, speedMs );
	const restoreTransform = setInlineStyles( card, { transform: getTransform( 0, 0 ) } );
	let box = null;

	const lean = ( { pointerType, clientX, clientY } ) => {
		if ( 'touch' === pointerType || isInteractionRunning( card ) ) {
			return;
		}

		if ( ! box ) {
			// Measured once: the box of a leaning card would feed back into the angle.
			box = card.getBoundingClientRect();
			recoverFromInteraction( card, speedMs );
		}

		const x = ( ( clientX - box.left ) / box.width ) - 0.5;
		const y = ( ( clientY - box.top ) / box.height ) - 0.5;

		card.style.transform = getTransform( -y * MAX_TILT_DEG, x * MAX_TILT_DEG );
	};

	onHover( card, signal, {
		enter: lean,
		leave: () => {
			box = null;
			card.style.transform = getTransform( 0, 0 );
		},
	} );

	card.addEventListener( 'pointermove', lean, { signal } );

	return () => {
		restoreTransform();
		restoreTransition();
	};
};

/**
 * Only the title shows until the card is hovered or focused. Works where the card keeps its size meanwhile: the
 * cover layout. Skipped on touch screens, where nothing would open it.
 *
 * @param {HTMLElement} card
 * @param {number}      speedMs
 * @param {AbortSignal} signal
 */
const revealText = ( card, speedMs, signal ) => {
	const body = getOwnPart( card, 'body' );
	const media = getOwnPart( card, 'media' );
	const isCover = media && 'absolute' === window.getComputedStyle( media ).position;

	if ( ! body || ! isCover || ! matches( '(hover: hover)' ) ) {
		return () => {};
	}

	const parts = [ 'text', 'extra', 'actions' ]
		.map( ( part ) => getOwnPart( card, part ) )
		.filter( ( part ) => part?.offsetHeight );
	const gap = parseFloat( window.getComputedStyle( body ).rowGap ) || 0;
	const closedStyles = { height: '0px', marginTop: `${ -gap }px`, opacity: '0', overflow: 'hidden' };
	const getFrame = ( part ) => {
		const { height, marginTop, opacity } = window.getComputedStyle( part );

		return { height, marginTop, opacity, overflow: 'hidden' };
	};

	const animations = new Map();
	let restores = [];
	let isHovered = false;
	let isFocused = false;
	let isOpen = true;

	const setOpen = ( shouldOpen ) => {
		if ( shouldOpen ) {
			restores.forEach( ( restore ) => restore() );
			restores = [];
		} else {
			restores = parts.map( ( part ) => setInlineStyles( part, closedStyles ) );
		}

		isOpen = shouldOpen;
	};

	const update = () => {
		const shouldOpen = isHovered || isFocused;

		if ( shouldOpen === isOpen ) {
			return;
		}

		const startFrames = parts.map( getFrame );

		animations.forEach( ( animation ) => animation.cancel() );
		setOpen( shouldOpen );

		const endFrames = parts.map( getFrame );

		parts.forEach( ( part, index ) => {
			animations.set( part, part.animate( [ startFrames[ index ], endFrames[ index ] ], { duration: speedMs, easing: EASING } ) );
		} );
	};

	setOpen( false );

	onHover( card, signal, {
		enter: () => {
			isHovered = true;
			update();
		},
		leave: () => {
			isHovered = false;
			update();
		},
	} );

	card.addEventListener( 'focusin', ( { target } ) => {
		if ( target.matches( ':focus-visible' ) ) {
			isFocused = true;
			update();
		}
	}, { signal } );

	card.addEventListener( 'focusout', ( { relatedTarget } ) => {
		if ( ! card.contains( relatedTarget ) ) {
			isFocused = false;
			update();
		}
	}, { signal } );

	return () => {
		animations.forEach( ( animation ) => animation.cancel() );
		setOpen( true );
	};
};

const applyHoverEffect = ( card, effect, speedMs, signal ) => {
	switch ( effect ) {
		case 'lift':
			return toggleHoveredState( card, () => card, speedMs, signal );

		case 'zoom':
			return toggleHoveredState( card, () => getOwnPart( card, 'image' ), speedMs, signal );

		case 'tilt':
			return tilt( card, speedMs, signal );

		case 'reveal':
			return revealText( card, speedMs, signal );

		default:
			return () => {};
	}
};

registerBySelector( {
	id: 'e-card-handler',
	selector: CARD_SELECTOR,
	callback: ( { element: card, signal, settings } ) => {
		const { hover, speed } = settings;
		const isEditor = isEditMode();
		const cleanups = [];

		if ( ! isEditor ) {
			cleanups.push( followTitleLink( card, signal ) );
		}

		// In the editor only the effects that hide nothing and stay still under the pointer run.
		const hasEditorPreview = [ 'lift', 'zoom' ].includes( hover );

		if ( ! matches( '(prefers-reduced-motion: reduce)' ) && ( ! isEditor || hasEditorPreview ) ) {
			cleanups.push( applyHoverEffect( card, hover, getSpeedMs( speed ), signal ) );
		}

		return () => cleanups.reverse().forEach( ( cleanup ) => cleanup() );
	},
} );
