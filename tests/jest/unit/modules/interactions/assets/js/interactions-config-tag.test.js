const SHARED_UTILS_PATH = 'elementor/modules/interactions/assets/js/interactions-shared-utils.js';
const UTILS_PATH = 'elementor/modules/interactions/assets/js/interactions-utils.js';
const CONFIG_ID = 'elementor-interactions-config';
const DATA_ID = 'elementor-interactions-data';
const TAG_CONFIG = { constants: { defaultDuration: 123 }, breakpoints: { mobile: { value: 768 } } };

function appendElement( tagName, id, content, type = 'application/json' ) {
	const element = document.createElement( tagName );
	element.id = id;
	element.type = type;
	element.textContent = content;
	document.body.appendChild( element );
}

describe( 'interactions config and data tags', () => {
	beforeEach( () => {
		jest.resetModules();
		delete window.ElementorInteractionsConfig;
		document.body.innerHTML = '';
	} );

	it( 'should fill the global config from the JSON tag', () => {
		// Arrange.
		appendElement( 'script', CONFIG_ID, JSON.stringify( TAG_CONFIG ) );

		// Act.
		require( SHARED_UTILS_PATH );

		// Assert.
		expect( window.ElementorInteractionsConfig ).toEqual( TAG_CONFIG );
	} );

	it( 'should replace an element that occupies the global name', () => {
		// Arrange.
		window.ElementorInteractionsConfig = document.createElement( 'div' );
		appendElement( 'script', CONFIG_ID, JSON.stringify( TAG_CONFIG ) );

		// Act.
		require( SHARED_UTILS_PATH );

		// Assert.
		expect( window.ElementorInteractionsConfig ).toEqual( TAG_CONFIG );
	} );

	it( 'should keep a config that is already set when there is no tag', () => {
		// Arrange.
		const existingConfig = { constants: {}, breakpoints: {} };
		window.ElementorInteractionsConfig = existingConfig;

		// Act.
		require( SHARED_UTILS_PATH );

		// Assert.
		expect( window.ElementorInteractionsConfig ).toBe( existingConfig );
	} );

	it( 'should leave the global unset when the JSON is malformed', () => {
		// Arrange.
		appendElement( 'script', CONFIG_ID, '{not json' );

		// Act.
		require( SHARED_UTILS_PATH );

		// Assert.
		expect( window.ElementorInteractionsConfig ).toBeUndefined();
	} );

	it( 'should ignore a config id planted on a non-script element', () => {
		// Arrange.
		appendElement( 'div', CONFIG_ID, JSON.stringify( TAG_CONFIG ), 'text' );

		// Act.
		require( SHARED_UTILS_PATH );

		// Assert.
		expect( window.ElementorInteractionsConfig ).toBeUndefined();
	} );

	it( 'should ignore a data id planted on a non-script element', () => {
		// Arrange.
		appendElement( 'div', DATA_ID, JSON.stringify( [ { elementId: 'a' } ] ), 'text' );
		const { getInteractionsData } = require( UTILS_PATH );

		// Act.
		const data = getInteractionsData();

		// Assert.
		expect( data ).toBeNull();
	} );
} );
