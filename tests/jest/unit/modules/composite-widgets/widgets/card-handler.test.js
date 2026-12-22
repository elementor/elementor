jest.mock( '@elementor/frontend-handlers', () => ( {
	registerBySelector: jest.fn(),
} ), { virtual: true } );

const HANDLER_ID = 'e-card-handler';
const CARD_SELECTOR = '[data-e-handler="elementor/card"]';
const HOVERED_CLASS = 'e--hovered';
const PART = 'e-w-elementor_card__';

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
		delete window.elementorFrontend;
	} );

	it.each( [
		{ hover: 'zoom', hoveredPart: 'image' },
		{ hover: 'lift', hoveredPart: 'root' },
	] )( 'should set the hovered state on the $hoveredPart when the card is hovered with $hover', ( { hover, hoveredPart } ) => {
		// Arrange.
		const card = buildCard();
		mount( card, { hover } );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [ hoveredPart ] );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerleave' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should keep the transform of a rotated card while it is lifted', () => {
		// Arrange.
		const card = buildCard();
		const style = document.createElement( 'style' );
		style.textContent = `.${ PART }root { transform: rotate(5deg); } .${ PART }root.${ HOVERED_CLASS } { transform: translateY(-8px); }`;
		document.body.append( style );
		// This case needs the real computed styles.
		window.getComputedStyle.mockRestore();
		mount( card, { hover: 'lift' } );

		// Assert.
		expect( card.style.transform ).toBe( '' );
		expect( getHoveredParts() ).toEqual( [] );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( card.style.transform ).toBe( 'translateY(-8px) rotate(5deg)' );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerleave' ) );

		// Assert.
		expect( card.style.transform ).toBe( '' );
	} );

	it( 'should ignore touch', () => {
		// Arrange.
		const card = buildCard();
		mount( card, { hover: 'zoom' } );
		const touch = Object.assign( new MouseEvent( 'pointerenter' ), { pointerType: 'touch' } );

		// Act.
		card.dispatchEvent( touch );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
	} );

	it( 'should not move anything with reduced motion, and still follow the link', () => {
		// Arrange.
		isReducedMotion = true;
		const card = buildCard( { hasLink: true } );
		const onLinkClick = listenToLink( card );
		mount( card, { hover: 'zoom' } );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );
		card.click();

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
		expect( onLinkClick ).toHaveBeenCalledTimes( 1 );
	} );

	it.each( [
		{ speed: { size: 0.4, unit: 's' }, duration: '' },
		{ speed: { size: 1.5, unit: 's' }, duration: '1500ms' },
		{ speed: { size: 250, unit: 'ms' }, duration: '250ms' },
		{ speed: undefined, duration: '' },
	] )( 'should turn the speed $speed into the duration "$duration"', ( { speed, duration } ) => {
		// Arrange.
		const card = buildCard();

		// Act.
		mount( card, { hover: 'zoom', speed } );

		// Assert.
		expect( card.querySelector( `.${ PART }image` ).style.transitionDuration ).toBe( duration );
	} );

	it( 'should pass a click on the card to the title link, with its modifier keys', () => {
		// Arrange.
		const card = buildCard( { hasLink: true } );
		const onLinkClick = listenToLink( card );
		mount( card );

		// Act.
		card.querySelector( `.${ PART }text` ).dispatchEvent( new MouseEvent( 'click', { bubbles: true, metaKey: true } ) );

		// Assert.
		expect( card.style.cursor ).toBe( 'pointer' );
		expect( onLinkClick ).toHaveBeenCalledTimes( 1 );
		expect( onLinkClick.mock.calls[ 0 ][ 0 ].metaKey ).toBe( true );
	} );

	it( 'should outline the whole card while its link has the keyboard focus', () => {
		// Arrange.
		const card = buildCard( { hasLink: true } );
		const link = card.querySelector( 'a' );
		// The test DOM does not tell keyboard focus from mouse focus.
		link.matches = ( selector ) => ':focus-visible' === selector;
		mount( card );

		// Act.
		link.focus();

		// Assert.
		expect( card.style.outlineOffset ).toBe( '3px' );

		// Act.
		link.blur();

		// Assert.
		expect( card.style.outlineOffset ).toBe( '' );
	} );

	it( 'should follow the link once when the link itself is clicked', () => {
		// Arrange.
		const card = buildCard( { hasLink: true } );
		const onLinkClick = listenToLink( card );
		mount( card );

		// Act.
		card.querySelector( 'a' ).click();

		// Assert.
		expect( onLinkClick ).toHaveBeenCalledTimes( 1 );
	} );

	it.each( [
		{ name: 'a control', html: '<button class="target"></button>' },
		{ name: 'another card', html: '<div data-e-handler="elementor/card"><p class="target"></p></div>' },
	] )( 'should leave clicks on $name inside a slot alone', ( { html } ) => {
		// Arrange.
		const card = buildCard( { hasLink: true, extra: html } );
		const onLinkClick = listenToLink( card );
		mount( card );

		// Act.
		card.querySelector( '.target' ).click();

		// Assert.
		expect( onLinkClick ).not.toHaveBeenCalled();
	} );

	it.each( [
		{ name: 'only the empty slots', card: {}, hidden: [ 'extra', 'extra_actions' ] },
		{ name: 'the actions row too without a button', card: { hasButton: false }, hidden: [ 'extra', 'actions', 'extra_actions' ] },
		{ name: 'only the other slot when one has content', card: { extra: '<p></p>' }, hidden: [ 'extra_actions' ] },
	] )( 'should hide $name', ( { card: options, hidden } ) => {
		// Arrange.
		const card = buildCard( options );

		// Act.
		const cleanup = mount( card );

		// Assert.
		expect( getHiddenParts() ).toEqual( hidden );

		// Act.
		cleanup();

		// Assert.
		expect( getHiddenParts() ).toEqual( [] );
	} );

	it( 'should widen the empty slot next to the button in the editor, until it gets an element', async () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };
		const card = buildCard();
		const slot = card.querySelector( `.${ PART }extra_actions` );
		slot.innerHTML = '<div class="elementor-empty-view"></div>';

		// Act.
		mount( card );

		// Assert.
		expect( slot.style.minWidth ).toBe( '80px' );

		// Act.
		slot.innerHTML = '<a>Second button</a>';
		await Promise.resolve();

		// Assert.
		expect( slot.style.minWidth ).toBe( '' );
	} );

	it( 'should only preview the hover effect in the editor', () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };
		const card = buildCard( { hasLink: true } );
		const onLinkClick = listenToLink( card );
		mount( card, { hover: 'zoom', entrance: 'fade' } );

		// Act.
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );
		card.click();

		// Assert.
		expect( getHoveredParts() ).toEqual( [ 'image' ] );
		expect( getHiddenParts() ).toEqual( [] );
		expect( onLinkClick ).not.toHaveBeenCalled();
	} );

	it( 'should leave no trace after the cleanup', () => {
		// Arrange.
		const card = buildCard( { hasLink: true } );
		const image = card.querySelector( `.${ PART }image` );
		const cleanup = mount( card, { hover: 'zoom', speed: { size: 1, unit: 's' } } );
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Act.
		abortController.abort();
		cleanup();
		card.dispatchEvent( new MouseEvent( 'pointerenter' ) );

		// Assert.
		expect( getHoveredParts() ).toEqual( [] );
		expect( image.style.cssText ).toBe( '' );
		expect( card.style.cssText ).toBe( '' );
	} );

	function mount( card, settings = {} ) {
		return callback( {
			element: card,
			signal: abortController.signal,
			settings: { hover: 'none', entrance: 'none', ...settings },
		} );
	}

	function buildCard( { hasLink = false, hasButton = true, extra = '' } = {} ) {
		document.body.innerHTML = `
			<div class="${ PART }root" data-e-handler="elementor/card">
				<div class="${ PART }media"><img class="${ PART }image"></div>
				<div class="${ PART }body">
					<h3 class="${ PART }title">${ hasLink ? '<a href="#target">Title</a>' : 'Title' }</h3>
					<p class="${ PART }text">Text</p>
					<div class="${ PART }extra">${ extra }</div>
					<div class="${ PART }actions">
						${ hasButton ? `<span class="${ PART }button">Button</span>` : '' }
						<div class="${ PART }extra_actions"></div>
					</div>
				</div>
			</div>`;

		const card = document.querySelector( CARD_SELECTOR );

		jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { cursor: 'auto' } );

		return card;
	}

	function listenToLink( card ) {
		const onClick = jest.fn( ( event ) => event.preventDefault() );

		card.querySelector( 'a' ).addEventListener( 'click', onClick );

		return onClick;
	}

	function getPartNames( predicate ) {
		return [ ...document.querySelectorAll( `[class*="${ PART }"]` ) ]
			.filter( predicate )
			.map( ( { classList } ) => classList[ 0 ].replace( PART, '' ) );
	}

	function getHoveredParts() {
		return getPartNames( ( { classList } ) => classList.contains( HOVERED_CLASS ) );
	}

	function getHiddenParts() {
		return getPartNames( ( { style } ) => 'none' === style.display );
	}
} );
