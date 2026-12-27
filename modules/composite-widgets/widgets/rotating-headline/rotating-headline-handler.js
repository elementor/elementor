import { registerWidgetHandler } from '@elementor/frontend-handlers';
import { createClock } from '../../assets/js/frontend/clock';
import { createTyping } from './rotating-headline-typing';

const WIDGET_ID = 'elementor/core/rotating-headline';

const CURRENT_CLASS = 'e--current';
const LEAVING_CLASS = 'e--leaving';
const PLAYING_CLASS = 'e--playing';
const PAUSED_CLASS = 'e--paused';
const EDITABLE_CLASS = 'elementor-element-editable';
const TYPE_OPTION_SUFFIX = '--animation--type';
const SPEED_VARIABLE = '--e-rotating-headline-speed';

const PAUSED_OFF_SCREEN = 'off-screen';
const PAUSED_IN_HIDDEN_TAB = 'hidden-tab';
const PAUSED_BY_HOVER = 'hover';
const PAUSED_BY_FOCUS = 'focus';
const PAUSED_BY_USER = 'user';

const MS_IN_SECOND = 1000;
const MIN_INTERVAL_SECONDS = 0.1;
const MAX_SPEED_SECONDS = 3;
const WIDTH_EASING = 'cubic-bezier(0.22, 0.7, 0.2, 1)';
const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, [tabindex], [contenteditable]';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );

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

const getSeconds = ( value ) => {
	const { size, unit } = value && 'object' === typeof value ? value : {};
	const seconds = Number( size ) / ( 'ms' === unit ? MS_IN_SECOND : 1 );

	return Number.isFinite( seconds ) ? Math.max( 0, seconds ) : 0;
};

// The Type option is the one animation the styles can't do, so its class is how the handler knows to type.
const isTyped = ( word ) => [ ...word.classList ].some( ( name ) => name.endsWith( TYPE_OPTION_SUFFIX ) );

/**
 * Shows the word without its way in, for the word a headline starts on.
 *
 * @param {HTMLElement} word
 */
const showAtOnce = ( word ) => {
	const hadStyle = word.hasAttribute( 'style' );
	const { transition } = word.style;

	word.style.transition = 'none';
	word.classList.add( CURRENT_CLASS );
	void word.offsetWidth; // Applies the class before the transitions come back.
	word.style.transition = transition;

	if ( ! hadStyle && ! word.style.cssText ) {
		word.removeAttribute( 'style' );
	}
};

const showOnly = ( words, shown ) => words.forEach( ( word ) => {
	if ( word === shown ) {
		if ( ! word.classList.contains( CURRENT_CLASS ) ) {
			showAtOnce( word );
		}

		return;
	}

	// Only a real change: touching the class attribute wakes the editor's observer, which would call this again.
	[ CURRENT_CLASS, LEAVING_CLASS ]
		.filter( ( name ) => word.classList.contains( name ) )
		.forEach( ( name ) => word.classList.remove( name ) );
} );

/**
 * In the editor nothing moves: the word being edited shows, or else the first one with text. The editor renders a
 * word again while the headline stays, so the parts are looked up on every change.
 *
 * @param {Object}      params
 * @param {HTMLElement} params.element
 * @param {Function}    params.getParts
 */
const previewInEditor = ( { element, getParts } ) => {
	const update = () => {
		const box = getParts( 'words' )[ 0 ];
		const words = getParts( 'word' );

		if ( ! box || ! words.length ) {
			return;
		}

		const isEdited = ( word ) => word.closest( `.${ EDITABLE_CLASS }` ) !== box.closest( `.${ EDITABLE_CLASS }` );

		showOnly( words, words.find( isEdited ) ?? words.find( getText ) ?? words[ 0 ] );
	};

	const observer = new MutationObserver( update );

	observer.observe( element, { subtree: true, childList: true, attributes: true, attributeFilter: [ 'class' ] } );
	update();

	return () => {
		observer.disconnect();
		showOnly( getParts( 'word' ), null );
	};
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
	const clock = createClock( {
		signal,
		pauseReasons: [ PAUSED_OFF_SCREEN, ...( document.hidden ? [ PAUSED_IN_HIDDEN_TAB ] : [] ) ],
	} );
	const typing = isTyped( words[ 0 ] ) ? createTyping( { words, clock, speed, hasCursor: !! settings.cursor } ) : null;
	const previousSpeed = element.style.getPropertyValue( SPEED_VARIABLE );
	const previousWrap = box.style.overflowWrap;
	const cleanups = [];

	// The styles' transitions last as long as this variable says.
	element.style.setProperty( SPEED_VARIABLE, `${ speed }s` );
	// A long word breaks anywhere instead of pushing the page wider. There's no style prop for it yet.
	box.style.overflowWrap = 'anywhere';

	let index = 0;
	let widthAnimations = [];

	showOnly( allWords, words[ index ] );
	typing?.show( index );

	const cleanup = () => {
		clock.stop();
		widthAnimations.forEach( ( animation ) => animation.cancel() );
		cleanups.forEach( ( callback ) => callback() );
		typing?.cleanup();
		showOnly( allWords, null );
		box.classList.remove( PLAYING_CLASS );
		element.classList.remove( PAUSED_CLASS );
		element.style.setProperty( SPEED_VARIABLE, previousSpeed );
		box.style.overflowWrap = previousWrap;

		[ element, box ].forEach( ( part ) => {
			if ( ! part.style.cssText ) {
				part.removeAttribute( 'style' );
			}
		} );
	};

	if ( words.length < 2 || window.matchMedia( REDUCED_MOTION_QUERY ).matches ) {
		return cleanup;
	}

	const interval = Math.max( MIN_INTERVAL_SECONDS, getSeconds( settings.interval ) );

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
		to.classList.remove( LEAVING_CLASS );
		from.classList.replace( CURRENT_CLASS, LEAVING_CLASS );
		to.classList.add( CURRENT_CLASS );
	};

	const change = async () => {
		const from = words[ index ];

		index = ( index + 1 ) % words.length;

		const to = words[ index ];

		if ( typing ) {
			await typing.change( from, to, () => {
				swapClasses( from, to );
				from.classList.remove( LEAVING_CLASS );
			} );

			return;
		}

		const fromWidth = box.getBoundingClientRect().width;
		const extra = fromWidth - getLayoutWidth( from ).outer;

		box.classList.add( PLAYING_CLASS );
		swapClasses( from, to );
		widthAnimations = easeWidth( fromWidth, extra, [ from, to ] );

		// The words' own transitions, and the width animations, which are theirs and the box's.
		const running = [ box, from, to ].flatMap( ( part ) => part.getAnimations() );

		await Promise.allSettled( running.map( ( { finished } ) => finished ) );

		widthAnimations = [];
		from.classList.remove( LEAVING_CLASS );
		box.classList.remove( PLAYING_CLASS );
	};

	const isLastStop = () => ! settings.loop && index === words.length - 1;

	const run = async () => {
		while ( await clock.wait( interval ) ) {
			await change();

			if ( signal.aborted || isLastStop() ) {
				return;
			}
		}
	};

	const pauseWhile = ( isPaused, reason ) => ( isPaused ? clock.pause( reason ) : clock.resume( reason ) );

	const observer = new IntersectionObserver( ( entries ) => {
		pauseWhile( ! entries[ entries.length - 1 ].isIntersecting, PAUSED_OFF_SCREEN );
	}, { threshold: 0 } );

	observer.observe( element );
	cleanups.push( () => observer.disconnect() );

	document.addEventListener( 'visibilitychange', () => pauseWhile( document.hidden, PAUSED_IN_HIDDEN_TAB ), { signal } );

	if ( settings.pause_on_hover ) {
		element.addEventListener( 'pointerenter', ( { pointerType } ) => pauseWhile( 'mouse' === pointerType, PAUSED_BY_HOVER ), { signal } );
		element.addEventListener( 'pointerleave', () => clock.resume( PAUSED_BY_HOVER ), { signal } );
	}

	element.addEventListener( 'focusin', () => clock.pause( PAUSED_BY_FOCUS ), { signal } );
	element.addEventListener( 'focusout', ( { relatedTarget } ) => pauseWhile( element.contains( relatedTarget ), PAUSED_BY_FOCUS ), { signal } );

	// Touch screens can't hover, so a tap pauses and the next one plays again (WCAG 2.2.2). A link still just opens.
	element.addEventListener( 'click', ( { pointerType, target } ) => {
		if ( ! [ 'touch', 'pen' ].includes( pointerType ) || target.closest( INTERACTIVE_SELECTOR ) ) {
			return;
		}

		const isPaused = ! clock.isPaused( PAUSED_BY_USER );

		pauseWhile( isPaused, PAUSED_BY_USER );
		element.classList.toggle( PAUSED_CLASS, isPaused );
	}, { signal } );

	run();

	return cleanup;
};

registerWidgetHandler( WIDGET_ID, ( params ) => ( isEditMode() ? previewInEditor( params ) : rotate( params ) ) );
