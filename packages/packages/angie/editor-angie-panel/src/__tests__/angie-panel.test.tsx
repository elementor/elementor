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
const mockOpenAngie = jest.fn();
const mockSaveAngieConsent = jest.fn();
const mockRequestAutoSignInOnBoot = jest.fn();

jest.mock( '@elementor/editor-angie', () => ( {
	bootAngieSdk: ( ...args: unknown[] ) => mockBootAngieSdk( ...args ),
	canUseAngiePluginSidebar: () => mockCanUseAngiePluginSidebar(),
	consumePendingConsentRequest: () => mockConsumePendingConsentRequest(),
	EDITOR_ANGIE_CONTAINER_ID: 'elementor-editor-angie',
	getAngieState: () => mockGetAngieState(),
	openAngie: ( ...args: unknown[] ) => mockOpenAngie( ...args ),
	requestAutoSignInOnBoot: () => mockRequestAutoSignInOnBoot(),
} ) );

jest.mock( '@elementor/ai-consent-modal', () => ( {
	interpolateLinks: ( text: string ) => text,
	saveAngieConsent: () => mockSaveAngieConsent(),
} ) );

jest.mock( '@elementor/editor-floating-panels', () => ( {
	closeFloatingPanel: ( ...args: unknown[] ) => mockCloseFloatingPanel( ...args ),
	FloatingPanelHeader: () => null,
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
		mockBootAngieSdk.mockResolvedValue( {} );
		mockOpenAngie.mockResolvedValue( undefined );
		mockSaveAngieConsent.mockResolvedValue( undefined );
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		mockCanUseAngiePluginSidebar.mockReturnValue( false );
		mockGetAngieState.mockReturnValue( 'promo' );
		mockConsumePendingConsentRequest.mockReturnValue( null );
	} );

	const acceptConsent = () => {
		fireEvent.click( screen.getByRole( 'checkbox' ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Continue' } ) );
	};

	it( 'shows the consent inside the panel and does not boot the SDK before consent', () => {
		// Arrange & Act
		renderWithTheme( <AngiePanel /> );

		// Assert
		expect( screen.getByText( 'Pages, layouts, widgets and more' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Continue' } ) ).toBeDisabled();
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
		expect( mockRequestAutoSignInOnBoot ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByText( 'Pages, layouts, widgets and more' ) ).not.toBeInTheDocument();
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

	it( 'keeps the consent and shows an error when saving consent fails', async () => {
		// Arrange
		mockSaveAngieConsent.mockRejectedValue( new Error( 'network' ) );
		renderWithTheme( <AngiePanel /> );

		// Act
		acceptConsent();

		// Assert
		expect( await screen.findByRole( 'alert' ) ).toHaveTextContent( 'Something went wrong. Please try again.' );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
		expect( mockRequestAutoSignInOnBoot ).not.toHaveBeenCalled();
	} );
} );
