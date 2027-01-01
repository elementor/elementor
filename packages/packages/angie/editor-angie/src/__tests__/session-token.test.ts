import { httpService } from '@elementor/http-client';

import { getLoadSidebarOptions } from '../boot-angie-sdk';
import { fetchSessionToken } from '../session-token';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/editor-angie-sdk', () => ( {
	...jest.requireActual( '../../../../libs/editor-angie-sdk/src/session-token' ),
	EDITOR_ANGIE_APP_ID: 'elementor-editor-core',
	LAYOUT_SIDEBAR: 'sidebar',
} ) );

jest.mock( '../attach-editor-mcp-servers', () => ( {
	attachEditorMcpServers: jest.fn(),
} ) );

jest.mock( '../help-center-ability', () => ( {
	ensureHelpCenterAbility: jest.fn(),
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

describe( 'angie session token', () => {
	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should send the editor app id and return the token when the session token route responds', async () => {
		// Arrange.
		const post = jest.fn().mockResolvedValue( { data: { token: 'session-token', expiresAt: 'later' } } );
		mockedHttpService.mockReturnValue( { post } as never );

		// Act.
		const token = await fetchSessionToken();

		// Assert.
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/angie/session-token', { app_id: 'elementor-editor-core' } );
		expect( token ).toBe( 'session-token' );
	} );

	it( 'should reject when the session token route fails', async () => {
		// Arrange.
		const post = jest.fn().mockRejectedValue( new Error( 'Request failed' ) );
		mockedHttpService.mockReturnValue( { post } as never );

		// Act.
		const result = fetchSessionToken();

		// Assert.
		await expect( result ).rejects.toThrow( 'Request failed' );
	} );

	it( 'should pass getSessionToken to the sidebar', async () => {
		// Arrange.
		const post = jest.fn().mockResolvedValue( { data: { token: 'session-token', expiresAt: 'later' } } );
		mockedHttpService.mockReturnValue( { post } as never );

		// Act.
		const options = getLoadSidebarOptions();
		const token = await options.callbacks?.getSessionToken?.();

		// Assert.
		expect( token ).toBe( 'session-token' );
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/angie/session-token', { app_id: 'elementor-editor-core' } );
	} );
} );
