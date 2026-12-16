import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { AiAssistantIntro } from './ai-assistant-intro';

type AngieConnectPanelProps = {
	connectUrl: string;
	onClose?: () => void;
	onConnected: () => void;
};

type ElementorConnectOptions = {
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

export function AngieConnectPanel( { connectUrl, onClose, onConnected }: AngieConnectPanelProps ) {
	const connectButtonRef = useRef< HTMLAnchorElement | null >( null );
	const [ hasError, setHasError ] = useState( false );

	useEffect( () => {
		const button = connectButtonRef.current;
		const jquery = ( globalThis as { jQuery?: JQueryElementorConnect & JQueryStaticWithConnect } ).jQuery;
		const elementorConnect = jquery?.fn?.elementorConnect;

		if ( ! button || ! jquery || ! elementorConnect ) {
			return;
		}

		jquery( button ).elementorConnect( {
			success: () => onConnected(),
			error: () => setHasError( true ),
		} );
	}, [ onConnected ] );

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
