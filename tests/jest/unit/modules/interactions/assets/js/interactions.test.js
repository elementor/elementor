import { stubInteractionsConfig } from './utils';

function flushPromises() {
	return Promise.resolve();
}

function setReadyStateComplete() {
	// JSDOM sometimes sets readyState to "complete" already, but make it deterministic for this module,
	// because `interactions-pro.js` runs `initInteractions()` at import-time based on `document.readyState`.
	Object.defineProperty( document, 'readyState', {
		value: 'complete',
		configurable: true,
	} );
}

function installMotionMocks( { animate, inView, scroll } ) {
	window.Motion = {
		animate,
		inView,
		scroll,
	};
}

describe( 'Interactions', () => {
	beforeAll( () => {
		stubInteractionsConfig();
	} );

	beforeEach( () => {
		jest.resetModules();

		document.body.innerHTML = '';
		setReadyStateComplete();
	} );

	it( 'skips interaction when active breakpoint is in breakpoints.excluded', async () => {
		const animate = jest.fn( () => Promise.resolve() );
		const inView = jest.fn();
		const scroll = jest.fn();
		installMotionMocks( { animate, inView, scroll } );

		Object.defineProperty( window, 'innerWidth', {
			value: 1600,
			writable: true,
			configurable: true,
		} );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'excluded-desktop' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [
			{
				elementId: 'excluded-desktop',
				interactions: [
					{
						trigger: 'load',
						breakpoints: { excluded: [ 'desktop' ] },
						animation: {
							effect: 'fade',
							type: 'in',
							direction: '',
							timing_config: { duration: 600, delay: 0 },
							config: { replay: false, easing: 'easeIn' },
						},
					},
				],
			},
		] );
		document.body.appendChild( script );

		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await flushPromises();

		expect( animate ).not.toHaveBeenCalled();
	} );

	it( 'runs interaction when active breakpoint is not in breakpoints.excluded', async () => {
		const animate = jest.fn( () => Promise.resolve() );
		const inView = jest.fn();
		const scroll = jest.fn();
		installMotionMocks( { animate, inView, scroll } );

		Object.defineProperty( window, 'innerWidth', {
			value: 900,
			writable: true,
			configurable: true,
		} );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'not-excluded' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [
			{
				elementId: 'not-excluded',
				interactions: [
					{
						trigger: 'load',
						breakpoints: { excluded: [ 'mobile' ] },
						animation: {
							effect: 'fade',
							type: 'in',
							direction: '',
							timing_config: { duration: 600, delay: 0 },
							config: { replay: false, easing: 'easeIn' },
						},
					},
				],
			},
		] );
		document.body.appendChild( script );

		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await flushPromises();

		expect( animate ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'preserves existing translate transform when interaction animates scale', async () => {
		const animate = jest.fn( () => Promise.resolve() );
		const inView = jest.fn();
		const scroll = jest.fn();
		installMotionMocks( { animate, inView, scroll } );

		const getComputedStyleSpy = jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( {
			transform: 'matrix(1, 0, 0, 1, 15, 25)',
		} );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'preserve-transform' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [
			{
				elementId: 'preserve-transform',
				interactions: [
					{
						trigger: 'load',
						breakpoints: { excluded: [] },
						animation: {
							effect: 'scale',
							type: 'in',
							direction: '',
							timing_config: { duration: 600, delay: 0 },
							config: { replay: false, easing: 'easeIn' },
						},
					},
				],
			},
		] );
		document.body.appendChild( script );

		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await flushPromises();

		expect( animate ).toHaveBeenCalledWith(
			element,
			expect.objectContaining( {
				scale: [ 0, 1 ],
				x: [ 15, 15 ],
				y: [ 25, 25 ],
			} ),
			expect.objectContaining( {
				duration: 0.6,
				delay: 0,
				ease: 'easeIn',
			} ),
		);

		getComputedStyleSpy.mockRestore();
	} );

	it( 'does not throw and stops observing when a scrollOut interaction leaves the viewport with replay disabled', async () => {
		const animate = jest.fn( () => Promise.resolve() );
		const stopObserving = jest.fn();
		const inView = jest.fn( ( element, callback ) => {
			const onLeaveViewport = callback();
			onLeaveViewport();
			return stopObserving;
		} );
		const scroll = jest.fn();
		installMotionMocks( { animate, inView, scroll } );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'scroll-out-element' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [
			{
				elementId: 'scroll-out-element',
				interactions: [
					{
						trigger: 'scrollOut',
						breakpoints: { excluded: [] },
						animation: {
							effect: 'fade',
							type: 'in',
							direction: '',
							timing_config: { duration: 600, delay: 0 },
							config: { replay: false, easing: 'easeIn' },
						},
					},
				],
			},
		] );
		document.body.appendChild( script );

		expect( () => {
			jest.isolateModules( () => {
				require( 'elementor/modules/interactions/assets/js/interactions.js' );
			} );
		} ).not.toThrow();

		await flushPromises();

		expect( animate ).toHaveBeenCalledTimes( 2 );
		expect( stopObserving ).toHaveBeenCalledTimes( 1 );
	} );

	it.each( [
		{ trigger: 'load', type: 'in', finalTransform: 'none', expected: '' },
		{ trigger: 'scrollIn', type: 'in', finalTransform: 'none', expected: '' },
		{ trigger: 'load', type: 'out', finalTransform: 'translateY(100px)', expected: 'translateY(100px)' },
	] )( 'leaves the inline transform "$expected" after a $trigger "$type" effect that ended at "$finalTransform"', async ( {
		trigger, type, finalTransform, expected,
	} ) => {
		// Arrange.
		const animate = jest.fn( ( target ) => {
			// Motion resolves first and writes the final value in its next frame.
			return Promise.resolve().then( () => {
				requestAnimationFrame( () => {
					target.style.transform = finalTransform;
				} );
			} );
		} );
		const inView = jest.fn( ( target, callback ) => {
			Promise.resolve().then( callback );

			return jest.fn();
		} );
		installMotionMocks( { animate, inView, scroll: jest.fn() } );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'moved' );
		element.style.transition = 'opacity 1s';
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [ {
			elementId: 'moved',
			interactions: [ {
				trigger,
				breakpoints: { excluded: [] },
				animation: { effect: 'slide', type, direction: 'bottom', timing_config: { duration: 600, delay: 0 } },
			} ],
		} ] );
		document.body.appendChild( script );

		// Act.
		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await waitForFrames( 4 );

		// Assert.
		expect( animate ).toHaveBeenCalledTimes( 1 );
		expect( element.style.transform ).toBe( expected );
		expect( element.style.transition ).toBe( 'opacity 1s' );
	} );

	async function waitForFrames( count ) {
		for ( let i = 0; i < count; i++ ) {
			await new Promise( ( resolve ) => requestAnimationFrame( resolve ) );
		}
	}
} );
