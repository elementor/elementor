import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { AngieConnectPanel, AngieConsentPanel } from '@elementor/ai-consent';
import {
	bootAngieSdk,
	canUseAngiePluginSidebar,
	clearPendingConsentRequest,
	consumePendingConsentRequest,
	EDITOR_ANGIE_CONTAINER_ID,
	openAngie,
	openAngieIframe,
} from '@elementor/editor-angie';
import {
	type AngieSessionRefusal,
	clearAngieSessionRefusal,
	getAngieSessionRefusal,
	onAngieSessionRefusalChange,
} from '@elementor/editor-angie-sdk';
import { closeFloatingPanel, FloatingPanelBody, useFloatingPanelStatus } from '@elementor/editor-floating-panels';
import { AngieIcon } from '@elementor/icons';
import { Box, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ANGIE_PANEL_ID } from '../constants';
import { writeSidebarState } from '../sidebar-state';
import {
	type AngiePanelStep,
	getAngiePanelStepAfterConsent,
	getEditorAngieConfig,
	getHasSiteConsent,
	getInitialAngiePanelStep,
	markEditorAngieConnected,
	setHasConsent,
} from './angie-panel-step';
import { AngieSessionRefusalState } from './angie-session-refusal';

const getCanSaveSiteConsent = (): boolean => getEditorAngieConfig().canSaveSiteConsent ?? true;

const isSetupStep = ( step: AngiePanelStep ): boolean =>
	step === 'consent' || step === 'connect' || step === 'admin-needed';

export default function AngiePanel() {
	const { isOpen } = useFloatingPanelStatus( ANGIE_PANEL_ID );
	const hasRequestedBoot = useRef( false );
	const skipSharedStateWrite = useRef( true );
	const [ step, setStep ] = useState< AngiePanelStep >( () => getInitialAngiePanelStep() );
	const [ autoTriggerConnect, setAutoTriggerConnect ] = useState( false );
	const [ refusal, setRefusal ] = useState< AngieSessionRefusal | null >( getAngieSessionRefusal );

	useEffect( () => onAngieSessionRefusalChange( () => setRefusal( getAngieSessionRefusal() ) ), [] );

	useEffect( () => {
		if ( refusal?.type === 'not-connected' ) {
			clearAngieSessionRefusal();
			setAutoTriggerConnect( false );
			setStep( 'connect' );
		}
	}, [ refusal ] );

	const handleReconnect = () => {
		clearAngieSessionRefusal();
		setAutoTriggerConnect( false );
		setStep( 'connect' );
	};

	const handleConsented = () => {
		const nextStep = getAngiePanelStepAfterConsent();

		if ( getHasSiteConsent() ) {
			setHasConsent();
			setAutoTriggerConnect( nextStep === 'connect' );
			setStep( nextStep );
			return;
		}

		if ( getCanSaveSiteConsent() ) {
			setAutoTriggerConnect( nextStep === 'connect' );
			setStep( nextStep );
			return;
		}

		setStep( 'admin-needed' );
	};

	useEffect( () => {
		if ( skipSharedStateWrite.current ) {
			skipSharedStateWrite.current = false;
			return;
		}

		writeSidebarState( isOpen );
	}, [ isOpen ] );

	useEffect( () => {
		if ( ! isOpen && isSetupStep( step ) ) {
			clearPendingConsentRequest();
		}
	}, [ isOpen, step ] );

	useEffect( () => {
		if ( ! isOpen || isSetupStep( step ) ) {
			return;
		}

		if ( canUseAngiePluginSidebar() ) {
			skipSharedStateWrite.current = true;
			closeFloatingPanel( ANGIE_PANEL_ID );
			return;
		}

		if ( hasRequestedBoot.current ) {
			openAngieIframe();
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
	}, [ isOpen, step ] );

	const refusalVisible = !! refusal && refusal.type !== 'not-connected' && ! isSetupStep( step );
	const setupVisible = isSetupStep( step ) || refusalVisible;
	const connectUrl = getEditorAngieConfig().connectUrl ?? '';
	const handleClosePanel = () => closeFloatingPanel( ANGIE_PANEL_ID );

	return (
		<>
			<FloatingPanelBody>
				{ step === 'consent' && (
					<AngieConsentPanel
						canSaveSiteConsent={ getCanSaveSiteConsent() }
						onClose={ handleClosePanel }
						onConsented={ handleConsented }
					/>
				) }
				{ step === 'connect' && (
					<AngieConnectPanel
						autoTrigger={ autoTriggerConnect }
						connectUrl={ connectUrl }
						onClose={ handleClosePanel }
						onConnected={ () => {
							markEditorAngieConnected();
							setStep( 'ready' );
						} }
					/>
				) }
				{ refusalVisible && (
					<AngieSessionRefusalState
						refusal={ refusal }
						onReconnect={ handleReconnect }
						onRetry={ clearAngieSessionRefusal }
					/>
				) }
				{ step === 'admin-needed' && (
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
							{ __( 'An admin needs to enable AI', 'elementor' ) }
						</Typography>
						<Typography variant="body2" color="text.secondary">
							{ __(
								'Ask a site administrator to enable AI for this site, then reopen the panel.',
								'elementor'
							) }
						</Typography>
					</Stack>
				) }
				<div
					id={ EDITOR_ANGIE_CONTAINER_ID }
					role="region"
					aria-label={ __( 'AI', 'elementor' ) }
					style={ { height: '100%', width: '100%', display: setupVisible ? 'none' : 'block' } }
				/>
			</FloatingPanelBody>
		</>
	);
}
