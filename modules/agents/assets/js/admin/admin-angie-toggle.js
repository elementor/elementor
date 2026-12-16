import { restoreSdkSidebar, toggleSdkSidebar } from './scanner/open-angie';

const ADMIN_BAR_ANGIE_TOGGLE_SELECTOR = '#wp-admin-bar-elementor-angie-toggle > .ab-item';

const logAngieError = ( error ) => {
	// eslint-disable-next-line no-console
	console.error( 'Toggling Angie failed:', error );
};

const getMaybeShowConsentSidebar = () => window.elementorAdminAngieConsent?.maybeShowConsentSidebar;

export const bindAdminBarAngieToggle = () => {
	const toggle = document.querySelector( ADMIN_BAR_ANGIE_TOGGLE_SELECTOR );

	if ( ! toggle ) {
		return;
	}

	toggle.addEventListener( 'click', ( event ) => {
		event.preventDefault();

		const maybeShowConsentSidebar = getMaybeShowConsentSidebar();

		if ( maybeShowConsentSidebar?.( () => toggleSdkSidebar().catch( logAngieError ) ) ) {
			return;
		}

		toggleSdkSidebar().catch( logAngieError );
	} );

	if ( window.elementorAdminAngieToggleConfig?.hasConsent ) {
		restoreSdkSidebar().catch( logAngieError );
	}
};

bindAdminBarAngieToggle();
