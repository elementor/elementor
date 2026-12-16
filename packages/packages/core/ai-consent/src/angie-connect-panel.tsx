import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { AiAssistantIntro } from './ai-assistant-intro';

type AngieConnectPanelProps = {
	autoTrigger?: boolean;
	connectUrl: string;
	onClose?: () => void;
	onConnected: () => void;
};

type ElementorConnectOptions = {
	popup?: boolean | { width?: number; height?: number };
	success: () => void;
	error: () => void;
};

type JQueryElementorConnect = ( element: HTMLElement ) => {
	elementorConnect: ( options: ElementorConnectOptions ) => void;
};

type JQueryStaticWithConnect = {
	fn: {
		elementorConnect?: ( options: ElementorConnectOptions ) => void;
	};
};

export function AngieConnectPanel( { autoTrigger = false, connectUrl, onClose, onConnected }: AngieConnectPanelProps ) {
	const connectButtonRef = useRef< HTMLAnchorElement | null >( null );
	const hasAutoTriggeredRef = useRef( false );
	const hasConnectedRef = useRef( false );
	const onConnectedRef = useRef( onConnected );
	const [ hasError, setHasError ] = useState( false );

	onConnectedRef.current = onConnected;

	useEffect( () => {
		const handleConnectSuccess = () => {
			if ( hasConnectedRef.current ) {
				return;
			}
			hasConnectedRef.current = true;
			onConnectedRef.current();
		};

		const handleMessage = ( event: MessageEvent ) => {
			if ( event.origin !== window.location.origin ) {
				return;
			}

			if ( event.data?.type === 'elementor/connect/success' ) {
				handleConnectSuccess();
			}
		};

		window.addEventListener( 'elementor/connect/success', handleConnectSuccess );
		window.addEventListener( 'message', handleMessage );

		const button = connectButtonRef.current;
		const jquery = ( globalThis as { jQuery?: JQueryElementorConnect & JQueryStaticWithConnect } ).jQuery;
		const elementorConnect = jquery?.fn?.elementorConnect;

		if ( button && jquery && elementorConnect ) {
			jquery( button ).elementorConnect( {
				popup: true,
				success: handleConnectSuccess,
				error: () => setHasError( true ),
			} );

			if ( autoTrigger && ! hasAutoTriggeredRef.current ) {
				hasAutoTriggeredRef.current = true;
				button.click();
			}
		}

		return () => {
			window.removeEventListener( 'elementor/connect/success', handleConnectSuccess );
			window.removeEventListener( 'message', handleMessage );
		};
	}, [ autoTrigger ] );

	return (
		<AiAssistantIntro
			title={ __( 'Connect your Elementor account', 'elementor' ) }
			description={ __(
				'The AI assistant works through your Elementor account. Sign in, or create a free account, to start building on this site.',
				'elementor'
			) }
			onClose={ onClose }
			action={
				<Button ref={ connectButtonRef } fullWidth variant="contained" color="accent" href={ connectUrl }>
					{ __( 'Connect account', 'elementor' ) }
				</Button>
			}
			error={
				hasError && (
					<Typography variant="caption" color="error" role="alert">
						{ __( 'Something went wrong. Please try again.', 'elementor' ) }
					</Typography>
				)
			}
		/>
	);
}
