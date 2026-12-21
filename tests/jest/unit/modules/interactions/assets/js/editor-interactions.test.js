import { stubInteractionsConfig } from './utils';

function flushPromises() {
	return Promise.resolve();
}

function setReadyStateComplete() {
	Object.defineProperty( document, 'readyState', {
		value: 'complete',
		configurable: true,
	} );
}

function installMotionMock( animate ) {
	window.Motion = { animate };
}

function createInteractionItem( id, trigger, effect, extraAnimation = {} ) {
	return {
		$$type: 'interaction-item',
		value: {
			interaction_id: { $$type: 'string', value: id },
			trigger: { $$type: 'string', value: trigger },
			animation: {
				$$type: 'animation-preset-props',
				value: {
					effect: { $$type: 'string', value: effect },
					type: { $$type: 'string', value: 'in' },
					direction: { $$type: 'string', value: '' },
					...extraAnimation,
				},
			},
		},
	};
}

describe( 'Editor Interactions Preview Trust', () => {
	beforeEach( () => {
		jest.resetModules();
		stubInteractionsConfig();
		document.head.innerHTML = '';
		document.body.innerHTML = '';
		setReadyStateComplete();
	} );

	it( 'skips code, fires_event, and event interactions on untrusted posts while keeping presets', async () => {
		// Arrange.
		window.ElementorInteractionsConfig.codeEffectsTrusted = false;

		const animate = jest.fn( () => {
			const promise = Promise.resolve();
			promise.cancel = jest.fn();
			return promise;
		} );
		installMotionMock( animate );

		const element = document.createElement( 'div' );
		element.id = 'el-1';
		element.setAttribute( 'data-interaction-id', 'el-1' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.setAttribute( 'data-e-interactions', 'true' );
		script.textContent = JSON.stringify( [
			{
				dataId: 'el-1',
				interactions: {
					items: [
						createInteractionItem( 'int-code', 'load', 'code' ),
						createInteractionItem( 'int-fires', 'load', 'fade', {
							fires_event: { $$type: 'string', value: 'hero-ready' },
						} ),
						createInteractionItem( 'int-event', 'event', 'fade', {
							event: { $$type: 'string', value: 'hero-ready' },
						} ),
						createInteractionItem( 'int-preset', 'load', 'fade' ),
					],
				},
			},
		] );
		document.head.appendChild( script );

		// Act.
		require( 'elementor/modules/interactions/assets/js/editor-interactions.js' );
		await flushPromises();
		await flushPromises();

		// Assert: only the single preset interaction runs (initial 0ms + actual animation = 2 calls).
		expect( animate ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'runs event-triggered preset interactions on trusted posts', async () => {
		// Arrange.
		window.ElementorInteractionsConfig.codeEffectsTrusted = true;

		const animate = jest.fn( () => {
			const promise = Promise.resolve();
			promise.cancel = jest.fn();
			return promise;
		} );
		installMotionMock( animate );

		const element = document.createElement( 'div' );
		element.id = 'el-2';
		element.setAttribute( 'data-interaction-id', 'el-2' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.setAttribute( 'data-e-interactions', 'true' );
		script.textContent = JSON.stringify( [
			{
				dataId: 'el-2',
				interactions: {
					items: [
						createInteractionItem( 'int-event', 'event', 'fade', {
							event: { $$type: 'string', value: 'hero-ready' },
						} ),
					],
				},
			},
		] );
		document.head.appendChild( script );

		// Act.
		require( 'elementor/modules/interactions/assets/js/editor-interactions.js' );
		await flushPromises();
		await flushPromises();

		// Assert.
		expect( animate ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'fails closed when codeEffectsTrusted is unset', async () => {
		// Arrange.
		delete window.ElementorInteractionsConfig.codeEffectsTrusted;

		const animate = jest.fn( () => {
			const promise = Promise.resolve();
			promise.cancel = jest.fn();
			return promise;
		} );
		installMotionMock( animate );

		const element = document.createElement( 'div' );
		element.id = 'el-3';
		element.setAttribute( 'data-interaction-id', 'el-3' );
		document.body.appendChild( element );

		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.setAttribute( 'data-e-interactions', 'true' );
		script.textContent = JSON.stringify( [
			{
				dataId: 'el-3',
				interactions: {
					items: [
						createInteractionItem( 'int-event', 'event', 'fade', {
							event: { $$type: 'string', value: 'hero-ready' },
						} ),
						createInteractionItem( 'int-preset', 'load', 'fade' ),
					],
				},
			},
		] );
		document.head.appendChild( script );

		// Act.
		require( 'elementor/modules/interactions/assets/js/editor-interactions.js' );
		await flushPromises();
		await flushPromises();

		// Assert: only the preset interaction runs when codeEffectsTrusted is undefined.
		expect( animate ).toHaveBeenCalledTimes( 2 );
	} );
} );
