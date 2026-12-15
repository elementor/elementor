import * as React from 'react';
import { renderWithTheme } from 'test-utils';

import AngiePanel from '../components/angie-panel';

const mockBootAngieSdk = jest.fn();
const mockUseFloatingPanelStatus = jest.fn();
const mockCanUseAngiePluginSidebar = jest.fn();
const mockCloseFloatingPanel = jest.fn();
const mockOpenAngieIframe = jest.fn();

jest.mock( '@elementor/editor-angie', () => ( {
	bootAngieSdk: ( ...args: unknown[] ) => mockBootAngieSdk( ...args ),
	canUseAngiePluginSidebar: () => mockCanUseAngiePluginSidebar(),
	EDITOR_ANGIE_CONTAINER_ID: 'elementor-editor-angie',
	openAngieIframe: ( ...args: unknown[] ) => mockOpenAngieIframe( ...args ),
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

	it( 're-opens the Angie SDK sidebar on reopen so it stays reachable after the close button hid it', () => {
		mockUseFloatingPanelStatus.mockReturnValue( { isOpen: true } );
		const { rerender } = renderWithTheme( <AngiePanel /> );

		expect( mockOpenAngieIframe ).not.toHaveBeenCalled();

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
