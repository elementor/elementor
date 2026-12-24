import * as React from 'react';
import { LinkIcon, PlayerPlayFilledIcon, PlayerPlayIcon, UploadIcon } from '@elementor/icons';
import { Box, CircularProgress, styled, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { StyledToggleButton, StyledToggleButtonGroup } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';

const COMPACT_TOGGLE_SIZE = 'tiny';
const COMPACT_LOADER_SIZE = 12;
const PLAY_MARK_SIZE = 14;

// The bar has four grid cells: the video (two cells), Upload and Insert URL.
const VIDEO_CELL_SPAN = 2;
const GRID_CELLS = 4;
// Each cell matches an image bar cell, so the dividers line up when the two fields are stacked. The image row
// puts 16px between its label and bar, the two-column layout 8px, so the bar is 4px (half the difference)
// narrower than the control column.
const ALIGN_WITH_IMAGE_BAR_OFFSET = 4;
// The same height as the toggle button groups, borders included.
const COMPACT_GROUP_HEIGHT = 28;

// Tooltips open below the bar so they don't cover the control actions (dynamic tags) that float above it.
const TOOLTIP_PLACEMENT = 'bottom';

const SELECT_VIDEO_LABEL = __( 'Select video', 'elementor' );
const UPLOAD_LABEL = __( 'Upload', 'elementor' );
const INSERT_URL_LABEL = __( 'Insert URL', 'elementor' );

// The shared toggle button group draws the frame, the rounded ends and the dividers between the buttons.
const VideoCompactGroup = styled( StyledToggleButtonGroup )( {
	display: 'grid',
	gridTemplateColumns: `repeat(${ GRID_CELLS }, minmax(0, 1fr))`,
	height: COMPACT_GROUP_HEIGHT,
	marginInlineStart: 'auto',
	width: `calc(100% - ${ ALIGN_WITH_IMAGE_BAR_OFFSET }px)`,
	'& .MuiToggleButton-root': {
		height: '100%',
		minWidth: 0,
	},
} );

type VideoMediaCompactProps = {
	label: string;
	previewUrl: string | null;
	isFetching: boolean;
	onSelect: () => void;
	onUpload: () => void;
	onInsertUrl: () => void;
};

// The control actions (dynamic tags) wrap the whole bar so they sit at its end, like on other controls.
// They attach their hover handlers to their direct child, so that child must be a DOM element.
export const VideoMediaCompact = ( {
	label,
	previewUrl,
	isFetching,
	onSelect,
	onUpload,
	onInsertUrl,
}: VideoMediaCompactProps ) => (
	<ControlActions>
		<VideoCompactGroup role="group" aria-label={ label }>
			<Tooltip title={ SELECT_VIDEO_LABEL } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
				<StyledToggleButton
					value="select"
					aria-label={ SELECT_VIDEO_LABEL }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ false }
					selected={ false }
					onClick={ onSelect }
					sx={ { gridColumn: `span ${ VIDEO_CELL_SPAN }`, overflow: 'hidden', p: 0, position: 'relative' } }
				>
					<VideoPreview previewUrl={ previewUrl } isFetching={ isFetching } />
				</StyledToggleButton>
			</Tooltip>
			<Tooltip title={ UPLOAD_LABEL } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
				<StyledToggleButton
					value="upload"
					aria-label={ UPLOAD_LABEL }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ false }
					selected={ false }
					onClick={ onUpload }
				>
					<UploadIcon fontSize={ COMPACT_TOGGLE_SIZE } />
				</StyledToggleButton>
			</Tooltip>
			<Tooltip title={ INSERT_URL_LABEL } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
				<StyledToggleButton
					value="url"
					aria-label={ INSERT_URL_LABEL }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ false }
					selected={ false }
					onClick={ onInsertUrl }
				>
					<LinkIcon fontSize={ COMPACT_TOGGLE_SIZE } />
				</StyledToggleButton>
			</Tooltip>
		</VideoCompactGroup>
	</ControlActions>
);

const VideoPreview = ( { previewUrl, isFetching }: { previewUrl: string | null; isFetching: boolean } ) => {
	if ( isFetching ) {
		return <CircularProgress size={ COMPACT_LOADER_SIZE } color="inherit" />;
	}

	if ( ! previewUrl ) {
		return <PlayerPlayIcon fontSize={ COMPACT_TOGGLE_SIZE } />;
	}

	return (
		<>
			{ /* The first frame. If it can't load (e.g. some external hosts), the cell shows only the play mark. */ }
			<Box
				component="video"
				src={ previewUrl }
				muted
				preload="metadata"
				aria-label={ __( 'Video preview', 'elementor' ) }
				sx={ {
					display: 'block',
					// Out of the flow, so the video's own height never stretches the bar.
					inset: 0,
					height: '100%',
					objectFit: 'cover',
					pointerEvents: 'none',
					position: 'absolute',
					width: '100%',
				} }
			/>
			{ /* A small play mark, so the frame doesn't read as an image. */ }
			<Box
				aria-hidden
				sx={ {
					alignItems: 'center',
					bgcolor: 'rgba(0, 0, 0, 0.55)',
					borderRadius: '50%',
					color: 'common.white',
					display: 'flex',
					height: PLAY_MARK_SIZE,
					justifyContent: 'center',
					position: 'relative',
					width: PLAY_MARK_SIZE,
				} }
			>
				<PlayerPlayFilledIcon sx={ { fontSize: PLAY_MARK_SIZE - 6 } } />
			</Box>
		</>
	);
};
