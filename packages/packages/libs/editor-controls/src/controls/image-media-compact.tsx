import * as React from 'react';
import { useRef, useState } from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { ArrowsMaximizeIcon, LinkIcon, PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, CircularProgress, Menu, styled, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { StyledToggleButton, StyledToggleButtonGroup } from '../components/control-toggle-button-group';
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

// The shared toggle button group draws the frame, the rounded ends and the dividers between the buttons.
export const ImageCompactGroup = styled( StyledToggleButtonGroup )( {
	display: 'grid',
	flexShrink: 0,
	gridTemplateColumns: `repeat(${ SRC_CELLS + SIZE_CELLS }, minmax(0, 1fr))`,
	height: COMPACT_GROUP_HEIGHT,
	width: COMPACT_GROUP_WIDTH,
	'& .MuiToggleButton-root': {
		height: '100%',
		minWidth: 0,
	},
} );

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
	gridTemplateColumns: 'minmax(0, 1fr)',
	width: 'auto',
} );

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
			<Tooltip title={ SELECT_IMAGE_LABEL } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
				<StyledToggleButton
					value="select"
					aria-label={ SELECT_IMAGE_LABEL }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ false }
					selected={ false }
					onClick={ onSelect }
					sx={ { gridColumn: `span ${ IMAGE_CELL_SPAN }`, overflow: 'hidden', p: 0, position: 'relative' } }
				>
					<ImagePreview src={ src } isFetching={ isFetching } />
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
	// The size set on this element, or null when it only inherits `placeholder` (e.g. a component instance).
	value: string | null;
	placeholder?: string | null;
	// What the tooltip shows: the rendered pixels when known, otherwise the size name.
	summary: string;
	disabled?: boolean;
	onChange: ( value: string ) => void;
};

export const ImageSizeCompact = ( {
	options,
	value,
	placeholder = null,
	summary,
	disabled,
	onChange,
}: ImageSizeCompactProps ) => {
	const anchorRef = useRef< HTMLButtonElement >( null );
	const [ isOpen, setIsOpen ] = useState( false );
	const ariaLabel = `${ RESOLUTION_LABEL }: ${ summary }`;
	// Inherited sizes look like the placeholders of other controls: greyed out, and not marked in the menu.
	const isPlaceholder = ! value && !! placeholder;

	return (
		<>
			{ /* An empty title hides the tooltip while the menu is open, without remounting the button. */ }
			<Tooltip title={ isOpen ? '' : summary } placement={ TOOLTIP_PLACEMENT } disableFocusListener>
				<StyledToggleButton
					ref={ anchorRef }
					value="resolution"
					aria-label={ ariaLabel }
					aria-haspopup="menu"
					aria-expanded={ isOpen }
					size={ COMPACT_TOGGLE_SIZE }
					isPlaceholder={ isPlaceholder && ! isOpen }
					selected={ isOpen }
					disabled={ disabled || options.length === 0 }
					onClick={ () => setIsOpen( true ) }
				>
					<ArrowsMaximizeIcon fontSize={ COMPACT_TOGGLE_SIZE } />
				</StyledToggleButton>
			</Tooltip>
			<Menu
				anchorEl={ () => anchorRef.current as HTMLButtonElement }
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
		</>
	);
};
