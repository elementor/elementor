import * as React from 'react';
import { Box, ButtonBase, Stack, type StackProps } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

const UNSELECTED_OPACITY = 0.6;

type ImageThumbnailsProps = {
	images: string[];
	selectedIndex: number;
	onSelect: ( index: number ) => void;
	width: number;
	height: number;
	direction: StackProps[ 'direction' ];
	gap: number;
};

export function ImageThumbnails( {
	images,
	selectedIndex,
	onSelect,
	width,
	height,
	direction,
	gap,
}: ImageThumbnailsProps ) {
	if ( images.length < 2 ) {
		return null;
	}

	return (
		<Stack direction={ direction } gap={ gap } flexWrap={ direction === 'row' ? 'wrap' : 'nowrap' }>
			{ images.map( ( image, index ) => {
				const isSelected = index === selectedIndex;

				return (
					<ButtonBase
						key={ image }
						aria-pressed={ isSelected }
						aria-label={ sprintf(
							/* translators: 1: image number, 2: number of images. */
							__( 'Show image %1$d of %2$d', 'elementor' ),
							index + 1,
							images.length
						) }
						onClick={ () => onSelect( index ) }
						sx={ {
							width,
							height,
							flexShrink: 0,
							overflow: 'hidden',
							borderRadius: 1,
							border: 1,
							borderColor: isSelected ? 'text.primary' : 'divider',
							opacity: isSelected ? 1 : UNSELECTED_OPACITY,
							'&:hover, &.Mui-focusVisible': { opacity: 1 },
							'&.Mui-focusVisible': { outline: '2px solid', outlineOffset: '2px' },
						} }
					>
						<Box
							component="img"
							src={ image }
							alt=""
							sx={ { width: '100%', height: '100%', objectFit: 'cover' } }
						/>
					</ButtonBase>
				);
			} ) }
		</Stack>
	);
}
