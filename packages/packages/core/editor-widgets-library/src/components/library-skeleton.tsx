import * as React from 'react';
import { Card, CardContent, Skeleton } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';
import { WidgetsGrid } from './widgets-grid';

const SKELETON_CARD_IDS = [ 1, 2, 3, 4, 5, 6, 7, 8 ];

export function LibrarySkeleton() {
	return (
		<WidgetsGrid role="status" aria-label={ __( 'Loading widgets', 'elementor' ) }>
			{ SKELETON_CARD_IDS.map( ( id ) => (
				<Card key={ id } variant="outlined">
					<Skeleton variant="rectangular" height="auto" sx={ { aspectRatio: IMAGE_ASPECT_RATIO } } />
					<CardContent>
						<Skeleton variant="text" width="60%" />
						<Skeleton variant="text" />
					</CardContent>
				</Card>
			) ) }
		</WidgetsGrid>
	);
}
