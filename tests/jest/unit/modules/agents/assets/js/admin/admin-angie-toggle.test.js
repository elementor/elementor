let capturedPanelProps = null;

jest.mock( '@elementor/ai-consent', () => ( {
	AngieConsentPanel: ( props ) => {
		capturedPanelProps = props;
		return null;
	},
} ), { virtual: true } );

jest.mock( '@elementor/ui', () => {
	const react = require( 'react' );
	return {
		Box: ( { children } ) => children,
		IconButton: ( { children, onClick, ...rest } ) =>
			react.createElement( 'button', { type: 'button', onClick, ...rest }, children ),
		Stack: ( { children } ) => react.createElement( 'div', null, children ),
		ThemeProvider: ( { children } ) => children,
		Typography: ( { children } ) => react.createElement( 'span', null, children ),
	};
}, { virtual: true } );

jest.mock( '@elementor/icons', () => ( {
	AngieIcon: () => null,
	XIcon: () => null,
} ), { virtual: true } );

jest.mock( 'elementor/modules/agents/assets/js/admin/scanner/open-angie', () => ( {
	releaseReservedSidebarSpace: jest.fn(),
	reserveSidebarSpace: jest.fn(),
	restoreSdkSidebar: jest.fn().mockResolvedValue( undefined ),
	toggleSdkSidebar: jest.fn().mockResolvedValue( undefined ),
} ) );

import { act } from 'react';
import { maybeShowConsentSidebar } from 'elementor/modules/agents/assets/js/admin/angie-consent-sidebar';
import {
	releaseReservedSidebarSpace,
	reserveSidebarSpace,
	toggleSdkSidebar,
} from 'elementor/modules/agents/assets/js/admin/scanner/open-angie';

describe( 'maybeShowConsentSidebar', () => {
	beforeAll( () => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = true;
	} );

	beforeEach( () => {
		capturedPanelProps = null;
		document.body.innerHTML = '';
		delete window.elementorAdminAngieToggleConfig;
		jest.clearAllMocks();
	} );

	it( 'skips opening the consent sidebar when hasConsent is true', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: true };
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
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: false, canSaveSiteConsent: false };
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
		expect( capturedPanelProps.canSaveSiteConsent ).toBe( false );
		expect( onConsented ).not.toHaveBeenCalled();

		// Act
		act( () => {
			capturedPanelProps.onConsented();
		} );

		// Assert
		expect( window.elementorAdminAngieToggleConfig.hasConsent ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-sidebar' ) ).toBeNull();
		expect( releaseReservedSidebarSpace ).not.toHaveBeenCalled();
		expect( onConsented ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'closes the consent sidebar and releases space when toggled while open', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: false };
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
} );
