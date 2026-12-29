jest.mock( '@elementor/frontend-handlers', () => ( {
	registerWidgetHandler: jest.fn(),
} ), { virtual: true } );

const WIDGET_ID = 'elementor/core/animated-stat';
const SPOKEN_SELECTOR = '[data-e-animated-stat-spoken]';
const LEFT_TO_RIGHT_MARK = '\u200e';

const DURATION_MS = 2000;
const FRAME_MS = 16;
const LETTER_WIDTH_PX = 10;
const LINE_HEIGHT_PX = 20;
const LETTERS_IN_A_LINE = 12;

describe( 'animated stat handler', () => {
	let callback;
	let isReducedMotion;
	let abortController;
	let observers;
	let fireEvent;

	beforeEach( async () => {
		jest.resetModules();
		jest.clearAllMocks();
		jest.useFakeTimers();

		isReducedMotion = false;
		abortController = new AbortController();
		observers = [];
		fireEvent = jest.fn( () => Promise.resolve() );

		window.matchMedia = jest.fn( ( query ) => ( { matches: query.includes( 'reduced-motion' ) && isReducedMotion } ) );
		window.IntersectionObserver = class {
			constructor( onChange, options ) {
				this.onChange = onChange;
				this.options = options;
				this.isConnected = true;
				observers.push( this );
			}

			observe() {}

			disconnect() {
				this.isConnected = false;
			}
		};
		// Each letter the row shows is as wide as the next, and a row with more letters than fit drops to a second line.
		jest.spyOn( window, 'getComputedStyle' ).mockImplementation( ( element ) => {
			const letters = getShownText( element ).length;

			return {
				width: `${ letters * LETTER_WIDTH_PX }px`,
				height: `${ Math.ceil( Math.max( 1, letters ) / LETTERS_IN_A_LINE ) * LINE_HEIGHT_PX }px`,
				direction: element.closest( '[dir]' )?.dir || 'ltr',
				textAlign: 'start',
			};
		} );

		await import( 'elementor/modules/composite-widgets/widgets/animated-stat/animated-stat-handler' );

		const { registerWidgetHandler } = jest.requireMock( '@elementor/frontend-handlers' );
		const [ [ widgetId, register ] ] = registerWidgetHandler.mock.calls;

		expect( widgetId ).toBe( WIDGET_ID );

		callback = register;
	} );

	afterEach( () => {
		jest.useRealTimers();
		jest.restoreAllMocks();
		document.body.innerHTML = '';
		delete window.elementorFrontend;
	} );

	it( 'should keep the number the server printed and wait until it is on screen', () => {
		// Arrange.
		const stat = buildStat( { number: '12.500' } );

		// Act.
		mount( stat, { separator: 'period' } );
		jest.advanceTimersByTime( DURATION_MS * 2 );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12.500' );
		expect( stat.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
		expect( observers ).toHaveLength( 1 );
		expect( observers[ 0 ].options ).toEqual( { threshold: 0.25 } );
	} );

	it( 'should count from the start number to the final one once it is in view', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 2 );

		// Assert.
		const halfway = readNumber();

		expect( halfway ).toBeGreaterThan( 5000 );
		expect( halfway ).toBeLessThan( 7500 );

		// Act.
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
		expect( observers[ 0 ].isConnected ).toBe( false );
	} );

	it( 'should keep the final number for screen readers while it counts', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert.
		expect( getPart( 'number' ).getAttribute( 'aria-hidden' ) ).toBe( 'true' );
		expect( stat.querySelector( SPOKEN_SELECTOR ).textContent ).toBe( '12,500' );

		// Act.
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'number' ).hasAttribute( 'aria-hidden' ) ).toBe( false );
		expect( stat.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
	} );

	it( 'should show the start number only on a stat that loads out of view', () => {
		// Arrange.
		const inView = buildStat();
		const outOfView = buildStat();

		// Act.
		mount( inView );

		// Assert.
		expect( getPart( 'number', inView ).textContent ).toBe( '12,500' );

		// Act.
		mount( outOfView );
		setInView( false, { observer: 1 } );

		// Assert.
		expect( getPart( 'number', outOfView ).textContent ).toBe( '0' );
		expect( outOfView.querySelector( SPOKEN_SELECTOR ).textContent ).toBe( '12,500' );
	} );

	it( 'should wait for the delay before it counts', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat, { delay: { size: 1, unit: 's' } } );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( 900 );

		// Assert.
		expect( readNumber() ).toBe( 0 );

		// Act.
		jest.advanceTimersByTime( 100 + ( DURATION_MS / 2 ) );

		// Assert.
		expect( readNumber() ).toBeGreaterThan( 5000 );
		expect( readNumber() ).toBeLessThan( 7500 );
	} );

	it( 'should keep the duration and the delay within their limits', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat, {
			duration: { size: 60, unit: 's' },
			delay: { size: 30, unit: 's' },
		} );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( 5000 + FRAME_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
		expect( stat.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
	} );

	it( 'should start and finish the count slowly', () => {
		// Arrange.
		mount( buildStat() );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert.
		expect( readNumber() ).toBeLessThan( 12500 / 4 );

		// Act.
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert: halfway through, it is halfway there.
		expect( readNumber() ).toBeGreaterThan( 12500 * 0.45 );
		expect( readNumber() ).toBeLessThan( 12500 * 0.55 );
	} );

	it( 'should count down when the start number is bigger', () => {
		// Arrange.
		const stat = buildStat( { number: '25' } );

		mount( stat, { start: 10000, end: 25 } );

		// Act.
		setInView( false );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '10,000' );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS + FRAME_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '25' );
	} );

	it( 'should hold the row at its final width while it counts up', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert.
		expect( getPart( 'row' ).style.minWidth ).toBe( `min(${ '12,500+'.length * LETTER_WIDTH_PX }px, 100%)` );

		// Act.
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'row' ).style.minWidth ).toBe( '' );
	} );

	it( 'should slide the row to its final width while it counts down', () => {
		// Arrange.
		const stat = buildStat( { number: '25' } );
		const startWidth = '10,000+'.length * LETTER_WIDTH_PX;
		const endWidth = '25+'.length * LETTER_WIDTH_PX;

		mount( stat, { start: 10000, end: 25 } );

		// Act.
		setInView( false );

		// Assert.
		expect( getPart( 'row' ).style.minWidth ).toBe( `min(${ startWidth }px, 100%)` );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 2 );

		// Assert.
		const width = parseFloat( getPart( 'row' ).style.minWidth.replace( 'min(', '' ) );

		expect( width ).toBeLessThan( startWidth );
		expect( width ).toBeGreaterThan( endWidth );
	} );

	it( 'should measure again when the window changes size while it waits', () => {
		// Arrange.
		const stat = buildStat( { number: '25' } );

		mount( stat, { start: 10000, end: 25 } );
		setInView( false );
		getPart( 'suffix' ).textContent = '+++';

		// Act.
		window.dispatchEvent( new Event( 'resize' ) );
		window.dispatchEvent( new Event( 'resize' ) );

		// Assert: it waits for the window to settle.
		expect( getPart( 'row' ).style.minWidth ).toBe( `min(${ '10,000+'.length * LETTER_WIDTH_PX }px, 100%)` );

		// Act.
		jest.advanceTimersByTime( 150 );

		// Assert.
		expect( getPart( 'row' ).style.minWidth ).toBe( `min(${ '10,000+++'.length * LETTER_WIDTH_PX }px, 100%)` );
		expect( getPart( 'number' ).textContent ).toBe( '10,000' );
		expect( stat.querySelectorAll( SPOKEN_SELECTOR ) ).toHaveLength( 1 );
	} );

	it( 'should keep the place of a suffix that drops to a second line at the end', () => {
		// Arrange.
		// `0 customers` fits on one line, and `12,500 customers` doesn't.
		const stat = buildStat( { suffix: ' customers' } );

		mount( stat );

		// Act.
		setInView( false );

		// Assert.
		expect( getPart( 'row' ).style.minHeight ).toBe( `${ LINE_HEIGHT_PX * 2 }px` );
	} );

	it( 'should wait until a quarter of it is in view', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat );

		// Act.
		setInView( true, { ratio: 0.1 } );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert.
		expect( stat.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
		expect( observers[ 0 ].isConnected ).toBe( true );

		// Act.
		setInView( true, { ratio: 0.25 } );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Assert.
		expect( readNumber() ).toBeGreaterThan( 0 );
		expect( readNumber() ).toBeLessThan( 12500 );
	} );

	it( 'should count once', () => {
		// Arrange.
		mount( buildStat() );
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS + FRAME_MS );

		// Act.
		setInView( false );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
		expect( observers[ 0 ].isConnected ).toBe( false );
	} );

	it( 'should tell interactions when the count starts, after the delay, and when it ends', () => {
		// Arrange.
		const stat = buildStat();

		mount( stat, { delay: { size: 1, unit: 's' } } );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( 900 );

		// Assert.
		expect( fireEvent ).not.toHaveBeenCalled();

		// Act.
		jest.advanceTimersByTime( 100 + FRAME_MS );

		// Assert.
		expect( fireEvent ).toHaveBeenCalledTimes( 1 );
		expect( fireEvent ).toHaveBeenCalledWith( stat, 'count-start' );

		// Act.
		jest.advanceTimersByTime( DURATION_MS + FRAME_MS );

		// Assert.
		expect( fireEvent ).toHaveBeenCalledTimes( 2 );
		expect( fireEvent ).toHaveBeenLastCalledWith( stat, 'count-end' );
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
	} );

	it( 'should not say the count ended when it is stopped halfway', () => {
		// Arrange.
		const cleanup = mount( buildStat() );

		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 2 );

		// Act.
		abortController.abort();
		cleanup();
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( fireEvent.mock.calls.map( ( [ , name ] ) => name ) ).toEqual( [ 'count-start' ] );
	} );

	it( 'should fire no events when it does not count', () => {
		// Arrange.
		isReducedMotion = true;

		// Act.
		mount( buildStat() );
		jest.advanceTimersByTime( DURATION_MS * 2 );

		// Assert.
		expect( fireEvent ).not.toHaveBeenCalled();
	} );

	it( 'should keep the final number without counting with reduced motion', () => {
		// Arrange.
		isReducedMotion = true;

		// Act.
		mount( buildStat() );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
		expect( observers ).toHaveLength( 0 );
	} );

	it( 'should write the final number without counting in the editor', () => {
		// Arrange.
		window.elementorFrontend = { isEditMode: () => true };

		// Act.
		mount( buildStat( { number: '' } ), { separator: 'period' } );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12.500' );
		expect( getPart( 'row' ).dir ).toBe( 'ltr' );
		expect( observers ).toHaveLength( 0 );
	} );

	it( 'should show the row as the page will in the editor, also after a part renders again', () => {
		// Arrange: the editor wraps the suffix, with its template's line break inside; the number part is a container,
		// an editor element of its own.
		window.elementorFrontend = { isEditMode: () => true };

		const stat = document.createElement( 'div' );

		stat.innerHTML = '<div data-e-part="row">\n    ' +
			'<div class="elementor-element" data-e-part="number">\n</div>' +
			'<div class="elementor-element"><span data-e-part="suffix"> kilometers</span>\n</div>\n</div>';
		document.body.append( stat );

		// Act.
		mount( stat );

		// Assert.
		expect( getPart( 'row' ).textContent ).toBe( '12,500 kilometers' );
		expect( observers ).toHaveLength( 0 );

		// Act: the number part renders again, empty.
		getPart( 'number' ).textContent = '\n';
		getPart( 'number' ).dispatchEvent( new CustomEvent( 'elementor/element/rendered', { bubbles: true } ) );
		jest.advanceTimersByTime( FRAME_MS );

		// Assert.
		expect( getPart( 'row' ).textContent ).toBe( '12,500 kilometers' );

		// Act: the suffix is edited, and renders again.
		const wrapper = getPart( 'suffix' ).parentElement;

		wrapper.innerHTML = '<span data-e-part="suffix"> miles</span>\n';
		getPart( 'suffix' ).dispatchEvent( new CustomEvent( 'elementor/element/rendered', { bubbles: true } ) );
		jest.advanceTimersByTime( FRAME_MS );

		// Assert.
		expect( getPart( 'row' ).textContent ).toBe( '12,500 miles' );

		// Act: once the handler stops, it leaves the row alone.
		abortController.abort();
		getPart( 'number' ).textContent = '';
		getPart( 'number' ).dispatchEvent( new CustomEvent( 'elementor/element/rendered', { bubbles: true } ) );
		jest.advanceTimersByTime( FRAME_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '' );
	} );

	it( 'should not count when the start number is the final one', () => {
		// Act.
		mount( buildStat(), { start: 12500 } );

		// Assert.
		expect( observers ).toHaveLength( 0 );
	} );

	it( 'should count with the decimal places of the numbers', () => {
		// Arrange.
		mount( buildStat( { number: '4.95' } ), { end: 4.95 } );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 2 );

		// Assert.
		expect( getPart( 'number' ).textContent ).toMatch( /^\d\.\d\d$/ );

		// Act.
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '4.95' );
	} );

	it( 'should keep the minus sign in front on a row with a Hebrew word', () => {
		// Arrange.
		const stat = buildStat( { number: `${ LEFT_TO_RIGHT_MARK }-18`, suffix: ' מעלות', dir: 'rtl' } );

		mount( stat, { start: 25, end: -18 } );

		// Act.
		setInView( true );
		jest.advanceTimersByTime( ( DURATION_MS * 0.9 ) );

		// Assert.
		expect( getPart( 'number' ).textContent ).toMatch( new RegExp( `^${ LEFT_TO_RIGHT_MARK }-\\d+$` ) );

		// Act.
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( `${ LEFT_TO_RIGHT_MARK }-18` );
	} );

	it( 'should align a row that reads the other way with the widget', () => {
		// Arrange.
		const stat = buildStat( { suffix: '%' } );

		stat.dir = 'rtl';

		// Act.
		mount( stat );

		// Assert.
		expect( getPart( 'row' ).style.textAlign ).toBe( 'end' );
	} );

	it( 'should put everything back when it stops', () => {
		// Arrange.
		const stat = buildStat();

		const cleanup = mount( stat );

		setInView( true );
		jest.advanceTimersByTime( DURATION_MS / 4 );

		// Act: the way the handlers' lifecycle stops it.
		abortController.abort();
		cleanup();
		jest.advanceTimersByTime( DURATION_MS );

		// Assert.
		expect( getPart( 'number' ).textContent ).toBe( '12,500' );
		expect( getPart( 'number' ).hasAttribute( 'aria-hidden' ) ).toBe( false );
		expect( getPart( 'number' ).style.fontVariantNumeric ).toBe( '' );
		expect( getPart( 'row' ).style.minWidth ).toBe( '' );
		expect( stat.querySelector( SPOKEN_SELECTOR ) ).toBeNull();
		expect( observers[ 0 ].isConnected ).toBe( false );
	} );

	// The way the server prints it.
	function buildStat( { number = '12,500', suffix = '+', dir = 'ltr' } = {} ) {
		const stat = document.createElement( 'div' );

		stat.innerHTML = `
			<div data-e-part="row" dir="${ dir }"><div data-e-part="number">${ number }</div><span data-e-part="suffix">${ suffix }</span></div>
			<p data-e-part="caption">Happy customers</p>
		`;
		document.body.append( stat );

		return stat;
	}

	function mount( element, settings = {} ) {
		return callback( {
			element,
			settings: {
				start: 0,
				end: 12500,
				separator: 'comma',
				duration: { size: DURATION_MS / 1000, unit: 's' },
				delay: { size: 0, unit: 's' },
				...settings,
			},
			signal: abortController.signal,
			getParts: ( part ) => [ ...element.querySelectorAll( `[data-e-part="${ part }"]` ) ],
			fireEvent,
		} );
	}

	function setInView( isIntersecting, { observer = 0, ratio = isIntersecting ? 1 : 0 } = {} ) {
		observers[ observer ].onChange( [ { isIntersecting, intersectionRatio: ratio } ] );
	}

	function getPart( part, stat = document.body ) {
		return stat.querySelector( `[data-e-part="${ part }"]` );
	}

	function readNumber() {
		return Number( getPart( 'number' ).textContent.replace( /[^\d.-]/g, '' ) );
	}

	function getShownText( element ) {
		const copy = element.cloneNode( true );

		copy.querySelectorAll( SPOKEN_SELECTOR ).forEach( ( spoken ) => spoken.remove() );

		return copy.textContent.trim();
	}
} );
