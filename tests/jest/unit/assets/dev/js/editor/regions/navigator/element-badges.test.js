jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/element-empty', () => class {}, { virtual: true } );
jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/root-empty', () => class {}, { virtual: true } );

const BADGES_FILTER = 'navigator/element/badges';
const ELEMENT_ID = 'element-1';

describe( 'Navigator element badges and structure filter', () => {
	let NavigatorElement;
	let applyFilters;
	let layout;

	beforeAll( async () => {
		global.Marionette = { CompositeView: class {} };

		NavigatorElement = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/element' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	beforeEach( () => {
		applyFilters = jest.fn( ( name, value ) => value );
		layout = { isStructureFilterActive: jest.fn( () => false ) };

		global.elementor = {
			hooks: { applyFilters },
			navigator: { indicators: {}, getLayout: () => layout },
		};
		global.jQuery = { each: jest.fn() };
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.jQuery;
	} );

	const createClassList = () => {
		const classes = new Set();

		return {
			classes,
			toggleClass: jest.fn( ( name, state ) => {
				if ( state ) {
					classes.add( name );
				} else {
					classes.delete( name );
				}
			} ),
		};
	};

	const createView = ( { elType = 'widget', hasChildren = false } = {} ) => {
		const view = Object.create( NavigatorElement.prototype );

		view.model = {
			get: ( key ) => ( { id: ELEMENT_ID, elType } )[ key ],
			trigger: jest.fn(),
		};
		view.$el = createClassList();
		view.ui = { item: createClassList() };
		view.isNavigatorContainer = () => ! elType;
		view.hasChildren = () => hasChildren;
		view.toggleList = jest.fn();

		return view;
	};

	it( 'asks extensions for the row badges', () => {
		// Arrange.
		const badge = { id: 'interactions' };
		applyFilters.mockImplementation( ( name, value ) => ( BADGES_FILTER === name ? [ ...value, badge ] : value ) );
		const view = createView();

		// Act.
		const badges = view.getBadges();

		// Assert.
		expect( badges ).toEqual( [ badge ] );
		expect( applyFilters ).toHaveBeenCalledWith( BADGES_FILTER, [], view.model );
	} );

	it( 'gives the document root no badges', () => {
		// Arrange.
		const view = createView( { elType: '' } );

		// Act.
		const badges = view.getBadges();

		// Assert.
		expect( badges ).toEqual( [] );
		expect( applyFilters ).not.toHaveBeenCalled();
	} );

	it( 'runs the clicked badge and opens the element, like clicking the row', () => {
		// Arrange.
		const view = createView();
		const onClick = jest.fn();
		const event = {
			stopPropagation: jest.fn(),
			currentTarget: { getAttribute: () => 'custom-css' },
		};
		view.badges = [ { id: 'interactions', onClick: jest.fn() }, { id: 'custom-css', onClick } ];

		// Act.
		view.onBadgeClick( event );

		// Assert.
		expect( event.stopPropagation ).toHaveBeenCalled();
		expect( onClick ).toHaveBeenCalledWith( view.model );
		expect( view.model.trigger ).toHaveBeenCalledWith( 'request:edit', { scrollIntoView: true } );
	} );

	it( 'hides rows that neither match nor contain a match', () => {
		// Arrange.
		const view = createView();

		// Act.
		view.applyStructureFilter( { isActive: true, matchIds: new Set( [ 'other' ] ), contextIds: new Set() } );

		// Assert.
		expect( view.$el.classes.has( 'elementor-navigator__element--structure-filter-hidden' ) ).toBe( true );
	} );

	it( 'keeps ancestors of a match visible, muted and expanded', () => {
		// Arrange.
		const view = createView( { hasChildren: true } );

		// Act.
		view.applyStructureFilter( { isActive: true, matchIds: new Set(), contextIds: new Set( [ ELEMENT_ID ] ) } );

		// Assert.
		expect( view.$el.classes.has( 'elementor-navigator__element--structure-filter-hidden' ) ).toBe( false );
		expect( view.ui.item.classes.has( 'elementor-navigator__item--structure-filter-context' ) ).toBe( true );
		expect( view.toggleList ).toHaveBeenCalledWith( true );
	} );

	it( 'shows every row when no filter is active', () => {
		// Arrange.
		const view = createView();
		view.applyStructureFilter( { isActive: true, matchIds: new Set(), contextIds: new Set() } );

		// Act.
		view.applyStructureFilter( { isActive: false, matchIds: new Set(), contextIds: new Set() } );

		// Assert.
		expect( view.$el.classes.size ).toBe( 0 );
	} );

	it( 'does not collapse rows while a filter is active', () => {
		// Arrange.
		const view = createView( { hasChildren: true } );
		const event = { stopPropagation: jest.fn(), preventDefault: jest.fn() };
		layout.isStructureFilterActive.mockReturnValue( true );

		// Act.
		view.onToggleListClick( event );

		// Assert.
		expect( event.preventDefault ).toHaveBeenCalled();
		expect( view.toggleList ).not.toHaveBeenCalled();
	} );

	it( 'skips indicators that a badge replaces', () => {
		// Arrange.
		const view = createView();
		const $indicator = { attr: () => $indicator, html: () => $indicator, tipsy: jest.fn() };
		view.badges = [ { id: 'custom-css', replacesIndicator: 'customCSS' } ];
		view.model.get = ( key ) => ( 'settings' === key ? { attributes: { custom_css: 'a', motion_fx: 'b' } } : undefined );
		view.ui.indicators = { empty: jest.fn(), append: jest.fn() };
		global.elementor.navigator.indicators = {
			customCSS: { settingKeys: [ 'custom_css' ], icon: 'code' },
			motionFX: { settingKeys: [ 'motion_fx' ], icon: 'flash' },
		};
		global.jQuery = Object.assign( jest.fn( () => $indicator ), {
			each: ( collection, callback ) => Object.entries( collection ).forEach( ( entry ) => callback( ...entry ) ),
		} );

		// Act.
		view.renderIndicators();

		// Assert.
		expect( view.ui.indicators.append ).toHaveBeenCalledTimes( 1 );
		expect( global.jQuery ).toHaveBeenCalledTimes( 1 );
	} );
} );
