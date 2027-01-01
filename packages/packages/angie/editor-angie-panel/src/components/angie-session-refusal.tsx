import * as React from 'react';
import { type AngieCta, type AngieSessionRefusal, type AngieSessionRefusalType } from '@elementor/editor-angie-sdk';
import { AngieIcon } from '@elementor/icons';
import { Button, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

type Props = {
	refusal: AngieSessionRefusal;
	onReconnect: () => void;
	onRetry: () => void;
};

const MESSAGES: Record< AngieSessionRefusalType, { title: string; description: string } > = {
	'out-of-credits': {
		title: __( "You're out of AI credits", 'elementor' ),
		description: __( 'Get more credits or upgrade your plan to keep using AI.', 'elementor' ),
	},
	'subscription-required': {
		title: __( "Your plan doesn't include AI", 'elementor' ),
		description: __( 'Upgrade your plan to start using AI.', 'elementor' ),
	},
	'not-connected': {
		title: __( 'Connect your account', 'elementor' ),
		description: __( 'Connect your Elementor account to use AI.', 'elementor' ),
	},
	reconnect: {
		title: __( 'Reconnect your account', 'elementor' ),
		description: __( 'Your account connection is no longer valid. Reconnect it to keep using AI.', 'elementor' ),
	},
	unavailable: {
		title: __( 'AI is temporarily unavailable', 'elementor' ),
		description: __( 'Something went wrong on our side. Try again in a few moments.', 'elementor' ),
	},
};

const CTA_LABELS: Record< AngieCta[ 'type' ], string > = {
	buy_credits: __( 'Buy credits', 'elementor' ),
	upgrade: __( 'Upgrade', 'elementor' ),
	go_pro: __( 'Go Pro', 'elementor' ),
};

export function AngieSessionRefusalState( { refusal: { type, ctas }, onReconnect, onRetry }: Props ) {
	const { title, description } = MESSAGES[ type ];

	return (
		<Stack height="100%" justifyContent="center" alignItems="center" textAlign="center" gap={ 2 } p={ 3 }>
			<AngieIcon fontSize="large" />
			<Typography variant="h6" fontWeight={ 600 }>
				{ title }
			</Typography>
			<Typography variant="body2" color="text.secondary">
				{ description }
			</Typography>
			<Stack direction="row" gap={ 1 }>
				{ ctas.map( ( cta ) => (
					<Button
						key={ cta.type }
						variant={ cta.type === 'buy_credits' ? 'outlined' : 'contained' }
						onClick={ () => window.open( cta.url, '_blank', 'noopener,noreferrer' ) }
					>
						{ CTA_LABELS[ cta.type ] }
					</Button>
				) ) }
				{ type === 'reconnect' && (
					<Button variant="contained" onClick={ onReconnect }>
						{ __( 'Reconnect', 'elementor' ) }
					</Button>
				) }
				{ type === 'unavailable' && (
					<Button variant="contained" onClick={ onRetry }>
						{ __( 'Try again', 'elementor' ) }
					</Button>
				) }
			</Stack>
		</Stack>
	);
}
