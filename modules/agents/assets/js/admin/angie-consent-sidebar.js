import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { AngieConnectPanel, AngieConsentPanel, AngieErrorPanel } from '@elementor/ai-consent';
import { ThemeProvider } from '@elementor/ui';

import { releaseReservedSidebarSpace, reserveSidebarSpace } from './scanner/open-angie';

// Editor mirrors this setup/error sidebar flow in packages/packages/angie/editor-angie-panel/src/components/angie-panel.tsx.
export const CONSENT_SIDEBAR_CONTAINER_ID = 'e-admin-angie-consent-sidebar';

const CONSENT_SIDEBAR_STYLES_ID = 'e-admin-angie-consent-sidebar-styles';
const CONSENT_SIDEBAR_Z_INDEX = 100000;
const CONSENT_SIDEBAR_STYLES = `
body #${ CONSENT_SIDEBAR_CONTAINER_ID } {
	position: fixed;
	top: 0;
	inset-inline-start: auto;
	inset-inline-end: 0;
	width: 100%;
	height: 100vh;
	background: #fff;
	border-inline-start: 1px solid rgba(0, 0, 0, 0.1);
	z-index: ${ CONSENT_SIDEBAR_Z_INDEX };
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

html body.admin-bar #${ CONSENT_SIDEBAR_CONTAINER_ID } {
	top: var(--wp-admin--admin-bar--height, 32px);
	height: calc(100vh - var(--wp-admin--admin-bar--height, 32px));
}

@media (min-width: 768px) {
	body #${ CONSENT_SIDEBAR_CONTAINER_ID } {
		width: var(--angie-sidebar-width);
	}
}
`;

const injectConsentSidebarStyles = () => {
	if ( document.getElementById( CONSENT_SIDEBAR_STYLES_ID ) ) {
		return;
	}

	const style = document.createElement( 'style' );
	style.id = CONSENT_SIDEBAR_STYLES_ID;
	style.textContent = CONSENT_SIDEBAR_STYLES;
	document.head.appendChild( style );
};

const getContainer = () => document.getElementById( CONSENT_SIDEBAR_CONTAINER_ID );

export const isConsentSidebarOpen = () => Boolean( getContainer() );

const unmountConsentSidebar = () => {
	const container = getContainer();

	if ( ! container ) {
		return;
	}

	container._root?.unmount();
	container.remove();
};

export const closeConsentSidebar = ( { releaseSpace = true } = {} ) => {
	unmountConsentSidebar();

	if ( releaseSpace ) {
		releaseReservedSidebarSpace();
	}
};

const getSetupComplete = () => {
	const config = window.elementorAdminAngieToggleConfig;

	return Boolean( config?.hasConsent && config?.isConnected );
};

export const openConsentSidebar = ( { initialStep = 'consent', onConsented, onClose } ) => {
	if ( isConsentSidebarOpen() ) {
		return;
	}

	injectConsentSidebarStyles();
	reserveSidebarSpace();

	const container = document.createElement( 'div' );
	container.id = CONSENT_SIDEBAR_CONTAINER_ID;
	document.body.append( container );

	const root = createRoot( container );
	container._root = root;

	let step = initialStep;
	let autoTriggerConnect = false;

	const handleClose = () => {
		closeConsentSidebar( { releaseSpace: true } );
		onClose?.();
	};

	const handleComplete = () => {
		closeConsentSidebar( { releaseSpace: false } );
		onConsented();
	};

	const renderSidebar = () => {
		const config = window.elementorAdminAngieToggleConfig;
		const panel =
			'connect' === step
				? createElement( AngieConnectPanel, {
					autoTrigger: autoTriggerConnect,
					connectUrl: config?.connectUrl ?? '',
					onClose: handleClose,
					onConnected: () => {
						if ( window.elementorAdminAngieToggleConfig ) {
							window.elementorAdminAngieToggleConfig.isConnected = true;
						}
						handleComplete();
					},
			} )
			: createElement( AngieConsentPanel, {
				canSaveSiteConsent: Boolean( config?.canSaveSiteConsent ),
				onClose: handleClose,
				onConsented: () => {
					if ( window.elementorAdminAngieToggleConfig?.canSaveSiteConsent ) {
						window.elementorAdminAngieToggleConfig.hasConsent = true;
					}

				if ( ! window.elementorAdminAngieToggleConfig?.isConnected ) {
					autoTriggerConnect = true;
					step = 'connect';
					renderSidebar();
					return;
				}

				handleComplete();
					},
				} );

		root.render(
			createElement(
				ThemeProvider,
				{ colorScheme: 'light', palette: 'unstable' },
				panel,
			),
		);
	};

	renderSidebar();
};

export const openErrorSidebar = ( { onRetry, onClose } = {} ) => {
	if ( isConsentSidebarOpen() ) {
		closeConsentSidebar( { releaseSpace: false } );
	}

	injectConsentSidebarStyles();
	reserveSidebarSpace();

	const container = document.createElement( 'div' );
	container.id = CONSENT_SIDEBAR_CONTAINER_ID;
	document.body.append( container );

	const root = createRoot( container );
	container._root = root;

	const handleRetry = async () => {
		try {
			await onRetry?.();
			closeConsentSidebar( { releaseSpace: false } );
		} catch {
			// Keep the error sidebar open while the session check still fails.
		}
	};

	const handleClose = () => {
		closeConsentSidebar( { releaseSpace: true } );
		onClose?.();
	};

	const panel = createElement( AngieErrorPanel, {
		onClose: handleClose,
		onRetry: handleRetry,
	} );

	root.render(
		createElement(
			ThemeProvider,
			{ colorScheme: 'light', palette: 'unstable' },
			panel,
		),
	);
};

export const canRestoreSdkSidebarOnLoad = () => getSetupComplete();
