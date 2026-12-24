import * as React from 'react';
import { useRef } from 'react';
import { imagePropTypeUtil, imageSrcPropTypeUtil, type PropValue, stringPropTypeUtil } from '@elementor/editor-props';
import { Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { PropKeyProvider, useBoundProp } from '../bound-prop-context';
import { ControlLabel } from '../components/control-label';
import { ControlPopoverAnchorProvider } from '../control-popover-anchor';
import { useControlReplacement } from '../control-replacements';
import { createControl } from '../create-control';
import { type MutedPreview } from './compact-media-bar';
import {
	getImageBarCells,
	ImageCompactDynamicRow,
	ImageSizeCompact,
	ImageSizeCompactGroup,
	type ImageSizeOption,
	ImageSrcCompact,
	SRC_CELLS,
} from './image-media-compact';
import { useImageMediaActions } from './use-image-media-actions';
import { formatImageDimensions, formatSizeLabelDimensions, useImageSizeDimensions } from './use-image-size-dimensions';

export const useImagePropContext = () => useBoundProp( imagePropTypeUtil );

type ImageCompactControlProps = {
	label: string;
	sizes: ImageSizeOption[];
	mediaTypes: MediaType[];
	endCell?: React.ReactNode;
	// The element doesn't show the image right now (e.g. its part is hidden): see `MutedPreview`.
	mutedPreview?: MutedPreview | null;
};

// One row: the label, then a bar with the image (opens the media library), Upload, Insert URL and Resolution,
// and an optional end cell. `src` and `size` stay separate bound controls, like the default image control: the
// control actions (dynamic tags) belong to `src`, and a dynamic tag replaces only the image cells while
// Resolution keeps working.
export const ImageCompactControl = ( {
	label,
	sizes,
	mediaTypes,
	endCell,
	mutedPreview,
}: ImageCompactControlProps ) => {
	const rowRef = useRef< HTMLDivElement >( null );

	return (
		<Stack ref={ rowRef } direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlLabel>{ label }</ControlLabel>
			<PropKeyProvider bind="src">
				<ImageSrcCompactSlot
					label={ label }
					mediaTypes={ mediaTypes }
					sizes={ sizes }
					endCell={ endCell }
					mutedPreview={ mutedPreview }
					rowRef={ rowRef }
				/>
			</PropKeyProvider>
		</Stack>
	);
};

type ImageSrcCompactProps = {
	label: string;
	mediaTypes: MediaType[];
	sizes: ImageSizeOption[];
	endCell?: React.ReactNode;
	mutedPreview?: MutedPreview | null;
};

type ImageSrcCompactSlotProps = ImageSrcCompactProps & {
	rowRef: React.RefObject< HTMLDivElement >;
};

const ImageSrcCompactSlot = ( {
	label,
	mediaTypes,
	sizes,
	endCell,
	mutedPreview,
	rowRef,
}: ImageSrcCompactSlotProps ) => {
	// Only `isReplaced` is read here; `ImageSrcCompactControl` renders the replacement itself.
	const { isReplaced } = useControlReplacement(
		ImageSrcCompactControl as unknown as Parameters< typeof useControlReplacement >[ 0 ]
	);
	const { value, placeholder } = useBoundProp();

	if ( ! isReplaced ) {
		return (
			<ImageSrcCompactControl
				label={ label }
				mediaTypes={ mediaTypes }
				sizes={ sizes }
				endCell={ endCell }
				mutedPreview={ mutedPreview }
			/>
		);
	}

	const sideCells = getImageBarCells( Boolean( endCell ) ) - SRC_CELLS;

	return (
		<ImageCompactDynamicRow cells={ getImageBarCells( Boolean( endCell ) ) }>
			{ /* The dynamic tag sits left of Resolution, so its popovers anchor to the row to stay inside the panel. */ }
			<ControlPopoverAnchorProvider anchorRef={ rowRef }>
				<ImageSrcCompactControl
					label={ label }
					mediaTypes={ mediaTypes }
					sizes={ null }
					mutedPreview={ mutedPreview }
				/>
			</ControlPopoverAnchorProvider>
			<ImageSizeCompactGroup role="group" aria-label={ label } cells={ sideCells }>
				<ImageSizeCell sizes={ sizes } srcValue={ value ?? placeholder ?? null } />
				{ endCell }
			</ImageSizeCompactGroup>
		</ImageCompactDynamicRow>
	);
};

// `sizes` is null while a dynamic tag replaces the image cells: Resolution and the end cell then render beside
// the tag instead.
const ImageSrcCompactControl = createControl(
	( {
		label,
		mediaTypes,
		sizes,
		endCell,
		mutedPreview,
	}: Omit< ImageSrcCompactProps, 'sizes' > & { sizes: ImageSizeOption[] | null } ) => {
		const { src, isFetching, onSelect, onUpload, onInsertUrl } = useImageMediaActions( { mediaTypes } );
		const { value, placeholder } = useBoundProp();

		return (
			<ImageSrcCompact
				label={ label }
				src={ src }
				isFetching={ isFetching }
				onSelect={ onSelect }
				onUpload={ onUpload }
				onInsertUrl={ onInsertUrl }
				sizeCell={ sizes && <ImageSizeCell sizes={ sizes } srcValue={ value ?? placeholder ?? null } /> }
				endCell={ sizes && endCell }
				mutedPreview={ mutedPreview }
			/>
		);
	}
);

// Resolution binds the image's `size`. It renders inside the `src` control so the bar stays one group, and the
// image's prop context is still the closest one there, so `size` binds as a sibling of `src`.
const ImageSizeCell = ( { sizes, srcValue }: { sizes: ImageSizeOption[]; srcValue: PropValue } ) => (
	<PropKeyProvider bind="size">
		<ImageSizeCompactControl sizes={ sizes } attachmentId={ getAttachmentId( srcValue ) } />
	</PropKeyProvider>
);

type ImageSizeCompactControlProps = {
	sizes: ImageSizeOption[];
	attachmentId: number | null;
};

const ImageSizeCompactControl = ( { sizes, attachmentId }: ImageSizeCompactControlProps ) => {
	const { value, setValue, placeholder, disabled } = useBoundProp( stringPropTypeUtil );
	const currentSize = value ?? placeholder ?? null;
	const dimensions = useImageSizeDimensions( attachmentId, currentSize );
	const sizeLabel = sizes.find( ( size ) => size.value === currentSize )?.label;
	const summary = dimensions
		? formatImageDimensions( dimensions )
		: ( sizeLabel && formatSizeLabelDimensions( sizeLabel ) ) || __( 'Resolution', 'elementor' );

	return (
		<ImageSizeCompact
			options={ sizes }
			value={ value ?? null }
			placeholder={ placeholder ?? null }
			summary={ summary }
			disabled={ disabled }
			onChange={ setValue }
		/>
	);
};

function getAttachmentId( srcValue: PropValue ): number | null {
	const id = imageSrcPropTypeUtil.extract( srcValue )?.id;
	const attachmentId = id && typeof id === 'object' && 'value' in id ? id.value : null;

	return typeof attachmentId === 'number' ? attachmentId : null;
}
