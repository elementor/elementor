import * as React from 'react';
import { imagePropTypeUtil, imageSrcPropTypeUtil, type PropValue, stringPropTypeUtil } from '@elementor/editor-props';
import { Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { PropKeyProvider, PropProvider, useBoundProp } from '../bound-prop-context';
import { ControlLabel } from '../components/control-label';
import { useControlReplacement } from '../control-replacements';
import { createControl } from '../create-control';
import {
	ImageCompactDynamicRow,
	ImageSizeCompact,
	ImageSizeCompactGroup,
	type ImageSizeOption,
	ImageSrcCompact,
} from './image-media-compact';
import { useImageMediaActions } from './use-image-media-actions';
import { formatImageDimensions, useImageSizeDimensions } from './use-image-size-dimensions';

export const useImagePropContext = () => useBoundProp( imagePropTypeUtil );

type ImagePropContext = ReturnType< typeof useImagePropContext >;

type ImageCompactControlProps = {
	label: string;
	sizes: ImageSizeOption[];
	mediaTypes: MediaType[];
	imageContext: ImagePropContext;
};

// One row: the label, then a bar with the image (opens the media library), Upload, Insert URL and Resolution.
// `src` and `size` stay separate bound controls, like the default image control: the control actions (dynamic
// tags) belong to `src`, and a dynamic tag replaces only the image cells while Resolution keeps working.
export const ImageCompactControl = ( { label, sizes, mediaTypes, imageContext }: ImageCompactControlProps ) => {
	const srcValue = imageContext.value?.src ?? imageContext.placeholder?.src ?? null;

	// The Resolution cell renders inside the `src` control (so the action bar spans the whole bar), so it gets
	// the image's prop context again to bind `size`.
	const sizeCell = (
		<PropProvider { ...imageContext }>
			<PropKeyProvider bind="size">
				<ImageSizeCompactControl sizes={ sizes } attachmentId={ getAttachmentId( srcValue ) } />
			</PropKeyProvider>
		</PropProvider>
	);

	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlLabel>{ label }</ControlLabel>
			<PropKeyProvider bind="src">
				<ImageSrcCompactSlot label={ label } mediaTypes={ mediaTypes } sizeCell={ sizeCell } />
			</PropKeyProvider>
		</Stack>
	);
};

type ImageSrcCompactSlotProps = {
	label: string;
	mediaTypes: MediaType[];
	sizeCell: React.ReactNode;
};

const ImageSrcCompactSlot = ( { label, mediaTypes, sizeCell }: ImageSrcCompactSlotProps ) => {
	// Only `isReplaced` is read here; `ImageSrcCompactControl` renders the replacement itself.
	const { isReplaced } = useControlReplacement(
		ImageSrcCompactControl as unknown as Parameters< typeof useControlReplacement >[ 0 ]
	);

	if ( ! isReplaced ) {
		return <ImageSrcCompactControl label={ label } mediaTypes={ mediaTypes } sizeCell={ sizeCell } />;
	}

	return (
		<ImageCompactDynamicRow>
			<ImageSrcCompactControl label={ label } mediaTypes={ mediaTypes } sizeCell={ null } />
			<ImageSizeCompactGroup role="group" aria-label={ label }>
				{ sizeCell }
			</ImageSizeCompactGroup>
		</ImageCompactDynamicRow>
	);
};

const ImageSrcCompactControl = createControl( ( { label, mediaTypes, sizeCell }: ImageSrcCompactSlotProps ) => {
	const { src, isFetching, onSelect, onUpload, onInsertUrl } = useImageMediaActions( { mediaTypes } );

	return (
		<ImageSrcCompact
			label={ label }
			src={ src }
			isFetching={ isFetching }
			onSelect={ onSelect }
			onUpload={ onUpload }
			onInsertUrl={ onInsertUrl }
			sizeCell={ sizeCell }
		/>
	);
} );

type ImageSizeCompactControlProps = {
	sizes: ImageSizeOption[];
	attachmentId: number | null;
};

const ImageSizeCompactControl = ( { sizes, attachmentId }: ImageSizeCompactControlProps ) => {
	const { value, setValue, placeholder, disabled } = useBoundProp( stringPropTypeUtil );
	const currentSize = value ?? placeholder ?? null;
	const dimensions = useImageSizeDimensions( attachmentId, currentSize );
	const sizeLabel = sizes.find( ( size ) => size.value === currentSize )?.label;
	const summary = dimensions ? formatImageDimensions( dimensions ) : sizeLabel ?? __( 'Resolution', 'elementor' );

	return (
		<ImageSizeCompact
			options={ sizes }
			value={ currentSize }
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
