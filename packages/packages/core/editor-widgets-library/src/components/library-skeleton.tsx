import * as React from 'react';
import { Box, Card, CardActions, CardContent, keyframes, Skeleton, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';
import { LibraryLayout } from './library-layout';
import { WidgetsGrid } from './widgets-grid';

const CARD_IDS = [ 1, 2, 3, 4, 5, 6, 7, 8 ];
const CATEGORY_IDS = [ 1, 2, 3, 4 ];
const CATEGORY_HEIGHT = 48;
const BUTTON_HEIGHT = 40;

const fadeIn = keyframes( { from: { opacity: 0 }, to: { opacity: 1 } } );

// A fast response replaces the skeleton before it becomes visible, so it doesn't flash.
const DELAYED_SX = { animation: `${ fadeIn } 200ms ease-in 400ms both` };

export function LibrarySkeleton() {
	return (
		<LibraryLayout sidebar={ <SidebarSkeleton /> }>
			<Box role="status" aria-label={ __( 'Loading widgets', 'elementor' ) } sx={ DELAYED_SX }>
				<WidgetsGrid>
					{ CARD_IDS.map( ( id ) => (
						<Card key={ id } variant="outlined">
							<Skeleton variant="rectangular" height="auto" sx={ { aspectRatio: IMAGE_ASPECT_RATIO } } />
							<CardContent>
								<Skeleton variant="text" width="60%" />
								<Skeleton variant="text" />
							</CardContent>
							<CardActions>
								<Skeleton variant="rounded" width="100%" height={ BUTTON_HEIGHT } />
							</CardActions>
						</Card>
					) ) }
				</WidgetsGrid>
			</Box>
		</LibraryLayout>
	);
}

function SidebarSkeleton() {
	return (
		<Stack gap={ 0.5 } sx={ DELAYED_SX }>
			{ CATEGORY_IDS.map( ( id ) => (
				<Stack key={ id } justifyContent="center" sx={ { height: CATEGORY_HEIGHT } }>
					<Skeleton variant="text" width="50%" />
				</Stack>
			) ) }
		</Stack>
	);
}
