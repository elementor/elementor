import * as React from 'react';
import { useRef, useState } from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { ArrowsMaximizeIcon, LinkIcon, PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, CircularProgress, Menu, styled, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import {
	CompactMediaBar,
	getCompactMediaBarWidth,
	KEYBOARD_CLICK_DETAIL,
	MUTED_PREVIEW_OPACITY,
	type MutedPreview,
} from './compact-media-bar';

const COMPACT_TOGGLE_SIZE = 'tiny';
const COMPACT_LOADER_SIZE = 12;

// The bar has five cells: the image (two cells), Upload, Insert URL and Resolution, plus an optional end cell.
const IMAGE_CELL_SPAN = 2;
export const SRC_CELLS = 4;
const SIZE_CELLS = 1;

// Tooltips open below the bar so they don't cover the control actions (dynamic tags) that float above it.
const TOOLTIP_PLACEMENT = 'bottom';

const SELECT_IMAGE_LABEL = __( 'Select Image', 'elementor' );
const UPLOAD_LABEL = __( 'Upload', 'elementor' );
const INSERT_URL_LABEL = __( 'Insert URL', 'elementor' );
const RESOLUTION_LABEL = __( 'Resolution', 'elementor' );

export function getImageBarCells( hasEndCell: boolean ): number {
	return SRC_CELLS + SIZE_CELLS + ( hasEndCell ? 1 : 0 );
}

// While a dynamic tag replaces the image cells, Resolution (and the end cell) stay on their own beside it.
export const ImageCompactDynamicRow = styled( 'div', {
	shouldForwardProp: ( prop ) => prop !== 'cells',
} )< { cells: number } >( ( { cells } ) => ( {
	alignItems: 'center',
	display: 'flex',
	flexShrink: 0,
	gap: '8px',
	minWidth: 0,
	width: getCompactMediaBarWidth( cells ),
	'& > :first-of-type': {
		flex: `${ SRC_CELLS } 1 0`,
		minWidth: 0,
	},
} ) );

export const ImageSizeCompactGroup = styled( CompactMediaBar )( ( { cells } ) => ( {
	flex: `${ cells } 1 0`,
	width: 'auto',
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
	// An optional last cell, e.g. a "None" choice that removes the image from the element.
	endCell?: React.ReactNode;
	// The element doesn't show this image right now (e.g. its part is hidden): see `MutedPreview`.
	mutedPreview?: MutedPreview | null;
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
	endCell,
	mutedPreview = null,
}: ImageSrcCompactProps ) => {
	// A muted preview of an image restores that image; with nothing to restore the cell still opens the library.
	const restore = src ? mutedPreview : null;
	const selectLabel = restore?.label ?? SELECT_IMAGE_LABEL;

	return (
		<ControlActions>
			<CompactMediaBar role="group" aria-label={ label } cells={ getImageBarCells( Boolean( endCell ) ) }>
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
							gridColumn: `span ${ IMAGE_CELL_SPAN }`,
							overflow: 'hidden',
							p: 0,
							position: 'relative',
						} }
					>
						<ImagePreview src={ src } isFetching={ isFetching } isMuted={ Boolean( restore ) } />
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
				{ endCell }
			</CompactMediaBar>
		</ControlActions>
	);
};

type ImagePreviewProps = { src: string | null; isFetching: boolean; isMuted: boolean };

const ImagePreview = ( { src, isFetching, isMuted }: ImagePreviewProps ) => {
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
				opacity: isMuted ? MUTED_PREVIEW_OPACITY : undefined,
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
