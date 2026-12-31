jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/element-empty', () => class {}, { virtual: true } );
jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/root-empty', () => class {}, { virtual: true } );

const ICON_FILTER = 'navigator/element/icon';
const MODEL_ICON = 'eicon-container';
const FILTERED_ICON = 'eicon-composite-widgets';

describe( 'Navigator element icon', () => {
	let NavigatorElement;
	let applyFilters;

	beforeAll( async () => {
		global.Marionette = { CompositeView: class {} };

		NavigatorElement = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/element' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	beforeEach( () => {
		applyFilters = jest.fn( ( name, value ) => ( ICON_FILTER === name ? FILTERED_ICON : value ) );

		global.elementor = {
			hooks: { applyFilters },
			navigator: { indicators: {} },
		};
		global.jQuery = { each: jest.fn() };
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.jQuery;
	} );

	const createView = ( elType = 'container' ) => {
		const view = Object.create( NavigatorElement.prototype );

		view.model = {
			get: ( key ) => ( 'elType' === key ? elType : undefined ),
			getIcon: () => MODEL_ICON,
			getTitle: () => 'Title',
		};
		view.ui = {
			icon: { html: jest.fn() },
			title: { text: jest.fn() },
		};
		view.isNavigatorContainer = () => false;

		return view;
	};

	it( 'passes the row icon through the icon filter on render', () => {
		// Arrange.
		const view = createView();

		// Act.
		const helpers = view.templateHelpers();

		// Assert.
		expect( helpers.icon ).toBe( FILTERED_ICON );
		expect( applyFilters ).toHaveBeenCalledWith( ICON_FILTER, MODEL_ICON, view.model );
	} );

	it( 'renders no icon for sections', () => {
		// Arrange.
		const view = createView( 'section' );

		// Act.
		const helpers = view.templateHelpers();

		// Assert.
		expect( helpers.icon ).toBe( '' );
		expect( applyFilters ).not.toHaveBeenCalledWith( ICON_FILTER, expect.anything(), expect.anything() );
	} );

	it( 'passes the row icon through the icon filter when presetIcon changes', () => {
		// Arrange.
		const view = createView();

		// Act.
		view.onModelSettingsChange( { changed: { presetIcon: MODEL_ICON } } );

		// Assert.
		expect( view.ui.icon.html ).toHaveBeenCalledWith( `<i class="${ FILTERED_ICON }"></i>` );
	} );

	it( 'leaves the row icon untouched when presetIcon does not change', () => {
		// Arrange.
		const view = createView();

		// Act.
		view.onModelSettingsChange( { changed: { flex_direction: 'row' } } );

		// Assert.
		expect( view.ui.icon.html ).not.toHaveBeenCalled();
	} );
} );

describe( 'Navigator element children', () => {
	const SHOW_CHILDREN_FILTER = 'navigator/element/show-children';
	const CHILDREN_FILTER = 'navigator/element/children';

	let NavigatorElement;
	let addChildToView;

	beforeAll( async () => {
		addChildToView = jest.fn();

		const CompositeView = class {};
		CompositeView.prototype.addChild = addChildToView;
		global.Marionette = { CompositeView };

		jest.resetModules();
		NavigatorElement = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/element' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	afterEach( () => {
		addChildToView.mockClear();
		delete global.elementor;
	} );

	const createView = ( { children, showChildren = true, listed } ) => {
		const filters = {
			[ SHOW_CHILDREN_FILTER ]: () => showChildren,
			[ CHILDREN_FILTER ]: ( value ) => listed ?? value,
		};

		global.elementor = {
			hooks: { applyFilters: ( name, value ) => filters[ name ]?.( value ) ?? value },
			widgetsCache: {},
		};

		const view = Object.create( NavigatorElement.prototype );

		view.model = { get: ( key ) => ( { elType: 'e-flexbox', elements: children } )[ key ] };
		view.collection = { models: children };
		view.getChildView = () => NavigatorElement;

		return view;
	};

	const getAddedChildren = () => addChildToView.mock.calls.map( ( [ child ] ) => child );

	it( 'lists its own children by default', () => {
		// Arrange.
		const children = [ { id: 'a' }, { id: 'b' } ];
		const view = createView( { children } );

		// Act.
		view.showCollection();

		// Assert.
		expect( getAddedChildren() ).toEqual( children );
	} );

	it( 'lists nothing when its children are hidden', () => {
		// Arrange.
		const view = createView( { children: [ { id: 'a' } ], showChildren: false } );

		// Act.
		view.showCollection();
		view.addChild( view.collection.models[ 0 ], NavigatorElement, 0 );

		// Assert.
		expect( getAddedChildren() ).toEqual( [] );
		expect( view.hasChildren() ).toBe( false );
	} );

	it( 'lists the filtered descendants while its own children are hidden', () => {
		// Arrange.
		const child = { id: 'a' };
		const descendant = { id: 'deep' };
		const view = createView( { children: [ child ], showChildren: false, listed: [ descendant ] } );

		// Act.
		view.showCollection();
		view.addChild( child, NavigatorElement, 0 );

		// Assert.
		expect( getAddedChildren() ).toEqual( [ descendant ] );
		expect( view.hasChildren() ).toBe( true );
	} );
} );

describe( 'Navigator element lifecycle events', () => {
	const RENDER_EVENT = 'elementor/navigator/element/render';
	const DESTROY_EVENT = 'elementor/navigator/element/destroy';
	const ELEMENT_ID = 'element-id';

	let NavigatorElement;

	beforeAll( async () => {
		global.Marionette = { CompositeView: class {} };

		NavigatorElement = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/element' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	const createView = ( item ) => {
		const view = Object.create( NavigatorElement.prototype );

		view.model = { get: ( key ) => ( 'id' === key ? ELEMENT_ID : 'container' ) };
		view.ui = { item: [ item ] };
		view.isNavigatorContainer = () => false;

		return view;
	};

	it.each( [
		[ 'render', RENDER_EVENT, 'dispatchElementEvent' ],
		[ 'destroy', DESTROY_EVENT, 'onDestroy' ],
	] )( 'announces the %s of a row with its id, item and model', ( _, eventName, method ) => {
		// Arrange.
		const item = document.createElement( 'div' );
		const view = createView( item );
		const listener = jest.fn();

		window.addEventListener( eventName, listener );

		// Act.
		if ( 'onDestroy' === method ) {
			view.onDestroy();
		} else {
			view.dispatchElementEvent( eventName );
		}

		// Assert.
		expect( listener ).toHaveBeenCalledWith( expect.objectContaining( {
			detail: { id: ELEMENT_ID, item, model: view.model },
		} ) );

		window.removeEventListener( eventName, listener );
	} );
} );
