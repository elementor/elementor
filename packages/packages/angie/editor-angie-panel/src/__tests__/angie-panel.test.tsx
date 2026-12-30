import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import AngiePanel from '../components/angie-panel';

const mockBootAngieSdk = jest.fn();
const mockUseFloatingPanelStatus = jest.fn();
const mockCanUseAngiePluginSidebar = jest.fn();
const mockCloseFloatingPanel = jest.fn();
const mockGetAngieState = jest.fn();
const mockConsumePendingConsentRequest = jest.fn();
const mockClearPendingConsentRequest = jest.fn();
const mockOpenAngie = jest.fn();
const mockOpenAngieIframe = jest.fn();
const mockFetchSessionToken = jest.fn().mockResolvedValue( 'session-token' );
const mockRegisterAngieSessionErrorHandler = jest.fn();
const mockSaveAngieConsent = jest.fn();

jest.mock( '@elementor/editor-angie', () => ( {
	bootAngieSdk: ( ...args: unknown[] ) => mockBootAngieSdk( ...args ),
	canUseAngiePluginSidebar: () => mockCanUseAngiePluginSidebar(),
	clearPendingConsentRequest: () => mockClearPendingConsentRequest(),
	consumePendingConsentRequest: () => mockConsumePendingConsentRequest(),
	EDITOR_ANGIE_CONTAINER_ID: 'elementor-editor-angie',
	fetchSessionToken: () => mockFetchSessionToken(),
	getAngieState: () => mockGetAngieState(),
	openAngie: ( ...args: unknown[] ) => mockOpenAngie( ...args ),
	openAngieIframe: () => mockOpenAngieIframe(),
	registerAngieSessionErrorHandler: ( handler: ( ( error: unknown ) => void ) | null ) =>
		mockRegisterAngieSessionErrorHandler( handler ),
} ) );

jest.mock( '@elementor/ai-consent', () => ( {
	AngieConnectPanel: ( { onConnected }: { onConnected: () => void } ) => (
		<div>
			<span>Angie connect panel</span>
			<button type="button" onClick={ onConnected }>
				Connect
			</button>
		</div>
	),
	AngieErrorPanel: ( { onRetry }: { onRetry: () => void } ) => (
		<div>
			<span>Something went wrong</span>
			<button type="button" onClick={ onRetry }>
				Try again
			</button>
		</div>
	),
	AngieConsentPanel: ( {
		onClose,
		onConsented,
		canSaveSiteConsent = true,
	}: {
		onClose?: () => void;
		onConsented: () => void;
		canSaveSiteConsent?: boolean;
	} ) => (
		<div>
			<span>Angie consent panel</span>
			{ onClose && (
				<button type="button" onClick={ onClose }>
					Close
				</button>
			) }
			<button
				type="button"
				onClick={ () =>
					void mockSaveAngieConsent( { saveSiteConsent: canSaveSiteConsent } )
						.then( () => {
							const win = window as Window & { elementorEditorAngie?: { hasConsent?: boolean } };
							if ( canSaveSiteConsent ) {
								win.elementorEditorAngie = { ...win.elementorEditorAngie, hasConsent: true };
							}
							onConsented();
						} )
						.catch( () => undefined )
				}
			>
				Continue
			</button>
		</div>
	),
} ) );

jest.mock( '@elementor/editor-floating-panels', () => ( {
	closeFloatingPanel: ( ...args: unknown[] ) => mockCloseFloatingPanel( ...args ),
	FloatingPanelBody: ( { children }: { children?: unknown } ) => children ?? null,
	useFloatingPanelStatus: () => mockUseFloatingPanelStatus(),
} ) );

describe( 'AngiePanel lazy boot', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		localStorage.clear();
		mockBootAngieSdk.mockResolvedValue( {} );
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		mockCanUseAngiePluginSidebar.mockReturnValue( false );
		mockGetAngieState.mockReturnValue( 'sdk' );
		mockConsumePendingConsentRequest.mockReturnValue( null );
		mockOpenAngie.mockResolvedValue( undefined );
	} );

	it( 'does not boot the SDK when the Angie plugin sidebar is on the page', () => {
		mockCanUseAngiePluginSidebar.mockReturnValue( true );
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );

		renderWithTheme( <AngiePanel /> );

		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
		expect( mockCloseFloatingPanel ).toHaveBeenCalledWith( 'angie-panel' );
	} );

	it( 'does not boot the SDK when the panel stays closed', () => {
		renderWithTheme( <AngiePanel /> );

		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );

	it( 'boots the SDK the first time the panel becomes visible', () => {
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );

		renderWithTheme( <AngiePanel /> );

		expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'persists shared sidebar state when the panel opens and closes', () => {
		// Arrange
		const storageKey = 'elementor_ai_sidebar_state';
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		// Act
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		// Assert
		expect( localStorage.getItem( storageKey ) ).toBe( 'closed' );
	} );

	it( 'keeps a single SDK boot across close and reopen', () => {
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		rerender( <AngiePanel /> );

		expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 );
		expect( mockOpenAngieIframe ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not boot twice while a boot is still pending', async () => {
		let resolveBoot: ( value: unknown ) => void = () => {};
		mockBootAngieSdk.mockReturnValueOnce(
			new Promise( ( resolve ) => {
				resolveBoot = resolve;
			} )
		);
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		rerender( <AngiePanel /> );

		expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 );

		resolveBoot( {} );
		await mockBootAngieSdk.mock.results[ 0 ].value;
	} );
} );

describe( 'AngiePanel consent', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		window.elementorEditorAngie = { canSaveSiteConsent: true, isConnected: true };
		mockBootAngieSdk.mockResolvedValue( {} );
		mockOpenAngie.mockResolvedValue( undefined );
		mockSaveAngieConsent.mockResolvedValue( undefined );
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		mockCanUseAngiePluginSidebar.mockReturnValue( false );
		mockGetAngieState.mockReturnValue( 'promo' );
		mockConsumePendingConsentRequest.mockReturnValue( null );
		delete ( window as Window & { elementorEditorAngie?: unknown } ).elementorEditorAngie;
	} );

	const acceptConsent = () => {
		fireEvent.click( screen.getByRole( 'button', { name: 'Continue' } ) );
	};

	it( 'closes the floating panel when the consent panel onClose runs', () => {
		// Arrange
		renderWithTheme( <AngiePanel /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Close' } ) );

		// Assert
		expect( mockCloseFloatingPanel ).toHaveBeenCalledWith( 'angie-panel' );
	} );

	it( 'shows the consent inside the panel and does not boot the SDK before consent', () => {
		// Arrange & Act
		renderWithTheme( <AngiePanel /> );

		// Assert
		expect( screen.getByText( 'Angie consent panel' ) ).toBeInTheDocument();
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );

	it( 'boots the SDK in the panel after the user consents', async () => {
		// Arrange
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 ) );
		expect( mockSaveAngieConsent ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByText( 'Angie consent panel' ) ).not.toBeInTheDocument();
	} );

	it( 'sends the prompt the user started with after consent', async () => {
		// Arrange
		const pendingRequest = { prompt: 'Write a heading' };
		mockConsumePendingConsentRequest.mockReturnValue( pendingRequest );
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockOpenAngie ).toHaveBeenCalledWith( pendingRequest ) );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );

	it( 'does not boot when saving consent fails', async () => {
		// Arrange
		mockSaveAngieConsent.mockRejectedValue( new Error( 'network' ) );
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockSaveAngieConsent ).toHaveBeenCalledTimes( 1 ) );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
		expect( screen.getByText( 'Angie consent panel' ) ).toBeInTheDocument();
	} );

	it( 'shows the connect step after consent when Elementor is not connected', async () => {
		// Arrange
		window.elementorEditorAngie = { canSaveSiteConsent: true, isConnected: false };
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		expect( await screen.findByText( 'Angie connect panel' ) ).toBeInTheDocument();
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );

	it( 'boots the SDK after the user connects', async () => {
		// Arrange
		window.elementorEditorAngie = { canSaveSiteConsent: true, isConnected: false };
		mockGetAngieState.mockReturnValue( 'sdk' );
		renderWithTheme( <AngiePanel /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Connect' } ) );

		// Assert
		await waitFor( () => expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 ) );
		expect( window.elementorEditorAngie?.isConnected ).toBe( true );
	} );

	it( 'does not boot the SDK when a non-admin consents without site consent (hasConsent stays false)', async () => {
		// Arrange — non-admin: saveAngieConsent only saves user consent, so the global hasConsent stays false
		// and the panel must not pretend consent was granted.
		(
			window as Window & { elementorEditorAngie?: { canSaveSiteConsent?: boolean; hasConsent?: boolean } }
		 ).elementorEditorAngie = {
			canSaveSiteConsent: false,
			hasConsent: false,
		};
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockSaveAngieConsent ).toHaveBeenCalledWith( { saveSiteConsent: false } ) );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
		expect( screen.queryByText( 'Angie consent panel' ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'An admin needs to enable AI' ) ).toBeInTheDocument();
	} );

	it( 'proceeds to the SDK when a non-admin with site consent grants user consent', async () => {
		// Arrange — non-admin, but an admin already granted site consent.
		// After the user consents, hasConsent becomes true and the panel must boot without a reload.
		(
			window as Window & {
				elementorEditorAngie?: {
					canSaveSiteConsent?: boolean;
					hasConsent?: boolean;
					hasSiteConsent?: boolean;
				};
			}
		 ).elementorEditorAngie = {
			canSaveSiteConsent: false,
			hasConsent: false,
			hasSiteConsent: true,
		};
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 1 ) );
		expect( mockSaveAngieConsent ).toHaveBeenCalledWith( { saveSiteConsent: false } );
		expect( screen.queryByText( 'Angie consent panel' ) ).not.toBeInTheDocument();
		expect(
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie?.hasConsent
		).toBe( true );
	} );

	it( 'sends the pending prompt after a non-admin with site consent grants user consent', async () => {
		// Arrange
		const pendingRequest = { prompt: 'Write a heading' };
		mockConsumePendingConsentRequest.mockReturnValue( pendingRequest );
		(
			window as Window & {
				elementorEditorAngie?: {
					canSaveSiteConsent?: boolean;
					hasConsent?: boolean;
					hasSiteConsent?: boolean;
				};
			}
		 ).elementorEditorAngie = {
			canSaveSiteConsent: false,
			hasConsent: false,
			hasSiteConsent: true,
		};
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		await waitFor( () => expect( mockOpenAngie ).toHaveBeenCalledWith( pendingRequest ) );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );
} );

describe( 'AngiePanel setup-step close', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		mockBootAngieSdk.mockResolvedValue( {} );
		mockOpenAngie.mockResolvedValue( undefined );
		mockSaveAngieConsent.mockResolvedValue( undefined );
		mockCanUseAngiePluginSidebar.mockReturnValue( false );
		mockConsumePendingConsentRequest.mockReturnValue( null );
	} );

	it( 'clears the pending prompt when the panel closes on the consent step', () => {
		// Arrange — promo state puts the panel on the consent step.
		mockGetAngieState.mockReturnValue( 'promo' );
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		// Act — close the panel without finishing the consent step.
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		// Assert
		expect( mockClearPendingConsentRequest ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'clears the pending prompt when the panel closes on the connect step', () => {
		// Arrange — consent already granted but account not connected puts the panel on the connect step.
		mockGetAngieState.mockReturnValue( 'sdk' );
		window.elementorEditorAngie = { isConnected: false, hasConsent: true };
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		// Act — close the panel without finishing the connect step.
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		// Assert
		expect( mockClearPendingConsentRequest ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not clear the pending prompt when the panel closes on the ready step', () => {
		// Arrange — consented and connected puts the panel on the ready step.
		mockGetAngieState.mockReturnValue( 'sdk' );
		window.elementorEditorAngie = { isConnected: true, hasConsent: true };
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		// Act — close the panel.
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: false } );
		rerender( <AngiePanel /> );

		// Assert
		expect( mockClearPendingConsentRequest ).not.toHaveBeenCalled();
	} );

	it( 'shows the error panel when booting Angie fails and retries on click', async () => {
		// Arrange
		const consoleErrorSpy = jest.spyOn( console, 'error' ).mockImplementation( () => {} );
		mockGetAngieState.mockReturnValue( 'sdk' );
		window.elementorEditorAngie = { isConnected: true, hasConsent: true };
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		mockBootAngieSdk.mockRejectedValueOnce( new Error( 'session failed' ) ).mockResolvedValueOnce( {} );

		// Act
		renderWithTheme( <AngiePanel /> );

		// Assert
		expect( await screen.findByText( 'Something went wrong' ) ).toBeInTheDocument();
		expect( document.getElementById( 'elementor-editor-angie' ) ).toHaveStyle( { display: 'none' } );

		// Act — retry
		fireEvent.click( screen.getByRole( 'button', { name: 'Try again' } ) );

		// Assert
		await waitFor( () => {
			expect( mockBootAngieSdk ).toHaveBeenCalledTimes( 2 );
		} );
		expect( screen.queryByText( 'Something went wrong' ) ).not.toBeInTheDocument();
		consoleErrorSpy.mockRestore();
	} );

	it( 'shows the error panel when the session token callback fails', async () => {
		// Arrange
		mockGetAngieState.mockReturnValue( 'sdk' );
		window.elementorEditorAngie = { isConnected: true, hasConsent: true };
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		mockBootAngieSdk.mockResolvedValue( {} );
		renderWithTheme( <AngiePanel /> );

		const registeredHandler = mockRegisterAngieSessionErrorHandler.mock.calls[ 0 ][ 0 ] as (
			error: unknown
		) => void;

		// Act
		registeredHandler( new Error( 'token error' ) );

		// Assert
		expect( await screen.findByText( 'Something went wrong' ) ).toBeInTheDocument();
	} );
} );
