import { PAUSE_REASONS } from 'elementor/modules/composite-widgets/assets/js/frontend/auto-pause';
import { createClock } from 'elementor/modules/composite-widgets/assets/js/frontend/clock';
import { bindTapToPause } from 'elementor/modules/composite-widgets/assets/js/frontend/tap-to-pause';

const PAUSED_CLASS = 'e--paused';

describe( 'tap to pause', () => {
	let element;
	let clock;
	let abortController;

	beforeEach( () => {
		document.body.innerHTML = `
			<main tabindex="-1">
				<div id="widget" tabindex="0">
					<span id="text">Text</span>
					<span id="unfocusable" tabindex="-1">Unfocusable</span>
					<a id="anchor">No address</a>
					<a id="link" href="#work">Work</a>
					<div id="role-button" role="button">More</div>
				</div>
			</main>
		`;
		element = document.getElementById( 'widget' );
		clock = createClock();
		abortController = new AbortController();
		bindTapToPause( element, clock, { signal: abortController.signal } );
	} );

	afterEach( () => {
		abortController.abort();
		document.body.innerHTML = '';
	} );

	it.each( [ 'touch', 'pen' ] )( 'should pause on a %s tap and play again on the next one', ( pointerType ) => {
		// Act.
		tap( 'text', pointerType );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( true );
		expect( element.classList.contains( PAUSED_CLASS ) ).toBe( true );

		// Act.
		tap( 'text', pointerType );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( false );
		expect( element.classList.contains( PAUSED_CLASS ) ).toBe( false );
	} );

	it( 'should ignore a mouse click and a click with no press before it', () => {
		// Act.
		tap( 'text', 'mouse' );
		document.getElementById( 'text' ).dispatchEvent( pointer( 'click', 'touch' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( false );
	} );

	it( 'should pause on a tap whose click says it was a mouse, as on iOS', () => {
		// Arrange.
		const text = document.getElementById( 'text' );

		// Act.
		text.dispatchEvent( pointer( 'pointerdown', 'touch' ) );
		text.dispatchEvent( pointer( 'click', 'mouse' ) );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( true );
	} );

	it.each( [ 'link', 'role-button' ] )( 'should leave a tap on the %s alone', ( id ) => {
		// Act.
		tap( id, 'touch' );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( false );
	} );

	it.each( [ 'unfocusable', 'anchor', 'widget' ] )( 'should pause on a tap on the %s, which is not a control', ( id ) => {
		// Act.
		tap( id, 'touch' );

		// Assert.
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( true );
	} );

	it( 'should remove the class and stop listening once aborted', () => {
		// Arrange.
		tap( 'text', 'touch' );

		// Act.
		abortController.abort();
		tap( 'text', 'touch' );

		// Assert.
		expect( element.classList.contains( PAUSED_CLASS ) ).toBe( false );
		expect( clock.isPaused( PAUSE_REASONS.USER ) ).toBe( true );
	} );

	function tap( id, pointerType ) {
		const target = document.getElementById( id );

		target.dispatchEvent( pointer( 'pointerdown', pointerType ) );
		target.dispatchEvent( pointer( 'click', pointerType ) );
	}

	function pointer( type, pointerType ) {
		return Object.assign( new MouseEvent( type, { bubbles: true } ), { pointerType } );
	}
} );
