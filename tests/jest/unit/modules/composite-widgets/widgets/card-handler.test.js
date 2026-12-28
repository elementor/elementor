jest.mock( '@elementor/frontend-handlers', () => ( {
	registerWidgetHandler: jest.fn(),
} ), { virtual: true } );

const WIDGET_ID = 'elementor/core/card';
const ROOT_HOVERED_CLASS = 'e--root-hovered';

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

		const { registerWidgetHandler } = jest.requireMock( '@elementor/frontend-handlers' );
		const [ [ widgetId, handler ] ] = registerWidgetHandler.mock.calls;

		expect( widgetId ).toBe( WIDGET_ID );

		callback = handler;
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
		card.querySelector( '[data-e-part="media"]' ).innerHTML = '<img data-e-part="image">';

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [ 'image' ] );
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
		return callback( {
			element: card,
			signal: abortController.signal,
			settings: {},
			getParts: ( name ) => [ ...card.querySelectorAll( `[data-e-part="${ name }"]` ) ],
		} );
	}

	function buildCard() {
		document.body.innerHTML = `
			<div data-e-handler="${ WIDGET_ID }" data-e-part="root">
				<div data-e-part="media"><img data-e-part="image"></div>
				<div data-e-part="body"></div>
			</div>`;

		return document.querySelector( `[data-e-handler="${ WIDGET_ID }"]` );
	}

	function getHoveredParts() {
		return [ ...document.querySelectorAll( `.${ ROOT_HOVERED_CLASS }` ) ].map( ( part ) => part.dataset.ePart );
	}
} );
