import { restoreSdkSidebar, toggleSdkSidebar } from './scanner/open-angie';
import {
	closeConsentSidebar,
	isConsentSidebarOpen,
	openConsentSidebar,
} from './angie-consent-sidebar';

const ADMIN_BAR_ANGIE_TOGGLE_SELECTOR = '#wp-admin-bar-elementor-angie-toggle > .ab-item';

const logAngieError = ( error ) => {
	// eslint-disable-next-line no-console
	console.error( 'Toggling Angie failed:', error );
};

export const maybeShowConsentSidebar = ( onConsented ) => {
	if ( window.elementorAdminAngieToggleConfig?.hasConsent ) {
		return false;
	}

	if ( isConsentSidebarOpen() ) {
		closeConsentSidebar( { releaseSpace: true } );
		return true;
	}

	openConsentSidebar( {
		onConsented: () => {
			if ( window.elementorAdminAngieToggleConfig ) {
				window.elementorAdminAngieToggleConfig.hasConsent = true;
			}
			onConsented();
		},
	} );

	return true;
};

export const bindAdminBarAngieToggle = () => {
	const toggle = document.querySelector( ADMIN_BAR_ANGIE_TOGGLE_SELECTOR );

	if ( ! toggle ) {
		return;
	}

	toggle.addEventListener( 'click', ( event ) => {
		event.preventDefault();

		if ( maybeShowConsentSidebar( () => toggleSdkSidebar().catch( logAngieError ) ) ) {
			return;
		}

		toggleSdkSidebar().catch( logAngieError );
	} );

	if ( window.elementorAdminAngieToggleConfig?.hasConsent ) {
		restoreSdkSidebar().catch( logAngieError );
	}
};

bindAdminBarAngieToggle();
