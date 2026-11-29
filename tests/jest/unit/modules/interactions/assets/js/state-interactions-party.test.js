const item = ( trigger, action, key, value, extra = {} ) => {
	const str = ( v ) => ( { $$type: 'string', value: v } );

	return {
		$$type: 'interaction-item',
		value: {
			trigger: str( trigger ),
			state_action: {
				$$type: 'state-action',
				value: {
					action: str( action ),
					key: str( key ),
					...( undefined !== value && { value: str( value ) } ),
					...Object.fromEntries( Object.entries( extra ).map( ( [ k, v ] ) => [ k, str( v ) ] ) ),
				},
			},
		},
	};
};

const mount = () => {
	const data = [
		{ elementId: 'root', interactions: [
			item( 'load', 'declare', 'guests', '2' ),
			item( 'load', 'declare', 'budget', '300' ),
			item( 'load', 'compute', 'total', 'picked*guests' ),
		] },
		{ elementId: 'a', interactions: [ item( 'click', 'pick', 'picked', '50' ) ] },
		{ elementId: 'b', interactions: [ item( 'click', 'pick', 'picked', '100' ) ] },
		{ elementId: 'inc', interactions: [ item( 'click', 'step', 'guests', '1', { min: '1', max: '3' } ) ] },
		{ elementId: 'dec', interactions: [ item( 'click', 'step', 'guests', '-1', { min: '1', max: '3' } ) ] },
		{ elementId: 'tot', interactions: [ item( 'load', 'bind', 'total' ) ] },
		{ elementId: 'sum', interactions: [ item( 'load', 'compare', 'over', 'total>budget', { state: 'e--expanded' } ) ] },
		{ elementId: 'rst', interactions: [ item( 'click', 'reset', 'all' ) ] },
	];

	document.body.innerHTML = `<script type="application/json" id="elementor-interactions-data">${ JSON.stringify( data ) }</script>
		<div data-interaction-id="root">
			<div class="a" data-interaction-id="a"></div><div class="b" data-interaction-id="b"></div>
			<button class="inc" data-interaction-id="inc"></button><button class="dec" data-interaction-id="dec"></button>
			<div class="sum" data-interaction-id="sum"><h2 data-interaction-id="tot"></h2></div>
			<button class="rst" data-interaction-id="rst"></button>
		</div>`;
};

const click = ( selector ) => document.querySelector( selector ).click();
const total = () => document.querySelector( 'h2' ).textContent;

describe( 'state-interactions party planner actions', () => {
	beforeEach( () => {
		jest.resetModules();
		mount();
		require( 'elementor/modules/interactions/assets/js/state-interactions.js' );
	} );

	it( 'computes the total from picked prices times guests', () => {
		// Act
		click( '.a' );
		click( '.b' );

		// Assert
		expect( total() ).toBe( '300' );
		expect( document.querySelector( '.a' ).classList.contains( 'e--selected' ) ).toBe( true );
	} );

	it( 'removes a price when a card is picked twice', () => {
		// Act
		click( '.a' );
		click( '.a' );

		// Assert
		expect( total() ).toBe( '0' );
		expect( document.querySelector( '.a' ).classList.contains( 'e--selected' ) ).toBe( false );
	} );

	it( 'clamps the stepper and marks the button disabled at the bounds', () => {
		// Act
		click( '.inc' );
		click( '.inc' );
		click( '.a' );

		// Assert
		expect( total() ).toBe( '150' );
		expect( document.querySelector( '.inc' ).classList.contains( 'e--disabled' ) ).toBe( true );
		expect( document.querySelector( '.dec' ).classList.contains( 'e--disabled' ) ).toBe( false );
	} );

	it( 'flags over budget on the summary element', () => {
		// Act
		click( '.inc' );
		click( '.a' );
		click( '.b' );
		const over = document.querySelector( '.sum' ).classList.contains( 'e--expanded' );
		click( '.a' );

		// Assert
		expect( over ).toBe( true );
		expect( document.querySelector( '.sum' ).classList.contains( 'e--expanded' ) ).toBe( false );
	} );

	it( 'resets guests, picks and classes to defaults', () => {
		// Arrange
		click( '.inc' );
		click( '.a' );
		click( '.b' );

		// Act
		click( '.rst' );

		// Assert
		expect( total() ).toBe( '0' );
		expect( document.querySelector( '.b' ).classList.contains( 'e--selected' ) ).toBe( false );
		expect( document.querySelector( '.sum' ).classList.contains( 'e--expanded' ) ).toBe( false );
		expect( document.querySelector( '.inc' ).classList.contains( 'e--disabled' ) ).toBe( false );
	} );
} );

describe( 'state-interactions filter and accordion actions', () => {
	beforeEach( () => {
		jest.resetModules();
		const data = [
			{ elementId: 'root', interactions: [ item( 'load', 'declare', 'filter', 'all' ), item( 'load', 'declare', 'faq', 'x' ) ] },
			{ elementId: 'fd', interactions: [ item( 'click', 'set', 'filter', 'design', { state: 'e--selected' } ) ] },
			{ elementId: 'fa', interactions: [ item( 'click', 'set', 'filter', 'all', { state: 'e--selected' } ) ] },
			{ elementId: 'cd', interactions: [ item( 'load', 'show_if', 'filter', 'all,design' ) ] },
			{ elementId: 'cv', interactions: [ item( 'load', 'show_if', 'filter', 'all,dev' ) ] },
			{ elementId: 'q1', interactions: [ item( 'click', 'pick', 'open', '1', { state: 'e--expanded' } ) ] },
			{ elementId: 'ans', interactions: [ item( 'load', 'show_if', 'open', 'q1,q2' ) ] },
			{ elementId: 'all', interactions: [ item( 'click', 'fill', 'open', 'q1,q2' ) ] },
			{ elementId: 'none', interactions: [ item( 'click', 'reset', 'all' ) ] },
		];

		document.body.innerHTML = `<script type="application/json" id="elementor-interactions-data">${ JSON.stringify( data ) }</script>
			<div data-interaction-id="root"><button class="fd" data-interaction-id="fd"></button><button class="fa" data-interaction-id="fa"></button>
			<div class="cd" data-interaction-id="cd"></div><div class="cv" data-interaction-id="cv"></div>
			<div class="q1" data-interaction-id="q1"></div><p class="ans" data-interaction-id="ans"></p>
			<button class="all" data-interaction-id="all"></button><button class="none" data-interaction-id="none"></button></div>`;
		require( 'elementor/modules/interactions/assets/js/state-interactions.js' );
	} );

	it( 'filters items and highlights the active filter button', () => {
		// Act
		click( '.fd' );

		// Assert
		expect( document.querySelector( '.cd' ).style.display ).toBe( '' );
		expect( document.querySelector( '.cv' ).style.display ).toBe( 'none' );
		expect( document.querySelector( '.fd' ).classList.contains( 'e--selected' ) ).toBe( true );
		expect( document.querySelector( '.fa' ).classList.contains( 'e--selected' ) ).toBe( false );
	} );

	it( 'shows the answer of an opened accordion item, expand all and collapse all', () => {
		// Arrange
		const answer = document.querySelector( '.ans' );

		// Act
		const collapsedAtStart = answer.style.display;
		click( '.q1' );
		const afterOpen = answer.style.display;
		click( '.none' );
		const afterCollapse = answer.style.display;
		click( '.all' );

		// Assert
		expect( collapsedAtStart ).toBe( 'none' );
		expect( afterOpen ).toBe( '' );
		expect( afterCollapse ).toBe( 'none' );
		expect( answer.style.display ).toBe( '' );
		expect( document.querySelector( '.q1' ).classList.contains( 'e--expanded' ) ).toBe( true );
	} );
} );
