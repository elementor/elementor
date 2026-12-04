import * as React from 'react';
import { Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export function CompositeWidgetsEmptyState() {
	return (
		<Typography variant="caption" color="text.secondary">
			{ __( 'No saved widgets yet.', 'elementor' ) }
		</Typography>
	);
}
