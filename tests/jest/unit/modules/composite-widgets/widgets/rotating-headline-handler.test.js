jest.mock( '@elementor/frontend-handlers', () => ( {
	registerBySelector: jest.fn(),
} ), { virtual: true } );

const HANDLER_ID = 'e-rotating-headline-handler';
const HEADLINE_SELECTOR = '[data-e-handler="elementor/core/rotating-headline"]';
const PART = 'e-w-elementor_core_rotating-headline__';
const CURRENT_CLASS = 'e--current';
const EDITABLE_CLASS = 'elementor-element-editable';
const LABEL_SELECTOR = '[data-e-rotating-headline-layer="label"]';
const CURSOR_SELECTOR = '[data-e-rotating-headline-layer="cursor"]';

const INTERVAL_MS = 1000;
const SPEED_MS = 200;
const TICK_MS = INTERVAL_MS + SPEED_MS;

describe( 'rotating headline handler', () => {
	let callback;
	let isReducedMotion;
	let abortController;
	let animations;
	let intersectionCallbacks;

	beforeEach( async () => {
		jest.resetModules();
		jest.clearAllMocks();
		jest.useFakeTimers();

		isReducedMotion = false;
		abortController = new AbortController();
		animations = [];
		intersectionCallbacks = [];

		window.matchMedia = jest.fn( ( query ) => ( { matches: query.includes( 'reduced-motion' ) && isReducedMotion } ) );
		window.ResizeObserver = class {
			observe() {}
			disconnect() {}
		};
		window.IntersectionObserver = class {
			constructor( onChange ) {
				intersectionCallbacks.push( onChange );
			}

			observe() {}
			disconnect() {}
		};
		Element.prototype.animate = jest.fn( function animate( keyframes, timing ) {
			const animation = mockAnimation( this, keyframes, timing );

			animations.push( animation );

			return animation;
		} );

		await import( 'elementor/modules/composite-widgets/widgets/rotating-headline/rotating-headline-handler' );

		const { registerBySelector } = jest.requireMock( '@elementor/frontend-handlers' );
		const [ [ registration ] ] = registerBySelector.mock.calls;

		expect( registration ).toEqual( { id: HANDLER_ID, selector: HEADLINE_SELECTOR, callback: expect.any( Function ) } );

		callback = registration.callback;
	} );

	afterEach( () => {
		jest.useRealTimers();
		document.body.innerHTML = '';
		delete window.elementorFrontend;
		delete Element.prototype.animate;
	} );

	it( 'should read the headline as one heading with every word, and show the first word', () => {
		// Arrange.
		const headline = buildHeadline();

		// Act.
		mount( headline );

		// Assert.
		expect( headline.getAttribute( 'role' ) ).toBe( 'heading' );
		expect( headline.getAttribute( 'aria-level' ) ).toBe( '2' );
		expect( headline.querySelector( LABEL_SELECTOR ).textContent ).toBe( 'We design websites, brands, shops that people remember' );
		expect( getAriaHiddenParts( headline ) ).toEqual( [ 'before', 'words', 'after' ] );
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( getDisplayedWords() ).toEqual( [ 'websites' ] );
	} );

	it( 'should skip empty words and hide an empty text before or after', () => {
		// Arrange.
		const headline = buildHeadline( { before: '', words: [ 'first', '', 'third' ] } );

		// Act.
		mount( headline );
		becomeVisible();
		jest.advanceTimersByTime( INTERVAL_MS );

		// Assert.
		expect( getPart( 'before' ).style.display ).toBe( 'none' );
		expect( getPart( 'after' ).style.display ).toBe( '' );
		expect( headline.querySelector( LABEL_SELECTOR ).textContent ).toBe( 'first, third that people remember' );
		expect( getCurrentWord() ).toBe( 'third' );
	} );

	it( 'should wait until the headline is on screen, then change the word every interval', () => {
		// Arrange.
		mount( buildHeadline() );

		// Act.
		jest.advanceTimersByTime( INTERVAL_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );

		// Act.
		becomeVisible();
		jest.advanceTimersByTime( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );

		// Act.
		jest.advanceTimersByTime( TICK_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );

		// Act.
		jest.advanceTimersByTime( TICK_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
	} );

	it.each( [
		{ animation: 'slide_up', keyframes: { translate: [ '0 100%', '0 0' ] } },
		{ animation: 'slide_down', keyframes: { translate: [ '0 -100%', '0 0' ] } },
		{ animation: 'blur', keyframes: { filter: [ 'blur(0.12em)', 'blur(0)' ] } },
		{ animation: 'flip', keyframes: { rotate: [ 'x 90deg', 'x 0deg' ] } },
		{ animation: 'fade', keyframes: { opacity: [ 0, 1 ] } },
	] )( 'should bring the next word in with $animation', ( { animation, keyframes } ) => {
		// Arrange.
		mount( buildHeadline(), { animation } );
		becomeVisible();

		// Act.
		jest.advanceTimersByTime( INTERVAL_MS );

		// Assert.
		const incoming = animations.find( ( { element } ) => 'brands' === element.textContent );

		expect( incoming.keyframes ).toMatchObject( keyframes );
		expect( incoming.timing ).toMatchObject( { duration: SPEED_MS, fill: 'backwards' } );
	} );

	it( 'should pause while a mouse hovers it, but not for touch', () => {
		// Arrange.
		const headline = buildHeadline();
		mount( headline );
		becomeVisible();

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'touch' ) );
		jest.advanceTimersByTime( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		jest.advanceTimersByTime( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );

		// Act.
		headline.dispatchEvent( pointer( 'pointerleave', 'mouse' ) );
		jest.advanceTimersByTime( TICK_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should keep going under the mouse when the pause on hover is off', () => {
		// Arrange.
		const headline = buildHeadline();
		mount( headline, { pause_on_hover: false } );
		becomeVisible();

		// Act.
		headline.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		jest.advanceTimersByTime( INTERVAL_MS );

		// Assert.
		expect( getCurrentWord() ).toBe( 'brands' );
	} );

	it( 'should stop on the last word when the loop is off', () => {
		// Arrange.
		mount( buildHeadline(), { loop: false } );
		becomeVisible();

		// Act.
		jest.advanceTimersByTime( INTERVAL_MS + ( TICK_MS * 5 ) );

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
	} );

	it( 'should type the next word letter by letter after erasing the current one, with a cursor', () => {
		// Arrange.
		const headline = buildHeadline( { words: [ 'ab', 'cd' ] } );
		mount( headline, { animation: 'type' } );
		becomeVisible();

		// Assert.
		expect( getTypedText( 'ab' ) ).toBe( 'ab' );
		expect( getWord( 'ab' ).querySelector( CURSOR_SELECTOR ) ).not.toBeNull();

		// Act.
		jest.advanceTimersByTime( INTERVAL_MS );
		jest.advanceTimersByTime( 1000 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'cd' );
		expect( getTypedText( 'cd' ) ).toBe( 'cd' );
		expect( getWord( 'cd' ).querySelector( CURSOR_SELECTOR ) ).not.toBeNull();
	} );

	it( 'should type without a cursor when it is off', () => {
		// Arrange.
		const headline = buildHeadline();

		// Act.
		mount( headline, { animation: 'type', cursor: false } );

		// Assert.
		expect( headline.querySelector( CURSOR_SELECTOR ) ).toBeNull();
	} );

	it.each( [
		{ name: 'with reduced motion', setup: () => {
			isReducedMotion = true;
		}, words: [ 'websites', 'brands' ] },
		{ name: 'with one word', setup: () => {}, words: [ 'websites' ] },
	] )( 'should not move anything $name, and still read as a heading', ( { setup, words } ) => {
		// Arrange.
		setup();
		const headline = buildHeadline( { words } );

		// Act.
		mount( headline );
		becomeVisible();
		jest.advanceTimersByTime( TICK_MS * 3 );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( Element.prototype.animate ).not.toHaveBeenCalled();
		expect( headline.getAttribute( 'role' ) ).toBe( 'heading' );
	} );

	it( 'should keep every word in the layout with the longest word option, and leave the box width alone', () => {
		// Arrange.
		const headline = buildHeadline( { isLongest: true } );

		// Act.
		mount( headline );

		// Assert.
		expect( getDisplayedWords() ).toEqual( [ 'websites', 'brands', 'shops' ] );
		expect( getPart( 'words' ).style.width ).toBe( '' );
	} );

	it( 'should end a change that runs late before starting the next one', () => {
		// Arrange: the animations never finish, as in a throttled tab.
		mount( buildHeadline() );
		becomeVisible();
		jest.advanceTimersByTime( INTERVAL_MS );
		const [ firstOut, firstIn ] = animations;

		// Act.
		jest.advanceTimersByTime( TICK_MS );

		// Assert.
		expect( firstOut.cancel ).toHaveBeenCalled();
		expect( firstIn.cancel ).toHaveBeenCalled();
		expect( getPart( 'words' ).style.clipPath ).not.toBe( '' );
		expect( getCurrentWord() ).toBe( 'shops' );
		expect( getDisplayedWords() ).toEqual( [ 'brands', 'shops' ] );
	} );

	it( 'should not rotate in the editor, and show the word being edited', async () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };
		const headline = buildHeadline();
		mount( headline );

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( headline.hasAttribute( 'role' ) ).toBe( false );

		// Act.
		getWord( 'shops' ).parentElement.classList.add( EDITABLE_CLASS );
		await Promise.resolve();

		// Assert.
		expect( getCurrentWord() ).toBe( 'shops' );
		expect( getDisplayedWords() ).toEqual( [ 'shops' ] );

		// Act.
		jest.advanceTimersByTime( TICK_MS * 3 );
		getWord( 'shops' ).parentElement.classList.remove( EDITABLE_CLASS );
		await Promise.resolve();

		// Assert.
		expect( getCurrentWord() ).toBe( 'websites' );
		expect( Element.prototype.animate ).not.toHaveBeenCalled();
	} );

	it( 'should keep the text before or after on the canvas while it is edited in place', async () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };
		mount( buildHeadline( { after: '', isTextWrapped: true } ) );
		const before = getPart( 'before' );
		const after = getPart( 'after' );

		// Assert.
		expect( after.style.display ).toBe( 'none' );

		// Act: selecting the text starts the inline editor, which empties it for a moment, then puts its own in.
		before.parentElement.classList.add( EDITABLE_CLASS );
		before.innerHTML = '';
		await Promise.resolve();

		// Assert.
		expect( before.style.display ).toBe( '' );

		// Act.
		before.innerHTML = '<div contenteditable="true">We design</div>';
		before.parentElement.classList.remove( EDITABLE_CLASS );
		await Promise.resolve();

		// Assert.
		expect( before.style.display ).toBe( '' );

		// Act: an empty text shows while it is selected, so it can be typed into.
		after.parentElement.classList.add( EDITABLE_CLASS );
		await Promise.resolve();

		// Assert.
		expect( after.style.display ).toBe( '' );

		// Act.
		after.parentElement.classList.remove( EDITABLE_CLASS );
		await Promise.resolve();

		// Assert.
		expect( after.style.display ).toBe( 'none' );
	} );

	it( 'should leave no trace after the cleanup', () => {
		// Arrange.
		const headline = buildHeadline();
		const html = headline.innerHTML;
		const cleanup = mount( headline, { animation: 'type' } );
		becomeVisible();
		jest.advanceTimersByTime( INTERVAL_MS );

		// Act.
		abortController.abort();
		cleanup();
		jest.advanceTimersByTime( TICK_MS * 3 );

		// Assert.
		expect( headline.innerHTML ).toBe( html );
		expect( headline.hasAttribute( 'role' ) ).toBe( false );
		expect( headline.hasAttribute( 'aria-level' ) ).toBe( false );
		expect( headline.querySelectorAll( '[style], [aria-hidden], .' + CURRENT_CLASS ) ).toHaveLength( 0 );
	} );

	function mount( headline, settings = {} ) {
		return callback( {
			element: headline,
			signal: abortController.signal,
			settings: {
				interval: { size: INTERVAL_MS / 1000, unit: 's' },
				speed: { size: SPEED_MS, unit: 'ms' },
				...settings,
			},
		} );
	}

	// In the editor every part sits in an `.elementor-element` wrapper, so the words are wrapped here too, and the
	// texts before and after with `isTextWrapped`.
	function buildHeadline( { before = 'We design', words = [ 'websites', 'brands', 'shops' ], after = 'that people remember', isLongest = false, isTextWrapped = false } = {} ) {
		const wordsClass = `${ PART }words${ isLongest ? ` ${ PART }words--space--longest` : '' }`;
		const wrap = ( html ) => ( isTextWrapped ? `<div class="elementor-element">${ html }</div>` : html );

		document.body.innerHTML = `
			<div class="${ PART }root" data-e-handler="elementor/core/rotating-headline">
				${ wrap( `<span class="${ PART }before">${ before }</span>` ) }
				<div class="${ wordsClass }">
					${ words.map( ( word ) => `<div class="elementor-element"><span class="${ PART }word">${ word }</span></div>` ).join( '' ) }
				</div>
				${ wrap( `<span class="${ PART }after">${ after }</span>` ) }
			</div>`;

		return document.querySelector( HEADLINE_SELECTOR );
	}

	function becomeVisible() {
		intersectionCallbacks.forEach( ( onChange ) => onChange( [ { isIntersecting: true } ] ) );
	}

	function mockAnimation( element, keyframes, timing ) {
		return {
			element,
			keyframes,
			timing,
			finished: new Promise( () => {} ),
			cancel: jest.fn(),
		};
	}

	function pointer( type, pointerType ) {
		return Object.assign( new MouseEvent( type ), { pointerType } );
	}

	function getPart( part ) {
		return document.querySelector( `.${ PART }${ part }` );
	}

	function getWords() {
		return [ ...document.querySelectorAll( `.${ PART }word` ) ];
	}

	// Typed words keep all their letters, hidden ones included.
	function getWord( text ) {
		return getWords().find( ( word ) => word.textContent.replaceAll( '\u200b', '' ) === text );
	}

	function getCurrentWord() {
		return document.querySelector( `.${ PART }word.${ CURRENT_CLASS }` )?.textContent.replaceAll( '\u200b', '' );
	}

	function getDisplayedWords() {
		return getWords()
			.filter( ( word ) => 'none' !== word.style.display )
			.map( ( word ) => word.textContent );
	}

	function getTypedText( text ) {
		return [ ...getWord( text ).querySelectorAll( 'span:not([data-e-rotating-headline-layer])' ) ]
			.filter( ( letter ) => 'none' !== letter.style.display )
			.map( ( letter ) => letter.textContent )
			.join( '' );
	}

	function getAriaHiddenParts( headline ) {
		return [ ...headline.children ]
			.filter( ( child ) => 'true' === child.getAttribute( 'aria-hidden' ) )
			.map( ( child ) => child.className.replace( PART, '' ).split( ' ' )[ 0 ] );
	}
} );
