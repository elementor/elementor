import * as React from 'react';
import { InfoCircleFilledIcon } from '@elementor/icons';
import { Alert, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export function PointerEventsNoneAlert() {
	return (
		<Alert
			color="secondary"
			size="small"
			icon={ <InfoCircleFilledIcon fontSize="tiny" /> }
			sx={ { mt: 1 } }
		>
			<Typography variant="caption" color="primary">
				{ __( "To keep the element editable, 'none' only applies on the front end", 'elementor' ) }
			</Typography>
		</Alert>
	);
}