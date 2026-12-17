import * as React from 'react';
import { Card, CardMedia, CardOverlay, CircularProgress, Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { MediaSelectActions } from './media-select-actions';
import { useImageMediaActions } from './use-image-media-actions';

type ImageMediaControlProps = {
	mediaTypes?: MediaType[];
	label?: string;
};

export const ImageMediaControl = createControl( ( { mediaTypes, label }: ImageMediaControlProps ) => {
	const groupLabel = label ?? __( 'Image', 'elementor' );
	const { src, isFetching, isDynamic, onSelect, onUpload, onInsertUrl } = useImageMediaActions( { mediaTypes } );

	return (
		<ControlActions>
			<Card variant="outlined">
				<CardMedia image={ src } sx={ { height: isDynamic ? 134 : 150 } }>
					{ isFetching ? (
						<Stack justifyContent="center" alignItems="center" width="100%" height="100%">
							<CircularProgress />
						</Stack>
					) : (
						<></>
					) }
				</CardMedia>
				<CardOverlay>
					<MediaSelectActions
						label={ groupLabel }
						onSelect={ onSelect }
						onUpload={ onUpload }
						onInsertUrl={ onInsertUrl }
					/>
				</CardOverlay>
			</Card>
		</ControlActions>
	);
} );
