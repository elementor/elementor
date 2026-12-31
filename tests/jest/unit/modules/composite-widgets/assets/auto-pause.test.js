import { bindAutoPause, PAUSE_REASONS } from 'elementor/modules/composite-widgets/assets/js/frontend/auto-pause';
import { createClock } from 'elementor/modules/composite-widgets/assets/js/frontend/clock';

describe( 'auto pause', () => {
	const originalIntersectionObserver = window.IntersectionObserver;

	let element;
	let link;
	let clock;
	let abortController;
	let reportIntersection;
	let disconnect;

	beforeEach( () => {
		disconnect = jest.fn();
		window.IntersectionObserver = class {
			constructor( callback ) {
				reportIntersection = ( isIntersecting ) => callback( [ { isIntersecting } ] );
			}

			observe() {}

			disconnect() {
				disconnect();
			}
		};

		document.body.innerHTML = '<div id="widget"><a href="#work">Work</a></div>';
		element = document.getElementById( 'widget' );
		link = element.querySelector( 'a' );
		clock = createClock();
		abortController = new AbortController();
	} );

	afterEach( () => {
		abortController.abort();
		window.IntersectionObserver = originalIntersectionObserver;
		delete document.hidden;
		document.body.innerHTML = '';
	} );

	it( 'should pause until it is on screen, and again once it leaves', () => {
		// Arrange.
		bind();

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.OFF_SCREEN ) ).toBe( true );

		// Act.
		reportIntersection( true );

		// Assert.
		expect( clock.isPaused() ).toBe( false );

		// Act.
		reportIntersection( false );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.OFF_SCREEN ) ).toBe( true );
	} );

	it( 'should pause while the tab is hidden', () => {
		// Arrange.
		bind();

		// Act.
		setHidden( true );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HIDDEN_TAB ) ).toBe( true );

		// Act.
		setHidden( false );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HIDDEN_TAB ) ).toBe( false );
	} );

	it( 'should pause while a mouse hovers it, but not for touch', () => {
		// Arrange.
		bind();

		// Act.
		element.dispatchEvent( pointer( 'pointerenter', 'touch' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HOVER ) ).toBe( false );

		// Act.
		element.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HOVER ) ).toBe( true );

		// Act.
		element.dispatchEvent( pointer( 'pointerleave', 'mouse' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HOVER ) ).toBe( false );
	} );

	it( 'should ignore the mouse when the pause on hover is off', () => {
		// Arrange.
		bind( { hover: false } );

		// Act.
		element.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.HOVER ) ).toBe( false );
	} );

	it( 'should pause for keyboard focus until focus leaves', () => {
		// Arrange.
		bind();

		// Act.
		focus( link, { isVisible: true } );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.FOCUS ) ).toBe( true );

		// Act.
		link.dispatchEvent( new FocusEvent( 'focusout', { bubbles: true } ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.FOCUS ) ).toBe( false );
	} );

	it( 'should not pause for focus from a click or a tap', () => {
		// Arrange.
		bind();

		// Act.
		focus( link, { isVisible: false } );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.FOCUS ) ).toBe( false );
	} );

	it( 'should stop listening and observing once aborted', () => {
		// Arrange.
		bind();

		// Act.
		abortController.abort();
		element.dispatchEvent( pointer( 'pointerenter', 'mouse' ) );
		focus( link, { isVisible: true } );
		setHidden( true );

		// Assert.
		expect( disconnect ).toHaveBeenCalledTimes( 1 );
		expect( clock.isPaused( PAUSE_REASONS.HOVER ) ).toBe( false );
		expect( clock.isPaused( PAUSE_REASONS.FOCUS ) ).toBe( false );
		expect( clock.isPaused( PAUSE_REASONS.HIDDEN_TAB ) ).toBe( false );
	} );

	function bind( options = {} ) {
		bindAutoPause( element, clock, { signal: abortController.signal, ...options } );
	}

	function pointer( type, pointerType ) {
		return Object.assign( new MouseEvent( type, { bubbles: true } ), { pointerType } );
	}

	// In jsdom, `:focus-visible` can't be asked of a scripted focus, so the answer is given here.
	function focus( target, { isVisible } ) {
		target.matches = () => isVisible;
		target.dispatchEvent( new FocusEvent( 'focusin', { bubbles: true } ) );
	}

	function setHidden( isHidden ) {
		Object.defineProperty( document, 'hidden', { configurable: true, get: () => isHidden } );
		document.dispatchEvent( new Event( 'visibilitychange' ) );
	}
} );
