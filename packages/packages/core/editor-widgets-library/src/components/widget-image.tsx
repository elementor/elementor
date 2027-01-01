import * as React from 'react';
import { Image } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';

type WidgetImageProps = {
	title: string;
	images: string[];
	index: number;
};

export function WidgetImage( { title, images, index }: WidgetImageProps ) {
	return (
		<Image
			variant="rounded"
			src={ images[ index ] }
			alt={ sprintf(
				/* translators: 1: widget title, 2: image number, 3: number of images. */
				__( '%1$s, image %2$d of %3$d', 'elementor' ),
				title,
				index + 1,
				images.length
			) }
			sx={ {
				display: 'block',
				width: '100%',
				aspectRatio: IMAGE_ASPECT_RATIO,
				objectFit: 'contain',
				bgcolor: 'action.hover',
			} }
		/>
	);
}
