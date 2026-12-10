import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { __ } from '@wordpress/i18n';

import { ConsentModal } from '@elementor/ai-consent-modal';
import { restoreSdkSidebar, toggleSdkSidebar } from './scanner/open-angie';

const ADMIN_BAR_ANGIE_TOGGLE_SELECTOR = '#wp-admin-bar-elementor-angie-toggle > .ab-item';
const MODAL_CONTAINER_ID = 'e-admin-angie-consent-modal';

const logAngieError = ( error ) => {
	// eslint-disable-next-line no-console
	console.error( 'Toggling Angie failed:', error );
};

const unmountConsentModal = () => {
	const container = document.getElementById( MODAL_CONTAINER_ID );

	if ( ! container ) {
		return;
	}

	container._root?.unmount();
	container.remove();
};

const showConsentModal = ( onConsented ) => {
	if ( document.getElementById( MODAL_CONTAINER_ID ) ) {
		return;
	}

	const container = document.createElement( 'div' );
	container.id = MODAL_CONTAINER_ID;
	document.body.append( container );

	const root = createRoot( container );
	container._root = root;

	root.render(
		createElement( ConsentModal, {
			open: true,
			title: __( 'Ask AI about this site', 'elementor' ),
			description: __( 'Ask AI to build pages, layouts, widgets, and more directly in Elementor.', 'elementor' ),
			imageUrl: 'https://assets.elementor.com/packages/v1/images/angie-top-bar-promotion-modal-0926.png',
			canSaveSiteConsent: Boolean( window.elementorAdminAngieToggleConfig?.canSaveSiteConsent ),
			onClose: unmountConsentModal,
			onConsented: () => {
				if ( window.elementorAdminAngieToggleConfig ) {
					window.elementorAdminAngieToggleConfig.hasConsent = true;
				}
				unmountConsentModal();
				onConsented();
			},
		} ),
	);
};

export const maybeShowConsentModal = ( onConsented ) => {
	if ( window.elementorAdminAngieToggleConfig?.hasConsent ) {
		return false;
	}

	showConsentModal( onConsented );

	return true;
};

export const bindAdminBarAngieToggle = () => {
	const toggle = document.querySelector( ADMIN_BAR_ANGIE_TOGGLE_SELECTOR );

	if ( ! toggle ) {
		return;
	}

	toggle.addEventListener( 'click', ( event ) => {
		event.preventDefault();

		if ( maybeShowConsentModal( () => toggleSdkSidebar().catch( logAngieError ) ) ) {
			return;
		}

		toggleSdkSidebar().catch( logAngieError );
	} );

	if ( window.elementorAdminAngieToggleConfig?.hasConsent ) {
		restoreSdkSidebar().catch( logAngieError );
	}
};

bindAdminBarAngieToggle();
