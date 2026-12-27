import { registerBySelector } from '@elementor/frontend-handlers';

const HEADLINE_SELECTOR = '[data-e-handler="elementor/core/rotating-headline"]';
const PART_CLASS_PREFIX = 'e-w-elementor_core_rotating-headline__';
const LONGEST_WORD_CLASS = `${ PART_CLASS_PREFIX }words--space--longest`;
const CURRENT_CLASS = 'e--current';
const EDITABLE_CLASS = 'elementor-element-editable';
const LAYER_ATTRIBUTE = 'data-e-rotating-headline-layer';
const ZERO_WIDTH_SPACE = '\u200b';

const EASE_IN = 'cubic-bezier(0.22, 0.7, 0.2, 1)';
const EASE_OUT = 'cubic-bezier(0.4, 0, 0.2, 1)';
const MS_IN_SECOND = 1000;
const MAX_SPEED_SECONDS = 3;
const PAUSED_RETRY_SECONDS = 0.3;
const OUT_DURATION_RATIO = 0.9;
const FADE_IN_DELAY_RATIO = 0.4;
const CURSOR_BLINK_MS = 1000;
const MIN_SECONDS_PER_LETTER = 0.025;
const MAX_SECONDS_PER_LETTER = 0.12;

const DEFAULTS = {
	animation: 'slide_up',
	interval: 2.5,
	speed: 0.5,
	loop: true,
	cursor: true,
	pauseOnHover: true,
};

const SLIDE_DIRECTIONS = { slide_up: 1, slide_down: -1 };

const VISUALLY_HIDDEN = {
	position: 'absolute',
	width: '1px',
	height: '1px',
	margin: '0',
	padding: '0',
	overflow: 'hidden',
	clipPath: 'inset(50%)',
	whiteSpace: 'nowrap',
	border: '0',
};

const CURSOR_STYLES = {
	display: 'inline-block',
	width: '0.06em',
	height: '0.85em',
	marginInlineStart: '0.06em',
	verticalAlign: '-0.08em',
	background: 'currentColor',
};

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );
const prefersReducedMotion = () => window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

const getText = ( element ) => ( element ? element.textContent.replaceAll( ZERO_WIDTH_SPACE, '' ).trim() : '' );

const getSeconds = ( value, fallback ) => {
	const { size, unit } = value && 'object' === typeof value ? value : { size: value };
	const seconds = Number( size ) / ( 'ms' === unit ? MS_IN_SECOND : 1 );

	return Number.isFinite( seconds ) && seconds > 0 ? seconds : fallback;
};

const getBoolean = ( value, fallback ) => ( 'boolean' === typeof value ? value : fallback );

const getOptions = ( settings ) => ( {
	animation: 'string' === typeof settings.animation && settings.animation ? settings.animation : DEFAULTS.animation,
	interval: getSeconds( settings.interval, DEFAULTS.interval ),
	speed: Math.min( MAX_SPEED_SECONDS, getSeconds( settings.speed, DEFAULTS.speed ) ),
	loop: getBoolean( settings.loop, DEFAULTS.loop ),
	cursor: getBoolean( settings.cursor, DEFAULTS.cursor ),
	pauseOnHover: getBoolean( settings.pause_on_hover, DEFAULTS.pauseOnHover ),
} );

const getParts = ( headline, part ) => [ ...headline.querySelectorAll( `.${ PART_CLASS_PREFIX }${ part }` ) ];

/**
 * Remembers the inline styles and attributes the handler touches, so the cleanup can put them back.
 */
const createRestorer = () => {
	const styles = new Map();
	const attributes = new Map();
	const unstyled = new Set();

	return {
		style( element, values ) {
			const previous = styles.get( element ) ?? {};

			if ( ! styles.has( element ) && ! element.hasAttribute( 'style' ) ) {
				unstyled.add( element );
			}

			Object.keys( values ).forEach( ( name ) => {
				if ( ! ( name in previous ) ) {
					previous[ name ] = element.style[ name ];
				}
			} );

			styles.set( element, previous );
			Object.assign( element.style, values );
		},
		attribute( element, name, value ) {
			const previous = attributes.get( element ) ?? {};

			if ( ! ( name in previous ) ) {
				previous[ name ] = element.getAttribute( name );
			}

			attributes.set( element, previous );
			element.setAttribute( name, value );
		},
		restore() {
			styles.forEach( ( previous, element ) => {
				Object.assign( element.style, previous );

				if ( unstyled.has( element ) && ! element.style.cssText ) {
					element.removeAttribute( 'style' );
				}
			} );
			attributes.forEach( ( previous, element ) => Object.entries( previous ).forEach( ( [ name, value ] ) => {
				if ( null === value ) {
					element.removeAttribute( name );
				} else {
					element.setAttribute( name, value );
				}
			} ) );
		},
	};
};

/**
 * The parts are looked up on every change in the editor, because it can render a word again while the headline stays.
 *
 * @param {HTMLElement} headline
 */
const getStructure = ( headline ) => {
	const box = getParts( headline, 'words' )[ 0 ];

	return {
		box,
		before: getParts( headline, 'before' )[ 0 ],
		after: getParts( headline, 'after' )[ 0 ],
		words: box ? getParts( box, 'word' ) : [],
	};
};

const fitsEachWord = ( box ) => ! box.classList.contains( LONGEST_WORD_CLASS );

/**
 * Shows the word at `index`. With "Fit each word" the others leave the layout, so a longer hidden word can't push the
 * box past the edge; with "Longest word" they keep their space.
 *
 * @param {HTMLElement[]} words
 * @param {number}        index
 * @param {boolean}       fit
 * @param {Object}        restorer
 */
const showWord = ( words, index, fit, restorer ) => words.forEach( ( word, position ) => {
	const isCurrent = position === index;

	if ( word.classList.contains( CURRENT_CLASS ) !== isCurrent ) {
		word.classList.toggle( CURRENT_CLASS, isCurrent );
	}

	restorer.style( word, { display: isCurrent || ! fit ? '' : 'none' } );
} );

const hideEmptyTexts = ( texts, restorer ) => texts.forEach( ( text ) => {
	if ( text && ! getText( text ) ) {
		restorer.style( text, { display: 'none' } );
	}
} );

/**
 * Whether the part, or the editor's wrapper around it, is the one selected, and not something it sits in.
 *
 * @param {HTMLElement} part
 * @param {HTMLElement} container The element the part sits in.
 */
const isBeingEdited = ( part, container ) => (
	part.classList.contains( EDITABLE_CLASS ) || part.closest( `.${ EDITABLE_CLASS }` ) !== container.closest( `.${ EDITABLE_CLASS }` )
);

/**
 * Hides an empty text before or after, and shows it again once it has text or is selected. Editing a text in place
 * empties it for a moment, so it is checked again on every change instead of once.
 *
 * @param {HTMLElement[]} texts
 * @param {HTMLElement}   headline
 * @param {Object}        restorer
 */
const toggleEmptyTexts = ( texts, headline, restorer ) => texts.forEach( ( text ) => {
	if ( ! text ) {
		return;
	}

	const isShown = getText( text ) || isBeingEdited( text, headline );

	if ( ! isShown || 'none' === text.style.display ) {
		restorer.style( text, { display: isShown ? '' : 'none' } );
	}
} );

/**
 * In the editor nothing moves: the word being edited shows, or else the first one with text.
 *
 * @param {HTMLElement} headline
 * @param {AbortSignal} signal
 */
const previewInEditor = ( headline, signal ) => {
	const restorer = createRestorer();

	const update = () => {
		const { box, before, after, words } = getStructure( headline );

		if ( ! box ) {
			return;
		}

		const edited = words.findIndex( ( word ) => isBeingEdited( word, box ) );
		const first = words.findIndex( ( word ) => getText( word ) );

		toggleEmptyTexts( [ before, after ], headline, restorer );
		showWord( words, edited >= 0 ? edited : Math.max( first, 0 ), fitsEachWord( box ), restorer );
	};

	const observer = new MutationObserver( update );

	observer.observe( headline, { subtree: true, childList: true, attributes: true, attributeFilter: [ 'class' ] } );
	signal.addEventListener( 'abort', () => observer.disconnect() );
	update();

	return () => {
		observer.disconnect();
		getStructure( headline ).words.forEach( ( word ) => word.classList.remove( CURRENT_CLASS ) );
		restorer.restore();
	};
};

/**
 * One heading for screen readers, with every word read once. Commas only: no English "or" in a Hebrew headline.
 *
 * @param {HTMLElement}   headline
 * @param {Object}        parts
 * @param {HTMLElement[]} words
 * @param {Object}        restorer
 */
const announceAsHeading = ( headline, parts, words, restorer ) => {
	const { before, after } = parts;
	const label = document.createElement( 'span' );

	label.setAttribute( LAYER_ATTRIBUTE, 'label' );
	label.textContent = [ getText( before ), words.map( getText ).join( ', ' ), getText( after ) ].filter( Boolean ).join( ' ' );
	Object.assign( label.style, VISUALLY_HIDDEN );

	if ( ! headline.hasAttribute( 'role' ) ) {
		restorer.attribute( headline, 'role', 'heading' );
		restorer.attribute( headline, 'aria-level', '2' );
	}

	[ ...headline.children ].forEach( ( child ) => restorer.attribute( child, 'aria-hidden', 'true' ) );
	headline.prepend( label );

	return () => label.remove();
};

const getKeyframes = ( animation, isIncoming ) => {
	const [ from, to ] = isIncoming ? [ 0, 1 ] : [ 1, 0 ];
	const opacity = [ from, to ];

	if ( animation in SLIDE_DIRECTIONS ) {
		const offset = `0 ${ SLIDE_DIRECTIONS[ animation ] * ( isIncoming ? 100 : -100 ) }%`;

		return { opacity, translate: isIncoming ? [ offset, '0 0' ] : [ '0 0', offset ] };
	}

	if ( 'blur' === animation ) {
		return {
			opacity,
			filter: isIncoming ? [ 'blur(0.12em)', 'blur(0)' ] : [ 'blur(0)', 'blur(0.12em)' ],
			translate: isIncoming ? [ '0 25%', '0 0' ] : [ '0 0', '0 -25%' ],
		};
	}

	if ( 'flip' === animation ) {
		return { opacity, rotate: isIncoming ? [ 'x 90deg', 'x 0deg' ] : [ 'x 0deg', 'x -90deg' ] };
	}

	return { opacity };
};

/**
 * Splits each word into letters for the Type animation, and returns a function that puts the words back.
 *
 * @param {HTMLElement[]} words
 */
const splitIntoLetters = ( words ) => {
	const originals = words.map( ( word ) => word.innerHTML );

	const letters = words.map( ( word ) => {
		const text = getText( word );

		word.textContent = ZERO_WIDTH_SPACE;

		return [ ...text ].map( ( character ) => {
			const letter = document.createElement( 'span' );

			letter.textContent = character;
			word.appendChild( letter );

			return letter;
		} );
	} );

	return {
		letters,
		restore: () => words.forEach( ( word, index ) => {
			word.innerHTML = originals[ index ];
		} ),
	};
};

/**
 * @param {HTMLElement} headline
 * @param {Object}      settings
 * @param {AbortSignal} signal
 */
const rotate = ( headline, settings, signal ) => {
	const parts = getStructure( headline );
	const { box } = parts;

	if ( ! box ) {
		return () => {};
	}

	const options = getOptions( settings );
	const isTyping = 'type' === options.animation;
	const restorer = createRestorer();
	const cleanups = [ () => restorer.restore() ];
	const cleanup = () => cleanups.reverse().forEach( ( callback ) => callback() );

	hideEmptyTexts( [ parts.before, parts.after ], restorer );

	parts.words.forEach( ( word ) => {
		restorer.style( word, { overflowWrap: 'anywhere' } );

		if ( ! getText( word ) ) {
			restorer.style( word, { display: 'none' } );
		}
	} );

	const words = parts.words.filter( getText );

	if ( ! words.length ) {
		return cleanup;
	}

	const fit = fitsEachWord( box );
	const isCalm = prefersReducedMotion();

	cleanups.push( announceAsHeading( headline, parts, words, restorer ) );
	cleanups.push( () => parts.words.forEach( ( word ) => word.classList.remove( CURRENT_CLASS ) ) );

	let index = 0;
	let isSwapping = false;
	let timer = null;

	const animations = new Set();
	const play = ( element, keyframes, timing ) => {
		const animation = element.animate( keyframes, timing );
		const forget = () => animations.delete( animation );

		animations.add( animation );
		animation.finished.then( forget, forget );

		return animation;
	};

	const later = ( callback, seconds ) => {
		clearTimeout( timer );
		timer = setTimeout( callback, seconds * MS_IN_SECOND );
	};

	cleanups.push( () => {
		clearTimeout( timer );
		animations.forEach( ( animation ) => animation.cancel() );
	} );

	/**
	 * Measures the word at its free width (it may wrap on a narrow screen), then eases the box to it. The computed
	 * width is not rounded down like `offsetWidth`, so the last letter is never shaved.
	 *
	 * @param {boolean} isSmooth
	 */
	const fitBox = ( isSmooth ) => {
		if ( ! fit || isTyping ) {
			return 0;
		}

		const previous = box.style.width;

		box.style.transition = 'none';
		box.style.width = '';

		const width = Math.ceil( parseFloat( window.getComputedStyle( words[ index ] ).width ) ) || words[ index ].offsetWidth;

		box.style.width = previous;
		void box.offsetWidth; // Applies the old width, so the transition starts from it.
		restorer.style( box, {
			transition: isSmooth && ! isCalm ? `width ${ options.speed }s ${ EASE_IN }` : 'none',
			width: `${ width }px`,
		} );

		return width;
	};

	showWord( words, index, fit, restorer );
	fitBox( false );

	const resizeObserver = new ResizeObserver( () => {
		if ( ! isSwapping ) {
			fitBox( false );
		}
	} );

	words.forEach( ( word ) => resizeObserver.observe( word ) );
	document.fonts?.ready?.then( () => ! signal.aborted && fitBox( false ) );
	cleanups.push( () => resizeObserver.disconnect() );

	if ( words.length < 2 || isCalm ) {
		return cleanup;
	}

	let isVisible = false;
	let isHovered = false;
	let isFocused = false;
	let hasStarted = false;

	const isPaused = () => ! isVisible || isHovered || isFocused || document.hidden;
	const isLastStop = () => ! options.loop && index === words.length - 1;

	const freeWidth = ( word ) => {
		word.style.width = '';
		word.style.maxWidth = '';
	};

	let settleSwap = null;

	const swap = () => {
		// A busy or throttled tab can run the last change late: it ends now, so its cleanup can't undo this one.
		settleSwap?.( true );

		const outgoing = words[ index ];

		index = ( index + 1 ) % words.length;

		const incoming = words[ index ];
		const { animation, speed } = options;

		isSwapping = true;

		if ( animation in SLIDE_DIRECTIONS ) {
			restorer.style( box, { clipPath: 'inset(-0.05em -100vw 0 -100vw)' } );
		}

		if ( 'flip' === animation ) {
			restorer.style( box, { perspective: '4em' } );
		}

		if ( fit ) {
			// While the box eases to the new width, the wider word is clipped sideways instead of widening the page.
			restorer.style( box, { overflowX: 'clip' } );
			// Both words keep their own width while the box eases, so neither wraps to a second line mid-change.
			restorer.style( outgoing, {
				width: `${ Math.ceil( parseFloat( window.getComputedStyle( outgoing ).width ) ) }px`,
				maxWidth: 'none',
			} );
		}

		outgoing.classList.remove( CURRENT_CLASS );
		incoming.classList.add( CURRENT_CLASS );
		restorer.style( incoming, { display: '' } );

		const isFading = 'fade' === animation || 'flip' === animation;
		const out = play( outgoing, getKeyframes( animation, false ), {
			duration: speed * MS_IN_SECOND * OUT_DURATION_RATIO,
			easing: EASE_OUT,
		} );
		const into = play( incoming, getKeyframes( animation, true ), {
			duration: speed * MS_IN_SECOND,
			easing: EASE_IN,
			delay: isFading ? speed * MS_IN_SECOND * FADE_IN_DELAY_RATIO : 0,
			fill: 'backwards',
		} );

		const width = fitBox( true );

		if ( fit && width ) {
			restorer.style( incoming, { width: `${ width }px`, maxWidth: 'none' } );
		}

		let isSettled = false;

		const settle = ( isInterrupted = false ) => {
			if ( isSettled ) {
				return;
			}

			isSettled = true;
			isSwapping = false;

			if ( settleSwap === settle ) {
				settleSwap = null;
			}

			if ( isInterrupted ) {
				out.cancel();
				into.cancel();
			}

			if ( signal.aborted ) {
				return;
			}

			if ( fit && words[ index ] !== outgoing ) {
				outgoing.style.display = 'none';
			}

			freeWidth( outgoing );
			freeWidth( incoming );
			Object.assign( box.style, { clipPath: '', perspective: '', overflowX: '' } );
		};

		settleSwap = settle;
		Promise.all( [ out.finished, into.finished ] ).then( () => settle(), () => settle() );
	};

	let letters = [];
	let cursor = null;

	if ( isTyping ) {
		const split = splitIntoLetters( words );

		letters = split.letters;
		cleanups.push( split.restore );

		if ( options.cursor ) {
			cursor = document.createElement( 'span' );
			cursor.setAttribute( LAYER_ATTRIBUTE, 'cursor' );
			cursor.setAttribute( 'aria-hidden', 'true' );
			Object.assign( cursor.style, CURSOR_STYLES );
			words[ 0 ].appendChild( cursor );
			play( cursor, { opacity: [ 1, 1, 0, 0 ] }, { duration: CURSOR_BLINK_MS, iterations: Infinity, easing: 'linear' } );
			cleanups.push( () => cursor.remove() );
		}
	}

	const longestWord = Math.max( 1, ...letters.map( ( wordLetters ) => wordLetters.length ) );
	const secondsPerLetter = Math.max( MIN_SECONDS_PER_LETTER, Math.min( MAX_SECONDS_PER_LETTER, ( options.speed * 2 ) / longestWord ) );

	let tick = () => {};

	const typeIn = ( position ) => {
		const wordLetters = letters[ index ];

		if ( position >= wordLetters.length ) {
			if ( ! isLastStop() ) {
				later( tick, options.interval );
			}

			return;
		}

		wordLetters[ position ].style.display = '';
		later( () => typeIn( position + 1 ), secondsPerLetter );
	};

	const erase = ( position ) => {
		if ( position < 0 ) {
			index = ( index + 1 ) % words.length;
			letters[ index ].forEach( ( letter ) => {
				letter.style.display = 'none';
			} );
			showWord( words, index, fit, restorer );

			if ( cursor ) {
				words[ index ].appendChild( cursor );
			}

			later( () => typeIn( 0 ), secondsPerLetter * 3 );

			return;
		}

		letters[ index ][ position ].style.display = 'none';
		later( () => erase( position - 1 ), secondsPerLetter * 0.5 );
	};

	tick = () => {
		if ( isPaused() ) {
			later( tick, PAUSED_RETRY_SECONDS );
			return;
		}

		if ( isTyping ) {
			erase( letters[ index ].length - 1 );
			return;
		}

		swap();

		if ( ! isLastStop() ) {
			later( tick, options.interval + options.speed );
		}
	};

	const intersectionObserver = new IntersectionObserver( ( entries ) => {
		isVisible = entries[ entries.length - 1 ].isIntersecting;

		if ( isVisible && ! hasStarted ) {
			hasStarted = true;
			later( tick, options.interval );
		}
	}, { threshold: 0 } );

	intersectionObserver.observe( headline );
	cleanups.push( () => intersectionObserver.disconnect() );

	if ( options.pauseOnHover ) {
		headline.addEventListener( 'pointerenter', ( { pointerType } ) => {
			isHovered = 'mouse' === pointerType;
		}, { signal } );

		headline.addEventListener( 'pointerleave', () => {
			isHovered = false;
		}, { signal } );
	}

	headline.addEventListener( 'focusin', () => {
		isFocused = true;
	}, { signal } );

	headline.addEventListener( 'focusout', ( { relatedTarget } ) => {
		isFocused = headline.contains( relatedTarget );
	}, { signal } );

	return cleanup;
};

registerBySelector( {
	id: 'e-rotating-headline-handler',
	selector: HEADLINE_SELECTOR,
	callback: ( { element, signal, settings } ) => (
		isEditMode() ? previewInEditor( element, signal ) : rotate( element, settings ?? {}, signal )
	),
} );
