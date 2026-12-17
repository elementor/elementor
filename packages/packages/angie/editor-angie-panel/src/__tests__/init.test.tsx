import { registerAngieCloseHandler, registerAngiePanelOpener } from '@elementor/editor-angie';
import { utilitiesMenu } from '@elementor/editor-app-bar';
import { closeFloatingPanel, openFloatingPanel, registerFloatingPanel } from '@elementor/editor-floating-panels';

import { ANGIE_PANEL_ID, ANGIE_TOGGLE_ID } from '../constants';
import { init } from '../init';

jest.mock( '@elementor/editor-floating-panels', () => ( {
	createFloatingPanel: jest.fn( ( declaration ) => ( {
		panel: declaration,
		useFloatingPanelStatus: () => ( { isOpen: false } ),
		useFloatingPanelActions: () => ( { toggle: jest.fn() } ),
	} ) ),
	closeFloatingPanel: jest.fn(),
	registerFloatingPanel: jest.fn(),
	openFloatingPanel: jest.fn(),
	FloatingPanelBody: ( { children }: { children?: unknown } ) => children ?? null,
} ) );

jest.mock( '@elementor/editor-app-bar', () => ( {
	utilitiesMenu: {
		registerToggleAction: jest.fn(),
	},
} ) );

const mockCanUseAngiePluginSidebar = jest.fn( () => false );

const mockIsAngieEnabled = jest.fn( () => true );

jest.mock( '@elementor/editor-angie', () => ( {
	canUseAngiePluginSidebar: () => mockCanUseAngiePluginSidebar(),
	isAngieEnabled: () => mockIsAngieEnabled(),
	registerAngieCloseHandler: jest.fn(),
	registerAngiePanelOpener: jest.fn(),
	bootAngieSdk: jest.fn(),
	openInstalledAngieSidebar: jest.fn( () => false ),
	isAngiePluginInstalled: () => mockCanUseAngiePluginSidebar(),
	getAngieState: jest.fn( () => 'sdk' ),
	EDITOR_ANGIE_CONTAINER_ID: 'elementor-editor-angie',
} ) );

describe( 'editor angie panel init', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		mockIsAngieEnabled.mockReturnValue( true );
	} );

	it( 'registers a docked kept-mounted panel, the app-bar toggle, and the imperative opener', () => {
		init();

		expect( registerFloatingPanel ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ANGIE_PANEL_ID,
				isDocked: true,
				keepMounted: true,
			} )
		);
		expect( utilitiesMenu.registerToggleAction ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ANGIE_TOGGLE_ID,
			} )
		);
		expect( registerAngiePanelOpener ).toHaveBeenCalledTimes( 1 );

		const opener = ( registerAngiePanelOpener as jest.Mock ).mock.calls[ 0 ][ 0 ] as () => void;
		opener();

		expect( openFloatingPanel ).toHaveBeenCalledWith( ANGIE_PANEL_ID );
	} );

	it( 'registers a close handler that closes the Angie floating panel', () => {
		// Arrange
		init();

		// Assert
		expect( registerAngieCloseHandler ).toHaveBeenCalledTimes( 1 );
		const closeHandler = ( registerAngieCloseHandler as jest.Mock ).mock.calls[ 0 ][ 0 ] as () => void;

		// Act
		closeHandler();

		// Assert
		expect( closeFloatingPanel ).toHaveBeenCalledWith( ANGIE_PANEL_ID );
	} );

	it( 'skips the app-bar toggle when the Angie plugin sidebar can be used', () => {
		// Arrange
		mockCanUseAngiePluginSidebar.mockReturnValueOnce( true );

		// Act
		init();

		// Assert
		expect( utilitiesMenu.registerToggleAction ).not.toHaveBeenCalled();
		expect( registerFloatingPanel ).toHaveBeenCalled();
	} );
} );
