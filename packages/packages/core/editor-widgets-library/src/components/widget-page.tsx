import * as React from 'react';
import { ArrowLeftIcon } from '@elementor/icons';
import { Box, Button, Stack, Typography, withDirection } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { RequiredVersionChip } from './required-version-chip';

const PAGE_MAX_WIDTH = 960;

const BackIcon = withDirection( ArrowLeftIcon );

type WidgetPageProps = {
	widget: LibraryWidget;
	onBack: () => void;
};

export function WidgetPage( { widget, onBack }: WidgetPageProps ) {
	const { title, description, images } = widget;

	return (
		<Stack gap={ 3 } alignItems="flex-start" sx={ { maxWidth: PAGE_MAX_WIDTH, mx: 'auto' } }>
			<Button
				// eslint-disable-next-line jsx-a11y/no-autofocus -- the card that had the focus is gone once the page opens.
				autoFocus
				size="small"
				color="secondary"
				startIcon={ <BackIcon fontSize="tiny" /> }
				onClick={ onBack }
			>
				{ __( 'Back', 'elementor' ) }
			</Button>
			<Stack direction="row" alignItems="center" flexWrap="wrap" gap={ 1 }>
				<Typography variant="h5" component="h3" color="text.primary">
					{ title }
				</Typography>
				<RequiredVersionChip widget={ widget } />
			</Stack>
			<Typography variant="body1" color="text.secondary" sx={ { whiteSpace: 'pre-wrap' } }>
				{ description }
			</Typography>
			{ images.map( ( image, index ) => (
				<Box
					key={ image }
					component="img"
					src={ image }
					alt={ sprintf(
						/* translators: 1: widget title, 2: image number, 3: number of images. */
						__( '%1$s, image %2$d of %3$d', 'elementor' ),
						title,
						index + 1,
						images.length
					) }
					sx={ { maxWidth: '100%', border: 1, borderColor: 'divider', borderRadius: 1 } }
				/>
			) ) }
		</Stack>
	);
}
