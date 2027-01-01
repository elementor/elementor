import * as React from 'react';
import { CardMedia } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';
import { type LibraryWidget } from '../types';

export function WidgetCover( { widget: { title, images } }: { widget: LibraryWidget } ) {
	const [ cover ] = images;

	return (
		<CardMedia
			component="img"
			image={ cover }
			alt={ sprintf(
				/* translators: %s: widget title. */
				__( 'Preview of %s', 'elementor' ),
				title
			) }
			loading="lazy"
			sx={ { aspectRatio: IMAGE_ASPECT_RATIO, bgcolor: 'action.hover' } }
		/>
	);
}
