import * as React from 'react';
import { forwardRef } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getGridWidth } from '../consts';
import { ScrollArea } from './scroll-area';

const CONTENT_SX = {
	mx: 'auto',
	maxWidth: getGridWidth( 2 ),
	'@media (min-width: 1600px)': { maxWidth: getGridWidth( 3 ) },
	'@media (min-width: 2200px)': { maxWidth: getGridWidth( 4 ) },
};

export const LibraryLayout = forwardRef< HTMLDivElement, React.PropsWithChildren >( ( { children }, ref ) => {
	return (
		<ScrollArea ref={ ref }>
			<Box sx={ CONTENT_SX }>
				<Typography variant="h4" component="h2" color="text.primary">
					{ __( 'Widgets library', 'elementor' ) }
				</Typography>
				<Typography variant="body1" color="text.secondary" sx={ { mt: 1, mb: 3 } }>
					{ __( 'Find ready-made widgets for your site.', 'elementor' ) }
				</Typography>
				{ children }
			</Box>
		</ScrollArea>
	);
} );
