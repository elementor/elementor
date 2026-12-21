describe( `$e.run( 'editor/documents/open' )`, () => {
	let Open, request;

	beforeEach( async () => {
		request = jest.fn( () => ( { then: () => ( { always: () => {} } ) } ) );

		global.$e = {
			internal: jest.fn().mockResolvedValue( undefined ),
			modules: {
				CommandBase: class {
					requireArgument() {}
				},
			},
		};
		global.elementor = {
			loaded: false,
			documents: {
				getCurrent: () => null,
				request,
			},
		};

		Open = ( await import( 'elementor-editor/components/documents/commands/open' ) ).Open;
	} );

	afterEach( () => {
		delete global.elementor;
	} );

	it( 'requests the document with its default error handling by default', () => {
		// Act.
		new Open().apply( { id: 2 } );

		// Assert.
		expect( request ).toHaveBeenCalledWith( 2, { showRequestError: true } );
	} );

	it( 'passes showRequestError from the command args to the documents request', () => {
		// Act.
		new Open().apply( { id: 2, showRequestError: false } );

		// Assert.
		expect( request ).toHaveBeenCalledWith( 2, { showRequestError: false } );
	} );
} );
