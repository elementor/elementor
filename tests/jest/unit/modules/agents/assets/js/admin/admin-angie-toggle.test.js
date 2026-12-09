let capturedModalProps = null;

jest.mock( '@elementor/ai-consent-modal', () => ( {
	ConsentModal: ( props ) => {
		capturedModalProps = props;
		return null;
	},
} ), { virtual: true } );

jest.mock( 'elementor/modules/agents/assets/js/admin/scanner/open-angie', () => ( {
	restoreSdkSidebar: jest.fn().mockResolvedValue( undefined ),
	toggleSdkSidebar: jest.fn().mockResolvedValue( undefined ),
} ) );

import { act } from 'react';
import { maybeShowConsentModal } from 'elementor/modules/agents/assets/js/admin/admin-angie-toggle';

describe( 'maybeShowConsentModal', () => {
	beforeAll( () => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = true;
	} );

	beforeEach( () => {
		capturedModalProps = null;
		document.body.innerHTML = '';
		delete window.elementorAdminAngieToggleConfig;
	} );

	it( 'skips opening the modal when hasConsent is true', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: true };
		const onConsented = jest.fn();

		// Act
		const opened = maybeShowConsentModal( onConsented );

		// Assert
		expect( opened ).toBe( false );
		expect( document.getElementById( 'e-admin-angie-consent-modal' ) ).toBeNull();
		expect( onConsented ).not.toHaveBeenCalled();
	} );

	it( 'opens the modal when hasConsent is false, forwards canSaveSiteConsent, and updates config on consent', () => {
		// Arrange
		window.elementorAdminAngieToggleConfig = { hasConsent: false, canSaveSiteConsent: false };
		const onConsented = jest.fn();

		// Act
		let opened;
		act( () => {
			opened = maybeShowConsentModal( onConsented );
		} );

		// Assert
		expect( opened ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-modal' ) ).not.toBeNull();
		expect( capturedModalProps.open ).toBe( true );
		expect( capturedModalProps.canSaveSiteConsent ).toBe( false );
		expect( onConsented ).not.toHaveBeenCalled();

		// Act
		act( () => {
			capturedModalProps.onConsented();
		} );

		// Assert
		expect( window.elementorAdminAngieToggleConfig.hasConsent ).toBe( true );
		expect( document.getElementById( 'e-admin-angie-consent-modal' ) ).toBeNull();
		expect( onConsented ).toHaveBeenCalledTimes( 1 );
	} );
} );
