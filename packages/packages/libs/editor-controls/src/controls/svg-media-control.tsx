import * as React from 'react';
import { useRef } from 'react';
import { iconPropTypeUtil, svgSrcPropTypeUtil } from '@elementor/editor-props';
import { Card, CardOverlay, Stack, styled } from '@elementor/ui';
import { useWpMediaAttachment } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { useBoundProp } from '../bound-prop-context';
import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { type ControlVariant } from '../utils/types';
import { type MutedPreview } from './compact-media-bar';
import { SvgMediaCompactControl } from './svg-media-compact-control';
import { SvgMediaOverlay } from './svg-media-overlay';
import { SvgMediaPreview } from './svg-media-preview';
import {
	SvgMediaControlShell,
	UNFILTERED_UPLOAD_INFOTIP_TITLE,
	UnfilteredUploadInfotipDescription,
	useSvgMediaActions,
} from './use-svg-media-actions';

const TILE_SIZE = 8;
const TILE_WHITE = 'transparent';
const TILE_BLACK = '#c1c1c1';
export const TILES_GRADIENT_FORMULA = `linear-gradient(45deg, ${ TILE_BLACK } 25%, ${ TILE_WHITE } 0, ${ TILE_WHITE } 75%, ${ TILE_BLACK } 0, ${ TILE_BLACK })`;

const StyledCard = styled( Card )`
	position: relative;
	background-color: white;
	background-image: ${ TILES_GRADIENT_FORMULA }, ${ TILES_GRADIENT_FORMULA };
	background-size: ${ TILE_SIZE }px ${ TILE_SIZE }px;
	background-position:
		0 0,
		${ TILE_SIZE / 2 }px ${ TILE_SIZE / 2 }px;
	border: none;
`;

const PREVIEW_ICON_COLOR = '#000000';

const StyledCardMediaContainer = styled( Stack )`
	position: relative;
	height: 140px;
	object-fit: contain;
	padding: 5px;
	justify-content: center;
	align-items: center;
	background-color: rgba( 255, 255, 255, 0.37 );
	color: ${ PREVIEW_ICON_COLOR };
`;

type SvgMediaControlProps = {
	controlVariant?: ControlVariant;
	label?: string;
	// Compact variant only: an optional last segment of the bar, e.g. a "None" choice.
	endCell?: React.ReactNode;
	// Compact variant only: the element doesn't show the icon right now (e.g. its part is hidden).
	mutedPreview?: MutedPreview | null;
};

export const SvgMediaControl = createControl(
	( { controlVariant, label, endCell, mutedPreview }: SvgMediaControlProps ) =>
		controlVariant === 'compact' ? (
			<SvgMediaCompactControl endCell={ endCell } mutedPreview={ mutedPreview } />
		) : (
			<SvgMediaCardControl label={ label } />
		)
);

const SvgMediaCardControl = ( { label }: { label?: string } ) => {
	const groupLabel = label ?? __( 'SVG', 'elementor' );
	const { value: svgValue, placeholder: svgPlaceholder } = useBoundProp( svgSrcPropTypeUtil );
	const { value: iconValue, placeholder: iconPlaceholder } = useBoundProp( iconPropTypeUtil );

	// Preview only: when there's no own value of either type (e.g. a component instance with no
	// override yet), fall back to the bound placeholder (the inherited/origin value) so the preview
	// isn't broken. If there IS an own value, use it as-is — even if it's only one of the two types —
	// so we never mix an own value with an unrelated inherited placeholder. This never affects what
	// setValue writes.
	const hasOwnValue =
		( svgValue !== null && svgValue !== undefined ) || ( iconValue !== null && iconValue !== undefined );
	const previewSvgValue = hasOwnValue ? svgValue : svgPlaceholder;
	const previewIconValue = hasOwnValue ? iconValue : iconPlaceholder;

	const { data: attachment, isFetching } = useWpMediaAttachment( previewSvgValue?.id?.value || null );
	const src = attachment?.url ?? previewSvgValue?.url?.value ?? null;
	const buttonGroupRef = useRef< HTMLDivElement >( null );
	const selectedIconClass = typeof previewIconValue?.value?.value === 'string' ? previewIconValue.value.value : null;
	const selectedIconLibrary =
		typeof previewIconValue?.library?.value === 'string' ? previewIconValue.library.value : null;

	const { isAdmin, handleSelectSvg, handleUpload, handleOpenIconLibrary, shellProps } = useSvgMediaActions( {
		anchorRef: buttonGroupRef,
		matchAnchorWidth: true,
		selectedIconClass,
		selectedIconLibrary,
	} );

	return (
		<SvgMediaControlShell { ...shellProps }>
			<ControlActions>
				<StyledCard variant="outlined">
					<StyledCardMediaContainer>
						<SvgMediaPreview
							isFetching={ isFetching }
							src={ src }
							iconClassName={ selectedIconClass }
							iconLibrary={ selectedIconLibrary }
						/>
					</StyledCardMediaContainer>
					<CardOverlay
						sx={ {
							'&:hover': {
								backgroundColor: 'rgba( 0, 0, 0, 0.75 )',
							},
						} }
					>
						<SvgMediaOverlay
							label={ groupLabel }
							isAdmin={ isAdmin }
							buttonGroupRef={ buttonGroupRef }
							onSelectSvg={ handleSelectSvg }
							onUpload={ handleUpload }
							onOpenIconLibrary={ handleOpenIconLibrary }
							infotipTitle={ UNFILTERED_UPLOAD_INFOTIP_TITLE }
							infotipDescription={ <UnfilteredUploadInfotipDescription /> }
						/>
					</CardOverlay>
				</StyledCard>
			</ControlActions>
		</SvgMediaControlShell>
	);
};
