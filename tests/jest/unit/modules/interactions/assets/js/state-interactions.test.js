const item = ( trigger, action, key, value ) => ( {
	$$type: 'interaction-item',
	value: {
		trigger: { $$type: 'string', value: trigger },
		state_action: {
			$$type: 'state-action',
			value: {
				action: { $$type: 'string', value: action },
				key: { $$type: 'string', value: key },
				...( undefined !== value && { value: { $$type: 'string', value } } ),
			},
		},
	},
} );

const mount = () => {
	const data = [
		{ elementId: 'c1', interactions: [ item( 'load', 'declare', 'count', '0' ) ] },
		{ elementId: 'num', interactions: [ item( 'load', 'bind', 'count' ) ] },
		{ elementId: 'inc', interactions: [ item( 'click', 'step', 'count', '1' ) ] },
		{ elementId: 'dec', interactions: [ item( 'click', 'step', 'count', '-1' ) ] },
		{ elementId: 'card', interactions: [ item( 'click', 'toggle', 'selected' ) ] },
	];

	const counter = ( n ) => `<div data-interaction-id="c1"><h2 data-interaction-id="num">x</h2>
		<button class="inc${ n }" data-interaction-id="inc"></button><button class="dec${ n }" data-interaction-id="dec"></button></div>`;

	document.body.innerHTML = `<script type="application/json" id="elementor-interactions-data">${ JSON.stringify( data ) }</script>
		${ counter( 1 ) }${ counter( 2 ) }<div class="card" data-interaction-id="card"></div>`;
};

describe( 'state-interactions', () => {
	beforeEach( () => {
		jest.resetModules();
		mount();
		require( 'elementor/modules/interactions/assets/js/state-interactions.js' );
	} );

	it( 'keeps two counters independent', () => {
		// Arrange
		const headings = document.querySelectorAll( 'h2' );

		// Act
		document.querySelector( '.inc1' ).click();
		document.querySelector( '.inc1' ).click();
		document.querySelector( '.dec2' ).click();

		// Assert
		expect( headings[ 0 ].textContent ).toBe( '2' );
		expect( headings[ 1 ].textContent ).toBe( '-1' );
	} );

	it( 'renders the declared value on load', () => {
		// Assert
		expect( document.querySelector( 'h2' ).textContent ).toBe( '0' );
	} );

	it( 'toggles the selected class and dispatches a custom event', () => {
		// Arrange
		const card = document.querySelector( '.card' );
		const listener = jest.fn();
		card.addEventListener( 'e-state:selected', listener );

		// Act
		card.click();
		const afterFirst = card.classList.contains( 'e--selected' );
		card.click();

		// Assert
		expect( afterFirst ).toBe( true );
		expect( card.classList.contains( 'e--selected' ) ).toBe( false );
		expect( listener ).toHaveBeenCalledTimes( 2 );
	} );
} );
