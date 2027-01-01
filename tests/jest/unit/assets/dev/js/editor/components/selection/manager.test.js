describe( 'elementor.selection', () => {
	let Manager, run, internal, container;

	beforeEach( async () => {
		run = jest.fn();
		internal = jest.fn();
		container = { id: 'abc', type: 'widget', model: {}, view: { select: jest.fn(), deselect: jest.fn() } };

		global.elementorModules = { editor: { utils: { Module: class {} } } };
		global.$e = { run, internal };
		global.elementor = {
			toggleSortableState: jest.fn(),
			navigator: { isOpen: () => false },
		};

		Manager = ( await import( 'elementor-editor/components/selection/manager' ) ).default;
	} );

	afterEach( () => {
		delete global.elementorModules;
		delete global.$e;
		delete global.elementor;
	} );

	const createManager = () => {
		const manager = new Manager();

		manager.isAllowed = () => true;
		manager.updateNavigator = jest.fn();

		return manager;
	};

	it( 'opens the default panel page when the selection is cleared', () => {
		// Arrange.
		const manager = createManager();
		manager.add( container );
		run.mockClear();

		// Act.
		manager.remove( [], true );

		// Assert.
		expect( manager.getElements() ).toEqual( [] );
		expect( container.view.deselect ).toHaveBeenCalled();
		expect( internal ).toHaveBeenCalledWith( 'panel/open-default', expect.any( Object ) );
	} );

	it( 'keeps the current panel page when asked to while clearing the selection', () => {
		// Arrange.
		const manager = createManager();
		manager.add( container );
		run.mockClear();
		internal.mockClear();

		// Act.
		manager.remove( [], true, { shouldUpdatePanel: false } );

		// Assert.
		expect( manager.getElements() ).toEqual( [] );
		expect( container.view.deselect ).toHaveBeenCalled();
		expect( manager.updateNavigator ).toHaveBeenCalled();
		expect( internal ).not.toHaveBeenCalledWith( 'panel/open-default', expect.any( Object ) );
		expect( run ).not.toHaveBeenCalledWith( 'panel/editor/open', expect.any( Object ) );
	} );

	it( 'still opens the element settings when adding to the selection', () => {
		// Arrange.
		const manager = createManager();

		// Act.
		manager.add( container );

		// Assert.
		expect( run ).toHaveBeenCalledWith( 'panel/editor/open', expect.objectContaining( { model: container.model } ) );
	} );
} );
