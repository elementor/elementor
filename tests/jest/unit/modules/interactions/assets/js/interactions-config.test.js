import { getInteractionsConfig, resetInteractionsConfigCache } from 'elementor/modules/interactions/assets/js/interactions-config.js';

describe( 'getInteractionsConfig', () => {
	beforeEach( () => {
		resetInteractionsConfigCache();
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

	it( 'falls back to window.ElementorInteractionsConfig when the JSON tag is malformed', () => {
		// Arrange
		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.id = 'elementor-interactions-config';
		script.textContent = '{ invalid';
		document.body.appendChild( script );
		window.ElementorInteractionsConfig = { codeInteractionsEnabled: true };

		// Act
		const config = getInteractionsConfig();

		// Assert
		expect( config ).toEqual( { codeInteractionsEnabled: true } );
	} );

	it( 'returns an empty object when the JSON tag is malformed and no global exists', () => {
		// Arrange
		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.id = 'elementor-interactions-config';
		script.textContent = '{ invalid';
		document.body.appendChild( script );

		// Act
		const config = getInteractionsConfig();

		// Assert
		expect( config ).toEqual( {} );
	} );

	it( 'parses the JSON tag once and serves later calls from the cache', () => {
		// Arrange
		const script = document.createElement( 'script' );
		script.type = 'application/json';
		script.id = 'elementor-interactions-config';
		script.textContent = JSON.stringify( { constants: { defaultDuration: 1 } } );
		document.body.appendChild( script );
		const first = getInteractionsConfig();
		script.textContent = JSON.stringify( { constants: { defaultDuration: 2 } } );

		// Act
		const second = getInteractionsConfig();

		// Assert
		expect( second ).toBe( first );
	} );
} );
