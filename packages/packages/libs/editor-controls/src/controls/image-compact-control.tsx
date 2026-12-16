import * as React from 'react';
import { imageSrcPropTypeUtil, type PropValue, stringPropTypeUtil } from '@elementor/editor-props';
import { Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { PropKeyProvider, useBoundProp } from '../bound-prop-context';
import { ControlLabel } from '../components/control-label';
import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { ImageCompactGroup, ImageSizeCompact, type ImageSizeOption, ImageSrcCompact } from './image-media-compact';
import { useImageMediaActions } from './use-image-media-actions';
import { formatImageDimensions, useImageSizeDimensions } from './use-image-size-dimensions';

type ImageCompactControlProps = {
	label: string;
	sizes: ImageSizeOption[];
	mediaTypes: MediaType[];
	srcValue: PropValue;
};

// One row: the label, then a bar with the image (opens the media library), Upload, Insert URL and Resolution.
// `src` and `size` stay separate bound controls, like the default image control, so a dynamic tag on the
// image replaces only the image part and Resolution keeps working.
export const ImageCompactControl = ( { label, sizes, mediaTypes, srcValue }: ImageCompactControlProps ) => (
	<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
		<ControlLabel>{ label }</ControlLabel>
		<ImageCompactGroup role="group" aria-label={ label }>
			<PropKeyProvider bind="src">
				<ImageSrcCompactControl mediaTypes={ mediaTypes } />
			</PropKeyProvider>
			<PropKeyProvider bind="size">
				<ImageSizeCompactControl sizes={ sizes } attachmentId={ getAttachmentId( srcValue ) } />
			</PropKeyProvider>
		</ImageCompactGroup>
	</Stack>
);

const ImageSrcCompactControl = createControl( ( { mediaTypes }: { mediaTypes: MediaType[] } ) => {
	const { src, isFetching, onSelect, onUpload, onInsertUrl } = useImageMediaActions( { mediaTypes } );

	return (
		<ControlActions>
			<ImageSrcCompact
				src={ src }
				isFetching={ isFetching }
				onSelect={ onSelect }
				onUpload={ onUpload }
				onInsertUrl={ onInsertUrl }
			/>
		</ControlActions>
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
