import * as React from 'react';
import { useState } from 'react';
import { Stack } from '@elementor/ui';

import { ImageThumbnails } from './image-thumbnails';
import { WidgetImage } from './widget-image';

const THUMBNAIL_WIDTH = 152;
const THUMBNAIL_HEIGHT = 96;

type WidgetGalleryProps = {
	title: string;
	images: string[];
};

export function WidgetGallery( { title, images }: WidgetGalleryProps ) {
	const [ selectedIndex, setSelectedIndex ] = useState( 0 );

	return (
		<Stack gap={ 3 }>
			<WidgetImage title={ title } images={ images } index={ selectedIndex } />
			<ImageThumbnails
				images={ images }
				selectedIndex={ selectedIndex }
				onSelect={ setSelectedIndex }
				width={ THUMBNAIL_WIDTH }
				height={ THUMBNAIL_HEIGHT }
				direction="row"
				gap={ 2 }
			/>
		</Stack>
	);
}
