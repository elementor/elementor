import * as React from 'react';
import { useState } from 'react';
import { Box, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { ExpandableDescription } from './expandable-description';
import { ImageThumbnails } from './image-thumbnails';
import { Section } from './section';
import { WhatHappensNext } from './what-happens-next';
import { WidgetImage } from './widget-image';

const THUMBNAIL_SIZE = 40;
const NEXT_STEP_WIDTH = 344;

export function ImportWidgetDetails( { widget }: { widget: LibraryWidget } ) {
	const [ imageIndex, setImageIndex ] = useState( 0 );
	const { title, images, description } = widget;

	return (
		<Stack direction="row" sx={ { width: '100%' } }>
			<Stack gap={ 2 } sx={ { flex: 1, minWidth: 0, overflowY: 'auto', px: 3, py: 2 } }>
				<Section title={ __( 'Name', 'elementor' ) }>
					<Typography variant="subtitle1" component="p" color="text.primary">
						{ title }
					</Typography>
				</Section>
				<Stack direction="row" gap={ 1 }>
					<Box sx={ { flex: 1, minWidth: 0 } }>
						<WidgetImage title={ title } images={ images } index={ imageIndex } />
					</Box>
					<ImageThumbnails
						images={ images }
						selectedIndex={ imageIndex }
						onSelect={ setImageIndex }
						width={ THUMBNAIL_SIZE }
						height={ THUMBNAIL_SIZE }
						direction="column"
						gap={ 1 }
					/>
				</Stack>
				<Section title={ __( 'Description', 'elementor' ) }>
					<ExpandableDescription>{ description }</ExpandableDescription>
				</Section>
			</Stack>
			<Box sx={ { width: NEXT_STEP_WIDTH, flexShrink: 0, p: 3, bgcolor: 'action.hover' } }>
				<WhatHappensNext />
			</Box>
		</Stack>
	);
}
