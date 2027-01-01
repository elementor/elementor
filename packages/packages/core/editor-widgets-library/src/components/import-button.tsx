import * as React from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { CheckIcon } from '@elementor/icons';
import { Box, Button, type ButtonProps, CircularProgress, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type ImportStatus } from '../types';

const LOADER_SIZE = 16;

type ImportButtonProps = ButtonProps & {
	status: ImportStatus;
};

export function ImportButton( { status, onClick, ...props }: ImportButtonProps ) {
	const { isAdmin, capabilities } = useCurrentUserCapabilities();
	const isForbidden = Boolean( capabilities ) && ! isAdmin;
	const isIdle = status === 'idle';

	const button = (
		// `aria-disabled` instead of `disabled`, so the button keeps the focus while its status changes.
		<Button
			color="secondary"
			{ ...props }
			disabled={ isForbidden }
			aria-disabled={ isIdle ? undefined : true }
			disableRipple={ ! isIdle }
			startIcon={ getStatusIcon( status ) }
			onClick={ isIdle ? onClick : undefined }
		>
			{ getStatusLabel( status ) }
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

function getStatusLabel( status: ImportStatus ) {
	switch ( status ) {
		case 'importing':
			return __( 'Importing', 'elementor' );
		case 'imported':
			return __( 'Imported', 'elementor' );
		case 'idle':
			return __( 'Import to site', 'elementor' );
	}
}

function getStatusIcon( status: ImportStatus ) {
	switch ( status ) {
		case 'importing':
			return <CircularProgress size={ LOADER_SIZE } color="inherit" aria-hidden="true" />;
		case 'imported':
			return <CheckIcon />;
		case 'idle':
			return null;
	}
}
