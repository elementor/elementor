import * as React from 'react';
import { forwardRef } from 'react';
import { Box, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getContentWidth, SIDEBAR_GAP, SIDEBAR_WIDTH } from '../consts';
import { ScrollArea } from './scroll-area';

const TOOLBAR_HEIGHT = 40;

const CONTENT_SX = {
	mx: 'auto',
	maxWidth: getContentWidth( 2 ),
	'@media (min-width: 1640px)': { maxWidth: getContentWidth( 3 ) },
	'@media (min-width: 2200px)': { maxWidth: getContentWidth( 4 ) },
};

type LibraryLayoutProps = React.PropsWithChildren< {
	sidebar?: React.ReactNode;
	toolbar?: React.ReactNode;
} >;

export const LibraryLayout = forwardRef< HTMLDivElement, LibraryLayoutProps >(
	( { sidebar, toolbar, children }, ref ) => {
		return (
			<ScrollArea ref={ ref }>
				<Box sx={ CONTENT_SX }>
					<Typography variant="h4" component="h2" color="text.primary">
						{ __( 'Widgets library', 'elementor' ) }
					</Typography>
					<Typography variant="body1" color="text.secondary" sx={ { mt: 1, mb: 3 } }>
						{ __( 'Find ready-made widgets for your site.', 'elementor' ) }
					</Typography>
					{ sidebar ? (
						<>
							<Box sx={ { minHeight: TOOLBAR_HEIGHT } }>{ toolbar }</Box>
							<Stack direction="row" sx={ { gap: `${ SIDEBAR_GAP }px` } }>
								<Box sx={ { width: SIDEBAR_WIDTH, flexShrink: 0 } }>{ sidebar }</Box>
								<Box sx={ { flexGrow: 1, minWidth: 0 } }>{ children }</Box>
							</Stack>
						</>
					) : (
						children
					) }
				</Box>
			</ScrollArea>
		);
	}
);
