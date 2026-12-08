jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/element-empty', () => class {}, { virtual: true } );
jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/root-empty', () => class {}, { virtual: true } );

const ELEMENT_ID = 'element-1';

describe( 'Navigator element indicators and structure filter', () => {
	let NavigatorElement;
	let layout;

	beforeAll( async () => {
		global.Marionette = { CompositeView: class {} };

		NavigatorElement = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/element' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	const createClassList = ( attrs = {} ) => {
		const classes = new Set();

		return {
			classes,
			attr: ( name ) => attrs[ name ],
			hasClass: ( name ) => classes.has( name ),
			toggleClass: jest.fn( ( name, state ) => {
				if ( state ) {
					classes.add( name );
				} else {
					classes.delete( name );
				}
			} ),
		};
	};

	beforeEach( () => {
		layout = { isStructureFilterActive: jest.fn( () => false ) };

		global.elementor = {
			hooks: { applyFilters: jest.fn( ( name, value ) => value ) },
			navigator: { indicators: {}, getLayout: () => layout },
		};

		const $strip = { tipsy: jest.fn() };
		$strip.attr = jest.fn( () => $strip );
		$strip.html = jest.fn( () => $strip );

		global.jQuery = Object.assign( jest.fn( () => $strip ), {
			each: ( object, callback ) => Object.entries( object ).forEach( ( [ key, value ] ) => callback( key, value ) ),
		} );
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.jQuery;
	} );

	const createView = ( { elType = 'widget', settings = {}, isLocked = false } = {} ) => {
		const view = Object.create( NavigatorElement.prototype );

		view.model = {
			get: ( key ) => ( { id: ELEMENT_ID, elType, settings: { attributes: settings } } )[ key ],
			trigger: jest.fn(),
		};
		view.$el = createClassList();
		view.ui = {
			item: createClassList( { 'data-locked': isLocked ? 'true' : 'false' } ),
			indicators: { empty: jest.fn(), append: jest.fn() },
			inlineIndicators: [ document.createElement( 'div' ) ],
		};
		view.isNavigatorContainer = () => ! elType;
		view.toggleList = jest.fn();

		return view;
	};

	const getInlineButtons = ( view ) => [ ...view.ui.inlineIndicators[ 0 ].querySelectorAll( 'button' ) ];

	describe( 'indicators', () => {
		it( 'renders an active inline indicator next to the title, with its count', () => {
			// Arrange.
			elementor.navigator.indicators.interactions = {
				title: 'Open item interactions',
				icon: 'flash',
				inline: true,
				isActive: () => true,
				getCount: () => 3,
				getLabel: () => 'Open item interactions (3 interactions)',
			};
			const view = createView();

			// Act.
			view.renderIndicators();

			// Assert.
			const [ button ] = getInlineButtons( view );

			expect( button.dataset.indicator ).toBe( 'interactions' );
			expect( button.getAttribute( 'aria-label' ) ).toBe( 'Open item interactions (3 interactions)' );
			expect( button.textContent ).toBe( '3' );
			expect( button.querySelector( 'i' ).className ).toBe( 'eicon-flash' );
			expect( view.ui.item.classes.has( 'elementor-navigator__item--has-inline-indicators' ) ).toBe( true );
			expect( view.ui.indicators.append ).not.toHaveBeenCalled();
		} );

		it( 'shows no count for a single item', () => {
			// Arrange.
			elementor.navigator.indicators.interactions = {
				title: 'Interactions',
				icon: 'flash',
				inline: true,
				isActive: () => true,
				getCount: () => 1,
			};
			const view = createView();

			// Act.
			view.renderIndicators();

			// Assert.
			expect( getInlineButtons( view )[ 0 ].textContent ).toBe( '' );
		} );

		it( 'renders nothing for an inactive indicator', () => {
			// Arrange.
			elementor.navigator.indicators.interactions = { title: 'x', icon: 'flash', inline: true, isActive: () => false };
			const view = createView();

			// Act.
			view.renderIndicators();

			// Assert.
			expect( getInlineButtons( view ) ).toHaveLength( 0 );
			expect( view.ui.item.classes.has( 'elementor-navigator__item--has-inline-indicators' ) ).toBe( false );
		} );

		it( 'keeps settings based indicators in the indicators strip', () => {
			// Arrange.
			elementor.navigator.indicators.customPosition = {
				title: 'Custom Positioning',
				icon: 'cursor-move',
				settingKeys: [ '_position' ],
				section: '_section_position',
			};
			const view = createView( { settings: { _position: 'absolute' } } );

			// Act.
			view.renderIndicators();

			// Assert.
			expect( view.ui.indicators.append ).toHaveBeenCalledTimes( 1 );
			expect( getInlineButtons( view ) ).toHaveLength( 0 );
		} );

		it( 'handles a settings change while model based indicators are registered', () => {
			// Arrange.
			elementor.navigator.indicators.interactions = { title: 'x', icon: 'flash', inline: true, isActive: () => false };
			elementor.navigator.indicators.customPosition = { title: 'y', icon: 'cursor-move', settingKeys: [ '_position' ] };
			const view = createView();
			view.renderIndicators = jest.fn();

			// Act.
			view.onModelSettingsChange( { changed: { _position: 'absolute' } } );

			// Assert.
			expect( view.renderIndicators ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'disables inline indicators on a locked element', () => {
			// Arrange.
			elementor.navigator.indicators.interactions = { title: 'x', icon: 'flash', inline: true, isActive: () => true };
			const view = createView( { isLocked: true } );

			// Act.
			view.renderIndicators();

			// Assert.
			expect( getInlineButtons( view )[ 0 ].disabled ).toBe( true );
		} );

		it( 'runs the indicator click and selects the element', () => {
			// Arrange.
			const onClick = jest.fn();
			elementor.navigator.indicators.interactions = { title: 'x', icon: 'flash', inline: true, isActive: () => true, onClick };
			const view = createView();
			const event = { stopPropagation: jest.fn(), currentTarget: { dataset: { indicator: 'interactions' } } };

			// Act.
			view.onInlineIndicatorClick( event );

			// Assert.
			expect( event.stopPropagation ).toHaveBeenCalled();
			expect( onClick ).toHaveBeenCalledWith( view.model );
			expect( view.model.trigger ).toHaveBeenCalledWith( 'request:edit', { scrollIntoView: true } );
		} );

		it( 'refreshes only the listed elements', () => {
			// Arrange.
			const view = createView();
			view.renderIndicators = jest.fn();

			// Act.
			view.refreshIndicators( [ 'other-element' ] );
			view.refreshIndicators( [ ELEMENT_ID ] );
			view.refreshIndicators();

			// Assert.
			expect( view.renderIndicators ).toHaveBeenCalledTimes( 2 );
		} );
	} );

	describe( 'structure filter', () => {
		const filter = ( { isActive = true, matchIds = [], contextIds = [] } = {} ) => ( {
			isActive,
			matchIds: new Set( matchIds ),
			contextIds: new Set( contextIds ),
		} );

		it( 'hides an element outside the filter', () => {
			// Arrange.
			const view = createView();

			// Act.
			view.applyStructureFilter( filter() );

			// Assert.
			expect( view.$el.classes.has( 'elementor-navigator__element--structure-filter-hidden' ) ).toBe( true );
		} );

		it( 'shows a match', () => {
			// Arrange.
			const view = createView();

			// Act.
			view.applyStructureFilter( filter( { matchIds: [ ELEMENT_ID ] } ) );

			// Assert.
			expect( view.$el.classes.has( 'elementor-navigator__element--structure-filter-hidden' ) ).toBe( false );
			expect( view.ui.item.classes.has( 'elementor-navigator__item--structure-filter-context' ) ).toBe( false );
		} );

		it( 'expands an ancestor of a match, and collapses it again when the filter is cleared', () => {
			// Arrange.
			const view = createView();

			// Act.
			view.applyStructureFilter( filter( { contextIds: [ ELEMENT_ID ] } ) );
			view.applyStructureFilter( filter( { isActive: false } ) );

			// Assert.
			expect( view.toggleList ).toHaveBeenNthCalledWith( 1, true );
			expect( view.toggleList ).toHaveBeenNthCalledWith( 2, false );
			expect( view.$el.classes.size ).toBe( 0 );
		} );

		it( 'leaves an ancestor that was already expanded expanded', () => {
			// Arrange.
			const view = createView();
			view.ui.item.classes.add( 'elementor-active' );

			// Act.
			view.applyStructureFilter( filter( { contextIds: [ ELEMENT_ID ] } ) );
			view.applyStructureFilter( filter( { isActive: false } ) );

			// Assert.
			expect( view.toggleList ).toHaveBeenLastCalledWith( true );
		} );

		it( 'ignores the expand toggle while filtering', () => {
			// Arrange.
			layout.isStructureFilterActive.mockReturnValue( true );
			const view = createView();
			const event = { stopPropagation: jest.fn(), preventDefault: jest.fn() };

			// Act.
			view.onToggleListClick( event );

			// Assert.
			expect( view.toggleList ).not.toHaveBeenCalled();
			expect( event.preventDefault ).toHaveBeenCalled();
		} );

		it( 'leaves the document root alone', () => {
			// Arrange.
			const view = createView( { elType: '' } );

			// Act.
			view.applyStructureFilter( filter() );

			// Assert.
			expect( view.$el.toggleClass ).not.toHaveBeenCalled();
		} );
	} );
} );
