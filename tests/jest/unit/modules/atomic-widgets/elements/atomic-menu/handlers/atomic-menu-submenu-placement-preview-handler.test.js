jest.mock( '@elementor/frontend-handlers', () => ( {
	register: jest.fn(),
} ), { virtual: true } );

jest.mock( '@elementor/alpinejs', () => ( {
	Alpine: {},
	refreshTree: jest.fn(),
} ), { virtual: true } );

const REPLACE_EVENT = 'elementor/menu/submenu/replace';
const RENDERED_EVENT = 'elementor/element/rendered';

async function loadRegistration() {
	jest.resetModules();
	jest.clearAllMocks();

	await import( 'elementor/modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-preview-handler' );

	const { register } = jest.requireMock( '@elementor/frontend-handlers' );

	return register.mock.calls
		.map( ( [ call ] ) => call )
		.find( ( call ) => 'e-menu-submenu-placement-preview-handler' === call.id );
}

describe( 'menu submenu placement preview handler', () => {
	let registration;
	let controller;
	let menu;
	let submenu;
	let onReplace;

	beforeEach( async () => {
		jest.useFakeTimers();
		registration = await loadRegistration();
		controller = new AbortController();

		menu = document.createElement( 'div' );
		menu.dataset.id = 'menu1';
		document.body.append( menu );

		submenu = document.createElement( 'div' );
		submenu.dataset.element_type = 'e-menu-submenu';
		menu.append( submenu );

		onReplace = jest.fn();
		menu.addEventListener( REPLACE_EVENT, onReplace );
	} );

	afterEach( () => {
		controller.abort();
		document.body.innerHTML = '';
		document.head.innerHTML = '';
		jest.useRealTimers();
	} );

	const run = () => registration.callback( { element: menu, signal: controller.signal } );
	const flushFrame = () => jest.advanceTimersByTime( 50 );
	const renderDescendant = () => submenu.dispatchEvent( new CustomEvent( RENDERED_EVENT, { bubbles: true, detail: { element: submenu } } ) );

	it( 'should register for the menu element', () => {
		expect( registration.elementType ).toBe( 'e-menu' );
	} );

	it( 'should request a re-placement when the menu renders', () => {
		// Act
		run();
		flushFrame();

		// Assert
		expect( onReplace ).toHaveBeenCalledTimes( 1 );
		expect( onReplace.mock.calls[ 0 ][ 0 ].detail ).toEqual( { element: menu, elementId: 'menu1' } );
	} );

	it( 'should request a re-placement when a descendant re-renders', () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();
		// Act
		submenu.dispatchEvent( new CustomEvent( RENDERED_EVENT, { bubbles: true, detail: { element: submenu } } ) );
		flushFrame();

		// Assert
		expect( onReplace ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should request a re-placement when a style tag in the preview head changes', async () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();
		const style = document.createElement( 'style' );
		document.head.append( style );
		await Promise.resolve();
		flushFrame();
		onReplace.mockClear();

		// Act
		style.textContent = '.x { width: 10px; }';
		await Promise.resolve();
		flushFrame();

		// Assert
		expect( onReplace ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should coalesce several triggers in one frame into a single request', () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();

		// Act
		renderDescendant();
		renderDescendant();
		flushFrame();

		// Assert
		expect( onReplace ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should stop listening once the signal aborts', () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();

		// Act
		controller.abort();
		renderDescendant();
		flushFrame();

		// Assert
		expect( onReplace ).not.toHaveBeenCalled();
	} );

	it( 'should not request a re-placement for the menu\'s own render event', () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();

		// Act
		menu.dispatchEvent( new CustomEvent( RENDERED_EVENT, { detail: { element: menu } } ) );
		flushFrame();

		// Assert
		expect( onReplace ).not.toHaveBeenCalled();
	} );

	it( 'should not request a re-placement when the menu has no Submenu', () => {
		// Arrange
		submenu.remove();
		run();

		// Act
		renderDescendant();
		flushFrame();

		// Assert
		expect( onReplace ).not.toHaveBeenCalled();
	} );

	it( 'should request a re-placement when the menu is resized', () => {
		// Arrange
		const observers = [];
		const originalObserver = global.ResizeObserver;

		global.ResizeObserver = class {
			constructor( callback ) {
				this.callback = callback;
				this.disconnect = jest.fn();
				observers.push( this );
			}

			observe() {}
		};

		run();
		flushFrame();
		onReplace.mockClear();

		// Act
		observers[ 0 ].callback();
		flushFrame();

		// Assert
		expect( onReplace ).toHaveBeenCalledTimes( 1 );

		// Act
		controller.abort();

		// Assert
		expect( observers[ 0 ].disconnect ).toHaveBeenCalled();

		global.ResizeObserver = originalObserver;
	} );

	it( 'should drop a pending request when the signal aborts before the frame runs', () => {
		// Arrange
		run();

		// Act
		controller.abort();
		flushFrame();

		// Assert
		expect( onReplace ).not.toHaveBeenCalled();
	} );

	it( 'should stop watching the preview head once the signal aborts', async () => {
		// Arrange
		run();
		flushFrame();
		onReplace.mockClear();

		// Act
		controller.abort();
		document.head.append( document.createElement( 'style' ) );
		await Promise.resolve();
		flushFrame();

		// Assert
		expect( onReplace ).not.toHaveBeenCalled();
	} );
} );
