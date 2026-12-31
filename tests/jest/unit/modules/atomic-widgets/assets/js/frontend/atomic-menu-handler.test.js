import { register } from '@elementor/frontend-handlers';
import { Alpine } from '@elementor/alpinejs';
import 'elementor/modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-handler';

jest.mock( '@elementor/frontend-handlers', () => ( { register: jest.fn() } ), { virtual: true } );
jest.mock( '@elementor/alpinejs', () => ( { Alpine: { data: jest.fn() } } ), { virtual: true } );

const createComponent = ( el, id = 'abc' ) => {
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

describe( 'atomic menu handler overlay scroll', () => {
	let component;
	let menu;
	let toggle;

	const createMenu = ( position = 'overlay', pinned = true ) => {
		const el = document.createElement( 'div' );
		el.dataset.eCollapsedPosition = position;
		el.getBoundingClientRect = () => ( { bottom: 80 } );

		if ( pinned ) {
			el.style.position = 'sticky';
		}

		const btn = document.createElement( 'button' );
		btn.dataset.element_type = 'e-menu-toggle';
		el.appendChild( btn );
		document.body.appendChild( el );

		return { el, btn };
	};

	beforeEach( () => {
		Alpine.data.mockClear();
		document.documentElement.style.removeProperty( 'overflow' );

		( { el: menu, btn: toggle } = createMenu() );

		component = createComponent( menu );
	} );

	afterEach( () => {
		component.destroy();
		menu.remove();
		delete window.elementorFrontend;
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

	it( 'should not clamp or lock page scroll when the menu is not in a sticky or fixed context', () => {
		const { el: staticMenu } = createMenu( 'overlay', false );
		const staticComponent = createComponent( staticMenu, 'ghi' );

		staticComponent.open = true;
		staticComponent.syncOverlayScroll();

		expect( staticMenu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '' );
		expect( document.documentElement.style.overflow ).toBe( '' );

		staticComponent.destroy();
		staticMenu.remove();
	} );

	it( 'should clamp when a sticky or fixed ancestor wraps the menu', () => {
		const header = document.createElement( 'header' );
		header.style.position = 'fixed';
		document.body.appendChild( header );

		const { el: childMenu } = createMenu( 'overlay', false );
		header.appendChild( childMenu );
		const childComponent = createComponent( childMenu, 'jkl' );

		childComponent.open = true;
		childComponent.syncOverlayScroll();

		expect( childMenu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '80px' );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );

		childComponent.destroy();
		header.remove();
	} );

	it( 'should skip locking page scroll in edit mode', () => {
		window.elementorFrontend = { isEditMode: () => true };

		component.open = true;
		component.syncOverlayScroll();

		expect( menu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '80px' );
		expect( document.documentElement.style.overflow ).toBe( '' );
	} );
} );

describe( 'atomic menu handler anchor link close', () => {
	let component;
	let menu;
	let toggle;
	let items;

	const createMenuWithItems = ( position = 'overlay', pinned = true ) => {
		const el = document.createElement( 'nav' );
		el.dataset.element_type = 'e-menu';
		el.dataset.eCollapsedPosition = position;
		el.getBoundingClientRect = () => ( { bottom: 80 } );

		if ( pinned ) {
			el.style.position = 'sticky';
		}

		const list = document.createElement( 'ul' );
		list.dataset.element_type = 'e-menu-items';
		el.appendChild( list );

		const btn = document.createElement( 'button' );
		btn.dataset.element_type = 'e-menu-toggle';
		el.appendChild( btn );

		document.body.appendChild( el );

		return { el, btn, list };
	};

	const addLink = ( list, href, attrs = {} ) => {
		const entry = document.createElement( 'li' );
		const link = document.createElement( 'a' );
		link.setAttribute( 'href', href );

		Object.entries( attrs ).forEach( ( [ key, value ] ) => {
			if ( true === value ) {
				link.setAttribute( key, '' );
			} else if ( value ) {
				link.setAttribute( key, value );
			}
		} );

		entry.appendChild( link );
		list.appendChild( entry );

		return link;
	};

	const clickOn = ( target, eventProps = {} ) => {
		const event = new MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0, ...eventProps } );
		Object.defineProperty( event, 'target', { value: target } );

		if ( eventProps.defaultPrevented ) {
			event.preventDefault();
		}

		component.root[ '@click' ].call( component, event );
	};

	beforeEach( () => {
		Alpine.data.mockClear();
		document.documentElement.style.removeProperty( 'overflow' );
		window.history.pushState( {}, '', '/page/' );

		( { el: menu, btn: toggle, list: items } = createMenuWithItems() );

		component = createComponent( menu, 'anchor-1' );
		component.open = true;
		component.syncOverlayScroll();
	} );

	afterEach( () => {
		component.destroy();
		menu.remove();
		delete window.elementorFrontend;
	} );

	it( 'should close and synchronously release scroll lock on same-page anchor click without focusing toggle', () => {
		// Arrange
		const link = addLink( items, '#about' );
		const focusSpy = jest.spyOn( toggle, 'focus' );

		// Act
		clickOn( link );

		// Assert
		expect( component.open ).toBe( false );
		expect( menu.style.getPropertyValue( '--e-menu-items-top' ) ).toBe( '' );
		expect( document.documentElement.style.overflow ).toBe( '' );
		expect( focusSpy ).not.toHaveBeenCalled();

		// Assert — follow-up $watch sync is idempotent
		component.syncOverlayScroll();
		expect( document.documentElement.style.overflow ).toBe( '' );
	} );

	it.each( [
		[ 'child node inside anchor', '#about', {}, true ],
		[ 'full same-page URL with hash', 'http://localhost/page/#about', {}, false ],
		[ 'same-page anchor with target _self', '#about', { target: '_self' }, false ],
		[ 'percent-encoded Unicode hash', '#%D7%A6%D7%95%D7%A8-%D7%A7%D7%A9%D7%A8', {}, false ],
	] )( 'should close on %s', ( _label, href, attrs, clickChild ) => {
		// Arrange
		const link = addLink( items, href, attrs );
		let target = link;

		if ( clickChild ) {
			target = document.createElement( 'span' );
			target.textContent = 'About';
			link.appendChild( target );
		}

		// Act
		clickOn( target );

		// Assert
		expect( component.open ).toBe( false );
		expect( document.documentElement.style.overflow ).toBe( '' );
	} );

	it( 'should close outer menu when clicking an anchor link inside a nested menu', () => {
		// Arrange
		const nestedNav = document.createElement( 'nav' );
		nestedNav.dataset.element_type = 'e-menu';
		const nestedLink = document.createElement( 'a' );
		nestedLink.setAttribute( 'href', '#about' );
		nestedNav.appendChild( nestedLink );
		items.appendChild( nestedNav );

		// Act
		clickOn( nestedLink );

		// Assert
		expect( component.open ).toBe( false );
		expect( document.documentElement.style.overflow ).toBe( '' );
	} );

	it( 'should restore focus to toggle and release scroll lock synchronously on Escape', () => {
		// Arrange
		const focusSpy = jest.spyOn( toggle, 'focus' );

		// Act
		component.root[ '@keydown.escape.window' ].call( component );

		// Assert
		expect( component.open ).toBe( false );
		expect( document.documentElement.style.overflow ).toBe( '' );
		expect( focusSpy ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should close an in-flow menu on anchor click without clearing an external scroll lock', () => {
		// Arrange
		component.destroy();
		document.documentElement.style.setProperty( 'overflow', 'hidden' );

		const { el: inFlowMenu, list: inFlowItems } = createMenuWithItems( 'in-flow', true );
		const inFlowComponent = createComponent( inFlowMenu, 'in-flow-1' );
		inFlowComponent.open = true;
		const link = addLink( inFlowItems, '#about' );
		const event = new MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0 } );
		Object.defineProperty( event, 'target', { value: link } );

		// Act
		inFlowComponent.root[ '@click' ].call( inFlowComponent, event );

		// Assert
		expect( inFlowComponent.open ).toBe( false );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );

		inFlowComponent.destroy();
		inFlowMenu.remove();
	} );

	it( 'should keep scroll lock until the last open overlay menu closes', () => {
		// Arrange
		const { el: secondMenu } = createMenuWithItems();
		const secondComponent = createComponent( secondMenu, 'anchor-2' );
		secondComponent.open = true;
		secondComponent.syncOverlayScroll();

		const link = addLink( items, '#about' );

		// Act
		clickOn( link );

		// Assert
		expect( component.open ).toBe( false );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );

		secondComponent.close();
		expect( document.documentElement.style.overflow ).toBe( '' );

		secondComponent.destroy();
		secondMenu.remove();
	} );

	it.each( [
		[ 'bare # link', '#', {}, {} ],
		[ 'same-page link without hash', '/page/', {}, {} ],
		[ 'other-page anchor link', '/other/#about', {}, {} ],
		[ 'external anchor link', 'https://example.com/#about', {}, {} ],
		[ 'target _blank anchor link', '#about', { target: '_blank' }, {} ],
		[ 'download anchor link', '#about', { download: true }, {} ],
		[ 'metaKey click', '#about', {}, { metaKey: true } ],
		[ 'ctrlKey click', '#about', {}, { ctrlKey: true } ],
		[ 'shiftKey click', '#about', {}, { shiftKey: true } ],
		[ 'altKey click', '#about', {}, { altKey: true } ],
		[ 'middle-button click', '#about', {}, { button: 1 } ],
		[ 'defaultPrevented click', '#about', {}, { defaultPrevented: true } ],
	] )( 'should not close on %s', ( _label, href, attrs, eventProps ) => {
		// Arrange
		const link = addLink( items, href, attrs );

		// Act
		clickOn( link, eventProps );

		// Assert
		expect( component.open ).toBe( true );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );
	} );

	it( 'should not close on anchor click in edit mode', () => {
		// Arrange
		window.elementorFrontend = { isEditMode: () => true };
		const link = addLink( items, '#about' );

		// Act
		clickOn( link );

		// Assert
		expect( component.open ).toBe( true );
	} );

	it( 'should not close on unlinked item, submenu trigger, or link inside toggle', () => {
		// Arrange
		const unlinked = document.createElement( 'span' );
		items.appendChild( unlinked );

		const submenuTrigger = document.createElement( 'button' );
		submenuTrigger.dataset.element_type = 'e-menu-submenu-trigger';
		items.appendChild( submenuTrigger );

		const toggleLink = document.createElement( 'a' );
		toggleLink.setAttribute( 'href', '#about' );
		toggle.appendChild( toggleLink );

		// Act
		clickOn( unlinked );
		clickOn( submenuTrigger );
		clickOn( toggleLink );

		// Assert
		expect( component.open ).toBe( true );
		expect( document.documentElement.style.overflow ).toBe( 'hidden' );
	} );

	describe( 'horizontal scroll overflow', () => {
		const addEntry = ( left, right ) => {
			const entry = document.createElement( 'li' );
			entry.getBoundingClientRect = () => ( { left, right, top: 0, bottom: 24, width: right - left, height: 24 } );
			items.appendChild( entry );

			return entry;
		};

		it( 'sets data-e-overflowing when items overflow under flex-end (scrollWidth === clientWidth)', () => {
			// Arrange
			menu.dataset.eHorizontalScroll = 'true';
			Object.defineProperty( items, 'clientWidth', { configurable: true, value: 300 } );
			Object.defineProperty( items, 'scrollWidth', { configurable: true, value: 300 } );
			addEntry( -612, -512 );
			addEntry( 200, 300 );

			// Act
			component.syncHorizontalOverflow();

			// Assert
			expect( items.getAttribute( 'data-e-overflowing' ) ).toBe( 'true' );
		} );

		it( 'removes data-e-overflowing when items fit within clientWidth', () => {
			// Arrange
			menu.dataset.eHorizontalScroll = 'true';
			items.setAttribute( 'data-e-overflowing', 'true' );
			Object.defineProperty( items, 'clientWidth', { configurable: true, value: 300 } );
			Object.defineProperty( items, 'scrollWidth', { configurable: true, value: 200 } );
			addEntry( 50, 150 );
			addEntry( 166, 250 );

			// Act
			component.syncHorizontalOverflow();

			// Assert
			expect( items.hasAttribute( 'data-e-overflowing' ) ).toBe( false );
		} );

		it( 'does not set data-e-overflowing when horizontal scroll is disabled', () => {
			// Arrange
			delete menu.dataset.eHorizontalScroll;
			Object.defineProperty( items, 'clientWidth', { configurable: true, value: 300 } );
			Object.defineProperty( items, 'scrollWidth', { configurable: true, value: 900 } );
			addEntry( 0, 100 );
			addEntry( 800, 900 );

			// Act
			component.syncHorizontalOverflow();

			// Assert
			expect( items.hasAttribute( 'data-e-overflowing' ) ).toBe( false );
		} );
	} );
} );
