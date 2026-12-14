import { codeEffectsApiClient } from '../code-effects-api';

const getMock = jest.fn();
const postMock = jest.fn();

jest.mock( '@elementor/http-client', () => ( {
	httpService: () => ( {
		get: getMock,
		post: postMock,
		put: jest.fn(),
		delete: jest.fn(),
	} ),
} ) );

describe( 'codeEffectsApiClient', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'fetches all code effects for a document', async () => {
		getMock.mockResolvedValue( { data: [] } );

		await codeEffectsApiClient.all( 42 );

		expect( getMock ).toHaveBeenCalledWith( 'elementor/v1/code-effects', { params: { document_id: 42 } } );
	} );

	it( 'creates a code effect', async () => {
		postMock.mockResolvedValue( { data: { id: 'ce-1' } } );

		await codeEffectsApiClient.create( { name: 'Effect', code: '() => {}' }, 7 );

		expect( postMock ).toHaveBeenCalledWith(
			'elementor/v1/code-effects',
			{ name: 'Effect', code: '() => {}' },
			{ params: { document_id: 7 } }
		);
	} );
} );
