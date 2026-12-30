import * as React from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { Box, Button, type ButtonProps, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export function ImportButton( props: ButtonProps ) {
	const { isAdmin, capabilities } = useCurrentUserCapabilities();
	const isForbidden = Boolean( capabilities ) && ! isAdmin;

	const button = (
		<Button color="secondary" { ...props } disabled={ isForbidden }>
			{ __( 'Import to site', 'elementor' ) }
		</Button>
	);

	if ( ! isForbidden ) {
		return button;
	}

	return (
		<Tooltip title={ __( 'Only admins can import widgets', 'elementor' ) } describeChild>
			<Box component="span" sx={ { display: 'block', width: props.fullWidth ? '100%' : 'auto' } }>
				{ button }
			</Box>
		</Tooltip>
	);
}
