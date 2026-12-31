import { getAngieSdk } from '@elementor/editor-angie-sdk';

import {
	bootAngieSdk,
	getLoadSidebarOptions,
	registerAngieCloseHandler,
	resetAngieSdkForTests,
} from '../boot-angie-sdk';
import { resetHelpCenterAbilityForTests } from '../help-center-ability';
import { init } from '../init';
import { getEditorInitialPrompts } from '../initial-prompts';
import {
	clearPendingConsentRequest,
	consumePendingConsentRequest,
	openAngie,
	type OpenAngieRequest,
	registerAngiePanelOpener,
	resetAngiePanelOpenerForTests,
	resetPendingConsentRequestForTests,
} from '../open-angie';

const mockLoadSidebarV2 = jest.fn();
const mockTriggerAngie = jest.fn();
const mockWaitForReady = jest.fn();
const mockRegisterLocalServer = jest.fn();
const mockRegisterProfileMenuAbility = jest.fn().mockResolvedValue( undefined );
const mockToggleAngieSidebar = jest.fn();
const mockGetAngieIframe = jest.fn();
const mockSdkState = {
	pluginInstalled: false,
};
const mockWpSearchMcpServer = jest.fn();

jest.mock( '@elementor-external/wp-search-mcp', () => ( {
	WpSearchMcpServer: class {
		server = { name: 'elementor-help-center' };

		constructor( config: unknown ) {
			mockWpSearchMcpServer( config );
		}
	},
} ) );

jest.mock( '@elementor/editor-angie-sdk', () => ( {
	EDITOR_ANGIE_APP_ID: 'elementor-editor-core',
	SHARED_ANGIE_INSTANCE_ID: 'elementor-ai-sidebar',
	getAngieSdk: jest.fn().mockImplementation( () => ( {
		loadSidebarV2: ( ...args: unknown[] ) => mockLoadSidebarV2( ...args ),
		triggerAngie: ( ...args: unknown[] ) => mockTriggerAngie( ...args ),
		waitForReady: () => mockWaitForReady(),
		registerLocalServer: ( ...args: unknown[] ) => mockRegisterLocalServer( ...args ),
	} ) ),
	LAYOUT_SIDEBAR: 'sidebar',
	toggleAngieSidebar: ( ...args: unknown[] ) => mockToggleAngieSidebar( ...args ),
	isAngiePluginAvailable: () => mockSdkState.pluginInstalled,
	getAngieIframe: () => mockGetAngieIframe(),
	registerProfileMenuAbility: ( ...args: unknown[] ) => mockRegisterProfileMenuAbility( ...args ),
} ) );

const mockAttachAngieSdk = jest.fn();

jest.mock( '../mcp/console-mcp', () => ( {
	initConsoleMcp: jest.fn(),
} ) );

jest.mock( '../mcp/ai-text-mcp', () => ( {
	initAiTextMcp: jest.fn(),
} ) );

jest.mock( '../attach-editor-mcp-servers', () => ( {
	attachEditorMcpServers: ( ...args: unknown[] ) => mockAttachAngieSdk( ...args ),
} ) );

const AngieMcpSdkMock = getAngieSdk as jest.Mock;

const mountIframe = () => {
	const container = document.createElement( 'div' );
	container.id = 'elementor-editor-angie';
	const iframe = document.createElement( 'iframe' );
	container.append( iframe );
	document.body.append( container );

	return iframe;
};

describe( 'editor angie host', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		resetAngieSdkForTests();
		resetAngiePanelOpenerForTests();
		resetPendingConsentRequestForTests();
		resetHelpCenterAbilityForTests();
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: true };
		window.location.hash = '';
		mockSdkState.pluginInstalled = false;
		mockGetAngieIframe.mockReturnValue( null );
		Reflect.deleteProperty( window, 'toggleAngieSidebar' );
		document.body.innerHTML = '';
		mockLoadSidebarV2.mockResolvedValue( undefined );
		mockTriggerAngie.mockResolvedValue( { success: true, requestId: '1' } );
		mockRegisterLocalServer.mockResolvedValue( undefined );
		mockWaitForReady.mockResolvedValue( undefined );
		mockAttachAngieSdk.mockResolvedValue( undefined );
	} );

	it( 'attaches the editor MCP servers to the SDK it booted', async () => {
		// Arrange
		mountIframe();

		// Act
		const instance = await bootAngieSdk();

		// Assert
		expect( mockAttachAngieSdk ).toHaveBeenCalledTimes( 1 );
		expect( mockAttachAngieSdk ).toHaveBeenCalledWith( instance );
	} );

	it( 'resolves the boot only after the editor MCP servers are attached', async () => {
		// Arrange
		mountIframe();
		let resolveAttach!: () => void;
		mockAttachAngieSdk.mockReturnValueOnce(
			new Promise< void >( ( resolve ) => {
				resolveAttach = resolve;
			} )
		);
		const onBooted = jest.fn();

		// Act
		const boot = bootAngieSdk().then( onBooted );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		// Assert
		expect( mockAttachAngieSdk ).toHaveBeenCalledTimes( 1 );
		expect( onBooted ).not.toHaveBeenCalled();

		resolveAttach();
		await boot;

		expect( onBooted ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'still boots when attaching the editor MCP servers fails', async () => {
		// Arrange
		mountIframe();
		const consoleErrorSpy = jest.spyOn( console, 'error' ).mockImplementation( () => undefined );
		mockAttachAngieSdk.mockRejectedValueOnce( new Error( 'attach failed' ) );

		// Act
		const instance = await bootAngieSdk();
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		// Assert
		expect( instance ).toBeDefined();
		expect( consoleErrorSpy ).toHaveBeenCalledWith(
			'Angie editor MCP servers registration failed:',
			expect.any( Error )
		);
		consoleErrorSpy.mockRestore();
	} );

	it( 'boots one SDK and opens the iframe it created', async () => {
		const iframe = mountIframe();
		mockGetAngieIframe.mockReturnValue( iframe );

		await bootAngieSdk();
		await bootAngieSdk();

		expect( AngieMcpSdkMock ).toHaveBeenCalledTimes( 1 );
		expect( mockLoadSidebarV2 ).toHaveBeenCalledWith( {
			host: {
				appId: 'elementor-editor-core',
				instanceId: 'elementor-ai-sidebar',
			},
			container: {
				id: 'elementor-editor-angie',
				layout: 'sidebar',
				skipDefaultCss: true,
				persistOpenState: false,
				chatToggleButton: {
					enabled: false,
					selector: '',
				},
			},
			widgetConfig: {
				brandName: 'AI',
				localServers: {
					skipLoading: true,
				},
				promptLibrary: {
					enabled: false,
				},
				modeSwitcher: {
					default: 'agent',
					enabled: false,
				},
				userProfileMenu: {
					enabled: true,
				},
				feedback: {
					enabled: false,
				},
				closeButton: 'close',
				suggestions: {
					items: getEditorInitialPrompts(),
				},
			},
			callbacks: {
				getSessionToken: expect.any( Function ),
				onClose: expect.any( Function ),
			},
		} );
		expect( mockToggleAngieSidebar ).toHaveBeenCalledWith( iframe, true );
		expect( mockWpSearchMcpServer ).toHaveBeenCalledWith( {
			url: 'https://elementor.com/help',
			server: {
				name: 'elementor-help-center',
				title: 'Elementor Help Center',
				version: '1.2.0',
				tools: {
					response: {
						enabled: false,
					},
				},
			},
			postTypes: {
				post: 'posts',
				page: 'pages',
				videos: 'videos',
			},
		} );
		expect( mockRegisterLocalServer ).toHaveBeenCalledTimes( 1 );
		expect( mockRegisterProfileMenuAbility ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'keeps the SDK booted when the profile menu ability fails to register', async () => {
		const consoleErrorSpy = jest.spyOn( console, 'error' ).mockImplementation( () => undefined );
		mockRegisterProfileMenuAbility.mockRejectedValueOnce( new Error( 'fail' ) );
		mountIframe();
		mockGetAngieIframe.mockReturnValue( document.querySelector( 'iframe' ) );

		const first = await bootAngieSdk();
		const second = await bootAngieSdk();

		expect( second ).toBe( first );
		expect( AngieMcpSdkMock ).toHaveBeenCalledTimes( 1 );
		expect( consoleErrorSpy ).toHaveBeenCalledWith(
			'Angie profile menu registration failed:',
			expect.any( Error )
		);

		consoleErrorSpy.mockRestore();
	} );

	it( 'keeps the SDK booted when the help-center ability fails to register', async () => {
		const consoleErrorSpy = jest.spyOn( console, 'error' ).mockImplementation( () => undefined );
		mockRegisterLocalServer.mockRejectedValueOnce( new Error( 'fail' ) );
		mountIframe();
		mockGetAngieIframe.mockReturnValue( document.querySelector( 'iframe' ) );

		const first = await bootAngieSdk();
		const second = await bootAngieSdk();

		expect( second ).toBe( first );
		expect( AngieMcpSdkMock ).toHaveBeenCalledTimes( 1 );
		expect( consoleErrorSpy ).toHaveBeenCalledWith(
			'Angie help-center ability registration failed:',
			expect.any( Error )
		);

		consoleErrorSpy.mockRestore();
	} );

	it( 'does not register the help-center ability when the Angie plugin is active', async () => {
		window.elementorEditorAngie = { isAngiePluginActive: true };
		mountIframe();
		mockGetAngieIframe.mockReturnValue( document.querySelector( 'iframe' ) );

		await bootAngieSdk();

		expect( mockWpSearchMcpServer ).not.toHaveBeenCalled();
		expect( mockRegisterLocalServer ).not.toHaveBeenCalled();
	} );

	it( 'fails boot when the Angie container is missing', async () => {
		await expect( bootAngieSdk() ).rejects.toThrow(
			/Angie container #elementor-editor-angie not found after 10 attempts/
		);

		expect( AngieMcpSdkMock ).not.toHaveBeenCalled();
	} );

	it( 'retries after a failed boot', async () => {
		mountIframe();
		mockGetAngieIframe.mockReturnValue( document.querySelector( 'iframe' ) );
		mockLoadSidebarV2.mockRejectedValueOnce( new Error( 'fail' ) );

		await expect( bootAngieSdk() ).rejects.toThrow( 'fail' );

		await bootAngieSdk();

		expect( AngieMcpSdkMock ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'opens the Core SDK in the docked panel when the plugin is inactive', async () => {
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		mountIframe();
		mockGetAngieIframe.mockReturnValueOnce( null );

		await openAngie( {
			prompt: 'Write a heading',
			sdk: {
				options: { newChat: true },
			},
		} );

		expect( openPanel ).toHaveBeenCalledTimes( 1 );
		expect( mockTriggerAngie ).toHaveBeenCalledWith( {
			prompt: 'Write a heading',
			context: { source: 'elementor-editor-core' },
			contextAttachment: undefined,
			options: { newChat: true },
		} );
	} );

	it( 'sends the hidden agent context as an attachment to this message only, not as lasting context', async () => {
		// Arrange
		registerAngiePanelOpener( jest.fn() );
		mountIframe();
		mockGetAngieIframe.mockReturnValueOnce( null );
		const contextAttachment = { label: 'Editor: atomic-text', content: 'elementId: abc123' };

		// Act
		await openAngie( {
			prompt: 'Edit the text in this Heading.',
			sdk: { contextAttachment },
		} );

		// Assert
		expect( mockTriggerAngie ).toHaveBeenCalledWith( {
			prompt: 'Edit the text in this Heading.',
			context: { source: 'elementor-editor-core' },
			contextAttachment,
			options: undefined,
		} );
	} );

	it( 'sends only the editor source as context, even when an untyped caller passes its own', async () => {
		// Arrange
		registerAngiePanelOpener( jest.fn() );
		mountIframe();
		mockGetAngieIframe.mockReturnValueOnce( null );
		const sdkWithContext = { context: { source: 'some-caller', elementId: 'abc123' } } as OpenAngieRequest[ 'sdk' ];

		// Act
		await openAngie( {
			prompt: 'Edit the text in this Heading.',
			sdk: sdkWithContext,
		} );

		// Assert
		expect( mockTriggerAngie ).toHaveBeenCalledWith( {
			prompt: 'Edit the text in this Heading.',
			context: { source: 'elementor-editor-core' },
			contextAttachment: undefined,
			options: undefined,
		} );
	} );

	it( 'does not open Angie when the experiment keeps Angie hidden', async () => {
		// Arrange
		window.elementorEditorAngie = { isExperimentActive: false };
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );

		// Act
		await openAngie( { prompt: 'Write a heading' } );

		// Assert
		expect( openPanel ).not.toHaveBeenCalled();
		expect( mockLoadSidebarV2 ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
	} );

	it( 'opens the panel for connect and keeps the request when the account is not connected', async () => {
		// Arrange
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: true, isConnected: false };
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const request = { prompt: 'Write a heading' };

		// Act
		await openAngie( request );

		// Assert
		expect( openPanel ).toHaveBeenCalledTimes( 1 );
		expect( mockLoadSidebarV2 ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
		expect( consumePendingConsentRequest() ).toEqual( request );
		expect( consumePendingConsentRequest() ).toBeNull();
	} );

	it( 'opens the panel for consent and keeps the request when consent is missing', async () => {
		// Arrange
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: false };
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const request = { prompt: 'Write a heading' };

		// Act
		await openAngie( request );

		// Assert
		expect( openPanel ).toHaveBeenCalledTimes( 1 );
		expect( mockLoadSidebarV2 ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
		expect( consumePendingConsentRequest() ).toEqual( request );
		expect( consumePendingConsentRequest() ).toBeNull();
	} );

	it( 'drops a stale pending prompt when the panel closes on a setup step, so the next prompt is sent instead', async () => {
		// Arrange — consent missing, panel opens on the consent step.
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: false };
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const requestA = { prompt: 'Prompt A' };
		const requestB = { prompt: 'Prompt B' };

		// Act 1 — open with prompt A: pending is stored, panel opens on the consent step.
		await openAngie( requestA );
		expect( openPanel ).toHaveBeenCalledTimes( 1 );

		// Act 2 — the panel closes on the consent step without finishing, which clears the stale pending request.
		clearPendingConsentRequest();

		// Act 3 — trigger Angie again with prompt B: B is stored, A is dropped.
		await openAngie( requestB );
		expect( openPanel ).toHaveBeenCalledTimes( 2 );

		// Assert — the next consume returns B, not the stale A.
		expect( consumePendingConsentRequest() ).toEqual( requestB );
		expect( consumePendingConsentRequest() ).toBeNull();
	} );

	it( 'drops a stale pending prompt when the panel closes on the connect step, so the next prompt is sent instead', async () => {
		// Arrange — consent granted but account not connected, panel opens on the connect step.
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: true, isConnected: false };
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const requestA = { prompt: 'Prompt A' };
		const requestB = { prompt: 'Prompt B' };

		// Act 1 — open with prompt A: pending is stored, panel opens on the connect step.
		await openAngie( requestA );
		expect( openPanel ).toHaveBeenCalledTimes( 1 );

		// Act 2 — the panel closes on the connect step without finishing, which clears the stale pending request.
		clearPendingConsentRequest();

		// Act 3 — trigger Angie again with prompt B: B is stored, A is dropped.
		await openAngie( requestB );
		expect( openPanel ).toHaveBeenCalledTimes( 2 );

		// Assert — the next consume returns B, not the stale A.
		expect( consumePendingConsentRequest() ).toEqual( requestB );
		expect( consumePendingConsentRequest() ).toBeNull();
	} );

	it( 'waits for the SDK to be ready before triggering the prompt', async () => {
		let resolveReady: () => void = () => {};
		mockWaitForReady.mockReturnValueOnce(
			new Promise< void >( ( resolve ) => {
				resolveReady = resolve;
			} )
		);

		mountIframe();

		const pending = openAngie( { prompt: 'Write a heading' } );

		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		expect( mockWaitForReady ).toHaveBeenCalledTimes( 1 );
		expect( mockTriggerAngie ).not.toHaveBeenCalled();

		resolveReady();
		await pending;

		expect( mockTriggerAngie ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'falls back to the Core SDK when the plugin is active but the sidebar is not openable yet', async () => {
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: true, isAngiePluginActive: true };
		mockGetAngieIframe.mockReturnValue( null );
		mountIframe();

		await openAngie( { prompt: 'Write a heading' } );

		expect( openPanel ).toHaveBeenCalledTimes( 1 );
		expect( mockTriggerAngie ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'attaches the editor MCP servers before the first prompt when the plugin is active but its sidebar is not', async () => {
		// Arrange
		registerAngiePanelOpener( jest.fn() );
		window.elementorEditorAngie = { isExperimentActive: true, hasConsent: true, isAngiePluginActive: true };
		mockGetAngieIframe.mockReturnValue( null );
		mountIframe();
		const calls: string[] = [];
		mockAttachAngieSdk.mockImplementationOnce( async () => {
			calls.push( 'attach' );
		} );
		mockTriggerAngie.mockImplementationOnce( async () => {
			calls.push( 'trigger' );
			return { success: true, requestId: '1' };
		} );

		// Act
		await openAngie( { prompt: 'Write a heading' } );

		// Assert
		expect( calls ).toEqual( [ 'attach', 'trigger' ] );
	} );

	it( 'does not open the installed Angie plugin sidebar when AI is blocked by site or disabled by user', async () => {
		// Arrange
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const pluginIframe = document.createElement( 'iframe' );
		mockGetAngieIframe.mockReturnValue( pluginIframe );
		window.elementorEditorAngie = {
			isExperimentActive: true,
			isAngiePluginActive: true,
			isBlockedBySite: true,
		};

		// Act
		await openAngie( { prompt: 'Write a heading' } );

		// Assert
		expect( mockToggleAngieSidebar ).not.toHaveBeenCalled();
		expect( openPanel ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
	} );

	it( 'opens the Angie plugin and leaves the Core SDK closed when the plugin is active', async () => {
		const openPanel = jest.fn();
		registerAngiePanelOpener( openPanel );
		const pluginIframe = document.createElement( 'iframe' );
		mockGetAngieIframe.mockReturnValue( pluginIframe );
		window.elementorEditorAngie = { isAngiePluginActive: true };

		await openAngie( {
			prompt: 'Help me with ',
			sdk: {
				contextAttachment: { label: 'Editor: test', content: 'should-not-be-sent' },
			},
		} );

		expect( mockGetAngieIframe ).toHaveBeenCalledTimes( 1 );
		expect( mockToggleAngieSidebar ).toHaveBeenCalledWith( pluginIframe, true );
		expect( window.location.hash ).toBe( '#angie-prompt=Help%20me%20with%20' );
		expect( openPanel ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
		expect( AngieMcpSdkMock ).not.toHaveBeenCalled();
	} );

	it( 'sends the full plugin text when the plugin is active, since it cannot receive hidden context', async () => {
		// Arrange
		mockGetAngieIframe.mockReturnValue( document.createElement( 'iframe' ) );
		window.elementorEditorAngie = { isAngiePluginActive: true };

		// Act
		await openAngie( {
			prompt: 'Edit the text in this Heading.',
			sdk: { contextAttachment: { label: 'Editor: atomic-text', content: 'Change only the text.' } },
			plugin: { prompt: 'Change only the text.\n\nEdit the text in this Heading.' },
		} );

		// Assert
		expect( window.location.hash ).toBe(
			`#angie-prompt=${ encodeURIComponent( 'Change only the text.\n\nEdit the text in this Heading.' ) }`
		);
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
	} );

	it( 'opens the plugin sidebar with the prompt when its container is already in the editor', async () => {
		const openPanel = jest.fn();
		const pluginToggle = jest.fn();
		const sidebar = document.createElement( 'div' );
		sidebar.id = 'angie-sidebar-container';
		document.body.append( sidebar );
		registerAngiePanelOpener( openPanel );
		window.toggleAngieSidebar = pluginToggle;

		await openAngie( { prompt: 'Write a heading' } );

		expect( pluginToggle ).toHaveBeenCalledWith( true );
		expect( window.location.hash ).toBe( '#angie-prompt=Write%20a%20heading' );
		expect( openPanel ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
	} );

	it( 'opens the installed plugin sidebar instead of the SDK panel', async () => {
		const openPanel = jest.fn();
		const pluginToggle = jest.fn();
		const iframe = document.createElement( 'iframe' );
		const sidebar = document.createElement( 'div' );
		sidebar.id = 'angie-sidebar-container';
		document.body.append( sidebar );

		registerAngiePanelOpener( openPanel );
		mockSdkState.pluginInstalled = true;
		mockGetAngieIframe.mockReturnValue( iframe );
		window.toggleAngieSidebar = pluginToggle;

		await openAngie( { prompt: 'Write a heading' } );

		expect( pluginToggle ).toHaveBeenCalledWith( true );
		expect( mockToggleAngieSidebar ).toHaveBeenCalledWith( iframe, true );
		expect( openPanel ).not.toHaveBeenCalled();
		expect( mockTriggerAngie ).not.toHaveBeenCalled();
	} );

	it( 'does not boot the SDK when the library initializes', () => {
		init();

		expect( AngieMcpSdkMock ).not.toHaveBeenCalled();
	} );

	it( 'invokes the registered close handler from loadSidebar callbacks', () => {
		// Arrange
		const onClose = jest.fn();
		registerAngieCloseHandler( onClose );
		const options = getLoadSidebarOptions();

		// Act
		options.callbacks?.onClose?.();

		// Assert
		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'passes iframe origin to loadSidebarV2 when configured for staging', () => {
		// Arrange
		const stgOrigin = 'https://angie.stg.ai.elementor.red';
		window.elementorEditorAngie = { iframeOrigin: stgOrigin };

		// Act
		const options = getLoadSidebarOptions();

		// Assert
		expect( options.iframe ).toEqual( { origin: stgOrigin } );
	} );

	it( 'omits iframe option when iframeOrigin is not set', () => {
		// Arrange
		window.elementorEditorAngie = { iframeOrigin: null };

		// Act
		const options = getLoadSidebarOptions();

		// Assert
		expect( options.iframe ).toBeUndefined();
	} );
} );
