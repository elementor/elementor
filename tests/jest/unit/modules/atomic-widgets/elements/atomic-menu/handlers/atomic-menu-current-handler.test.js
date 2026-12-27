import fs from 'fs';
import path from 'path';

jest.mock( '@elementor/frontend-handlers', () => ( {
	register: jest.fn(),
} ), { virtual: true } );

const ORIGIN = 'http://localhost';
const CURRENT_CLASS = 'e--current';
const ANCESTOR_CLASS = 'e--current-ancestor';
const BOOTSTRAP_PATH = path.resolve( __dirname, '../../../../../../../../modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-current-bootstrap.js' );
const BOOTSTRAP_SOURCE = fs.readFileSync( BOOTSTRAP_PATH, 'utf8' );

function runBootstrap( menu ) {
	const script = document.createElement( 'script' );
	menu.after( script );
	Object.defineProperty( document, 'currentScript', { configurable: true, get: () => script } );

	try {
		new Function( BOOTSTRAP_SOURCE )();
	} finally {
		delete document.currentScript;
	}
}

class IntersectionObserverMock {
	static instances = [];

	constructor( callback ) {
		this.callback = callback;
		this.targets = [];
		this.disconnected = false;
		IntersectionObserverMock.instances.push( this );
	}

	observe( target ) {
		this.targets.push( target );
	}

	disconnect() {
		this.disconnected = true;
	}

	trigger( isIntersecting ) {
		this.callback( this.targets.map( ( target ) => ( { target, isIntersecting } ) ) );
	}
}

async function loadRegistration() {
	jest.resetModules();
	jest.clearAllMocks();

	await import( 'elementor/modules/atomic-widgets/elements/atomic-menu/handlers/atomic-menu-current-handler' );

	const { register } = jest.requireMock( '@elementor/frontend-handlers' );

	return register.mock.calls.map( ( [ call ] ) => call )[ 0 ];
}

function buildMenu( links ) {
	const menu = document.createElement( 'nav' );
	menu.dataset.element_type = 'e-menu';

	const items = links.map( ( href ) => {
		const entry = document.createElement( 'li' );
		entry.dataset.element_type = 'e-menu-entry';

		const item = document.createElement( null === href ? 'span' : 'a' );
		item.dataset.element_type = 'e-menu-item';

		if ( null !== href ) {
			item.setAttribute( 'href', href );
		}

		entry.append( item );
		menu.append( entry );

		return item;
	} );

	document.body.append( menu );

	return { menu, items };
}

function buildEntries( parent, nodes, items ) {
	const list = document.createElement( 'ul' );

	nodes.forEach( ( { key, href = null, children = [], content = [] } ) => {
		const entry = document.createElement( 'li' );
		entry.dataset.element_type = 'e-menu-entry';

		const item = document.createElement( null === href ? 'span' : 'a' );
		item.dataset.element_type = 'e-menu-item';

		if ( null !== href ) {
			item.setAttribute( 'href', href );
		}

		entry.append( item );
		items[ key ] = item;

		if ( children.length || content.length ) {
			const trigger = document.createElement( 'button' );
			trigger.dataset.element_type = 'e-menu-submenu-trigger';

			const submenu = document.createElement( 'div' );
			submenu.dataset.element_type = 'e-menu-submenu';

			// Authored content, such as a paragraph holding a link, is not an e-menu-item.
			content.forEach( ( { key: contentKey, href: contentHref } ) => {
				const paragraph = document.createElement( 'p' );
				paragraph.dataset.element_type = 'e-paragraph';
				const link = document.createElement( 'a' );
				link.setAttribute( 'href', contentHref );
				paragraph.append( link );
				submenu.append( paragraph );
				items[ contentKey ] = link;
			} );

			buildEntries( submenu, children, items );

			entry.append( trigger, submenu );
		}

		list.append( entry );
	} );

	parent.append( list );
}

function buildNestedMenu( nodes, container = document.body ) {
	const menu = document.createElement( 'nav' );
	menu.dataset.element_type = 'e-menu';
	const items = {};

	buildEntries( menu, nodes, items );
	container.append( menu );

	return { menu, items };
}

function addSection( id ) {
	const section = document.createElement( 'section' );
	section.id = id;
	document.body.append( section );

	return section;
}

function buildMenuInsideSubmenu( innerNodes ) {
	const outer = buildNestedMenu( [
		{ key: 'outerParent', children: [ { key: 'outerChild', href: `${ ORIGIN }/contact/` } ] },
		{ key: 'outerSibling', children: [ { key: 'outerOther', href: `${ ORIGIN }/team/` } ] },
	] );
	const submenu = outer.items.outerParent.parentElement.querySelector( '[data-element_type="e-menu-submenu"]' );
	const inner = buildNestedMenu( innerNodes, submenu );

	return { outer, inner };
}

describe( 'atomic-menu current handler', () => {
	const originalObserver = global.IntersectionObserver;
	let registration;

	beforeEach( async () => {
		IntersectionObserverMock.instances = [];
		global.IntersectionObserver = IntersectionObserverMock;
		window.history.pushState( {}, '', '/about/' );
		registration = await loadRegistration();
	} );

	afterEach( () => {
		global.IntersectionObserver = originalObserver;
		document.body.innerHTML = '';
	} );

	let childRenderCallbacks;

	function run( menu, signal = new AbortController().signal ) {
		childRenderCallbacks = [];

		registration.callback( {
			element: menu,
			signal,
			listenToChildren: () => ( { render: ( callback ) => childRenderCallbacks.push( callback ) } ),
		} );
	}

	function renderChild( item ) {
		childRenderCallbacks.forEach( ( callback ) => callback( { detail: { element: item } } ) );
	}

	it( 'should register for the menu element', () => {
		expect( registration ).toEqual( {
			elementType: 'e-menu',
			id: 'e-menu-current-handler',
			callback: expect.any( Function ),
		} );
	} );

	it( 'should mark only the item that links to the current page', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/about`, `${ ORIGIN }/contact/` ] );

		// Act
		run( menu );

		// Assert
		expect( items.map( ( item ) => item.classList.contains( CURRENT_CLASS ) ) ).toEqual( [ false, true, false ] );
		expect( items.map( ( item ) => item.getAttribute( 'aria-current' ) ) ).toEqual( [ null, 'page', null ] );
	} );

	it( 'should keep the editor preview class on an item that detection does not match', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/about` ] );
		items[ 0 ].setAttribute( 'data-e-preview-state', CURRENT_CLASS );
		items[ 0 ].classList.add( CURRENT_CLASS );

		// Act
		run( menu );

		// Assert
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( true );
		expect( items[ 0 ].hasAttribute( 'aria-current' ) ).toBe( false );
		expect( items[ 1 ].classList.contains( CURRENT_CLASS ) ).toBe( true );
	} );

	it( 'should mark every item that links to the current page', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/about/`, `${ ORIGIN }/about`, `${ ORIGIN }/contact/` ] );

		// Act
		run( menu );

		// Assert
		expect( items.map( ( item ) => item.classList.contains( CURRENT_CLASS ) ) ).toEqual( [ true, true, false ] );
	} );

	it( 'should never mark an item without a link', () => {
		// Arrange
		const { menu, items } = buildMenu( [ null, `${ ORIGIN }/about/` ] );

		// Act
		run( menu );

		// Assert
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( false );
		expect( items[ 0 ].hasAttribute( 'aria-current' ) ).toBe( false );
	} );

	it( 'should never mark a placeholder hash link', () => {
		// Arrange
		const { menu, items } = buildMenu( [ '#', `${ ORIGIN }/about/` ] );

		// Act
		run( menu );

		// Assert
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( false );
		expect( items[ 0 ].hasAttribute( 'aria-current' ) ).toBe( false );
	} );

	it( 'should never mark a link to an external domain', () => {
		// Arrange
		const { menu, items } = buildMenu( [ 'https://example.com/about/' ] );

		// Act
		run( menu );

		// Assert
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( false );
	} );

	it( 'should mark items inside a collapsed menu', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/about/` ] );
		menu.hidden = true;

		// Act
		run( menu );

		// Assert
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( true );
	} );

	describe( 'one-page anchors', () => {
		beforeEach( () => {
			window.history.pushState( {}, '', '/' );
		} );

		it( 'should mark the anchor item while its section is in view and give Home back when it leaves', () => {
			// Arrange
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			const [ home, contact ] = items;
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Assert: at the top Home is current.
			expect( home.classList.contains( CURRENT_CLASS ) ).toBe( true );
			expect( home.getAttribute( 'aria-current' ) ).toBe( 'page' );

			// Act: the visitor scrolls, and the section comes into view.
			window.dispatchEvent( new Event( 'scroll' ) );
			observer.trigger( true );

			// Assert
			expect( contact.classList.contains( CURRENT_CLASS ) ).toBe( true );
			expect( contact.getAttribute( 'aria-current' ) ).toBe( 'location' );
			expect( home.classList.contains( CURRENT_CLASS ) ).toBe( false );
			expect( home.hasAttribute( 'aria-current' ) ).toBe( false );

			// Act: scrolled back above the first section.
			observer.trigger( false );

			// Assert
			expect( contact.classList.contains( CURRENT_CLASS ) ).toBe( false );
			expect( contact.hasAttribute( 'aria-current' ) ).toBe( false );
			expect( home.classList.contains( CURRENT_CLASS ) ).toBe( true );
			expect( home.getAttribute( 'aria-current' ) ).toBe( 'page' );
		} );

		it( 'should mark every item that links to the section in view', () => {
			// Arrange
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact`, `${ ORIGIN }/#contact` ] );
			run( menu );

			// Act
			IntersectionObserverMock.instances.forEach( ( observer ) => observer.trigger( true ) );

			// Assert
			expect( items.map( ( item ) => item.classList.contains( CURRENT_CLASS ) ) ).toEqual( [ true, true ] );
		} );

		it( 'should never mark an anchor item whose target does not exist', () => {
			// Arrange
			const { menu, items } = buildMenu( [ `${ ORIGIN }/#missing` ] );

			// Act
			run( menu );

			// Assert
			expect( IntersectionObserverMock.instances ).toHaveLength( 0 );
			expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( false );
		} );

		it( 'should find a target whose id is not ASCII', () => {
			// Arrange
			addSection( 'צור-קשר' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/#%D7%A6%D7%95%D7%A8-%D7%A7%D7%A9%D7%A8` ] );
			run( menu );

			// Act
			IntersectionObserverMock.instances[ 0 ].trigger( true );

			// Assert
			expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( true );
		} );

		it( 'should ignore an anchor link to another page', () => {
			// Arrange
			addSection( 'contact' );
			const { menu } = buildMenu( [ `${ ORIGIN }/other/#contact` ] );

			// Act
			run( menu );

			// Assert
			expect( IntersectionObserverMock.instances ).toHaveLength( 0 );
		} );

		it( 'should stop observing when the handler is aborted', () => {
			// Arrange
			addSection( 'contact' );
			const { menu } = buildMenu( [ `${ ORIGIN }/#contact` ] );
			const controller = new AbortController();
			run( menu, controller.signal );

			// Act
			controller.abort();

			// Assert
			expect( IntersectionObserverMock.instances[ 0 ].disconnected ).toBe( true );
		} );
	} );

	it( 'should refresh Current when a menu item is rendered again with another link', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/contact/` ] );
		run( menu );

		// Act
		items[ 0 ].setAttribute( 'href', `${ ORIGIN }/about/` );
		renderChild( items[ 0 ] );

		// Assert
		expect( items.map( ( item ) => item.classList.contains( CURRENT_CLASS ) ) ).toEqual( [ true, false ] );
	} );

	it( 'should pick up an item added after the first run', () => {
		// Arrange
		const { menu } = buildMenu( [ `${ ORIGIN }/contact/` ] );
		run( menu );
		const entry = document.createElement( 'li' );
		const added = document.createElement( 'a' );
		added.dataset.element_type = 'e-menu-item';
		added.setAttribute( 'href', `${ ORIGIN }/about/` );
		entry.append( added );
		menu.append( entry );

		// Act
		renderChild( added );

		// Assert
		expect( added.classList.contains( CURRENT_CLASS ) ).toBe( true );
	} );

	it( 'should disconnect the old observers when it refreshes', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/about/#contact` ] );
		const section = document.createElement( 'section' );
		section.id = 'contact';
		document.body.append( section );
		run( menu );
		const [ firstObserver ] = IntersectionObserverMock.instances;

		// Act
		renderChild( items[ 0 ] );

		// Assert
		expect( firstObserver.disconnected ).toBe( true );
		expect( IntersectionObserverMock.instances ).toHaveLength( 2 );
	} );

	it( 'should ignore a child that belongs to a nested menu', () => {
		// Arrange
		const { menu } = buildMenu( [ `${ ORIGIN }/contact/` ] );
		const nested = document.createElement( 'nav' );
		nested.dataset.element_type = 'e-menu';
		const nestedItem = document.createElement( 'a' );
		nestedItem.dataset.element_type = 'e-menu-item';
		nestedItem.setAttribute( 'href', `${ ORIGIN }/about/#contact` );
		nested.append( nestedItem );
		menu.append( nested );
		const section = document.createElement( 'section' );
		section.id = 'contact';
		document.body.append( section );
		run( menu );
		const observersBefore = IntersectionObserverMock.instances.length;

		// Act
		renderChild( nestedItem );

		// Assert
		expect( IntersectionObserverMock.instances ).toHaveLength( observersBefore );
	} );

	it( 'should leave the items of a nested menu to that menu', () => {
		// Arrange
		const { menu, items } = buildMenu( [ `${ ORIGIN }/about/` ] );
		const nested = document.createElement( 'nav' );
		nested.dataset.element_type = 'e-menu';
		const nestedItem = document.createElement( 'a' );
		nestedItem.dataset.element_type = 'e-menu-item';
		nestedItem.setAttribute( 'href', `${ ORIGIN }/about/#sec` );
		nested.append( nestedItem );
		items[ 0 ].append( nested );
		const section = document.createElement( 'section' );
		section.id = 'sec';
		document.body.append( section );

		// Act
		run( menu );

		// Assert
		expect( IntersectionObserverMock.instances ).toHaveLength( 0 );
		expect( items[ 0 ].classList.contains( CURRENT_CLASS ) ).toBe( true );
	} );

	describe( 'current ancestors', () => {
		const isAncestor = ( item ) => item.classList.contains( ANCESTOR_CLASS );

		it( 'should mark the parent and grandparent items of a nested current page link, unlinked parents included', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'grandparent', children: [
					{ key: 'parent', href: `${ ORIGIN }/services/`, children: [
						{ key: 'current', href: `${ ORIGIN }/about/` },
					] },
				] },
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.grandparent ) ).toBe( true );
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( isAncestor( items.current ) ).toBe( false );
			expect( items.current.classList.contains( CURRENT_CLASS ) ).toBe( true );
		} );

		it( 'should not mark siblings or unrelated entries', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', children: [
					{ key: 'current', href: `${ ORIGIN }/about/` },
					{ key: 'sibling', href: `${ ORIGIN }/team/`, children: [
						{ key: 'niece', href: `${ ORIGIN }/team/jane/` },
					] },
				] },
				{ key: 'unrelated', children: [ { key: 'other', href: `${ ORIGIN }/contact/` } ] },
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( [ 'sibling', 'niece', 'unrelated', 'other' ].map( ( key ) => isAncestor( items[ key ] ) ) )
				.toEqual( [ false, false, false, false ] );
		} );

		it( 'should mark a current item as ancestor only when it also has a current descendant', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', href: `${ ORIGIN }/about/`, children: [
					{ key: 'child', href: `${ ORIGIN }/about` },
				] },
				{ key: 'alone', href: `${ ORIGIN }/about/` },
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( isAncestor( items.alone ) ).toBe( false );
		} );

		it( 'should clear the ancestor when the nested item is rendered again with another link', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', children: [ { key: 'current', href: `${ ORIGIN }/about/` } ] },
			] );
			run( menu );
			expect( isAncestor( items.parent ) ).toBe( true );

			// Act
			items.current.setAttribute( 'href', `${ ORIGIN }/contact/` );
			renderChild( items.current );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
		} );

		it( 'should move the ancestor with the anchor section in view and clear it when the section leaves', () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildNestedMenu( [
				{ key: 'home', href: `${ ORIGIN }/` },
				{ key: 'parent', children: [ { key: 'anchor', href: `${ ORIGIN }/#contact` } ] },
			] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			window.dispatchEvent( new Event( 'scroll' ) );
			observer.trigger( true );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );

			// Act
			observer.trigger( false );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
		} );

		it( 'should mark the outer entry whose submenu holds a nested menu with the current item', () => {
			// Arrange
			const { outer, inner } = buildMenuInsideSubmenu( [
				{ key: 'innerParent', children: [ { key: 'innerCurrent', href: `${ ORIGIN }/about/` } ] },
			] );

			// Act
			run( outer.menu );
			run( inner.menu );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( true );
			expect( isAncestor( outer.items.outerSibling ) ).toBe( false );
			expect( isAncestor( inner.items.innerParent ) ).toBe( true );
			expect( isAncestor( inner.items.innerCurrent ) ).toBe( false );
		} );

		it( 'should mark the outer entry when the nested menu runs before the outer one', () => {
			// Arrange
			const { outer, inner } = buildMenuInsideSubmenu( [
				{ key: 'innerCurrent', href: `${ ORIGIN }/about/` },
			] );

			// Act
			run( inner.menu );
			run( outer.menu );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( true );
			expect( outer.items.outerParent.classList.contains( CURRENT_CLASS ) ).toBe( false );
		} );

		it( 'should move the outer ancestor with an anchor section of a nested menu', () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { outer, inner } = buildMenuInsideSubmenu( [
				{ key: 'innerAnchor', href: `${ ORIGIN }/#contact` },
			] );
			run( outer.menu );
			run( inner.menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( true );

			// Act
			observer.trigger( false );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( false );
		} );

		it( 'should stop following the nested menu once the outer handler is aborted', () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { outer, inner } = buildMenuInsideSubmenu( [
				{ key: 'innerAnchor', href: `${ ORIGIN }/#contact` },
			] );
			const controller = new AbortController();
			run( outer.menu, controller.signal );
			run( inner.menu );
			const [ observer ] = IntersectionObserverMock.instances;
			controller.abort();

			// Act
			observer.trigger( true );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( false );
		} );

		it( 'should not mark any ancestor when nothing is current', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', children: [ { key: 'child', href: `${ ORIGIN }/contact/` } ] },
			] );

			// Act
			run( menu );

			// Assert
			expect( Object.values( items ).some( isAncestor ) ).toBe( false );
		} );

		it( 'should not mark ancestors of an item that is only in editor preview state', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', children: [ { key: 'child', href: `${ ORIGIN }/contact/` } ] },
			] );
			items.child.setAttribute( 'data-e-preview-state', CURRENT_CLASS );
			items.child.classList.add( CURRENT_CLASS );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
		} );
	} );
	describe( 'links authored inside a submenu', () => {
		const isAncestor = ( item ) => item.classList.contains( ANCESTOR_CLASS );
		const flush = () => Promise.resolve();

		it( 'should mark the parent item when a submenu paragraph links to the current page', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/about/` } ] },
				{ key: 'other', content: [ { key: 'otherLink', href: `${ ORIGIN }/contact/` } ] },
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( isAncestor( items.other ) ).toBe( false );
			expect( items.link.getAttribute( 'aria-current' ) ).toBe( 'page' );
			expect( items.otherLink.hasAttribute( 'aria-current' ) ).toBe( false );
		} );

		it( 'should not give a content link the Current class, which only an item can style', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/about/` } ] },
			] );

			// Act
			run( menu );

			// Assert
			expect( items.link.classList.contains( CURRENT_CLASS ) ).toBe( false );
			expect( items.parent.classList.contains( CURRENT_CLASS ) ).toBe( false );
		} );

		it( 'should mark every item above a content link inside a nested submenu', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'grandparent', children: [
					{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/about/` } ] },
					{ key: 'sibling', content: [ { key: 'siblingLink', href: `${ ORIGIN }/team/` } ] },
				] },
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.grandparent ) ).toBe( true );
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( isAncestor( items.sibling ) ).toBe( false );
		} );

		it( 'should mark the parent when an item and a content link share the submenu', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{
					key: 'parent',
					content: [ { key: 'link', href: `${ ORIGIN }/team/` } ],
					children: [ { key: 'child', href: `${ ORIGIN }/about/` } ],
				},
			] );

			// Act
			run( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( items.child.classList.contains( CURRENT_CLASS ) ).toBe( true );
			expect( items.link.hasAttribute( 'aria-current' ) ).toBe( false );
		} );

		it( 'should clear the ancestor once the content link points elsewhere', async () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/about/` } ] },
			] );
			run( menu );
			expect( isAncestor( items.parent ) ).toBe( true );

			// Act
			items.link.setAttribute( 'href', `${ ORIGIN }/contact/` );
			menu.dispatchEvent( new CustomEvent( 'elementor/element/rendered', { detail: { element: items.link.parentElement } } ) );
			await flush();

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
			expect( items.link.hasAttribute( 'aria-current' ) ).toBe( false );
		} );

		it( 'should pick up a content link rendered after the first run', async () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/contact/` } ] },
			] );
			run( menu );
			const paragraph = document.createElement( 'p' );
			const added = document.createElement( 'a' );
			added.setAttribute( 'href', `${ ORIGIN }/about/` );
			paragraph.append( added );
			items.link.parentElement.after( paragraph );

			// Act
			menu.dispatchEvent( new CustomEvent( 'elementor/element/rendered', { bubbles: true, detail: { element: paragraph } } ) );
			await flush();

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
		} );

		it( 'should refresh once when several submenu elements render together', async () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/#contact` } ] },
			] );
			run( menu );
			const observersBefore = IntersectionObserverMock.instances.length;
			const paragraph = items.link.parentElement;

			// Act
			[ 1, 2, 3 ].forEach( () => {
				menu.dispatchEvent( new CustomEvent( 'elementor/element/rendered', { detail: { element: paragraph } } ) );
			} );
			await flush();

			// Assert
			expect( IntersectionObserverMock.instances ).toHaveLength( observersBefore + 1 );
		} );

		it( 'should ignore elements that render outside a submenu or belong to a nested menu', async () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/contact/` } ] },
			] );
			run( menu );
			const outside = document.createElement( 'div' );
			menu.append( outside );
			const nested = document.createElement( 'nav' );
			nested.dataset.element_type = 'e-menu';
			const nestedParagraph = document.createElement( 'p' );
			nested.append( nestedParagraph );
			items.link.parentElement.after( nested );
			items.link.setAttribute( 'href', `${ ORIGIN }/about/` );

			// Act
			[ outside, nestedParagraph ].forEach( ( element ) => {
				menu.dispatchEvent( new CustomEvent( 'elementor/element/rendered', { detail: { element } } ) );
			} );
			await flush();

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
		} );

		it( 'should stop following rendered content once the handler is aborted', async () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/contact/` } ] },
			] );
			const controller = new AbortController();
			run( menu, controller.signal );
			items.link.setAttribute( 'href', `${ ORIGIN }/about/` );
			controller.abort();

			// Act
			menu.dispatchEvent( new CustomEvent( 'elementor/element/rendered', { detail: { element: items.link.parentElement } } ) );
			await flush();

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
		} );

		it( 'should leave content links of a nested menu to that menu', () => {
			// Arrange
			const outer = buildNestedMenu( [
				{ key: 'outerParent', content: [ { key: 'outerLink', href: `${ ORIGIN }/contact/` } ] },
			] );
			const submenu = outer.items.outerParent.parentElement.querySelector( '[data-element_type="e-menu-submenu"]' );
			const inner = buildNestedMenu( [
				{ key: 'innerParent', content: [ { key: 'innerLink', href: `${ ORIGIN }/about/` } ] },
			], submenu );

			// Act
			run( outer.menu );

			// Assert
			expect( inner.items.innerLink.hasAttribute( 'aria-current' ) ).toBe( false );

			// Act
			run( inner.menu );

			// Assert
			expect( inner.items.innerLink.getAttribute( 'aria-current' ) ).toBe( 'page' );
			expect( isAncestor( inner.items.innerParent ) ).toBe( true );
			expect( isAncestor( outer.items.outerParent ) ).toBe( true );
		} );

		it( 'should not count a link outside any submenu', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/contact/` } ] },
			] );
			const stray = document.createElement( 'a' );
			stray.setAttribute( 'href', `${ ORIGIN }/about/` );
			menu.append( stray );

			// Act
			run( menu );

			// Assert
			expect( stray.hasAttribute( 'aria-current' ) ).toBe( false );
			expect( isAncestor( items.parent ) ).toBe( false );
		} );

		it( 'should move the ancestor with the anchor section in view and clear it when the section leaves', () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/#contact` } ] },
			] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );

			// Act
			observer.trigger( true );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( items.link.getAttribute( 'aria-current' ) ).toBe( 'location' );

			// Act
			observer.trigger( false );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( false );
			expect( items.link.hasAttribute( 'aria-current' ) ).toBe( false );
		} );
	} );

	describe( 'first paint', () => {
		const isCurrent = ( item ) => item.classList.contains( CURRENT_CLASS );
		const isAncestor = ( item ) => item.classList.contains( ANCESTOR_CLASS );
		const readState = ( items ) => items.map( ( item ) => [ isCurrent( item ), item.getAttribute( 'aria-current' ) ] );
		const setScrollable = ( scrollable ) => {
			Object.defineProperty( document.documentElement, 'scrollHeight', {
				configurable: true,
				value: scrollable ? window.innerHeight * 3 : 0,
			} );
		};

		afterEach( () => {
			delete document.documentElement.scrollHeight;
			window.scrollY = 0;
		} );

		it( 'should mark the page link before the handler runs', () => {
			// Arrange
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/about` ] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'page' ] ] );
		} );

		it( 'should leave the first-paint state unchanged when the handler runs', () => {
			// Arrange
			const { menu, items } = buildMenu( [
				`${ ORIGIN }/`,
				`${ ORIGIN }/about/`,
				`${ ORIGIN }/about?ref=x`,
				`${ ORIGIN }/about?utm_source=x`,
				'#',
				'https://example.com/about/',
			] );
			runBootstrap( menu );
			const firstPaint = readState( items );

			// Act
			run( menu );

			// Assert
			expect( readState( items ) ).toEqual( firstPaint );
			expect( firstPaint.map( ( [ current ] ) => current ) ).toEqual( [ false, true, false, true, false, false ] );
		} );

		it( 'should mark the Submenu ancestor of a page link inside it before the handler runs', () => {
			// Arrange
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: `${ ORIGIN }/about/` } ] },
			] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( items.link.getAttribute( 'aria-current' ) ).toBe( 'page' );
		} );

		it( 'should not mark an anchor link before the observer reports it', () => {
			// Arrange
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact` ] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ] ] );
		} );

		it( 'should mark the anchor link of the hash before the observer reports it', () => {
			// Arrange
			window.history.pushState( {}, '', '/#contact' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact`, `${ ORIGIN }/#about` ] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ], [ false, null ] ] );
		} );

		it( 'should match the hash against a percent-encoded anchor link', () => {
			// Arrange
			window.history.pushState( {}, '', '/#caf%C3%A9' );
			addSection( 'café' );
			const { menu, items } = buildMenu( [ '#café' ] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
		} );

		it( 'should keep the first-paint state of a hash when the handler and observer report the same anchor', () => {
			// Arrange
			setScrollable( true );
			window.history.pushState( {}, '', '/#contact' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			runBootstrap( menu );
			const firstPaint = readState( items );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( readState( items ) ).toEqual( firstPaint );
			expect( firstPaint ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		describe( 'before the handler loads', () => {
			const setTargetTop = ( section, top ) => {
				section.getBoundingClientRect = () => ( { top, bottom: top + 100 } );
			};

			const setup = () => {
				window.history.pushState( {}, '', '/#contact' );
				const section = addSection( 'contact' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );

				return { section, menu, items };
			};

			it( 'should keep the hash link Current while its target stays in view', () => {
				// Arrange
				const { section, items } = setup();
				setTargetTop( section, 40 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
			} );

			it( 'should clear the hash link when the visitor scrolls away from its target', () => {
				// Arrange
				const { section, items } = setup();
				setTargetTop( section, 5000 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ] ] );
			} );

			it( 'should clear the hash link after load when the browser did not scroll to its target', () => {
				// Arrange
				jest.useFakeTimers();
				const { section, items } = setup();
				setTargetTop( section, 5000 );

				// Act
				window.dispatchEvent( new Event( 'load' ) );
				jest.runAllTimers();

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ] ] );
				jest.useRealTimers();
			} );

			it( 'should mark the hash link again when the browser scrolls to its target after load', () => {
				// Arrange
				jest.useFakeTimers();
				const { section, items } = setup();
				setTargetTop( section, 5000 );
				window.dispatchEvent( new Event( 'load' ) );
				jest.runAllTimers();

				// Act
				setTargetTop( section, 0 );
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
				jest.useRealTimers();
			} );

			it( 'should keep the hash link after load when the target is in view', () => {
				// Arrange
				jest.useFakeTimers();
				const { section, items } = setup();
				setTargetTop( section, 40 );

				// Act
				window.dispatchEvent( new Event( 'load' ) );
				jest.runAllTimers();

				// Assert
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
				jest.useRealTimers();
			} );

			it( 'should follow a hashchange to a target in view before the handler loads', () => {
				// Arrange
				jest.useFakeTimers();
				const { section, items } = setup();
				setTargetTop( section, 5000 );
				window.dispatchEvent( new Event( 'scroll' ) );
				const beforeClick = readState( items );

				// Act
				setTargetTop( section, 40 );
				window.dispatchEvent( new Event( 'hashchange' ) );
				jest.runAllTimers();

				// Assert
				expect( beforeClick ).toEqual( [ [ false, null ] ] );
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
				jest.useRealTimers();
			} );

			it( 'should not stop tracking when a nested menu reports its Current state', () => {
				// Arrange
				const { section, items } = setup();
				const nested = document.createElement( 'div' );
				items[ 0 ].append( nested );
				nested.dispatchEvent( new CustomEvent( 'elementor/menu/current-change', { bubbles: true } ) );
				setTargetTop( section, 5000 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ] ] );
			} );

			it( 'should not throw when the hash names an Object prototype property', () => {
				// Arrange
				window.history.pushState( {}, '', '/#toString' );
				const { menu } = buildMenu( [ `${ ORIGIN }/#constructor`, `${ ORIGIN }/#toString` ] );

				// Act
				const act = () => runBootstrap( menu );

				// Assert
				expect( act ).not.toThrow();
			} );

			it( 'should stop tracking scroll once the handler has rendered', () => {
				// Arrange
				const { section, menu, items } = setup();
				menu.dispatchEvent( new CustomEvent( 'elementor/menu/current-change', { bubbles: true } ) );
				setTargetTop( section, 5000 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
			} );
		} );

		describe( 'anchor links without a hash before the handler loads', () => {
			const setTargetTop = ( section, top ) => {
				section.getBoundingClientRect = () => ( { top, bottom: top + 100 } );
			};

			it( 'should mark the anchor link when the visitor scrolls its target into view', () => {
				// Arrange
				window.history.pushState( {}, '', '/' );
				const section = addSection( 'contact' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );
				setTargetTop( section, 5000 );
				window.dispatchEvent( new Event( 'scroll' ) );
				const beforeScroll = readState( items );

				// Act
				setTargetTop( section, 40 );
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( beforeScroll ).toEqual( [ [ false, null ] ] );
				expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
			} );

			it( 'should hand Current from the page link to the anchor link once the page is scrolled', () => {
				// Arrange
				setScrollable( true );
				window.history.pushState( {}, '', '/' );
				const section = addSection( 'contact' );
				setTargetTop( section, 40 );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );
				const atTop = readState( items );

				// Act
				window.scrollY = 50;
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( atTop ).toEqual( [ [ true, 'page' ], [ false, null ] ] );
				expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
			} );
		} );

		it( 'should mark and clear the Submenu ancestor of an anchor link inside it while following the target', () => {
			// Arrange
			window.history.pushState( {}, '', '/' );
			const section = addSection( 'contact' );
			const { menu, items } = buildNestedMenu( [
				{ key: 'parent', content: [ { key: 'link', href: '#contact' } ] },
			] );
			runBootstrap( menu );
			const setTop = ( top ) => {
				section.getBoundingClientRect = () => ( { top, bottom: top + 100 } );
				window.dispatchEvent( new Event( 'scroll' ) );
			};

			// Act
			setTop( 40 );
			const whileInView = [ isAncestor( items.parent ), items.link.getAttribute( 'aria-current' ) ];
			setTop( 5000 );

			// Assert
			expect( whileInView ).toEqual( [ true, 'location' ] );
			expect( [ isAncestor( items.parent ), items.link.getAttribute( 'aria-current' ) ] ).toEqual( [ false, null ] );
		} );

		describe( 'anchor tracking edge cases before the handler loads', () => {
			const setTop = ( section, top, height = 100 ) => {
				section.getBoundingClientRect = () => ( { top, bottom: top + height } );
			};

			it( 'should not mark the page link while a hash target is still unparsed', () => {
				// Arrange
				window.history.pushState( {}, '', '/#contact' );
				const about = addSection( 'about' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#about`, `${ ORIGIN }/#contact` ] );
				Object.defineProperty( document, 'readyState', { configurable: true, get: () => 'loading' } );

				try {
					runBootstrap( menu );
					setTop( about, 2000 );

					// Act
					window.dispatchEvent( new Event( 'scroll' ) );

					// Assert
					expect( readState( items ) ).toEqual( [ [ false, null ], [ false, null ], [ true, 'location' ] ] );
				} finally {
					delete document.readyState;
				}
			} );

			it( 'should keep only the hash guess current while its target is unparsed even if another anchor is in the active zone', () => {
				// Arrange
				window.history.pushState( {}, '', '/#contact' );
				const about = addSection( 'about' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#about`, `${ ORIGIN }/#contact` ] );
				Object.defineProperty( document, 'readyState', { configurable: true, get: () => 'loading' } );

				try {
					runBootstrap( menu );
					setTop( about, 40 );

					// Act
					window.dispatchEvent( new Event( 'scroll' ) );

					// Assert
					expect( readState( items ) ).toEqual( [ [ false, null ], [ false, null ], [ true, 'location' ] ] );
				} finally {
					delete document.readyState;
				}
			} );

			it( 'should not mark a link whose target is hidden with display none', () => {
				// Arrange
				window.history.pushState( {}, '', '/' );
				const section = addSection( 'contact' );
				section.style.display = 'none';
				const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );
				setTop( section, 0, 0 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ] ] );
			} );

			it( 'should keep the page link released after scrolling down and back to the top', () => {
				// Arrange
				setScrollable( true );
				window.history.pushState( {}, '', '/' );
				const section = addSection( 'contact' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );
				setTop( section, 40 );
				window.scrollY = 300;
				window.dispatchEvent( new Event( 'scroll' ) );

				// Act
				window.scrollY = 0;
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
			} );

			it( 'should fall back to the page link when the hash names a missing element', () => {
				// Arrange
				setScrollable( true );
				window.history.pushState( {}, '', '/#missing' );
				const section = addSection( 'contact' );
				setTop( section, 5000 );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/`, '#missing', `${ ORIGIN }/#contact` ] );
				runBootstrap( menu );

				// Act
				window.dispatchEvent( new Event( 'load' ) );
				jest.runAllTimers?.();
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ true, 'page' ], [ false, null ], [ false, null ] ] );
			} );

			it( 'should make a short last section current when scrolled to the bottom', () => {
				// Arrange
				setScrollable( true );
				window.history.pushState( {}, '', '/' );
				const first = addSection( 'first' );
				const last = addSection( 'last' );
				const { menu, items } = buildMenu( [ `${ ORIGIN }/#first`, `${ ORIGIN }/#last` ] );
				runBootstrap( menu );
				setTop( first, -400, 300 );
				setTop( last, window.innerHeight - 80, 80 );
				window.scrollY = window.innerHeight * 2;

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
			} );

			it( 'should refresh the ancestors of an enclosing menu when a nested menu anchor changes', () => {
				// Arrange
				window.history.pushState( {}, '', '/' );
				const section = addSection( 'contact' );
				const { menu: outer, items } = buildNestedMenu( [
					{ key: 'parent', content: [ { key: 'link', href: '#contact' } ] },
				] );
				const inner = outer.querySelector( '[data-element_type="e-menu"]' ) ?? outer;
				runBootstrap( outer );
				setTop( section, 40 );
				window.dispatchEvent( new Event( 'scroll' ) );
				const whileInView = isAncestor( items.parent );
				setTop( section, 5000 );

				// Act
				window.dispatchEvent( new Event( 'scroll' ) );

				// Assert
				expect( inner ).toBeTruthy();
				expect( whileInView ).toBe( true );
				expect( isAncestor( items.parent ) ).toBe( false );
			} );
		} );

		it( 'should mark a full-URL anchor link for the hash before the handler runs', () => {
			// Arrange
			window.history.pushState( {}, '', '/#contact' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/#contact` ] );

			// Act
			runBootstrap( menu );

			// Assert
			expect( readState( items ) ).toEqual( [ [ true, 'location' ] ] );
		} );

		it( 'should keep the page link Current over an anchor in view on load', () => {
			// Arrange
			setScrollable( true );
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( readState( items ) ).toEqual( [ [ true, 'page' ], [ false, null ] ] );
		} );

		it( 'should hand Current to the anchor in view on the first scroll', () => {
			// Arrange
			setScrollable( true );
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;
			observer.trigger( true );

			// Act
			window.dispatchEvent( new Event( 'scroll' ) );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		it( 'should hand Current to the anchor in view on hashchange', () => {
			// Arrange
			setScrollable( true );
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;
			observer.trigger( true );

			// Act
			window.dispatchEvent( new Event( 'hashchange' ) );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		it( 'should hand Current to the anchor in view when the page was scrolled before the handler ran', () => {
			// Arrange
			setScrollable( true );
			window.scrollY = 105;
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		it( 'should hand Current to the anchor in view when the URL already has a hash', () => {
			// Arrange
			setScrollable( true );
			window.history.pushState( {}, '', '/#contact' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		it( 'should mark the Submenu ancestor of the anchor in view when the page was scrolled before the handler ran', () => {
			// Arrange
			setScrollable( true );
			window.scrollY = 105;
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildNestedMenu( [
				{ key: 'home', href: `${ ORIGIN }/` },
				{ key: 'parent', content: [ { key: 'anchor', href: `${ ORIGIN }/#contact` } ] },
			] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( isAncestor( items.parent ) ).toBe( true );
			expect( isAncestor( items.home ) ).toBe( false );
			expect( items.anchor.getAttribute( 'aria-current' ) ).toBe( 'location' );
		} );

		it( 'should not hold the page link on a page that cannot scroll', () => {
			// Arrange
			setScrollable( false );
			window.history.pushState( {}, '', '/' );
			addSection( 'contact' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/`, `${ ORIGIN }/#contact` ] );
			run( menu );
			const [ observer ] = IntersectionObserverMock.instances;

			// Act
			observer.trigger( true );

			// Assert
			expect( readState( items ) ).toEqual( [ [ false, null ], [ true, 'location' ] ] );
		} );

		it( 'should mark the outer ancestor of a nested page link before the handler runs', () => {
			// Arrange
			const { outer, inner } = buildMenuInsideSubmenu( [
				{ key: 'innerParent', children: [ { key: 'innerCurrent', href: `${ ORIGIN }/about/` } ] },
			] );

			// Act
			runBootstrap( inner.menu );
			runBootstrap( outer.menu );

			// Assert
			expect( isAncestor( outer.items.outerParent ) ).toBe( true );
			expect( isAncestor( outer.items.outerSibling ) ).toBe( false );
			expect( isAncestor( inner.items.innerParent ) ).toBe( true );
		} );

		it( 'should not treat an empty href as the current page', () => {
			// Arrange
			const { menu, items } = buildMenu( [ '', `${ ORIGIN }/about/` ] );

			// Act
			runBootstrap( menu );
			const firstPaint = readState( items );
			run( menu );

			// Assert
			expect( firstPaint ).toEqual( [ [ false, null ], [ true, 'page' ] ] );
			expect( readState( items ) ).toEqual( firstPaint );
		} );

		it( 'should agree with the handler when a query value looks like two parameters', () => {
			// Arrange
			window.history.pushState( {}, '', '/about?a=1&b=2' );
			const { menu, items } = buildMenu( [ `${ ORIGIN }/about?a=1%26b%3D2`, `${ ORIGIN }/about?a=1&b=2` ] );

			// Act
			runBootstrap( menu );
			const firstPaint = readState( items );
			run( menu );

			// Assert
			expect( readState( items ) ).toEqual( firstPaint );
		} );

		it( 'should ship a bootstrap without an ampersand, which content filters would rewrite', () => {
			// Assert
			expect( BOOTSTRAP_SOURCE ).not.toContain( '&' );
		} );
	} );
} );
