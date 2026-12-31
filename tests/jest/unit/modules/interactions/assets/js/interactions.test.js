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
		{ trigger: 'load', effect: 'slide', type: 'in', property: 'transform', finalValue: 'none', expected: '' },
		{ trigger: 'scrollIn', effect: 'slide', type: 'in', property: 'transform', finalValue: 'none', expected: '' },
		{ trigger: 'scrollOut', effect: 'slide', type: 'in', property: 'transform', finalValue: 'none', expected: '' },
		{ trigger: 'load', effect: 'slide', type: 'out', property: 'transform', finalValue: 'translateY(100px)', expected: 'translateY(100px)' },
		{ trigger: 'load', effect: 'fade', type: 'in', property: 'opacity', finalValue: '1', expected: '' },
		{ trigger: 'scrollIn', effect: 'fade', type: 'in', property: 'opacity', finalValue: '1', expected: '' },
		{ trigger: 'scrollOut', effect: 'fade', type: 'in', property: 'opacity', finalValue: '1', expected: '' },
		{ trigger: 'load', effect: 'fade', type: 'in', property: 'opacity', initialValue: '0.7', finalValue: '1', expected: '1' },
		{ trigger: 'load', effect: 'fade', type: 'in', property: 'opacity', initialValue: '0', finalValue: '1', expected: '1' },
		{ trigger: 'load', effect: 'slide', type: 'in', property: 'transform', initialValue: 'rotate(10deg)', finalValue: 'none', expected: 'none' },
		{ trigger: 'load', effect: 'fade', type: 'out', property: 'opacity', finalValue: '0', expected: '0' },
	] )( 'leaves the inline $property "$expected" after a $trigger "$effect $type" effect that ended at "$finalValue"', async ( {
		trigger, effect, type, property, initialValue = '', finalValue, expected,
	} ) => {
		// Arrange.
		const animate = jest.fn( ( target ) => {
			// Motion resolves first and writes the final value in its next frame.
			return Promise.resolve().then( () => {
				requestAnimationFrame( () => {
					target.style[ property ] = finalValue;
				} );
			} );
		} );
		const inView = jest.fn( ( target, callback ) => {
			Promise.resolve().then( () => callback()?.() );

			return jest.fn();
		} );
		installMotionMocks( { animate, inView, scroll: jest.fn() } );

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'moved' );
		element.style[ property ] = initialValue;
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
				animation: { effect, type, direction: 'slide' === effect ? 'bottom' : '', timing_config: { duration: 600, delay: 0 } },
			} ],
		} ] );
		document.body.appendChild( script );

		// Act.
		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await waitForFrames( 4 );

		// Assert.
		expect( animate ).toHaveBeenLastCalledWith( element, expect.anything(), expect.objectContaining( { duration: 0.6 } ) );
		expect( element.style[ property ] ).toBe( expected );
		expect( element.style.transition ).toBe( 'opacity 1s' );
	} );

	it( 'releases the inline values a scroll out setup writes, before the element is scrolled', async () => {
		// Arrange.
		const animate = jest.fn( ( target ) => {
			requestAnimationFrame( () => {
				target.style.opacity = '1';
				target.style.transform = 'none';
			} );

			return Promise.resolve();
		} );
		installMotionMocks( { animate, inView: jest.fn( () => jest.fn() ), scroll: jest.fn() } );
		const element = addElementWithInteractions( [ buildInteraction( 'scrollOut', 'fade', 'bottom' ) ] );

		// Act.
		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );

		await waitForFrames( 4 );

		// Assert.
		expect( element.style.opacity ).toBe( '' );
		expect( element.style.transform ).toBe( '' );
	} );

	it( 'reads the resting state once, before the first effect changes what the element shows', async () => {
		// Arrange.
		const animate = jest.fn( ( target ) => Promise.resolve().then( () => {
			requestAnimationFrame( () => {
				target.style.opacity = '1';
			} );
		} ) );
		let enterViewport;
		const inView = jest.fn( ( target, callback ) => {
			enterViewport = callback;

			return jest.fn();
		} );
		installMotionMocks( { animate, inView, scroll: jest.fn() } );
		const getComputedStyleSpy = jest.spyOn( window, 'getComputedStyle' ).mockImplementation( () => ( {
			opacity: animate.mock.calls.length ? '0' : '1',
			transform: 'none',
		} ) );
		const element = addElementWithInteractions( [ buildInteraction( 'load', 'fade' ), buildInteraction( 'scrollIn', 'fade' ) ] );

		// Act.
		jest.isolateModules( () => {
			require( 'elementor/modules/interactions/assets/js/interactions.js' );
		} );
		await waitForFrames( 4 );
		enterViewport();
		await waitForFrames( 4 );

		// Assert.
		expect( animate ).toHaveBeenCalledTimes( 2 );
		expect( element.style.opacity ).toBe( '' );

		getComputedStyleSpy.mockRestore();
	} );

	function buildInteraction( trigger, effect, direction = '' ) {
		return {
			trigger,
			breakpoints: { excluded: [] },
			animation: { effect, type: 'in', direction, timing_config: { duration: 600, delay: 0 } },
		};
	}

	function addElementWithInteractions( interactions ) {
		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'resting' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.id = 'elementor-interactions-data';
		script.type = 'application/json';
		script.textContent = JSON.stringify( [ { elementId: 'resting', interactions } ] );
		document.body.appendChild( script );

		return element;
	}

	async function waitForFrames( count ) {
		for ( let i = 0; i < count; i++ ) {
			await new Promise( ( resolve ) => requestAnimationFrame( resolve ) );
		}
	}
} );
