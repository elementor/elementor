import { register } from '@elementor/frontend-handlers';
import { Alpine } from '@elementor/alpinejs';
import 'elementor/modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-handler';

jest.mock( '@elementor/frontend-handlers', () => ( { register: jest.fn() } ), { virtual: true } );
jest.mock( '@elementor/alpinejs', () => ( { Alpine: { data: jest.fn() } } ), { virtual: true } );

describe( 'atomic menu handler overlay scroll', () => {
	let component;
	let menu;
	let toggle;

	const createMenu = ( position = 'overlay' ) => {
		const el = document.createElement( 'div' );
		el.dataset.eCollapsedPosition = position;
		el.getBoundingClientRect = () => ( { bottom: 80 } );

		const btn = document.createElement( 'button' );
		btn.dataset.element_type = 'e-menu-toggle';
		el.appendChild( btn );
		document.body.appendChild( el );

		return { el, btn };
	};

	const createComponent = ( el = menu, id = 'abc' ) => {
		const { callback } = register.mock.calls[ 0 ][ 0 ];

		callback( { element: { dataset: { id } } } );

		const factory = Alpine.data.mock.calls.at( -1 )[ 1 ];

		return Object.assign( factory(), {
			$el: el,
			$root: el,
			$watch: jest.fn(),
			$nextTick: jest.fn(),
		} );
	};

	beforeEach( () => {
		Alpine.data.mockClear();
		document.documentElement.style.removeProperty( 'overflow' );

		( { el: menu, btn: toggle } = createMenu() );

		component = createComponent();
	} );

	afterEach( () => {
		component.destroy();
		menu.remove();
	} );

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

	it( 'should not clear an external scroll lock when an in-flow or closed menu syncs or destroys', () => {
		document.documentElement.style.setProperty( 'overflow', 'hidden' );

		const { el: inFlowMenu } = createMenu( 'in-flow' );
		const inFlowComponent = createComponent( inFlowMenu, 'def' );

		inFlowComponent.open = true;
		inFlowComponent.syncOverlayScroll();
		inFlowComponent.destroy();
		component.destroy();
		inFlowMenu.remove();

		expect( document.documentElement.style.overflow ).toBe( 'hidden' );
	} );

	it( 'should keep the scroll lock until the last open overlay menu closes', () => {
		const { el: secondMenu } = createMenu();
		const secondComponent = createComponent( secondMenu, 'def' );

		component.open = true;
		component.syncOverlayScroll();
		secondComponent.open = true;
		secondComponent.syncOverlayScroll();

		secondComponent.open = false;
		secondComponent.syncOverlayScroll();

		expect( document.documentElement.style.overflow ).toBe( 'hidden' );

		component.open = false;
		component.syncOverlayScroll();
		secondMenu.remove();

		expect( document.documentElement.style.overflow ).toBe( '' );
	} );
} );
