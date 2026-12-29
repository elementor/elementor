import * as React from 'react';
import { Box, Breadcrumbs, Link, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { RequiredVersionChip } from './required-version-chip';
import { ScrollArea } from './scroll-area';
import { WidgetDetails } from './widget-details';
import { WidgetGallery } from './widget-gallery';

const COLUMN_SX = { width: '100%', maxWidth: 1000, mx: 'auto' };

type WidgetPageProps = {
	widget: LibraryWidget;
	onBack: () => void;
};

export function WidgetPage( { widget, onBack }: WidgetPageProps ) {
	const { title, images } = widget;

	return (
		<>
			<Box sx={ { ...COLUMN_SX, pb: 2 } }>
				<Breadcrumbs aria-label={ __( 'Breadcrumb', 'elementor' ) }>
					<Link
						// eslint-disable-next-line jsx-a11y/no-autofocus -- the card that had the focus is gone once the page opens.
						autoFocus
						component="button"
						variant="body2"
						color="text.secondary"
						underline="hover"
						onClick={ onBack }
					>
						{ __( 'Widgets library', 'elementor' ) }
					</Link>
					<Typography variant="body2" color="text.primary" aria-current="page">
						{ title }
					</Typography>
				</Breadcrumbs>
				<Stack direction="row" alignItems="center" flexWrap="wrap" gap={ 1 } sx={ { mt: 2 } }>
					<Typography variant="h4" component="h2" color="text.primary">
						{ title }
					</Typography>
					<RequiredVersionChip widget={ widget } />
				</Stack>
			</Box>
			<ScrollArea>
				<Stack gap={ 5 } sx={ COLUMN_SX }>
					<WidgetGallery title={ title } images={ images } />
					<WidgetDetails widget={ widget } />
				</Stack>
			</ScrollArea>
		</>
	);
}
