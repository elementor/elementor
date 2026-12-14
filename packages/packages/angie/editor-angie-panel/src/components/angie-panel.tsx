import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { AngieConsentPanel } from '@elementor/ai-consent';
import {
	bootAngieSdk,
	canUseAngiePluginSidebar,
	clearPendingConsentRequest,
	consumePendingConsentRequest,
	EDITOR_ANGIE_CONTAINER_ID,
	getAngieState,
	openAngie,
} from '@elementor/editor-angie';
import {
	closeFloatingPanel,
	FloatingPanelBody,
	FloatingPanelHeader,
	useFloatingPanelStatus,
} from '@elementor/editor-floating-panels';
import { AngieIcon } from '@elementor/icons';
import { Box, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ANGIE_PANEL_ID } from '../constants';
import { writeSidebarState } from '../sidebar-state';

type EditorAngieConfig = {
	canSaveSiteConsent?: boolean;
	hasConsent?: boolean;
	hasSiteConsent?: boolean;
};

const getEditorAngieConfig = (): EditorAngieConfig | undefined => {
	return ( window as unknown as { elementorEditorAngie?: EditorAngieConfig } ).elementorEditorAngie;
};

const getCanSaveSiteConsent = (): boolean => {
	return getEditorAngieConfig()?.canSaveSiteConsent ?? true;
};

const getHasSiteConsent = (): boolean => {
	return getEditorAngieConfig()?.hasSiteConsent ?? false;
};

const setHasConsent = () => {
	const config = getEditorAngieConfig();

	if ( config ) {
		config.hasConsent = true;
	}
};

export default function AngiePanel() {
	const { isOpen } = useFloatingPanelStatus( ANGIE_PANEL_ID );
	const hasRequestedBoot = useRef( false );
	const skipSharedStateWrite = useRef( true );
	const [ needsConsent, setNeedsConsent ] = useState( () => getAngieState() === 'promo' );
	const [ needsAdminConsent, setNeedsAdminConsent ] = useState( false );

	const handleConsented = () => {
		if ( getHasSiteConsent() ) {
			setHasConsent();
			setNeedsConsent( false );
			return;
		}

		if ( getCanSaveSiteConsent() ) {
			setNeedsConsent( false );
			return;
		}

		setNeedsAdminConsent( true );
	};

	useEffect( () => {
		if ( skipSharedStateWrite.current ) {
			skipSharedStateWrite.current = false;
			return;
		}

		writeSidebarState( isOpen );
	}, [ isOpen ] );

	useEffect( () => {
		if ( ! isOpen && ( needsConsent || needsAdminConsent ) ) {
			clearPendingConsentRequest();
		}
	}, [ isOpen, needsConsent, needsAdminConsent ] );

	useEffect( () => {
		if ( ! isOpen || needsConsent ) {
			return;
		}

		if ( canUseAngiePluginSidebar() ) {
			skipSharedStateWrite.current = true;
			closeFloatingPanel( ANGIE_PANEL_ID );
			return;
		}

		if ( hasRequestedBoot.current ) {
			return;
		}

		hasRequestedBoot.current = true;

		const pendingRequest = consumePendingConsentRequest();
		const boot = pendingRequest ? openAngie( pendingRequest ) : bootAngieSdk();

		void boot.catch( ( error ) => {
			hasRequestedBoot.current = false;
			// eslint-disable-next-line no-console
			console.error( 'Angie SDK boot failed:', error );
		} );
	}, [ isOpen, needsConsent ] );

	return (
		<>
			<FloatingPanelHeader panelId={ ANGIE_PANEL_ID } title="Angie" icon={ AngieIcon } />
			<FloatingPanelBody>
				{ needsConsent && ! needsAdminConsent && (
					<AngieConsentPanel canSaveSiteConsent={ getCanSaveSiteConsent() } onConsented={ handleConsented } />
				) }
				{ needsAdminConsent && (
					<Stack
						height="100%"
						justifyContent="center"
						alignItems="center"
						textAlign="center"
						gap={ 2 }
						p={ 3 }
					>
						<Box
							sx={ {
								width: 56,
								height: 56,
								borderRadius: '50%',
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								bgcolor: 'accent.light',
								color: 'accent.contrastText',
							} }
						>
							<AngieIcon fontSize="large" />
						</Box>
						<Typography variant="h6" fontWeight={ 600 }>
							{ __( 'An admin needs to enable Angie', 'elementor' ) }
						</Typography>
						<Typography variant="body2" color="text.secondary">
							{ __(
								'Ask a site administrator to enable Angie for this site, then reopen the panel.',
								'elementor'
							) }
						</Typography>
					</Stack>
				) }
				<div
					id={ EDITOR_ANGIE_CONTAINER_ID }
					role="region"
					aria-label="Angie"
					style={ {
						height: '100%',
						width: '100%',
						display: needsConsent || needsAdminConsent ? 'none' : 'block',
					} }
				/>
			</FloatingPanelBody>
		</>
	);
}
