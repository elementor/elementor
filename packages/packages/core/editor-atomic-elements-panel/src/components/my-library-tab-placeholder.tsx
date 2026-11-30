import * as React from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export function MyLibraryTabPlaceholder() {
	return (
		<Box sx={ { px: 2, py: 6, textAlign: 'center' } }>
			<Typography variant="body2" color="text.secondary">
				{ __( 'My Library is coming soon.', 'elementor' ) }
			</Typography>
		</Box>
	);
}