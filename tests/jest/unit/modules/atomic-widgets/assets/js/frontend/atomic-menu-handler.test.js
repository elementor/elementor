import { register } from '@elementor/frontend-handlers';
import { Alpine } from '@elementor/alpinejs';
import 'elementor/modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-handler';

jest.mock( '@elementor/frontend-handlers', () => ( { register: jest.fn() } ), { virtual: true } );
jest.mock( '@elementor/alpinejs', () => ( { Alpine: { data: jest.fn() } } ), { virtual: true } );

describe( 'atomic menu handler overlay scroll', () => {
	let component;
	let menu;
	let toggle;

	const createComponent = () => {
		const { callback } = register.mock.calls[ 0 ][ 0 ];

		callback( { element: { dataset: { id: 'abc' } } } );

		const factory = Alpine.data.mock.calls[ 0 ][ 1 ];

		return Object.assign( factory(), {
			$el: menu,
			$root: menu,
			$watch: jest.fn(),
			$nextTick: jest.fn(),
		} );
	};

	beforeEach( () => {
		Alpine.data.mockClear();
		document.documentElement.style.removeProperty( 'overflow' );

		menu = document.createElement( 'div' );
		menu.dataset.eCollapsedPosition = 'overlay';
		menu.getBoundingClientRect = () => ( { bottom: 80 } );

		toggle = document.createElement( 'button' );
		toggle.dataset.element_type = 'e-menu-toggle';
		menu.appendChild( toggle );
		document.body.appendChild( menu );

		component = createComponent();
	} );

	afterEach( () => menu.remove() );

	it( 'should set the items offset and lock page scroll when opened collapsed in overlay mode', () => {
		component.open = true;
		component.syncOverlayScroll();

		expect( menu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '80px' );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );
	} );

	it( 'should release the lock when closed', () => {
		component.open = true;
		component.syncOverlayScroll();
		component.open = false;
		component.syncOverlayScroll();

		expect( menu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '' );
		expect( document.documentElement.style.overflow ).toBe( '' );
	} );

	it( 'should release the lock on resize when the menu is no longer collapsed', () => {
		component.open = true;
		component.syncOverlayScroll();
		toggle.style.display = 'none';

		component.root[ '@resize.window' ].call( component );

		expect( document.documentElement.style.overflow ).toBe( '' );
	} );

	it( 'should refresh the offset on resize while open', () => {
		component.open = true;
		component.syncOverlayScroll();
		menu.getBoundingClientRect = () => ( { bottom: 120 } );

		component.root[ '@resize.window' ].call( component );

		expect( menu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '120px' );
	} );

	it( 'should release the lock when destroyed while open', () => {
		component.open = true;
		component.syncOverlayScroll();

		component.destroy();

		expect( document.documentElement.style.overflow ).toBe( '' );
	} );
} );
