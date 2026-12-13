import { getInteractionsConfig } from 'elementor/modules/interactions/assets/js/interactions-config.js';

describe( 'getInteractionsConfig', () => {
	beforeEach( () => {
		delete window.ElementorInteractionsConfig;
		document.getElementById( 'elementor-interactions-config' )?.remove();
	} );

	it( 'parses the application/json config script tag when present', () => {
		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.id = 'elementor-interactions-config';
		script.textContent = JSON.stringify( { constants: { defaultDuration: 1 } } );
		document.body.appendChild( script );

		expect( getInteractionsConfig() ).toEqual( { constants: { defaultDuration: 1 } } );
	} );

	it( 'falls back to window.ElementorInteractionsConfig when the JSON tag is absent', () => {
		window.ElementorInteractionsConfig = { codeInteractionsEnabled: true };

		expect( getInteractionsConfig() ).toEqual( { codeInteractionsEnabled: true } );
	} );
} );