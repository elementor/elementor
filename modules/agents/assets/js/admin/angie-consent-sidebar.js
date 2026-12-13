import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { AngieConnectPanel, AngieConsentPanel } from '@elementor/ai-consent';
import { AngieIcon, XIcon } from '@elementor/icons';
import { Box, IconButton, Stack, ThemeProvider, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { releaseReservedSidebarSpace, reserveSidebarSpace } from './scanner/open-angie';

export const CONSENT_SIDEBAR_CONTAINER_ID = 'e-admin-angie-consent-sidebar';

const CONSENT_SIDEBAR_STYLES_ID = 'e-admin-angie-consent-sidebar-styles';
const CONSENT_SIDEBAR_Z_INDEX = 99999;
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

	return Boolean( config?.hasConsent && config?.isConnected !== false );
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
					connectUrl: config?.connectUrl ?? '',
					onConnected: () => {
						if ( window.elementorAdminAngieToggleConfig ) {
							window.elementorAdminAngieToggleConfig.isConnected = true;
						}
						handleComplete();
					},
				} )
				: createElement( AngieConsentPanel, {
					canSaveSiteConsent: Boolean( config?.canSaveSiteConsent ),
				onConsented: () => {
					if ( window.elementorAdminAngieToggleConfig?.canSaveSiteConsent ) {
						window.elementorAdminAngieToggleConfig.hasConsent = true;
					}

					if ( false === window.elementorAdminAngieToggleConfig?.isConnected ) {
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
				createElement(
					Stack,
					{ height: '100%', sx: { overflow: 'hidden' } },
					createElement(
						Stack,
						{
							direction: 'row',
							alignItems: 'center',
							justifyContent: 'space-between',
							px: 2,
							py: 1.5,
							sx: { borderBottom: 1, borderColor: 'divider', flexShrink: 0 },
						},
						createElement(
							Stack,
							{ direction: 'row', alignItems: 'center', gap: 1 },
							createElement( AngieIcon, { fontSize: 'small' } ),
							createElement(
								Typography,
								{ variant: 'subtitle1', fontWeight: 600 },
								__( 'Angie', 'elementor' ),
							),
						),
						createElement(
							IconButton,
							{
								'aria-label': __( 'Close', 'elementor' ),
								size: 'small',
								onClick: handleClose,
							},
							createElement( XIcon ),
						),
					),
					createElement(
						Box,
						{ sx: { flex: 1, minHeight: 0, overflow: 'auto' } },
						panel,
					),
				),
			),
		);
	};

	renderSidebar();
};

export const canRestoreSdkSidebarOnLoad = () => getSetupComplete();
