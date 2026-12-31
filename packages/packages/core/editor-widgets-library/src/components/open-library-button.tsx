import * as React from 'react';
import { LibraryIcon } from '@elementor/icons';
import { Box, Button } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { openLibrary } from '../library-open-state';

export function OpenLibraryButton() {
	return (
		<Box sx={ { px: 2, py: 1.5 } }>
			<Button
				fullWidth
				size="small"
				variant="outlined"
				color="secondary"
				startIcon={ <LibraryIcon fontSize="tiny" /> }
				aria-haspopup="dialog"
				onClick={ openLibrary }
			>
				{ __( 'Open library', 'elementor' ) }
			</Button>
		</Box>
	);
}
