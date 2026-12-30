let capturedConsentPanelProps = null;
let capturedConnectPanelProps = null;
let capturedErrorPanelProps = null;

jest.mock( '@elementor/ai-consent', () => ( {
	AngieConnectPanel: ( props ) => {
		capturedConnectPanelProps = props;
		return null;
	},
	AngieConsentPanel: ( props ) => {
		capturedConsentPanelProps = props;
		return null;
	},
	AngieErrorPanel: ( props ) => {
		capturedErrorPanelProps = props;
		return null;
	},
} ), { virtual: true } );

jest.mock( '@elementor/icons', () => ( {
	AngieIcon: () => null,
} ), { virtual: true } );

jest.mock( '@elementor/ui', () => ( {
	Box: ( { children } ) => children,
	Button: ( { children } ) => children,
	Stack: ( { children } ) => children,
	ThemeProvider: ( { children } ) => children,
	Typography: ( { children } ) => children,
} ), { virtual: true } );

jest.mock( 'elementor/modules/agents/assets/js/admin/scanner/open-angie', () => ( {
	closeSdkSidebar: jest.fn(),
	registerAdminSessionErrorHandler: jest.fn(),
	releaseReservedSidebarSpace: jest.fn(),
	reserveSidebarSpace: jest.fn(),
	restoreSdkSidebar: jest.fn().mockResolvedValue( undefined ),
	retryAdminSession: jest.fn().mockResolvedValue( undefined ),
	toggleSdkSidebar: jest.fn().mockResolvedValue( undefined ),
} ) );

import { act } from 'react';
import {
	bindAdminBarAngieToggle,
	maybeShowConsentSidebar,
} from 'elementor/modules/agents/assets/js/admin/admin-angie-toggle';
import {
	closeSdkSidebar,
	registerAdminSessionErrorHandler,
	releaseReservedSidebarSpace,
	reserveSidebarSpace,
	toggleSdkSidebar,
} from 'elementor/modules/agents/assets/js/admin/scanner/open-angie';

const sessionErrorHandler = registerAdminSessionErrorHandler.mock.calls[ 0 ][ 0 ];

describe( 'maybeShowConsentSidebar', () => {
	beforeAll( () => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = true;
	} );

	beforeEach( () => {
		capturedConsentPanelProps = null;
		capturedConnectPanelProps = null;
		capturedErrorPanelProps = null;
		document.body.innerHTML = '';
		delete window.elementorAdminAngieToggleConfig;
		jest.clearAllMocks();
	} );

	it( 'skips opening the setup sidebar when consent and connection are complete', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: true, isConnected: true };
		const onConsented = jest.fn();

		// Act
		const opened = maybeShowConsentSidebar( onConsented );

		// Assert
		expect( opened ).toBe( false );
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( onConsented ).not.toHaveBeenCalled();
		expect( toggleSdkSidebar ).not.toHaveBeenCalled();
	} );

	it( 'opens the consent sidebar when hasConsent is false, forwards canSaveSiteConsent, and boots Angie after consent', () => {
		// Arrange — capable user (admin): canSaveSiteConsent is true, so hasConsent becomes true after consent.
		window.elementorAdminAngieToggleConfig = { hasConsent: false, canSaveSiteConsent: true, isConnected: true };
		const onConsented = jest.fn();

		// Act
		let opened;
		act( () => {
			opened = maybeShowConsentSidebar( onConsented );
		} );

		// Assert
		expect( opened ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).not.toBeNull();
		expect( reserveSidebarSpace ).toHaveBeenCalledTimes( 1 );
		expect( capturedConsentPanelProps.canSaveSiteConsent ).toBe( true );
		expect( onConsented ).not.toHaveBeenCalled();

		// Act
		act( () => {
			capturedConsentPanelProps.onConsented();
		} );

		// Assert
		expect( window.elementorAdminAngieToggleConfig.hasConsent ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( releaseReservedSidebarSpace ).not.toHaveBeenCalled();
		expect( onConsented ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'keeps hasConsent false after consent for a non-capable user (no site consent capability)', () => {
		// Arrange — non-capable user (e.g. Editor): canSaveSiteConsent is false, so saving user consent
		// does not grant site consent and hasConsent must stay false (YaelAvitan fix).
		window.elementorAdminAngieToggleConfig = { hasConsent: false, canSaveSiteConsent: false, isConnected: true };
		const onConsented = jest.fn();

		// Act
		act( () => {
			maybeShowConsentSidebar( onConsented );
		} );
		act( () => {
			capturedConsentPanelProps.onConsented();
		} );

		// Assert
		expect( window.elementorAdminAngieToggleConfig.hasConsent ).toBe( false );
		expect( onConsented ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'shows the connect step after consent when Elementor is not connected', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = {
			hasConsent: false,
			isConnected: false,
			connectUrl: 'https://example.com/connect',
		};
		const onConsented = jest.fn();

		// Act
		act( () => {
			maybeShowConsentSidebar( onConsented );
		} );
		act( () => {
			capturedConsentPanelProps.onConsented();
		} );

		// Assert
		expect( capturedConnectPanelProps.connectUrl ).toBe( 'https://example.com/connect' );
		expect( onConsented ).not.toHaveBeenCalled();

		// Act
		act( () => {
			capturedConnectPanelProps.onConnected();
		} );

		// Assert
		expect( window.elementorAdminAngieToggleConfig.isConnected ).toBe( true );
		expect( onConsented ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'opens the connect sidebar when consent exists but the account is not connected', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = {
			hasConsent: true,
			isConnected: false,
			connectUrl: 'https://example.com/connect',
		};
		const onConsented = jest.fn();

		// Act
		act( () => {
			maybeShowConsentSidebar( onConsented );
		} );

		// Assert
		expect( capturedConsentPanelProps ).toBeNull();
		expect( capturedConnectPanelProps.connectUrl ).toBe( 'https://example.com/connect' );
	} );

	it( 'closes the consent sidebar and releases space when toggled while open', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: false, isConnected: true };
		const onConsented = jest.fn();
		act( () => {
			maybeShowConsentSidebar( onConsented );
		} );

		// Act
		let opened;
		act( () => {
			opened = maybeShowConsentSidebar( onConsented );
		} );

		// Assert
		expect( opened ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( releaseReservedSidebarSpace ).toHaveBeenCalledTimes( 1 );
		expect( onConsented ).not.toHaveBeenCalled();
	} );

	it( 'closes both the error sidebar and underlying SDK sidebar when error panel is closed', () => {
		// Arrange
		act( () => {
			sessionErrorHandler();
		} );

		// Act
		act( () => {
			capturedErrorPanelProps.onClose();
		} );

		// Assert
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( releaseReservedSidebarSpace ).toHaveBeenCalledTimes( 1 );
		expect( closeSdkSidebar ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'closes the error sidebar and underlying SDK sidebar when the admin bar toggle is clicked', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: true, isConnected: true };
		document.body.innerHTML = '<div id="wp-admin-bar-elementor-angie-toggle"><a class="ab-item" href="#">AI</a></div>';
		bindAdminBarAngieToggle();
		act( () => {
			sessionErrorHandler();
		} );

		// Act
		act( () => {
			document.querySelector( '#wp-admin-bar-elementor-angie-toggle > .ab-item' ).click();
		} );

		// Assert
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( closeSdkSidebar ).toHaveBeenCalledTimes( 1 );
		expect( toggleSdkSidebar ).not.toHaveBeenCalled();
	} );
} );
