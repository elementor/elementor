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
		global.elementor = { hooks: { doAction } };
	} );

	afterEach( () => {
		delete global.elementor;
	} );

	const createLayout = () => {
		const layout = Object.create( NavigatorLayout.prototype );

		layout.el = document.createElement( 'div' );
		layout.el.innerHTML = `
			<div id="elementor-navigator__header">
				<button id="elementor-navigator__toggle-all"></button>
				<button id="elementor-navigator__close"></button>
			</div>
			<div id="elementor-navigator__elements"></div>
		`;

		const closeButton = layout.el.querySelector( '#elementor-navigator__close' );
		const list = layout.el.querySelector( '#elementor-navigator__elements' );

		layout.ui = {
			closeButton: [ closeButton ],
			toggleButton: { prop: jest.fn() },
		};
		layout.elements = {
			$el: [ list ],
			currentView: { recursiveChildInvoke: jest.fn(), model: { id: 'document' } },
		};
		layout.$el = { closest: () => ( { toggleClass: jest.fn() } ) };

		return layout;
	};

	it( 'creates one header slot, before the close button, only when asked', () => {
		// Arrange.
		const layout = createLayout();
		const header = layout.el.querySelector( '#elementor-navigator__header' );

		// Act.
		const first = layout.getHeaderActionsElement();
		const second = layout.getHeaderActionsElement();

		// Assert.
		expect( first ).toBe( second );
		expect( first.nextElementSibling.id ).toBe( 'elementor-navigator__close' );
		expect( header.classList.contains( 'elementor-navigator__header--has-actions' ) ).toBe( true );
	} );

	it( 'leaves the header untouched for editors without extensions', () => {
		// Arrange.
		const layout = createLayout();

		// Act.
		const header = layout.el.querySelector( '#elementor-navigator__header' );

		// Assert.
		expect( header.querySelector( '#elementor-navigator__header__actions' ) ).toBeNull();
		expect( header.classList.contains( 'elementor-navigator__header--has-actions' ) ).toBe( false );
	} );

	it( 'announces show and destroy so extensions can mount and clean up', () => {
		// Arrange.
		const layout = createLayout();
		layout.elements.show = jest.fn();

		// Act.
		layout.onShow();
		layout.onDestroy();

		// Assert.
		expect( doAction ).toHaveBeenNthCalledWith( 1, 'navigator/layout/show', layout );
		expect( doAction ).toHaveBeenNthCalledWith( 2, 'navigator/layout/destroy', layout );
	} );

	it( 'disables "expand all" and filters every row while a filter is active', () => {
		// Arrange.
		const layout = createLayout();
		const filter = { isActive: true, matchIds: new Set(), contextIds: new Set() };

		// Act.
		layout.applyStructureFilter( filter );

		// Assert.
		expect( layout.isStructureFilterActive() ).toBe( true );
		expect( layout.ui.toggleButton.prop ).toHaveBeenCalledWith( 'disabled', true );
		expect( layout.elements.currentView.recursiveChildInvoke ).toHaveBeenCalledWith( 'applyStructureFilter', filter );
	} );
} );
