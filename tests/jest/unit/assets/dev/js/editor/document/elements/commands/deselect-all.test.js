describe( `$e.run( 'document/elements/deselect-all' )`, () => {
	let DeselectAll, remove;

	beforeEach( async () => {
		remove = jest.fn();

		global.$e = { modules: { CommandBase: class {} } };
		global.elementor = { selection: { remove } };

		DeselectAll = ( await import( 'elementor-editor/document/elements/commands/deselect-all' ) ).DeselectAll;
	} );

	afterEach( () => {
		delete global.$e;
		delete global.elementor;
	} );

	it( 'clears the selection and updates the panel by default', () => {
		new DeselectAll().apply();

		expect( remove ).toHaveBeenCalledWith( [], true, { shouldUpdatePanel: true } );
	} );

	it( 'clears the selection without touching the panel when asked to keep it', () => {
		new DeselectAll().apply( { shouldKeepPanel: true } );

		expect( remove ).toHaveBeenCalledWith( [], true, { shouldUpdatePanel: false } );
	} );
} );
