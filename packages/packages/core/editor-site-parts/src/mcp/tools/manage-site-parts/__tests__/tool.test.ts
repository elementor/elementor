import { AxiosError, httpService } from '@elementor/http-client';

import { initManageSitePartsTool } from '../tool';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
	AxiosError: class MockAxiosError extends Error {
		response?: unknown;
	},
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

type ToolConfig = {
	name: string;
	handler: ( input: Record< string, unknown > ) => Promise< Record< string, unknown > >;
};

const captureTool = (): ToolConfig => {
	const addTool = jest.fn();
	initManageSitePartsTool( { addTool } as never );
	return addTool.mock.calls[ 0 ][ 0 ] as ToolConfig;
};

const sampleOperations = [ { action: 'create', type: 'header' } ];

describe( 'manage-site-parts tool', () => {
	it( 'should post to the mcp proxy and return the ability data', async () => {
		// Arrange.
		const post = jest.fn().mockResolvedValue( { data: { data: { status: 'ok' } } } );
		mockedHttpService.mockReturnValue( { post } as never );
		const tool = captureTool();

		// Act.
		const result = await tool.handler( { operations: sampleOperations } );

		// Assert.
		expect( tool.name ).toBe( 'manage-site-parts' );
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'manage-site-parts',
			input: { operations: sampleOperations },
		} );
		expect( result ).toEqual( { status: 'ok' } );
	} );

	it( 'should return pro_features_discovery when the proxy reports pro_license_required', async () => {
		// Arrange.
		const message =
			'Site parts need Elementor Pro... [Upgrade to Pro](https://go.elementor.com/go-pro-mcp-upgrade-site-parts/).';
		const error = new AxiosError( 'Forbidden' );
		error.response = {
			data: { code: 'pro_license_required', message },
		} as never;
		mockedHttpService.mockReturnValue( { post: jest.fn().mockRejectedValue( error ) } as never );

		// Act.
		const result = await captureTool().handler( { operations: sampleOperations } );

		// Assert.
		expect( result ).toEqual( { pro_features_discovery: [ { message } ] } );
	} );

	it( 'should surface a clear permission error', async () => {
		// Arrange.
		const error = new AxiosError( 'Forbidden' );
		error.response = {
			data: { code: 'rest_forbidden', message: 'Sorry, you are not allowed to do that.' },
		} as never;
		mockedHttpService.mockReturnValue( { post: jest.fn().mockRejectedValue( error ) } as never );

		// Act & Assert.
		await expect( captureTool().handler( { operations: sampleOperations } ) ).rejects.toThrow(
			'rest_forbidden: Sorry, you are not allowed to do that.'
		);
	} );
} );
