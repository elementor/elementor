import * as React from 'react';
import { useMutation } from '@elementor/query';
import { Button, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { apiClient } from '../api';
import { LibraryMessage } from './library-message';

type LibraryConsentProps = {
	onAgree: () => void;
};

export function LibraryConsent( { onAgree }: LibraryConsentProps ) {
	const { mutate, isPending, isError } = useMutation( {
		mutationFn: apiClient.giveConsent,
		onSuccess: onAgree,
	} );

	return (
		<LibraryMessage
			title={ __( 'Load widgets from Elementor', 'elementor' ) }
			description={ __(
				"The widgets library loads its list and images from Elementor's servers. Your site and browser will connect to them when you use the library.",
				'elementor'
			) }
		>
			{ isError && (
				<Typography role="alert" variant="body2" color="error">
					{ __( 'Your choice could not be saved. Try again.', 'elementor' ) }
				</Typography>
			) }
			<Button size="small" variant="contained" color="secondary" loading={ isPending } onClick={ () => mutate() }>
				{ __( 'Agree and continue', 'elementor' ) }
			</Button>
		</LibraryMessage>
	);
}
