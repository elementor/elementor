jest.mock( 'elementor-api/modules/component-base', () => class {} );
jest.mock( 'elementor-editor/components/documents/document', () => class {} );
jest.mock( 'elementor-editor/components/documents/commands/', () => ( {} ) );
jest.mock( 'elementor-editor/components/documents/commands/internal/', () => ( {} ) );
jest.mock( 'elementor-editor/components/documents/hooks', () => ( {} ) );

describe( 'Documents component request()', () => {
	let request, load;

	const alertError = () => 'alert';

	beforeEach( async () => {
		load = jest.fn().mockResolvedValue( {} );
		global.elementorCommon = { ajax: { load } };

		const Component = ( await import( 'elementor-editor/components/documents/component' ) ).default;

		// Call the method with a stand-in `this`, so the whole component doesn't need to be registered.
		request = ( ...args ) => Component.prototype.request.apply( {
			getRequestArgs: ( id ) => ( { action: 'get_document_config', unique_id: `document-${ id }`, error: alertError } ),
		}, args );
	} );

	afterEach( () => {
		delete global.elementorCommon;
	} );

	it( 'keeps the default error handling by default', () => {
		// Act.
		request( 2 );

		// Assert.
		expect( load ).toHaveBeenCalledWith( expect.objectContaining( { unique_id: 'document-2', error: alertError } ), true );
	} );

	it( 'uses the same cached request without the default alert when showRequestError is false', () => {
		// Act.
		request( 2, { showRequestError: false } );

		// Assert.
		const [ args, immediately ] = load.mock.calls[ 0 ];

		expect( args.unique_id ).toBe( 'document-2' );
		expect( args.error ).not.toBe( alertError );
		expect( args.error() ).toBeUndefined();
		expect( immediately ).toBe( true );
	} );
} );
