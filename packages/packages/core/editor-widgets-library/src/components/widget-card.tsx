import * as React from 'react';
import { useId } from 'react';
import { Box, Card, CardActionArea, Stack, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { IMAGE_ASPECT_RATIO } from '../consts';
import { type LibraryWidget } from '../types';
import { RequiredVersionChip } from './required-version-chip';

const DESCRIPTION_MAX_LINES = 2;

const CLAMPED_DESCRIPTION_SX = {
	display: '-webkit-box',
	WebkitLineClamp: DESCRIPTION_MAX_LINES,
	WebkitBoxOrient: 'vertical',
	overflow: 'hidden',
};

type WidgetCardProps = {
	widget: LibraryWidget;
	shouldFocus: boolean;
	onClick: () => void;
};

export function WidgetCard( { widget, shouldFocus, onClick }: WidgetCardProps ) {
	const titleId = useId();
	const descriptionId = useId();
	const { title, description, images } = widget;
	const [ cover ] = images;

	return (
		<Card variant="outlined">
			<CardActionArea
				// eslint-disable-next-line jsx-a11y/no-autofocus -- returns the focus to the card its page was opened from.
				autoFocus={ shouldFocus }
				aria-labelledby={ titleId }
				aria-describedby={ descriptionId }
				onClick={ onClick }
				sx={ { height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' } }
			>
				<Box sx={ { aspectRatio: IMAGE_ASPECT_RATIO, bgcolor: 'action.hover', overflow: 'hidden' } }>
					{ cover && (
						<Box
							component="img"
							src={ cover }
							alt={ sprintf(
								/* translators: %s: widget title. */
								__( 'Preview of %s', 'elementor' ),
								title
							) }
							loading="lazy"
							sx={ { display: 'block', width: '100%', height: '100%', objectFit: 'cover' } }
						/>
					) }
				</Box>
				<Stack gap={ 1 } alignItems="flex-start" sx={ { p: 2, flexGrow: 1 } }>
					<Typography id={ titleId } variant="subtitle2" component="span" color="text.primary">
						{ title }
					</Typography>
					<Stack id={ descriptionId } gap={ 1 } alignItems="flex-start">
						<Typography
							variant="body2"
							component="span"
							color="text.secondary"
							sx={ CLAMPED_DESCRIPTION_SX }
						>
							{ description }
						</Typography>
						<RequiredVersionChip widget={ widget } />
					</Stack>
				</Stack>
			</CardActionArea>
		</Card>
	);
}
