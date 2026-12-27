jest.mock( '@elementor/frontend-handlers', () => ( {
	registerBySelector: jest.fn(),
} ), { virtual: true } );

const HANDLER_ID = 'e-card-handler';
const ROOT_HOVERED_CLASS = 'e--root-hovered';
const PART = 'e-w-elementor_core_card__';
const CARD_SELECTOR = `.${ PART }root`;

describe( 'card handler', () => {
	let callback;
	let isReducedMotion;
	let abortController;

	beforeEach( async () => {
		jest.resetModules();
		jest.clearAllMocks();

		isReducedMotion = false;
		abortController = new AbortController();
		window.matchMedia = jest.fn( ( query ) => ( { matches: query.includes( 'reduced-motion' ) && isReducedMotion } ) );

		await import( 'elementor/modules/composite-widgets/widgets/card/card-handler' );

		const { registerBySelector } = jest.requireMock( '@elementor/frontend-handlers' );
		const [ [ registration ] ] = registerBySelector.mock.calls;

		expect( registration ).toEqual( { id: HANDLER_ID, selector: CARD_SELECTOR, callback: expect.any( Function ) } );

		callback = registration.callback;
	} );

	afterEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'should set the hovered state on the image while the card is hovered', () => {
		// Arrange.
		const card = buildCard();
		mount( card );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [ 'image' ] );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerleave' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should find an image that the editor rendered again', () => {
		// Arrange.
		const card = buildCard();
		mount( card );
		card.querySelector( `.${ PART }media` ).innerHTML = `<img class="${ PART }image">`;

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [ 'image' ] );
	} );

	it( 'should leave the image of a card inside a slot alone', () => {
		// Arrange.
		const card = buildCard( `<div class="${ PART }root"><img class="${ PART }image"></div>` );
		card.querySelector( `.${ PART }media` ).remove();
		mount( card );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should ignore touch', () => {
		// Arrange.
		const card = buildCard();
		mount( card );

		// Act.
		card.dispatchEvent( Object.assign( new MouseEvent( 'pointerenter' ), { pointerType: 'touch' } ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should do nothing with reduced motion', () => {
		// Arrange.
		isReducedMotion = true;
		const card = buildCard();
		mount( card );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should leave no trace after the cleanup', () => {
		// Arrange.
		const card = buildCard();
		const cleanup = mount( card );
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Act.
		abortController.abort();
		cleanup();
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	function mount( card ) {
		return callback( { element: card, signal: abortController.signal } );
	}

	function buildCard( extra = '' ) {
		document.body.innerHTML = `
			<div class="${ PART }root">
				<div class="${ PART }media"><img class="${ PART }image"></div>
				<div class="${ PART }body">
					<div class="${ PART }extra">${ extra }</div>
				</div>
			</div>`;

		return document.querySelector( CARD_SELECTOR );
	}

	function getHoveredParts() {
		return [ ...document.querySelectorAll( `.${ ROOT_HOVERED_CLASS }` ) ]
			.map( ( { classList } ) => classList[ 0 ].replace( PART, '' ) );
	}
} );
