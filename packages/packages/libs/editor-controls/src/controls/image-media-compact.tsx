import * as React from 'react';
import { useRef, useState } from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { ArrowsMaximizeIcon, LinkIcon, PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, CircularProgress, Menu, styled } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalTooltip } from '../components/conditional-tooltip';
import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';

const COMPACT_TOGGLE_SIZE = 'tiny';
const COMPACT_LOADER_SIZE = 12;

// The bar has five cells: the image (two cells), Upload, Insert URL and Resolution.
const IMAGE_CELL_SPAN = 2;
const SRC_CELLS = 4;
const SIZE_CELLS = 1;

// Each cell is a quarter of the control column, like the toggle button groups (e.g. Align self).
// The control column is half of the row minus the 16px gap, so five cells take `(100% - 16px) * 5 / 8`.
export const COMPACT_GROUP_WIDTH = `calc((100% - 16px) * ${ SRC_CELLS + SIZE_CELLS } / 8)`;
// The same height as the toggle button groups, borders included.
const COMPACT_GROUP_HEIGHT = 28;

// Tooltips open below the bar so they don't cover the control actions (dynamic tags) that float above it.
const TOOLTIP_PLACEMENT = 'bottom';

const SELECT_IMAGE_LABEL = __( 'Select Image', 'elementor' );
const UPLOAD_LABEL = __( 'Upload', 'elementor' );
const INSERT_URL_LABEL = __( 'Insert URL', 'elementor' );
const RESOLUTION_LABEL = __( 'Resolution', 'elementor' );

export const ImageCompactGroup = styled( 'div' )( ( { theme } ) => ( {
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	boxSizing: 'border-box',
	display: 'flex',
	flexShrink: 0,
	height: COMPACT_GROUP_HEIGHT,
	overflow: 'hidden',
	width: COMPACT_GROUP_WIDTH,
} ) );

// While a dynamic tag replaces the image cells, Resolution stays on its own beside it.
export const ImageCompactDynamicRow = styled( 'div' )( {
	alignItems: 'center',
	display: 'flex',
	flexShrink: 0,
	gap: '8px',
	minWidth: 0,
	width: COMPACT_GROUP_WIDTH,
	'& > :first-of-type': {
		flex: `${ SRC_CELLS } 1 0`,
		minWidth: 0,
	},
} );

export const ImageSizeCompactGroup = styled( ImageCompactGroup )( {
	flex: `${ SIZE_CELLS } 1 0`,
	width: 'auto',
	'& > *::before': { display: 'none' },
} );

// Dividers are drawn over the cell's edge, so they don't take width and every cell stays the same size.
const dividerStyle = ( color: string ) =>
	( {
		backgroundColor: color,
		content: '""',
		insetBlock: 0,
		insetInlineStart: 0,
		position: 'absolute',
		width: '1px',
		zIndex: 1,
	} ) as const;

const CompactSegmentCell = styled( 'div' )( ( { theme } ) => ( {
	display: 'flex',
	minWidth: 0,
	position: 'relative',
	'&:not( :first-of-type )::before': dividerStyle( theme.palette.divider ),
	// Tooltip wrappers sit between the cell and the button, so stretch them to fill the cell.
	'& > *': {
		display: 'flex',
		flex: '1 1 0',
		minWidth: 0,
	},
	'& .MuiToggleButton-root': {
		border: 'none',
		borderRadius: 0,
		flex: '1 1 0',
		height: '100%',
		minWidth: 0,
		width: '100%',
	},
} ) );

const SrcCells = styled( 'div' )( {
	display: 'grid',
	flex: `${ SRC_CELLS } 1 0`,
	gridTemplateColumns: `repeat(${ SRC_CELLS }, minmax(0, 1fr))`,
	minWidth: 0,
} );

const SizeCell = styled( CompactSegmentCell )( ( { theme } ) => ( {
	flex: `${ SIZE_CELLS } 1 0`,
	// The Resolution cell sits outside the src cells (it binds `size`), so it always draws its divider.
	'&::before': dividerStyle( theme.palette.divider ),
} ) );

type ImageSrcCompactProps = {
	src: string | null;
	isFetching: boolean;
	onSelect: () => void;
	onUpload: () => void;
	onInsertUrl: () => void;
	label: string;
	// The Resolution cell. It binds `size`, so the caller renders it with its own prop context.
	sizeCell: React.ReactNode;
};

// The control actions (dynamic tags) wrap the whole bar so they sit at its end, like on other controls.
// They attach their hover handlers to their direct child, so that child must be a DOM element.
export const ImageSrcCompact = ( {
	src,
	isFetching,
	onSelect,
	onUpload,
	onInsertUrl,
	label,
	sizeCell,
}: ImageSrcCompactProps ) => (
	<ControlActions>
		<ImageCompactGroup role="group" aria-label={ label }>
			<SrcCells>
				<CompactSegmentCell sx={ { gridColumn: `span ${ IMAGE_CELL_SPAN }` } }>
					<ConditionalTooltip label={ SELECT_IMAGE_LABEL } placement={ TOOLTIP_PLACEMENT } showTooltip>
						<StyledToggleButton
							value="select"
							aria-label={ SELECT_IMAGE_LABEL }
							size={ COMPACT_TOGGLE_SIZE }
							isPlaceholder={ false }
							selected={ false }
							onClick={ onSelect }
							sx={ { overflow: 'hidden', p: 0 } }
						>
							<ImagePreview src={ src } isFetching={ isFetching } />
						</StyledToggleButton>
					</ConditionalTooltip>
				</CompactSegmentCell>
				<CompactSegmentCell>
					<ConditionalTooltip label={ UPLOAD_LABEL } placement={ TOOLTIP_PLACEMENT } showTooltip>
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
					</ConditionalTooltip>
				</CompactSegmentCell>
				<CompactSegmentCell>
					<ConditionalTooltip label={ INSERT_URL_LABEL } placement={ TOOLTIP_PLACEMENT } showTooltip>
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
					</ConditionalTooltip>
				</CompactSegmentCell>
			</SrcCells>
			{ sizeCell }
		</ImageCompactGroup>
	</ControlActions>
);

const ImagePreview = ( { src, isFetching }: { src: string | null; isFetching: boolean } ) => {
	if ( isFetching ) {
		return <CircularProgress size={ COMPACT_LOADER_SIZE } color="inherit" />;
	}

	if ( ! src ) {
		return <PlusIcon fontSize={ COMPACT_TOGGLE_SIZE } />;
	}

	return (
		<Box
			component="img"
			src={ src }
			alt=""
			sx={ {
				display: 'block',
				// Out of the flow, so the image's own height never stretches the bar.
				inset: 0,
				height: '100%',
				objectFit: 'cover',
				objectPosition: 'center',
				position: 'absolute',
				width: '100%',
			} }
		/>
	);
};

export type ImageSizeOption = { label: string; value: string };

type ImageSizeCompactProps = {
	options: ImageSizeOption[];
	value: string | null;
	// What the tooltip shows: the rendered pixels when known, otherwise the size name.
	summary: string;
	disabled?: boolean;
	onChange: ( value: string ) => void;
};

export const ImageSizeCompact = ( { options, value, summary, disabled, onChange }: ImageSizeCompactProps ) => {
	// The menu anchors to the cell, which stays mounted: the button remounts when its tooltip is turned off.
	const anchorRef = useRef< HTMLDivElement >( null );
	const [ isOpen, setIsOpen ] = useState( false );
	const ariaLabel = `${ RESOLUTION_LABEL }: ${ summary }`;

	return (
		<SizeCell ref={ anchorRef }>
			<ConditionalTooltip label={ summary } placement={ TOOLTIP_PLACEMENT } showTooltip={ ! isOpen }>
				<StyledToggleButton
					value="resolution"
					aria-label={ ariaLabel }
					aria-haspopup="menu"
					aria-expanded={ isOpen }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ false }
					selected={ isOpen }
					disabled={ disabled || options.length === 0 }
					onClick={ () => setIsOpen( true ) }
				>
					<ArrowsMaximizeIcon fontSize={ COMPACT_TOGGLE_SIZE } />
				</StyledToggleButton>
			</ConditionalTooltip>
			<Menu
				anchorEl={ () => anchorRef.current as HTMLDivElement }
				open={ isOpen }
				onClose={ () => setIsOpen( false ) }
				anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: 'right' } }
				MenuListProps={ { 'aria-label': RESOLUTION_LABEL } }
			>
				{ options.map( ( option ) => (
					<MenuListItem
						key={ option.value }
						selected={ option.value === value }
						onClick={ () => {
							onChange( option.value );
							setIsOpen( false );
						} }
					>
						{ option.label }
					</MenuListItem>
				) ) }
			</Menu>
		</SizeCell>
	);
};
