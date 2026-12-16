import * as React from 'react';
import { imagePropTypeUtil } from '@elementor/editor-props';
import { Grid, Stack } from '@elementor/ui';
import { type MediaType } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { PropKeyProvider, PropProvider, useBoundProp } from '../bound-prop-context';
import { ControlFormLabel } from '../components/control-form-label';
import { ControlHeaderActions } from '../components/control-header-location';
import { ControlLabel } from '../components/control-label';
import { ControlActionsTargetProvider } from '../control-actions/control-actions-target';
import { createControl } from '../create-control';
import { useUnfilteredFilesUpload } from '../hooks/use-unfiltered-files-upload';
import { type ControlProps } from '../utils/types';
import { type AppPromotion } from './app-promotion-trigger';
import { ImageMediaControl } from './image-media-control';
import { SelectControl } from './select-control';

type ImageControlProps = Partial< ControlProps > & {
	sizes: { label: string; value: string }[];
	label?: string;
	promotion?: AppPromotion;
};

export const ImageControl = createControl(
	( { sizes, promotion, label = __( 'Image', 'elementor' ), context }: ImageControlProps ) => {
		const propContext = useBoundProp( imagePropTypeUtil );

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
						<ImageSrcControl label={ label } />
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

const ImageSrcControl = ( { label }: { label: string } ) => {
	const { data: allowSvgUpload } = useUnfilteredFilesUpload();
	const mediaTypes: MediaType[] = allowSvgUpload ? [ 'image', 'svg' ] : [ 'image' ];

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
