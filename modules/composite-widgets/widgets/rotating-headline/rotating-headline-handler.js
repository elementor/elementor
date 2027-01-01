import { registerWidgetHandler } from '@elementor/frontend-handlers';
import { bindAutoPause } from '../../assets/js/frontend/auto-pause';
import { createClock } from '../../assets/js/frontend/clock';
import { getSeconds, isEditMode, prefersReducedMotion, STATE_CLASSES } from '../../assets/js/frontend/handler-utils';
import { bindTapToPause } from '../../assets/js/frontend/tap-to-pause';
import { createTyping } from './rotating-headline-typing';

const WIDGET_ID = 'elementor/core/rotating-headline';

const { CURRENT, LEAVING, PLAYING } = STATE_CLASSES;
const TYPE_OPTION_SUFFIX = '--animation--type';
const SPEED_VARIABLE = '--e-rotating-headline-speed';

const MS_IN_SECOND = 1000;
const MIN_INTERVAL_SECONDS = 0.1;
const MAX_SPEED_SECONDS = 3;
const WIDTH_EASING = 'cubic-bezier(0.22, 0.7, 0.2, 1)';
const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';
const SAVED_TABINDEX_ATTRIBUTE = 'data-e-rotating-headline-tabindex';

const getText = ( element ) => element.textContent.trim();

/**
 * A word's width in the layout, to the fraction of a pixel. Not its box on screen, which is wider while it's tilted,
 * as in Flip, and not `offsetWidth`, which rounds down and would wrap a word held at it.
 *
 * @param {HTMLElement} word
 * @return {{css: string, outer: number}} The width as its `width` style, and with its padding and border.
 */
const getLayoutWidth = ( word ) => {
	const style = getComputedStyle( word );
	const width = parseFloat( style.width ) || 0;
	const around = [ 'paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth' ]
		.reduce( ( sum, property ) => sum + ( parseFloat( style[ property ] ) || 0 ), 0 );

	return { css: style.width, outer: 'border-box' === style.boxSizing ? width : width + around };
};

// The Type option is the one animation the styles can't do, so its class is how the handler knows to type.
const isTyped = ( word ) => [ ...word.classList ].some( ( name ) => name.endsWith( TYPE_OPTION_SUFFIX ) );

/**
 * Only a real change: a class attribute touched for nothing still wakes the page's observers.
 *
 * @param {HTMLElement[]}    words
 * @param {HTMLElement|null} shown
 */
const setCurrent = ( words, shown ) => words.forEach( ( word ) => {
	if ( word === shown ) {
		word.classList.remove( LEAVING );
		word.classList.add( CURRENT );

		return;
	}

	[ CURRENT, LEAVING ]
		.filter( ( name ) => word.classList.contains( name ) )
		.forEach( ( name ) => word.classList.remove( name ) );
} );

/**
 * A waiting word can't be seen, but screen readers still read it as part of the heading, so it stays in the page.
 * Only the keyboard is kept out: a link in a waiting word can't take focus.
 *
 * @param {HTMLElement} word
 * @param {boolean}     isReachable
 */
const setReachable = ( word, isReachable ) => word.querySelectorAll( FOCUSABLE_SELECTOR ).forEach( ( focusable ) => {
	const isSaved = focusable.hasAttribute( SAVED_TABINDEX_ATTRIBUTE );

	if ( ! isReachable ) {
		if ( ! isSaved ) {
			focusable.setAttribute( SAVED_TABINDEX_ATTRIBUTE, focusable.getAttribute( 'tabindex' ) ?? '' );
		}

		focusable.tabIndex = -1;

		return;
	}

	if ( ! isSaved ) {
		return;
	}

	const saved = focusable.getAttribute( SAVED_TABINDEX_ATTRIBUTE );

	focusable.removeAttribute( SAVED_TABINDEX_ATTRIBUTE );

	if ( saved ) {
		focusable.setAttribute( 'tabindex', saved );
	} else {
		focusable.removeAttribute( 'tabindex' );
	}
} );

const setOnlyReachable = ( words, shown ) => words.forEach( ( word ) => setReachable( word, word === shown ) );

/**
 * The server and the editor print `e--current` on the word "Start with word" sets, so a word shows before any script
 * runs. The headline starts there, or at the next word with text if that one is empty.
 *
 * @param {HTMLElement[]}    allWords
 * @param {HTMLElement[]}    words    The ones with text.
 * @param {HTMLElement|null} marked   The word the server marked.
 * @return {number} The start's index in `words`.
 */
const findStartIndex = ( allWords, words, marked ) => {
	const from = Math.max( 0, allWords.indexOf( marked ) );
	const inOrder = [ ...allWords.slice( from ), ...allWords.slice( 0, from ) ];

	return words.indexOf( inOrder.find( ( word ) => words.includes( word ) ) );
};

/**
 * @param {Object}      params
 * @param {HTMLElement} params.element
 * @param {Object}      params.settings
 * @param {AbortSignal} params.signal
 * @param {Function}    params.getParts
 */
const rotate = ( { element, settings, signal, getParts } ) => {
	const box = getParts( 'words' )[ 0 ];
	const allWords = getParts( 'word' );
	const words = allWords.filter( getText );

	if ( ! box || ! words.length ) {
		return undefined;
	}

	const speed = Math.min( MAX_SPEED_SECONDS, getSeconds( settings.speed ) );

	// The styles' transitions last as long as this variable says, in the editor's item preview too. A restart sets it
	// again, so the cleanup leaves it.
	element.style.setProperty( SPEED_VARIABLE, `${ speed }s` );
	// A long word breaks anywhere instead of pushing the page wider. There's no style prop for it yet.
	box.style.overflowWrap = 'anywhere';

	// In the editor nothing moves: it shows the word the panel previews, or the one "Start with word" sets.
	if ( isEditMode() ) {
		return undefined;
	}

	const marked = allWords.find( ( word ) => word.classList.contains( CURRENT ) ) ?? null;
	const startIndex = findStartIndex( allWords, words, marked );
	const restore = () => {
		allWords.forEach( ( word ) => setReachable( word, true ) );
		setCurrent( allWords, marked );
	};

	let index = startIndex;

	setCurrent( allWords, words[ index ] );
	setOnlyReachable( allWords, words[ index ] );

	if ( words.length < 2 || prefersReducedMotion() ) {
		return restore;
	}

	const interval = Math.max( MIN_INTERVAL_SECONDS, getSeconds( settings.interval ) );
	const clock = createClock( { signal } );
	const typing = isTyped( words[ 0 ] ) ? createTyping( { words, clock, speed, hasCursor: !! settings.cursor } ) : null;

	let widthAnimations = [];

	bindAutoPause( element, clock, { signal, hover: !! settings.pause_on_hover } );
	bindTapToPause( element, clock, { signal } );
	typing?.show( index );

	// The typing goes first: it puts back the words' own markup, which `restore` then fixes.
	const cleanup = () => {
		clock.stop();
		widthAnimations.forEach( ( animation ) => animation.cancel() );
		typing?.cleanup();
		restore();
		box.classList.remove( PLAYING );
	};

	/**
	 * With "Fit each word" the box eases to the new word's width; while it does, the wider word is clipped sideways.
	 * Both words keep their own width for as long, so neither rewraps and the line keeps its height. All of it is
	 * animations that end with the change, so nothing stays inline and the box follows the screen again. With "Longest
	 * word" the widths match and nothing eases.
	 *
	 * @param {number}        fromWidth The box's width before the change.
	 * @param {number}        extra     The box's padding and border, around the word.
	 * @param {HTMLElement[]} changing  The leaving and the coming word, both in the layout.
	 * @return {Animation[]} The running width animations.
	 */
	const easeWidth = ( fromWidth, extra, changing ) => {
		const wordWidths = changing.map( getLayoutWidth );
		const toWidth = wordWidths[ 1 ].outer + extra;

		if ( ! speed || Math.abs( toWidth - fromWidth ) < 1 ) {
			return [];
		}

		const timing = { duration: speed * MS_IN_SECOND, easing: WIDTH_EASING };

		return [
			box.animate( { width: [ `${ fromWidth }px`, `${ toWidth }px` ], overflowX: [ 'clip', 'clip' ] }, timing ),
			...changing.map( ( word, i ) => word.animate( { width: [ wordWidths[ i ].css, wordWidths[ i ].css ], maxWidth: [ 'none', 'none' ] }, timing ) ),
		];
	};

	const swapClasses = ( from, to ) => {
		to.classList.remove( LEAVING );
		from.classList.replace( CURRENT, LEAVING );
		to.classList.add( CURRENT );
		setOnlyReachable( allWords, to );
	};

	const change = async () => {
		const from = words[ index ];

		index = ( index + 1 ) % words.length;

		const to = words[ index ];

		if ( typing ) {
			await typing.change( from, to, () => {
				swapClasses( from, to );
				from.classList.remove( LEAVING );
			} );

			return;
		}

		const fromWidth = box.getBoundingClientRect().width;
		const extra = fromWidth - getLayoutWidth( from ).outer;

		box.classList.add( PLAYING );
		swapClasses( from, to );
		widthAnimations = easeWidth( fromWidth, extra, [ from, to ] );

		// Only the styles' transitions and the width: an animation that never ends, like a looping effect put on a word,
		// would hold the change forever.
		const transitions = [ from, to ]
			.flatMap( ( word ) => word.getAnimations() )
			.filter( ( animation ) => 'transitionProperty' in animation );

		await Promise.allSettled( [ ...widthAnimations, ...transitions ].map( ( { finished } ) => finished ) );

		widthAnimations = [];
		from.classList.remove( LEAVING );
		box.classList.remove( PLAYING );
	};

	// Without the loop it stops once every word has shown: on the one before the start.
	const isLastStop = () => ! settings.loop && ( index + 1 ) % words.length === startIndex;

	const run = async () => {
		while ( await clock.wait( interval ) ) {
			await change();

			if ( signal.aborted || isLastStop() ) {
				return;
			}
		}
	};

	run().catch( cleanup );

	return cleanup;
};

registerWidgetHandler( WIDGET_ID, rotate );
