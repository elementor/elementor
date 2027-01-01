jest.mock( '@elementor/frontend-handlers', () => ( {
	registerWidgetHandler: jest.fn(),
} ), { virtual: true } );

const WIDGET_ID = 'elementor/core/rotating-headline';
const PART = 'e-w-elementor_core_rotating-headline__';
const CURRENT_CLASS = 'e--current';
const LEAVING_CLASS = 'e--leaving';
const PLAYING_CLASS = 'e--playing';
const PAUSED_CLASS = 'e--paused';
const SPEED_VARIABLE = '--e-rotating-headline-speed';
const CURSOR_SELECTOR = '[data-e-rotating-headline-layer="cursor"]';
const SPOKEN_SELECTOR = '[data-e-rotating-headline-layer="spoken"]';

const INTERVAL_MS = 1000;
const SPEED_MS = 200;
const TICK_MS = INTERVAL_MS + SPEED_MS;
const LETTER_WIDTH_PX = 10;
const BOX_EXTRA_PX = 4;

describe( 'rotating headline handler', () => {
	let callback;
	let isReducedMotion;
	let abortController;
	let animations;
	let pendingTransitions;
	let intersectionCallbacks;

	beforeEach( async () => {
		jest.resetModules();
		jest.clearAllMocks();
		jest.useFakeTimers();

		isReducedMotion = false;
		abortController = new AbortController();
		animations = [];
		pendingTransitions = new Map();
		intersectionCallbacks = [];

		window.matchMedia = jest.fn( ( query ) => ( { matches: query.includes( 'reduced-motion' ) && isReducedMotion } ) );
		window.IntersectionObserver = class {
			constructor( onChange ) {
				intersectionCallbacks.push( onChange );
			}

			observe() {}
			disconnect() {}
		};
		Element.prototype.animate = jest.fn( function animate( keyframes, timing ) {
			const animation = { element: this, keyframes, timing, finished: Promise.resolve(), cancel: jest.fn() };

			animations.push( animation );

			return animation;
		} );
		// The styles' transitions on a word, which a test can hold until it ends them. A real transition has a
		// `transitionProperty`, which is how the handler tells it from other animations.
		Element.prototype.getAnimations = function getAnimations() {
			return pendingTransitions.get( this ) ?? [];
		};
		// Each letter is as wide as the next, and the box adds its padding around the word.
		jest.spyOn( window, 'getComputedStyle' ).mockImplementation( ( element ) => ( {
			width: `${ element.textContent.replaceAll( '\u200b', '' ).length * LETTER_WIDTH_PX }px`,
			boxSizing: 'border-box',
		} ) );
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function getBoundingClientRect() {
			const shown = this.querySelector( `.${ CURRENT_CLASS }` );
			const width = shown ? ( shown.textContent.length * LETTER_WIDTH_PX ) + BOX_EXTRA_PX : 0;

			return { width, height: 0, top: 0, left: 0, right: width, bottom: 0 };
		} );

		await import( 'elementor/modules/composite-widgets/widgets/rotating-headline/rotating-headline-handler' );

		const { registerWidgetHandler } = jest.requireMock( '@elementor/frontend-handlers' );
		const [ [ widgetId, register ] ] = registerWidgetHandler.mock.calls;

		expect( widgetId ).toBe( WIDGET_ID );

		callback = register;
	} );

	afterEach( () => {
		jest.useRealTimers();
		jest.restoreAllMocks();
		document.body.innerHTML = '';
		delete window.elementorFrontend;
		delete Element.prototype.animate;
		delete Element.prototype.getAnimations;
	} );

	it( 'should keep the word the server marked, and leave the heading and the texts to the server', () => {
		// Arrange.
		const headline = buildHeadline();

		// Act.
		mount( headline );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.querySelectorAll( `.${ CURRENT_CLASS }` ) ).toHaveLength( 1 );
		expect( headline.hasAttribute( 'role' ) ).toBe( false );
		expect( headline.querySelector( '[aria-hidden]' ) ).toBeNull();
		expect( getPart( 'before' ).style.display ).toBe( '' );
		expect( headline.style.getPropertyValue( SPEED_VARIABLE ) ).toBe( '0.2s' );
		expect( getPart( 'words' ).style.overflowWrap ).toBe( 'anywhere' );
	} );

	it( 'should wait until the headline is on screen, then change the word every interval', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline );

		// Act.
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );

		// Act.
		becomeVisible();
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS * 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.querySelectorAll( `.${ CURRENT_CLASS }` ) ).toHaveLength( 1 );
	} );

	it( 'should move the leaving class to the word that goes until its transition ends', async () => {
		// Arrange.
		const headline = buildHeadline();
		let endTransition;

		pendingTransitions.set( getWord( 'websites' ), [ transition( new Promise( ( resolve ) => endTransition = resolve ) ) ] );
		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS * 3 );

		// Assert.
		expect( getWord( 'websites' ).classList.contains( LEAVING_CLASS ) ).toBe( true );
		expect( getWord( 'brands' ).classList.contains( CURRENT_CLASS ) ).toBe( true );
		expect( getPart( 'words' ).classList.contains( PLAYING_CLASS ) ).toBe( true );

		// Act.
		endTransition();
		await jest.advanceTimersByTimeAsync( 0 );

		// Assert.
		expect( getWord( 'websites' ).classList.contains( LEAVING_CLASS ) ).toBe( false );
		expect( getPart( 'words' ).classList.contains( PLAYING_CLASS ) ).toBe( false );

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should ease the box to the new word, holding both words at their width, and leave nothing inline', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		const [ box, from, to ] = animations;

		expect( box.element ).toBe( getPart( 'words' ) );
		expect( box.keyframes ).toEqual( { width: [ '84px', '64px' ], overflowX: [ 'clip', 'clip' ] } );
		expect( box.timing ).toEqual( expect.objectContaining( { duration: SPEED_MS } ) );
		expect( from ).toEqual( expect.objectContaining( { element: getWord( 'websites' ), keyframes: { width: [ '80px', '80px' ], maxWidth: [ 'none', 'none' ] } } ) );
		expect( to ).toEqual( expect.objectContaining( { element: getWord( 'brands' ), keyframes: { width: [ '60px', '60px' ], maxWidth: [ 'none', 'none' ] } } ) );
		expect( getPart( 'words' ).style.width ).toBe( '' );
		expect( getWords().map( ( word ) => word.style.width ) ).toEqual( [ '', '', '' ] );
	} );

	it( 'should leave the box alone when both words are as wide, as with the longest word', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'alpha', 'gamma' ] } );

		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'gamma' );
		expect( animations ).toHaveLength( 0 );
	} );

	it( 'should not wait for an animation that never ends, like a looping effect on a word', async () => {
		// Arrange.
		const headline = buildHeadline();
		const forever = new Promise( () => {} );

		pendingTransitions.set( getWord( 'websites' ), [ { finished: forever } ] );
		pendingTransitions.set( getWord( 'brands' ), [ { finished: forever } ] );
		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS * 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should start from the word the server marked, and from the next one with text if it is empty', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'websites', ' ', 'shops' ], start: 1 } );

		// Act.
		mount( headline );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );

		// Act.
		becomeVisible();
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
	} );

	it( 'should stop on the word before the start when the loop is off', async () => {
		// Arrange.
		const headline = buildHeadline( { start: 1 } );

		mount( headline, { loop: false } );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( TICK_MS * 6 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
	} );

	it( 'should keep the keyboard out of links in the words that wait, and let it into the one that shows', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ '<a href="#a">websites</a>', '<a href="#b" tabindex="0">brands</a>' ] } );
		const [ first, second ] = headline.querySelectorAll( 'a' );

		mount( headline );

		// Assert.
		expect( first.hasAttribute( 'tabindex' ) ).toBe( false );
		expect( second.tabIndex ).toBe( -1 );

		// Act.
		becomeVisible();
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( first.tabIndex ).toBe( -1 );
		expect( second.getAttribute( 'tabindex' ) ).toBe( '0' );
	} );

	it( 'should skip empty words', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'websites', ' ', 'shops' ] } );

		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it.each( [
		[ 'with one word', { words: [ 'websites' ] }, false ],
		[ 'with reduced motion', {}, true ],
	] )( 'should show the first word and never change it %s', async ( _, options, reducedMotion ) => {
		// Arrange.
		isReducedMotion = reducedMotion;

		const headline = buildHeadline( options );

		mount( headline );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( TICK_MS * 4 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( intersectionCallbacks ).toHaveLength( 0 );
	} );

	it.each( [
		[ 'with one word', { words: [ 'websites' ] }, false ],
		[ 'with reduced motion', {}, true ],
	] )( 'should not type, nor show a cursor, %s', ( _, options, reducedMotion ) => {
		// Arrange.
		isReducedMotion = reducedMotion;

		const headline = buildHeadline( { ...options, isTyped: true } );

		// Act.
		mount( headline );

		// Assert.
		expect( headline.querySelector( CURSOR_SELECTOR ) ).toBeNull();
		expect( headline.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
		expect( animations ).toHaveLength( 0 );
	} );

	it( 'should hold the time per word while a mouse hovers it, but not for touch', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline );
		becomeVisible();
		await jest.advanceTimersByTimeAsync( INTERVAL_MS / 2 );

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );

		// Act.
		headline.dispatchEvent( pointer( 'pointerleave', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS / 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'touch' ) );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should keep going under the mouse when the pause on hover is off', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline, { pause_on_hover: false } );
		becomeVisible();

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );
	} );

	it( 'should pause on a tap and play again on the next one, but leave a tapped link alone', async () => {
		// Arrange.
		const headline = buildHeadline( { after: 'that people <a href="#work">remember</a>' } );

		mount( headline );
		becomeVisible();

		// Act.
		tap( getPart( 'before' ), 'touch' );
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( true );

		// Act.
		tap( headline.querySelector( 'a' ), 'touch' );
		tap( headline, 'mouse' );
		headline.dispatchEvent( pointer( 'click', 'touch' ) );

		// Assert.
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( true );

		// Act.
		tap( getPart( 'words' ), 'touch' );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( false );
	} );

	it( 'should pause on a tap inside a focusable wrapper, or when it has a tabindex itself', async () => {
		// Arrange.
		const headline = buildHeadline( { after: 'that people <a href="#work">remember</a>' } );
		const wrapper = document.createElement( 'main' );

		wrapper.tabIndex = -1;
		headline.tabIndex = 0;
		headline.replaceWith( wrapper );
		wrapper.append( headline );
		mount( headline );
		becomeVisible();

		// Act.
		tap( getPart( 'before' ), 'touch' );
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( true );

		// Act.
		tap( headline.querySelector( 'a' ), 'touch' );

		// Assert.
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( true );
	} );

	it( 'should pause on a tap whose click says it was a mouse, as on iOS', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline );
		becomeVisible();

		// Act.
		getPart( 'before' ).dispatchEvent( pointer( 'pointerdown', 'touch' ) );
		getPart( 'before' ).dispatchEvent( pointer( 'click', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( true );
	} );

	it( 'should pause while something in it has focus, and while the tab is hidden', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline );
		becomeVisible();

		// Act. In jsdom, `:focus-visible` can't be asked of a scripted focus, so the answer is given here.
		getPart( 'after' ).matches = () => true;
		getPart( 'after' ).dispatchEvent( new FocusEvent( 'focusin', { bubbles: true } ) );
		await jest.advanceTimersByTimeAsync( TICK_MS * 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );

		// Act.
		getPart( 'after' ).dispatchEvent( new FocusEvent( 'focusout', { bubbles: true, relatedTarget: document.body } ) );
		setHidden( true );
		await jest.advanceTimersByTimeAsync( TICK_MS * 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );

		// Act.
		setHidden( false );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );
	} );

	it( 'should stop on the last word when the loop is off', async () => {
		// Arrange.
		const headline = buildHeadline();

		mount( headline, { loop: false } );
		becomeVisible();

		// Act.
		await jest.advanceTimersByTimeAsync( TICK_MS * 6 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should type the next word letter by letter after erasing the current one, with a cursor', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'web', 'apps' ], isTyped: true } );

		mount( headline );
		becomeVisible();

		// Assert.
		expect( getTypedText( 'web' ) ).toBe( 'web' );
		expect( getWord( 'web' ).querySelector( CURSOR_SELECTOR ) ).not.toBeNull();
		expect( [ ...headline.querySelectorAll( SPOKEN_SELECTOR ) ].map( ( spoken ) => spoken.textContent ) ).toEqual( [ 'web', 'apps' ] );

		// Act.
		await jest.advanceTimersByTimeAsync( INTERVAL_MS );
		await jest.advanceTimersByTimeAsync( SPEED_MS );

		// Assert.
		expect( getTypedText( 'web' ) ).toBe( '' );
		expect( getCurrentWord() ).toBe( 'apps' );
		expect( getWord( 'apps' ).querySelector( CURSOR_SELECTOR ) ).not.toBeNull();

		// Act: a pause before typing, then a letter at a time.
		await jest.advanceTimersByTimeAsync( SPEED_MS * 4 );

		// Assert.
		expect( getTypedText( 'apps' ) ).toBe( 'apps' );
	} );

	it( 'should type what reads as one letter in one step, like a letter with its vowel mark or a joined emoji', () => {
		// Arrange.
		const letters = [ 'שָׁ', 'ל', 'וֹ', 'ם', '👩‍👩‍👧' ];
		const word = letters.join( '' );

		// Act.
		mount( buildHeadline( { words: [ word, 'apps' ], isTyped: true } ) );

		// Assert.
		expect( getTypedLetters( word ).map( ( letter ) => letter.textContent ) ).toEqual( letters );
	} );

	it( 'should hold the typing mid-word while paused', async () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'web', 'applications' ], isTyped: true } );

		mount( headline );
		becomeVisible();
		await jest.advanceTimersByTimeAsync( INTERVAL_MS + ( SPEED_MS * 2 ) );

		const typed = getTypedText( 'applications' );

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( TICK_MS * 3 );

		// Assert.
		expect( typed.length ).toBeGreaterThan( 0 );
		expect( typed.length ).toBeLessThan( 'applications'.length );
		expect( getTypedText( 'applications' ) ).toBe( typed );

		// Act.
		headline.dispatchEvent( pointer( 'pointerleave', 'mouse' ) );
		await jest.advanceTimersByTimeAsync( SPEED_MS * 3 );

		// Assert.
		expect( getTypedText( 'applications' ) ).toBe( 'applications' );
	} );

	it( 'should type without a cursor when it is off', () => {
		// Arrange.
		const headline = buildHeadline( { isTyped: true } );

		// Act.
		mount( headline, { cursor: false } );

		// Assert.
		expect( headline.querySelector( CURSOR_SELECTOR ) ).toBeNull();
	} );

	it( 'should not rotate in the editor, and leave the shown word to it, but still set the change speed', async () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };

		const headline = buildHeadline( { start: 2 } );

		// Act.
		mount( headline );
		await jest.advanceTimersByTimeAsync( TICK_MS * 2 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
		expect( intersectionCallbacks ).toHaveLength( 0 );
		expect( headline.style.getPropertyValue( SPEED_VARIABLE ) ).toBe( '0.2s' );
	} );

	it.each( [
		[ 'a slide', false ],
		[ 'typing', true ],
	] )( 'should put the words back as the server printed them after the cleanup, with %s', async ( _, isTyped ) => {
		// Arrange.
		const headline = buildHeadline( { isTyped, words: [ 'websites', '<a href="#b">brands</a>', 'shops' ] } );
		const words = getWords().map( ( word ) => word.outerHTML );
		const cleanup = mount( headline );

		becomeVisible();
		tap( headline, 'touch' );
		tap( headline, 'touch' );
		await jest.advanceTimersByTimeAsync( INTERVAL_MS + ( SPEED_MS / 2 ) );

		// Act.
		abortController.abort();
		cleanup();
		await jest.advanceTimersByTimeAsync( TICK_MS * 2 );

		// Assert.
		expect( getWords().map( ( word ) => word.outerHTML ) ).toEqual( words );
		expect( getPart( 'words' ).classList.contains( PLAYING_CLASS ) ).toBe( false );
		expect( headline.classList.contains( PAUSED_CLASS ) ).toBe( false );
	} );

	function mount( headline, settings = {} ) {
		return callback( {
			element: headline,
			signal: abortController.signal,
			getParts: ( name ) => [ ...headline.querySelectorAll( `[data-e-part="${ name }"]` ) ],
			settings: {
				interval: { size: INTERVAL_MS / 1000, unit: 's' },
				speed: { size: SPEED_MS, unit: 'ms' },
				loop: true,
				cursor: true,
				pause_on_hover: true,
				...settings,
			},
		} );
	}

	// In the editor every word sits in an `.elementor-element` wrapper, so the words are wrapped here too. The server
	// prints `e--current` on the word at `start`.
	function buildHeadline( { before = 'We design', words = [ 'websites', 'brands', 'shops' ], after = 'that people remember', isTyped = false, start = 0 } = {} ) {
		const animation = isTyped ? 'type' : 'slide_up';
		const word = ( text, i ) => {
			const state = i === start ? ` ${ CURRENT_CLASS }` : '';

			return `<span class="${ PART }word ${ PART }word--animation--${ animation }${ state }" data-e-part="word">${ text }</span>`;
		};

		document.body.innerHTML = `
			<h2 class="${ PART }root" data-e-handler="${ WIDGET_ID }" data-e-part="root">
				<span class="${ PART }before" data-e-part="before">${ before }</span>
				<span class="${ PART }words" data-e-part="words">
					${ words.map( ( text, i ) => `<div class="elementor-element">${ word( text, i ) }</div>` ).join( '' ) }
				</span>
				<span class="${ PART }after" data-e-part="after">${ after }</span>
			</h2>`;

		return document.querySelector( `[data-e-handler="${ WIDGET_ID }"]` );
	}

	function becomeVisible() {
		intersectionCallbacks.forEach( ( onChange ) => onChange( [ { isIntersecting: true } ] ) );
	}

	function setHidden( isHidden ) {
		Object.defineProperty( document, 'hidden', { configurable: true, get: () => isHidden } );
		document.dispatchEvent( new Event( 'visibilitychange' ) );
	}

	function pointer( type, pointerType ) {
		return Object.assign( new MouseEvent( type, { bubbles: [ 'click', 'pointerdown' ].includes( type ) } ), { pointerType } );
	}

	function tap( target, pointerType ) {
		target.dispatchEvent( pointer( 'pointerdown', pointerType ) );
		target.dispatchEvent( pointer( 'click', pointerType ) );
	}

	function transition( finished ) {
		return { finished, transitionProperty: 'all' };
	}

	function getPart( part ) {
		return document.querySelector( `[data-e-part="${ part }"]` );
	}

	function getWords() {
		return [ ...document.querySelectorAll( '[data-e-part="word"]' ) ];
	}

	// A typed word holds a spoken copy and its letters, so its text is there twice.
	function getText( word ) {
		return word.querySelector( SPOKEN_SELECTOR )?.textContent ?? word.textContent.trim();
	}

	function getWord( text ) {
		return getWords().find( ( word ) => getText( word ) === text );
	}

	function getCurrentWord() {
		const word = document.querySelector( `[data-e-part="word"].${ CURRENT_CLASS }` );

		return word ? getText( word ) : undefined;
	}

	function getTypedLetters( text ) {
		return [ ...getWord( text ).querySelectorAll( '[data-e-rotating-headline-layer="typed"] > span:not([data-e-rotating-headline-layer])' ) ];
	}

	function getTypedText( text ) {
		return getTypedLetters( text )
			.filter( ( letter ) => 'none' !== letter.style.display )
			.map( ( letter ) => letter.textContent )
			.join( '' );
	}
} );
