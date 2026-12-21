describe( `$e.run( 'editor/documents/open' )`, () => {
	let Open, request, load;

	const alertError = () => 'alert';

	beforeEach( async () => {
		const pendingRequest = () => ( { then: () => ( { always: () => {} } ) } );

		request = jest.fn( pendingRequest );
		load = jest.fn( pendingRequest );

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
				getRequestArgs: ( id ) => ( { unique_id: `document-${ id }`, error: alertError } ),
				request,
			},
		};
		global.elementorCommon = { ajax: { load } };

		Open = ( await import( 'elementor-editor/components/documents/commands/open' ) ).Open;
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.elementorCommon;
	} );

	it( 'requests the document with its default error handling by default', () => {
		// Act.
		new Open().apply( { id: 2 } );

		// Assert.
		expect( request ).toHaveBeenCalledWith( 2 );
		expect( load ).not.toHaveBeenCalled();
	} );

	it( 'uses the same cached request without the default alert when showRequestError is false', () => {
		// Act.
		new Open().apply( { id: 2, showRequestError: false } );

		// Assert.
		const [ args, immediately ] = load.mock.calls[ 0 ];

		expect( request ).not.toHaveBeenCalled();
		expect( args.unique_id ).toBe( 'document-2' );
		expect( args.error() ).toBeUndefined();
		expect( immediately ).toBe( true );
	} );
} );
