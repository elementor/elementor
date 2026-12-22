import { registerBySelector } from '@elementor/frontend-handlers';

const CARD_SELECTOR = '[data-e-handler="elementor/card"]';
const PART_CLASS_PREFIX = 'e-w-elementor_card__';
const HOVERED_CLASS = 'e--hovered';
const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, iframe, video, audio, [role="button"], [tabindex], [contenteditable]';

const EASING = 'cubic-bezier(.2, .7, .3, 1)';
const MS_IN_SECOND = 1000;
const DEFAULT_SPEED_MS = 400; // The duration of the transition in the card's default styles.
const MAX_TILT_DEG = 8;
const TILT_PERSPECTIVE_PX = 900;
const ENTRANCE_DURATION_MS = 700;
const ENTRANCE_THRESHOLD = 0.1;
const ENTRANCE_OFFSETS = { fade: '0 0', slide_up: '0 40px' };

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );
const matches = ( query ) => window.matchMedia( query ).matches;

// Core's link styles drop the browser's focus outline, and the whole card is the link anyway.
const FOCUS_STYLES = { outline: '2px solid #375efb', outlineOffset: '3px' };

const hasSelectedText = ( { ownerDocument } ) => Boolean( ownerDocument.defaultView.getSelection()?.toString() );

const getPart = ( card, part ) => card.querySelector( `.${ PART_CLASS_PREFIX }${ part }` );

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
 * An empty container still takes the gap around it.
 *
 * @param {HTMLElement} card
 */
const hideEmptyContainers = ( card ) => {
	const isEmpty = ( container ) => [ ...container.children ].every( ( child ) => 'none' === child.style.display );

	const restores = [];

	// `actions` comes last: it is empty once the slot inside it is hidden and the button is gone.
	[ 'extra', 'extra_actions', 'actions' ].forEach( ( part ) => {
		const container = getPart( card, part );

		if ( container && isEmpty( container ) ) {
			restores.push( setInlineStyles( container, { display: 'none' } ) );
		}
	} );

	return () => restores.forEach( ( restore ) => restore() );
};

/**
 * In the editor, an empty slot next to the button has no width, so there is nowhere to drop an element. It fills the
 * rest of the row until it gets one.
 *
 * @param {HTMLElement} card
 */
const widenEmptySlot = ( card ) => {
	let restore = () => {};

	const update = () => {
		restore();

		const placeholder = getPart( card, 'extra_actions' )?.querySelector( ':scope > .elementor-empty-view' );

		restore = placeholder
			? setInlineStyles( placeholder.parentElement, { flexGrow: '1', minWidth: '80px' } )
			: () => {};
	};

	const observer = new MutationObserver( update );

	observer.observe( card, { childList: true, subtree: true } );
	update();

	return () => {
		observer.disconnect();
		restore();
	};
};

/**
 * The title holds the card's link: a click anywhere else on the card is passed on to it.
 *
 * @param {HTMLElement} card
 * @param {AbortSignal} signal
 */
const followTitleLink = ( card, signal ) => {
	const link = getPart( card, 'title' )?.querySelector( 'a, button' );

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

const applyTransition = ( element, speedMs ) => setInlineStyles( element, {
	transitionTimingFunction: EASING,
	// The default speed is left to the styles, so a transition set in the Style tab still applies.
	...( DEFAULT_SPEED_MS === speedMs ? {} : { transitionDuration: `${ speedMs }ms` } ),
} );

/**
 * The hovered look replaces a transform the user gave the part. This returns both combined, or null when the part has
 * no transform of its own.
 *
 * @param {HTMLElement} part
 */
const getCombinedTransform = ( part ) => {
	const ownTransform = window.getComputedStyle( part ).transform;

	if ( ! ownTransform || 'none' === ownTransform ) {
		return null;
	}

	const restoreTransition = setInlineStyles( part, { transition: 'none' } );

	part.classList.add( HOVERED_CLASS );

	const hoveredTransform = window.getComputedStyle( part ).transform;

	part.classList.remove( HOVERED_CLASS );

	// Reading a style applies the change above while there is still no transition.
	window.getComputedStyle( part ).transform; // eslint-disable-line no-unused-expressions
	restoreTransition();

	return `${ hoveredTransform } ${ ownTransform }`;
};

/**
 * The look of the hovered part is in the card's styles, as the `e--hovered` state.
 *
 * @param {HTMLElement}      card
 * @param {HTMLElement|null} movedPart
 * @param {number}           speedMs
 * @param {AbortSignal}      signal
 */
const toggleHoveredState = ( card, movedPart, speedMs, signal ) => {
	if ( ! movedPart ) {
		return () => {};
	}

	const combinedTransform = getCombinedTransform( movedPart );
	const restoreTransition = applyTransition( movedPart, speedMs );
	let restoreTransform = () => {};

	const leave = () => {
		movedPart.classList.remove( HOVERED_CLASS );
		restoreTransform();
	};

	onHover( card, signal, {
		enter: () => {
			movedPart.classList.add( HOVERED_CLASS );

			if ( combinedTransform ) {
				restoreTransform = setInlineStyles( movedPart, { transform: combinedTransform } );
			}
		},
		leave,
	} );

	return () => {
		leave();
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

	const lean = ( { clientX, clientY } ) => {
		if ( ! box ) {
			return;
		}

		const x = ( ( clientX - box.left ) / box.width ) - 0.5;
		const y = ( ( clientY - box.top ) / box.height ) - 0.5;

		card.style.transform = getTransform( -y * MAX_TILT_DEG, x * MAX_TILT_DEG );
	};

	onHover( card, signal, {
		enter: ( event ) => {
			// Measured once: the box of a leaning card would feed back into the angle.
			box = card.getBoundingClientRect();
			lean( event );
		},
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
	const body = getPart( card, 'body' );
	const media = getPart( card, 'media' );
	const isCover = media && 'absolute' === window.getComputedStyle( media ).position;

	if ( ! body || ! isCover || ! matches( '(hover: hover)' ) ) {
		return () => {};
	}

	const parts = [ 'text', 'extra', 'actions' ]
		.map( ( part ) => getPart( card, part ) )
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
			return toggleHoveredState( card, card, speedMs, signal );

		case 'zoom':
			return toggleHoveredState( card, getPart( card, 'image' ), speedMs, signal );

		case 'tilt':
			return tilt( card, speedMs, signal );

		case 'reveal':
			return revealText( card, speedMs, signal );

		default:
			return () => {};
	}
};

/**
 * A paused animation holds the first frame, so without this script the card is simply visible. It moves with
 * `translate`, which leaves the card's own transform alone.
 *
 * @param {HTMLElement} card
 * @param {string}      entrance
 */
const enterOnScroll = ( card, entrance ) => {
	const offset = ENTRANCE_OFFSETS[ entrance ];

	if ( ! offset ) {
		return () => {};
	}

	const animation = card.animate(
		[ { opacity: 0, translate: offset }, { translate: '0 0' } ],
		{ duration: ENTRANCE_DURATION_MS, easing: EASING },
	);

	animation.pause();

	const observer = new IntersectionObserver( ( entries ) => {
		if ( entries.some( ( { isIntersecting } ) => isIntersecting ) ) {
			observer.disconnect();
			animation.play();
		}
	}, { threshold: ENTRANCE_THRESHOLD } );

	observer.observe( card );

	return () => {
		observer.disconnect();
		animation.cancel();
	};
};

registerBySelector( {
	id: 'e-card-handler',
	selector: CARD_SELECTOR,
	callback: ( { element: card, signal, settings } ) => {
		const { hover, speed, entrance } = settings;
		const isEditor = isEditMode();
		const cleanups = [];

		if ( isEditor ) {
			cleanups.push( widenEmptySlot( card ) );
		} else {
			cleanups.push( hideEmptyContainers( card ), followTitleLink( card, signal ) );
		}

		// In the editor only the effects that hide nothing and stay still under the pointer run.
		const hasEditorPreview = [ 'lift', 'zoom' ].includes( hover );

		if ( ! matches( '(prefers-reduced-motion: reduce)' ) ) {
			if ( ! isEditor || hasEditorPreview ) {
				cleanups.push( applyHoverEffect( card, hover, getSpeedMs( speed ), signal ) );
			}

			if ( ! isEditor ) {
				cleanups.push( enterOnScroll( card, entrance ) );
			}
		}

		return () => cleanups.reverse().forEach( ( cleanup ) => cleanup() );
	},
} );
