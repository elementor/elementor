jest.mock( 'elementor/assets/dev/js/editor/regions/navigator/element', () => class {}, { virtual: true } );

describe( 'Navigator layout extension points', () => {
	let NavigatorLayout;
	let doAction;

	beforeAll( async () => {
		global.Marionette = { LayoutView: class {} };

		NavigatorLayout = ( await import( 'elementor/assets/dev/js/editor/regions/navigator/layout' ) ).default;
	} );

	afterAll( () => {
		delete global.Marionette;
	} );

	beforeEach( () => {
		doAction = jest.fn();
		global.elementor = { hooks: { doAction }, elementsModel: {} };
	} );

	afterEach( () => {
		delete global.elementor;
	} );

	const createLayout = () => {
		const layout = Object.create( NavigatorLayout.prototype );
		const navigatorClasses = { toggleClass: jest.fn() };

		layout.el = document.createElement( 'div' );
		layout.el.innerHTML = `
			<div id="elementor-navigator__header">
				<button id="elementor-navigator__toggle-all"></button>
				<button id="elementor-navigator__close"></button>
			</div>
			<div id="elementor-navigator__elements"></div>
		`;
		layout.ui = {
			closeButton: [ layout.el.querySelector( '#elementor-navigator__close' ) ],
			toggleButton: { prop: jest.fn() },
		};
		layout.elements = {
			$el: [ layout.el.querySelector( '#elementor-navigator__elements' ) ],
			currentView: { recursiveChildInvoke: jest.fn(), model: { id: 'document' } },
			show: jest.fn(),
		};
		layout.$el = { closest: () => navigatorClasses };

		return { layout, navigatorClasses };
	};

	it( 'announces when it is destroyed', () => {
		// Arrange.
		const { layout } = createLayout();

		// Act.
		layout.onDestroy();

		// Assert.
		expect( doAction ).toHaveBeenCalledWith( 'navigator/layout/destroy', layout );
	} );

	it( 'creates the header slot once, before the close button', () => {
		// Arrange.
		const { layout } = createLayout();

		// Act.
		const slot = layout.getHeaderActionsElement();

		// Assert.
		expect( layout.getHeaderActionsElement() ).toBe( slot );
		expect( slot.nextElementSibling.id ).toBe( 'elementor-navigator__close' );
	} );

	it( 'creates the footer slot once, at the end of the list', () => {
		// Arrange.
		const { layout } = createLayout();

		// Act.
		const slot = layout.getElementsFooterElement();

		// Assert.
		expect( layout.getElementsFooterElement() ).toBe( slot );
		expect( slot.parentElement.id ).toBe( 'elementor-navigator__elements' );
	} );

	it( 'returns the root model', () => {
		// Arrange.
		const { layout } = createLayout();

		// Act & Assert.
		expect( layout.getRootModel() ).toEqual( { id: 'document' } );
	} );

	it( 'refreshes the indicators of the given elements', () => {
		// Arrange.
		const { layout } = createLayout();

		// Act.
		layout.refreshIndicators( [ 'a' ] );

		// Assert.
		expect( layout.elements.currentView.recursiveChildInvoke ).toHaveBeenCalledWith( 'refreshIndicators', [ 'a' ] );
	} );

	it( 'applies the structure filter to every element and disables expand all', () => {
		// Arrange.
		const { layout, navigatorClasses } = createLayout();
		const filter = { isActive: true, matchIds: new Set(), contextIds: new Set() };

		// Act.
		layout.applyStructureFilter( filter );

		// Assert.
		expect( layout.isStructureFilterActive() ).toBe( true );
		expect( layout.ui.toggleButton.prop ).toHaveBeenCalledWith( 'disabled', true );
		expect( navigatorClasses.toggleClass ).toHaveBeenCalledWith( 'elementor-navigator--structure-filter-active', true );
		expect( layout.elements.currentView.recursiveChildInvoke ).toHaveBeenCalledWith( 'applyStructureFilter', filter );
	} );
} );
