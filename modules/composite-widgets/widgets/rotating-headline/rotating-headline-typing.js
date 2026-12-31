const LAYER_ATTRIBUTE = 'data-e-rotating-headline-layer';
const ZERO_WIDTH_SPACE = '\u200b';

const CURSOR_BLINK_MS = 1000;
const MIN_SECONDS_PER_LETTER = 0.025;
const MAX_SECONDS_PER_LETTER = 0.12;
const LETTERS_PER_CHANGE_SPEED = 2;
const ERASE_SHARE = 0.5;
const PAUSE_BEFORE_TYPING_LETTERS = 3;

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

const createLayer = ( name, styles = {} ) => {
	const layer = document.createElement( 'span' );

	layer.setAttribute( LAYER_ATTRIBUTE, name );
	Object.assign( layer.style, styles );

	return layer;
};

/**
 * Letters as a reader sees them: a Hebrew letter keeps its vowel marks and a joined emoji stays whole. A browser with
 * no `Intl.Segmenter` splits by code point.
 *
 * @param {string} text
 * @return {string[]} The letters, in order.
 */
const splitLetters = ( text ) => {
	if ( ! window.Intl?.Segmenter ) {
		return [ ...text ];
	}

	const segmenter = new Intl.Segmenter( undefined, { granularity: 'grapheme' } );

	return Array.from( segmenter.segment( text ), ( { segment } ) => segment );
};

/**
 * Splits a word into letters that can be typed and erased. Screen readers read the whole word from a hidden copy, not
 * the letters, so they never hear half a word. The zero-width space keeps the line's height while the word is empty.
 *
 * @param {HTMLElement} word
 */
const splitWord = ( word ) => {
	const html = word.innerHTML;
	const text = word.textContent.trim();
	const typed = createLayer( 'typed' );
	const spoken = createLayer( 'spoken', VISUALLY_HIDDEN );

	typed.setAttribute( 'aria-hidden', 'true' );
	typed.textContent = ZERO_WIDTH_SPACE;
	spoken.textContent = text;

	const letters = splitLetters( text ).map( ( character ) => {
		const letter = document.createElement( 'span' );

		letter.textContent = character;
		typed.appendChild( letter );

		return letter;
	} );

	word.replaceChildren( spoken, typed );

	return {
		typed,
		letters,
		restore: () => {
			word.innerHTML = html;
		},
	};
};

/**
 * The Type animation: the word is erased letter by letter, then the next one is typed, with an optional blinking cursor.
 * Every step waits on the headline's clock, so a pause holds it mid-word.
 *
 * @param {Object}        options
 * @param {HTMLElement[]} options.words
 * @param {Object}        options.clock     The headline's clock.
 * @param {number}        options.speed     The change speed, in seconds.
 * @param {boolean}       options.hasCursor
 * @return {{show: Function, change: Function, cleanup: Function}} The animation's controls.
 */
export const createTyping = ( { words, clock, speed, hasCursor } ) => {
	const splits = words.map( splitWord );
	const longestWord = Math.max( 1, ...splits.map( ( { letters } ) => letters.length ) );
	const secondsPerLetter = Math.max(
		MIN_SECONDS_PER_LETTER,
		Math.min( MAX_SECONDS_PER_LETTER, ( speed * LETTERS_PER_CHANGE_SPEED ) / longestWord ),
	);

	let cursor = null;
	let blink = null;

	if ( hasCursor ) {
		cursor = createLayer( 'cursor', CURSOR_STYLES );
		cursor.setAttribute( 'aria-hidden', 'true' );
		blink = cursor.animate( { opacity: [ 1, 1, 0, 0 ] }, { duration: CURSOR_BLINK_MS, iterations: Infinity, easing: 'linear' } );
	}

	const setShown = ( letters, isShown ) => letters.forEach( ( letter ) => {
		letter.style.display = isShown ? '' : 'none';
	} );

	const placeCursor = ( index ) => cursor && splits[ index ].typed.appendChild( cursor );

	return {
		show: ( index ) => {
			setShown( splits[ index ].letters, true );
			placeCursor( index );
		},

		/**
		 * @param {HTMLElement} from
		 * @param {HTMLElement} to
		 * @param {Function}    swap Moves the showing word from one to the other.
		 * @return {Promise<boolean>} False if the clock stopped midway.
		 */
		change: async ( from, to, swap ) => {
			const fromLetters = splits[ words.indexOf( from ) ].letters;
			const toIndex = words.indexOf( to );
			const toLetters = splits[ toIndex ].letters;

			for ( let position = fromLetters.length - 1; position >= 0; position-- ) {
				if ( ! await clock.wait( secondsPerLetter * ERASE_SHARE ) ) {
					return false;
				}

				fromLetters[ position ].style.display = 'none';
			}

			setShown( toLetters, false );
			swap();
			placeCursor( toIndex );

			if ( ! await clock.wait( secondsPerLetter * PAUSE_BEFORE_TYPING_LETTERS ) ) {
				return false;
			}

			for ( const letter of toLetters ) {
				if ( ! await clock.wait( secondsPerLetter ) ) {
					return false;
				}

				letter.style.display = '';
			}

			return true;
		},

		cleanup: () => {
			blink?.cancel();
			cursor?.remove();
			splits.forEach( ( { restore } ) => restore() );
		},
	};
};
