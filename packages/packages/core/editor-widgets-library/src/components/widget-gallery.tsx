import * as React from 'react';
import { useState } from 'react';
import { Box, ButtonBase, Stack } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';

const THUMBNAIL_WIDTH = 152;

const IMAGE_SX = {
	display: 'block',
	width: '100%',
	aspectRatio: IMAGE_ASPECT_RATIO,
	objectFit: 'contain',
	bgcolor: 'action.hover',
};

type WidgetGalleryProps = {
	title: string;
	images: string[];
};

export function WidgetGallery( { title, images }: WidgetGalleryProps ) {
	const [ selectedIndex, setSelectedIndex ] = useState( 0 );

	return (
		<Stack gap={ 3 }>
			<Box
				component="img"
				src={ images[ selectedIndex ] }
				alt={ sprintf(
					/* translators: 1: widget title, 2: image number, 3: number of images. */
					__( '%1$s, image %2$d of %3$d', 'elementor' ),
					title,
					selectedIndex + 1,
					images.length
				) }
				sx={ { ...IMAGE_SX, borderRadius: 2 } }
			/>
			{ images.length > 1 && (
				<Stack direction="row" flexWrap="wrap" gap={ 2 }>
					{ images.map( ( image, index ) => (
						<ButtonBase
							key={ image }
							focusRipple
							aria-pressed={ index === selectedIndex }
							aria-label={ sprintf(
								/* translators: 1: image number, 2: number of images. */
								__( 'Show image %1$d of %2$d', 'elementor' ),
								index + 1,
								images.length
							) }
							onClick={ () => setSelectedIndex( index ) }
							sx={ {
								width: THUMBNAIL_WIDTH,
								border: 1,
								borderColor: index === selectedIndex ? 'text.primary' : 'divider',
								borderRadius: 2,
								overflow: 'hidden',
								opacity: index === selectedIndex ? 1 : 0.6,
								'&:hover, &.Mui-focusVisible': { opacity: 1 },
							} }
						>
							<Box component="img" src={ image } alt="" sx={ IMAGE_SX } />
						</ButtonBase>
					) ) }
				</Stack>
			) }
		</Stack>
	);
}
