import { stubInteractionsConfig } from './utils';

const EDITOR_INTERACTIONS_PATH = 'elementor/modules/interactions/assets/js/editor-interactions.js';
const ANIMATE_CALLS_PER_PRESET = 2;

function flushPromises() {
	return Promise.resolve();
}

function createInteractionItem( id, effect, extraAnimation = {} ) {
	return {
		$$type: 'interaction-item',
		value: {
			interaction_id: { $$type: 'string', value: id },
			trigger: { $$type: 'string', value: 'load' },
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

describe( 'Editor Interactions preview and code effects', () => {
	beforeEach( () => {
		jest.resetModules();
		stubInteractionsConfig();
		document.head.innerHTML = '';
		document.body.innerHTML = '';
		Object.defineProperty( document, 'readyState', { value: 'complete', configurable: true } );
	} );

	it.each( [
		[ 'inline code', { $$type: 'code', value: '() => {}' } ],
		[ 'a code ref', { $$type: 'code-ref', value: 'a'.repeat( 64 ) } ],
	] )( 'should not run a code effect holding %s and keep playing presets', async ( _label, code ) => {
		// Arrange.
		const animate = jest.fn( () => Object.assign( Promise.resolve(), { cancel: jest.fn() } ) );
		window.Motion = { animate };

		const element = document.createElement( 'div' );
		element.setAttribute( 'data-interaction-id', 'el-1' );
		document.body.appendChild( element );

		const codeItem = createInteractionItem( 'int-code', 'code', {
			code_effect: { $$type: 'code-effect', value: { options: { value: [ { value: { code } } ] } } },
		} );
		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.setAttribute( 'data-e-interactions', 'true' );
		script.textContent = JSON.stringify( [
			{ dataId: 'el-1', interactions: { items: [ codeItem, createInteractionItem( 'int-preset', 'fade' ) ] } },
		] );
		document.head.appendChild( script );

		// Act.
		require( EDITOR_INTERACTIONS_PATH );
		await flushPromises();
		await flushPromises();

		// Assert.
		expect( animate ).toHaveBeenCalledTimes( ANIMATE_CALLS_PER_PRESET );
	} );
} );
