import {
	closeSdkSidebar,
	registerAdminSessionErrorHandler,
	restoreSdkSidebar,
	retryAdminSession,
	toggleSdkSidebar,
} from './scanner/open-angie';
import {
	canRestoreSdkSidebarOnLoad,
	closeConsentSidebar,
	isConsentSidebarOpen,
	openConsentSidebar,
	openErrorSidebar,
} from './angie-consent-sidebar';

const ADMIN_BAR_ANGIE_TOGGLE_SELECTOR = '#wp-admin-bar-elementor-angie-toggle > .ab-item';

const logAngieError = ( error ) => {
	// eslint-disable-next-line no-console
	console.error( 'Toggling AI failed:', error );
};

registerAdminSessionErrorHandler( () => {
	openErrorSidebar( {
		onClose: closeSdkSidebar,
		onRetry: retryAdminSession,
	} );
} );

const getSetupSidebarInitialStep = () => {
	const config = window.elementorAdminAngieToggleConfig;

	if ( ! config?.hasConsent ) {
		return 'consent';
	}

	if ( ! config?.isConnected ) {
		return 'connect';
	}

	return null;
};

export const maybeShowSetupSidebar = ( onComplete ) => {
	const initialStep = getSetupSidebarInitialStep();

	if ( ! initialStep ) {
		return false;
	}

	if ( isConsentSidebarOpen() ) {
		closeConsentSidebar( { releaseSpace: true } );
		return true;
	}

	openConsentSidebar( {
		initialStep,
		onConsented: () => onComplete(),
	} );

	return true;
};

export const maybeShowConsentSidebar = ( onConsented ) => maybeShowSetupSidebar( onConsented );

export const bindAdminBarAngieToggle = () => {
	const toggle = document.querySelector( ADMIN_BAR_ANGIE_TOGGLE_SELECTOR );

	if ( ! toggle ) {
		return;
	}

	toggle.addEventListener( 'click', ( event ) => {
		event.preventDefault();

		if ( isConsentSidebarOpen() ) {
			closeConsentSidebar( { releaseSpace: true } );
			closeSdkSidebar();
			return;
		}

		if ( maybeShowSetupSidebar( () => toggleSdkSidebar().catch( logAngieError ) ) ) {
			return;
		}

		toggleSdkSidebar().catch( logAngieError );
	} );

	if ( canRestoreSdkSidebarOnLoad() ) {
		restoreSdkSidebar().catch( logAngieError );
	}
};

bindAdminBarAngieToggle();

window.elementorAdminAngieSetup = {
	maybeShowSetupSidebar,
};
