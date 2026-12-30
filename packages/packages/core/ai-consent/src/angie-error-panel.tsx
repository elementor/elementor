import * as React from 'react';
import { AngieIcon } from '@elementor/icons';
import { Box, Button, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { AngieTopBar } from './angie-top-bar';

type AngieErrorPanelProps = {
	onClose?: () => void;
	onRetry: () => void;
};

export function AngieErrorPanel( { onClose, onRetry }: AngieErrorPanelProps ) {
	return (
		<Stack height="100%">
			<AngieTopBar onClose={ onClose } />
			<Stack flex={ 1 } justifyContent="center" alignItems="center" textAlign="center" gap={ 2 } p={ 3 }>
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
					{ __( 'Something went wrong', 'elementor' ) }
				</Typography>
				<Typography variant="body2" color="text.secondary">
					{ __( "We couldn't start your AI session. Please try again.", 'elementor' ) }
				</Typography>
				<Button variant="contained" size="small" onClick={ onRetry }>
					{ __( 'Try again', 'elementor' ) }
				</Button>
			</Stack>
		</Stack>
	);
}
