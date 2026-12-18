import * as React from 'react';
import { Grid, Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { PropKeyProvider, PropProvider } from '../bound-prop-context';
import { ControlFormLabel } from '../components/control-form-label';
import { ControlHeaderActions } from '../components/control-header-location';
import { ControlLabel } from '../components/control-label';
import { ControlActionsTargetProvider } from '../control-actions/control-actions-target';
import { createControl } from '../create-control';
import { useUnfilteredFilesUpload } from '../hooks/use-unfiltered-files-upload';
import { type ControlProps, type ControlVariant } from '../utils/types';
import { type AppPromotion } from './app-promotion-trigger';
import { ImageCompactControl, useImagePropContext } from './image-compact-control';
import { ImageMediaControl } from './image-media-control';
import { SelectControl } from './select-control';

type ImageControlProps = Partial< ControlProps > & {
	sizes: { label: string; value: string }[];
	label?: string;
	promotion?: AppPromotion;
	controlVariant?: ControlVariant;
};

export const ImageControl = createControl(
	( { sizes, promotion, label = __( 'Image', 'elementor' ), context, controlVariant }: ImageControlProps ) => {
		const propContext = useImagePropContext();
		const mediaTypes = useImageMediaTypes();

		if ( controlVariant === 'compact' ) {
			return (
				<PropProvider { ...propContext }>
					<ImageCompactControl label={ label } sizes={ sizes } mediaTypes={ mediaTypes } />
				</PropProvider>
			);
		}

		// Captured at the image level, so the floating bar on `src` acts on the image as a whole.
		return (
			<ControlActionsTargetProvider elementId={ context?.elementId } controlType="image">
				<PropProvider { ...propContext }>
					<Stack gap={ 1.5 }>
						<Stack direction="row" alignItems="center" justifyContent="space-between">
							<ControlLabel>{ label }</ControlLabel>
							<ControlHeaderActions
								elementId={ context?.elementId }
								controlType="image"
								promotion={ promotion }
							/>
						</Stack>
						<ImageSrcControl label={ label } mediaTypes={ mediaTypes } />
						<Grid container gap={ 1.5 } alignItems="center" flexWrap="nowrap">
							<Grid item xs={ 6 }>
								<ControlFormLabel>{ __( 'Resolution', 'elementor' ) }</ControlFormLabel>
							</Grid>
							<Grid item xs={ 6 } sx={ { overflow: 'hidden' } }>
								<ImageSizeControl sizes={ sizes } />
							</Grid>
						</Grid>
					</Stack>
				</PropProvider>
			</ControlActionsTargetProvider>
		);
	}
);

const useImageMediaTypes = (): MediaType[] => {
	const { data: allowSvgUpload } = useUnfilteredFilesUpload();

	return allowSvgUpload ? [ 'image', 'svg' ] : [ 'image' ];
};

const ImageSrcControl = ( { label, mediaTypes }: { label: string; mediaTypes: MediaType[] } ) => {
	return (
		<PropKeyProvider bind={ 'src' }>
			<ImageMediaControl mediaTypes={ mediaTypes } label={ label } />
		</PropKeyProvider>
	);
};

const ImageSizeControl = ( { sizes }: { sizes: ImageControlProps[ 'sizes' ] } ) => {
	return (
		<PropKeyProvider bind={ 'size' }>
			<SelectControl options={ sizes } />
		</PropKeyProvider>
	);
};
