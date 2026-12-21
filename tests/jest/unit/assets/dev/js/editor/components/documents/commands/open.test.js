describe( `$e.run( 'editor/documents/open' )`, () => {
	let Open, request, load;

	const requestArgs = ( id ) => ( { action: 'get_document_config', unique_id: `document-${ id }`, error: () => 'alert' } );

	beforeEach( async () => {
		request = jest.fn().mockResolvedValue( { type: 'wp-page' } );
		load = jest.fn().mockResolvedValue( { type: 'wp-page' } );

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
				getRequestArgs: requestArgs,
			},
		};
		global.elementorCommon = {
			ajax: { load },
			elements: { $body: { addClass: jest.fn() } },
		};

		Open = ( await import( 'elementor-editor/components/documents/commands/open' ) ).Open;
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.elementorCommon;
	} );

	it( 'requests the document with its default error handling by default', async () => {
		// Act.
		await new Open().request( 2, true );

		// Assert.
		expect( request ).toHaveBeenCalledWith( 2 );
		expect( load ).not.toHaveBeenCalled();
	} );

	it( 'uses the same cached request without the default alert when asked not to show the error', async () => {
		// Act.
		await new Open().request( 2, false );

		// Assert.
		const [ args, immediately ] = load.mock.calls[ 0 ];

		expect( request ).not.toHaveBeenCalled();
		expect( args.unique_id ).toBe( 'document-2' );
		expect( args.error() ).toBeUndefined();
		expect( immediately ).toBe( true );
	} );

	it( 'passes showRequestError from the command args', () => {
		// Arrange.
		const open = new Open();
		open.request = jest.fn( () => ( { then: () => ( { always: () => {} } ) } ) );

		// Act.
		open.apply( { id: 2, showRequestError: false } );

		// Assert.
		expect( open.request ).toHaveBeenCalledWith( 2, false );
	} );
} );
