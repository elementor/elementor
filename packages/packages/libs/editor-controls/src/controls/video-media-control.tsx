import * as React from 'react';
import { Card, CardMedia, CardOverlay, CircularProgress } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { type ControlVariant } from '../utils/types';
import { type MutedPreview } from './compact-media-bar';
import { MediaSelectActions } from './media-select-actions';
import { TILES_GRADIENT_FORMULA } from './svg-media-control';
import { useVideoMediaActions } from './use-video-media-actions';
import { VideoMediaCompact } from './video-media-compact';

const PLACEHOLDER_IMAGE = window.elementorCommon?.config?.urls?.assets + '/shapes/play-triangle.svg';

type VideoMediaControlProps = {
	label?: string;
	controlVariant?: ControlVariant;
	// Compact variant only: an optional last cell of the bar, e.g. a "None" choice.
	endCell?: React.ReactNode;
	// Compact variant only: the element doesn't show the video right now (e.g. its part is hidden).
	mutedPreview?: MutedPreview | null;
};

export const VideoMediaControl = createControl(
	( { label = __( 'Video', 'elementor' ), controlVariant, endCell, mutedPreview }: VideoMediaControlProps ) =>
		controlVariant === 'compact' ? (
			<VideoMediaCompactControl label={ label } endCell={ endCell } mutedPreview={ mutedPreview } />
		) : (
			<VideoMediaCardControl label={ label } />
		)
);

type VideoMediaCompactControlProps = { label: string; endCell?: React.ReactNode; mutedPreview?: MutedPreview | null };

const VideoMediaCompactControl = ( { label, endCell, mutedPreview }: VideoMediaCompactControlProps ) => {
	const { previewUrl, isFetching, onSelect, onUpload, onInsertUrl } = useVideoMediaActions();

	return (
		<VideoMediaCompact
			label={ label }
			previewUrl={ previewUrl }
			isFetching={ isFetching }
			onSelect={ onSelect }
			onUpload={ onUpload }
			onInsertUrl={ onInsertUrl }
			endCell={ endCell }
			mutedPreview={ mutedPreview }
		/>
	);
};

const VideoMediaCardControl = ( { label }: { label: string } ) => {
	const { videoUrl, isFetching, onSelect, onUpload, onInsertUrl } = useVideoMediaActions();

	return (
		<ControlActions>
			<Card variant="outlined">
				<CardMedia
					sx={ {
						height: 140,
						backgroundColor: 'white',
						backgroundSize: '8px 8px',
						backgroundPosition: '0 0, 4px 4px',
						backgroundRepeat: 'repeat',
						backgroundImage: `${ TILES_GRADIENT_FORMULA }, ${ TILES_GRADIENT_FORMULA }`,
						display: 'flex',
						justifyContent: 'center',
						alignItems: 'center',
					} }
				>
					<VideoPreview isFetching={ isFetching } videoUrl={ videoUrl } />
				</CardMedia>
				<CardOverlay>
					<MediaSelectActions
						label={ label }
						onSelect={ onSelect }
						onUpload={ onUpload }
						onInsertUrl={ onInsertUrl }
					/>
				</CardOverlay>
			</Card>
		</ControlActions>
	);
};

const VideoPreview = ( { isFetching = false, videoUrl }: { isFetching?: boolean; videoUrl?: string | null } ) => {
	if ( isFetching ) {
		return <CircularProgress />;
	}

	if ( videoUrl ) {
		return (
			<video
				aria-label={ __( 'Video preview', 'elementor' ) }
				src={ videoUrl }
				muted
				preload="metadata"
				style={ {
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					pointerEvents: 'none',
				} }
			/>
		);
	}
	return <img src={ PLACEHOLDER_IMAGE } alt="No video selected" />;
};
