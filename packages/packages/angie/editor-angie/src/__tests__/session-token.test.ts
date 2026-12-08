import { httpService } from '@elementor/http-client';

import { getLoadSidebarOptions } from '../boot-angie-sdk';
import { fetchSessionToken, isSessionAuthEnabled } from '../session-token';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/editor-angie-sdk', () => ( {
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
		delete window.elementorEditorAngie;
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

	it( 'should return null when the session token route fails', async () => {
		// Arrange.
		const post = jest.fn().mockRejectedValue( new Error( 'Request failed' ) );
		mockedHttpService.mockReturnValue( { post } as never );
		jest.spyOn( console, 'error' ).mockImplementation( () => {} );

		// Act.
		const token = await fetchSessionToken();

		// Assert.
		expect( token ).toBeNull();
	} );

	it( 'should be disabled when the editor config has no session auth flag', () => {
		// Arrange.
		window.elementorEditorAngie = { isExperimentActive: true };

		// Act.
		const isEnabled = isSessionAuthEnabled();

		// Assert.
		expect( isEnabled ).toBe( false );
	} );

	it( 'should pass getSessionToken to the sidebar when session auth is enabled', () => {
		// Arrange.
		window.elementorEditorAngie = { isSessionAuthEnabled: true };

		// Act.
		const options = getLoadSidebarOptions();

		// Assert.
		expect( options.callbacks?.getSessionToken ).toBe( fetchSessionToken );
	} );

	it( 'should not pass callbacks to the sidebar when session auth is disabled', () => {
		// Arrange.
		window.elementorEditorAngie = { isSessionAuthEnabled: false };

		// Act.
		const options = getLoadSidebarOptions();

		// Assert.
		expect( options.callbacks ).toBeUndefined();
	} );
} );
