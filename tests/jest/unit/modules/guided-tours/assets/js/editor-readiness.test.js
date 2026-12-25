import { EDITOR_TOUR_READY_TIMEOUT_MS } from 'elementor/modules/guided-tours/assets/js/constants';
import { waitForEditorTourReady } from 'elementor/modules/guided-tours/assets/js/editor-readiness';

describe( 'waitForEditorTourReady', () => {
	let frames;

	const flushFrames = ( count ) => {
		for ( let i = 0; i < count; i++ ) {
			frames.shift()?.();
		}
	};

	beforeEach( () => {
		frames = [];
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => frames.push( callback ) );
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 300, height: 600 } );
		window.elementor = { loaded: true };
		document.body.className = '';
		document.body.innerHTML = `
			<div id="elementor-panel" style="opacity: 1">
				<div id="elementor-panel-inner">
					<div id="elementor-panel-elements-wrapper"></div>
				</div>
			</div>
		`;
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		delete window.elementor;
		document.body.innerHTML = '';
	} );

	it( 'editor is ready when the atomic panel is mounted and the legacy wrapper is empty', () => {
		// Arrange.
		const callback = jest.fn();
		const switcher = document.createElement( 'button' );
		switcher.setAttribute( 'data-guided-tour', 'atomic-elements-switch' );
		document.querySelector( '#elementor-panel-inner' ).append( switcher );

		// Act.
		waitForEditorTourReady( callback );
		flushFrames( 2 );

		// Assert.
		expect( callback ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'keeps waiting while neither the legacy nor the atomic panel is mounted', () => {
		// Arrange.
		const callback = jest.fn();

		// Act.
		waitForEditorTourReady( callback );
		flushFrames( 2 );

		// Assert.
		expect( callback ).not.toHaveBeenCalled();
	} );

	it( 'is ready when the legacy elements panel is populated', () => {
		// Arrange.
		const callback = jest.fn();
		document.querySelector( '#elementor-panel-elements-wrapper' ).append( document.createElement( 'div' ) );

		// Act.
		waitForEditorTourReady( callback );
		flushFrames( 2 );

		// Assert.
		expect( callback ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'keeps waiting while the loading overlay is visible', () => {
		// Arrange.
		const callback = jest.fn();
		document.querySelector( '#elementor-panel-elements-wrapper' ).append( document.createElement( 'div' ) );
		document.body.insertAdjacentHTML( 'beforeend', '<div id="elementor-loading" style="opacity: 1"></div>' );

		// Act.
		waitForEditorTourReady( callback );
		flushFrames( 10 );

		// Assert.
		expect( callback ).not.toHaveBeenCalled();
	} );

	it( 'stops polling without starting the tour after the readiness timeout', () => {
		// Arrange.
		const callback = jest.fn();
		const now = jest.spyOn( Date, 'now' ).mockReturnValue( 0 );

		// Act.
		waitForEditorTourReady( callback );
		now.mockReturnValue( EDITOR_TOUR_READY_TIMEOUT_MS + 1 );
		flushFrames( 1 );

		// Assert.
		expect( callback ).not.toHaveBeenCalled();
		expect( frames ).toHaveLength( 0 );
	} );
} );
