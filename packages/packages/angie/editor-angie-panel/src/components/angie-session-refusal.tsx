import * as React from 'react';
import {
	type AngieSessionRefusal,
	getAngieSessionInfo,
	HIGHEST_ANGIE_PLAN,
} from '@elementor/editor-angie-sdk';
import { AngieIcon } from '@elementor/icons';
import { Button, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

type Props = {
	refusal: AngieSessionRefusal;
	onReconnect: () => void;
	onRetry: () => void;
};

const MESSAGES: Record< AngieSessionRefusal, { title: string; description: string } > = {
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

const openLink = ( url?: string ) => url && window.open( url, '_blank', 'noopener,noreferrer' );

export function AngieSessionRefusalState( { refusal, onReconnect, onRetry }: Props ) {
	const { title, description } = MESSAGES[ refusal ];
	const credits = getAngieSessionInfo()?.credits;
	const isHighestPlan = credits?.plan.toLowerCase() === HIGHEST_ANGIE_PLAN;
	const showUpgrade =
		!! credits?.upgradeUrl &&
		( refusal === 'subscription-required' || ( refusal === 'out-of-credits' && ! isHighestPlan ) );
	const showTopup = refusal === 'out-of-credits' && !! credits?.topupUrl;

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
				{ showUpgrade && (
					<Button variant="contained" onClick={ () => openLink( credits?.upgradeUrl ) }>
						{ __( 'Upgrade', 'elementor' ) }
					</Button>
				) }
				{ showTopup && (
					<Button variant="outlined" onClick={ () => openLink( credits?.topupUrl ) }>
						{ __( 'Buy credits', 'elementor' ) }
					</Button>
				) }
				{ refusal === 'reconnect' && (
					<Button variant="contained" onClick={ onReconnect }>
						{ __( 'Reconnect', 'elementor' ) }
					</Button>
				) }
				{ refusal === 'unavailable' && (
					<Button variant="contained" onClick={ onRetry }>
						{ __( 'Try again', 'elementor' ) }
					</Button>
				) }
			</Stack>
		</Stack>
	);
}
