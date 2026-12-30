describe( `$e.run( 'editor/documents/close' )`, () => {
	let Close, run, internal, document;

	beforeEach( async () => {
		run = jest.fn().mockResolvedValue( undefined );
		internal = jest.fn().mockResolvedValue( undefined );
		document = { id: 1, editor: { status: 'open', isChanged: false }, isDraft: () => false };

		global.jQuery = { Deferred: () => ( { resolve: () => Promise.resolve(), promise: () => Promise.resolve() } ) };
		global.$e = {
			run,
			internal,
			modules: {
				CommandBase: class {
					requireArgument() {}
				},
			},
		};
		global.elementor = {
			documents: { get: () => document },
			selection: { getElements: () => [] },
		};

		Close = ( await import( 'elementor-editor/components/documents/commands/close' ) ).Close;
	} );

	afterEach( () => {
		delete global.jQuery;
		delete global.$e;
		delete global.elementor;
	} );

	const deselectCalls = () => run.mock.calls.filter( ( [ command ] ) => 'document/elements/deselect-all' === command );

	it( 'deselects and returns to the default panel by default', async () => {
		// Act.
		await new Close().apply( { id: 1 } );

		// Assert.
		expect( deselectCalls() ).toEqual( [ [ 'document/elements/deselect-all', { shouldKeepPanel: false } ] ] );
		expect( internal ).toHaveBeenCalledWith( 'editor/documents/unload', { document } );
	} );

	it( 'keeps the panel while clearing a selection when asked to keep the panel', async () => {
		// Arrange: an element is selected while switching pages from Site content.
		global.elementor.selection.getElements = () => [ { id: 'abc' } ];

		// Act.
		await new Close().apply( { id: 1, shouldKeepPanel: true } );

		// Assert.
		expect( deselectCalls() ).toEqual( [ [ 'document/elements/deselect-all', { shouldKeepPanel: true } ] ] );
	} );

	it( 'does nothing for a closed document', async () => {
		// Arrange.
		document.editor.status = 'closed';

		// Act.
		await new Close().apply( { id: 1, shouldKeepPanel: true } );

		// Assert.
		expect( deselectCalls() ).toHaveLength( 0 );
		expect( internal ).not.toHaveBeenCalled();
	} );
} );
