import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { createFloatingPanel, init as initFloatingPanels } from '@elementor/editor-floating-panels';
import {
	__createStore,
	__deleteStore,
	__getState,
	__getStore,
	__StoreProvider as StoreProvider,
} from '@elementor/store';

import AngiePanel from '../components/angie-panel';
import { angiePanel } from '../editor-panel';
import { init } from '../init';
import { AI_SIDEBAR_STATE_STORAGE_KEY, SIDEBAR_STATE_OPEN } from '../sidebar-state';

const mockBootAngieSdk = jest.fn();
const mockCanUseAngiePluginSidebar = jest.fn();
const mockIsAngieEnabled = jest.fn( () => true );

jest.mock( '@elementor/editor', () => ( {
	injectIntoTop: jest.fn(),
} ) );

jest.mock( '@elementor/editor-app-bar', () => ( {
	utilitiesMenu: {
		registerToggleAction: jest.fn(),
	},
} ) );

const mockOpenFloatingPanel = jest.fn();
const mockCloseFloatingPanel = jest.fn();

jest.mock( '@elementor/editor-floating-panels', () => {
	const actual = jest.requireActual( '@elementor/editor-floating-panels' );

	return {
		...actual,
		openFloatingPanel: ( ...args: unknown[] ) => mockOpenFloatingPanel( ...args ),
		closeFloatingPanel: ( ...args: unknown[] ) => mockCloseFloatingPanel( ...args ),
	};
} );

jest.mock( '@elementor/editor-angie', () => ( {
	bootAngieSdk: ( ...args: unknown[] ) => mockBootAngieSdk( ...args ),
	canUseAngiePluginSidebar: () => mockCanUseAngiePluginSidebar(),
	clearPendingConsentRequest: jest.fn(),
	consumePendingConsentRequest: () => null,
	getAngieState: () => 'sdk',
	isAngieEnabled: () => mockIsAngieEnabled(),
	openAngie: jest.fn(),
	openAngieIframe: jest.fn(),
	isAngiePluginInstalled: () => false,
	registerAngieCloseHandler: jest.fn(),
	registerAngiePanelOpener: jest.fn(),
	registerAngieSessionErrorHandler: jest.fn(),
} ) );

const isAngiePanelOpen = (): boolean => __getState().floatingPanels.byId[ angiePanel.panel.id ].isOpen;

describe( 'Angie panel shared sidebar open state', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		__deleteStore();
		localStorage.clear();
		mockBootAngieSdk.mockResolvedValue( {} );
		mockCanUseAngiePluginSidebar.mockReturnValue( false );
		mockIsAngieEnabled.mockReturnValue( true );
	} );

	afterEach( () => {
		if ( __getStore() ) {
			__deleteStore();
		}
	} );

	it( 'closes the restored panel and skips the Core SDK when the plugin sidebar hosts Angie', () => {
		// Arrange
		mockCanUseAngiePluginSidebar.mockReturnValue( true );
		localStorage.setItem( AI_SIDEBAR_STATE_STORAGE_KEY, SIDEBAR_STATE_OPEN );
		initFloatingPanels();
		createFloatingPanel( angiePanel.panel );
		const store = __createStore();

		// Act
		init();
		renderWithTheme(
			<StoreProvider store={ store }>
				<AngiePanel />
			</StoreProvider>
		);

		// Assert
		expect( isAngiePanelOpen() ).toBe( false );
		expect( mockBootAngieSdk ).not.toHaveBeenCalled();
	} );

	it( 'restores the panel open from the shared key and boots the Core SDK', () => {
		// Arrange
		localStorage.setItem( AI_SIDEBAR_STATE_STORAGE_KEY, SIDEBAR_STATE_OPEN );
		initFloatingPanels();
		createFloatingPanel( angiePanel.panel );
		const store = __createStore();

		// Act
		init();
		renderWithTheme(
			<StoreProvider store={ store }>
				<AngiePanel />
			</StoreProvider>
		);

		// Assert
		expect( mockOpenFloatingPanel ).toHaveBeenCalledWith( angiePanel.panel.id );
	} );

	it( 'does not auto-open when the assistant is disabled', () => {
		// Arrange
		mockIsAngieEnabled.mockReturnValue( false );
		localStorage.setItem( AI_SIDEBAR_STATE_STORAGE_KEY, SIDEBAR_STATE_OPEN );
		initFloatingPanels();
		__createStore();

		// Act
		init();

		// Assert
		expect( mockOpenFloatingPanel ).not.toHaveBeenCalled();
		expect( mockCloseFloatingPanel ).toHaveBeenCalledWith( angiePanel.panel.id );
	} );
} );
