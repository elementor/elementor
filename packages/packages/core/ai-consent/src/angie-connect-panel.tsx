import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { AngieIcon } from '@elementor/icons';
import { Box, Button, Fade, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { AngieTopBar } from './angie-top-bar';

type AngieConnectPanelProps = {
	autoTrigger?: boolean;
	connectUrl: string;
	onClose?: () => void;
	onConnected: () => void;
};

const ICON_BADGE_SIZE = 56;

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

export function AngieConnectPanel( {
	autoTrigger = false,
	connectUrl,
	onClose,
	onConnected,
}: AngieConnectPanelProps ) {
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
		<Fade in timeout={ 400 }>
			<Stack height="100%">
				<AngieTopBar onClose={ onClose } />
				<Stack flex={ 1 } justifyContent="space-between" p={ 3 } gap={ 3 }>
					<Stack flex={ 1 } justifyContent="center" alignItems="center" textAlign="center" gap={ 2 }>
						<Box
							sx={ {
								width: ICON_BADGE_SIZE,
								height: ICON_BADGE_SIZE,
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
							{ __( 'Connect your Elementor account', 'elementor' ) }
						</Typography>
						<Typography variant="body2" color="text.secondary">
							{ __(
								'Angie works with your Elementor account. Connect it to start building on this site.',
								'elementor'
							) }
						</Typography>
					</Stack>
					<Stack gap={ 1.5 }>
						{ hasError && (
							<Typography variant="caption" color="error" role="alert">
								{ __( 'Something went wrong. Please try again.', 'elementor' ) }
							</Typography>
						) }
						<Button
							ref={ connectButtonRef }
							fullWidth
							variant="contained"
							color="accent"
							href={ connectUrl }
						>
							{ __( 'Connect', 'elementor' ) }
						</Button>
					</Stack>
				</Stack>
			</Stack>
		</Fade>
	);
}
