import * as React from 'react';
import { LinkIcon, PlayerPlayFilledIcon, PlayerPlayIcon, UploadIcon } from '@elementor/icons';
import { Box, CircularProgress, Stack, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ControlLabel } from '../components/control-label';
import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import { CompactMediaBar, KEYBOARD_CLICK_DETAIL, MUTED_PREVIEW_OPACITY, type MutedPreview } from './compact-media-bar';

const COMPACT_TOGGLE_SIZE = 'tiny';
const COMPACT_LOADER_SIZE = 12;
const PLAY_MARK_SIZE = 14;

// The bar has four cells: the video (two cells), Upload and Insert URL, plus an optional end cell.
const VIDEO_CELL_SPAN = 2;
const VIDEO_CELLS = 4;

// Tooltips open below the bar so they don't cover the control actions (dynamic tags) that float above it.
const TOOLTIP_PLACEMENT = 'bottom';

const SELECT_VIDEO_LABEL = __( 'Select video', 'elementor' );
const UPLOAD_LABEL = __( 'Upload', 'elementor' );
const INSERT_URL_LABEL = __( 'Insert URL', 'elementor' );

type VideoMediaCompactProps = {
	label: string;
	previewUrl: string | null;
	isFetching: boolean;
	onSelect: () => void;
	onUpload: () => void;
	onInsertUrl: () => void;
	// An optional last cell, e.g. a "None" choice that removes the video from the element.
	endCell?: React.ReactNode;
	// The element doesn't show this video right now (e.g. its part is hidden): see `MutedPreview`.
	mutedPreview?: MutedPreview | null;
};

// One row, like the compact image control: the label, then the bar. The two bars share their cell width, so
// the dividers line up when the two fields are stacked.
// The control actions (dynamic tags) wrap the whole bar so they sit at its end, like on other controls.
// They attach their hover handlers to their direct child, so that child must be a DOM element.
export const VideoMediaCompact = ( {
	label,
	previewUrl,
	isFetching,
	onSelect,
	onUpload,
	onInsertUrl,
	endCell,
	mutedPreview = null,
}: VideoMediaCompactProps ) => {
	// A muted preview of a video restores that video; with nothing to restore the cell still opens the library.
	const restore = previewUrl ? mutedPreview : null;
	const selectLabel = restore?.label ?? SELECT_VIDEO_LABEL;

	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlLabel>{ label }</ControlLabel>
			<ControlActions>
				<CompactMediaBar role="group" aria-label={ label } cells={ VIDEO_CELLS + ( endCell ? 1 : 0 ) }>
					<Tooltip title={ selectLabel } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
						<StyledToggleButton
							value="select"
							aria-label={ selectLabel }
							size={ COMPACT_TOGGLE_SIZE }
							isPlaceholder={ false }
							selected={ false }
							onClick={
								restore
									? ( event: React.MouseEvent ) =>
											restore.onRestore( event.detail === KEYBOARD_CLICK_DETAIL )
									: onSelect
							}
							sx={ {
								gridColumn: `span ${ VIDEO_CELL_SPAN }`,
								overflow: 'hidden',
								p: 0,
								position: 'relative',
							} }
						>
							<VideoPreview
								previewUrl={ previewUrl }
								isFetching={ isFetching }
								isMuted={ Boolean( restore ) }
							/>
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
					{ endCell }
				</CompactMediaBar>
			</ControlActions>
		</Stack>
	);
};

type VideoPreviewProps = { previewUrl: string | null; isFetching: boolean; isMuted: boolean };

const VideoPreview = ( { previewUrl, isFetching, isMuted }: VideoPreviewProps ) => {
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
					opacity: isMuted ? MUTED_PREVIEW_OPACITY : undefined,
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
					opacity: isMuted ? MUTED_PREVIEW_OPACITY : undefined,
					position: 'relative',
					width: PLAY_MARK_SIZE,
				} }
			>
				<PlayerPlayFilledIcon sx={ { fontSize: PLAY_MARK_SIZE - 6 } } />
			</Box>
		</>
	);
};
