import * as React from 'react';
import { useRef } from 'react';
import { iconPropTypeUtil, svgSrcPropTypeUtil } from '@elementor/editor-props';
import { useWpMediaAttachment } from '@elementor/wp-media';

import { useBoundProp } from '../bound-prop-context';
import { type MutedPreview } from './compact-media-bar';
import { SvgMediaCompact } from './svg-media-compact';
import {
	SvgMediaControlShell,
	UNFILTERED_UPLOAD_INFOTIP_TITLE,
	UnfilteredUploadInfotipDescription,
	useSvgMediaActions,
} from './use-svg-media-actions';

type SvgMediaCompactControlProps = {
	// An optional last segment of the bar, e.g. a "None" choice.
	endCell?: React.ReactNode;
	// The element doesn't show the icon right now (e.g. its part is hidden): see `MutedPreview`.
	mutedPreview?: MutedPreview | null;
};

// The icon segment previews the user's pick, otherwise the inherited placeholder (the default), otherwise a plus icon.
export const SvgMediaCompactControl = ( { endCell, mutedPreview }: SvgMediaCompactControlProps ) => {
	const { value: svgValue, placeholder: svgPlaceholder } = useBoundProp( svgSrcPropTypeUtil );
	const { value: iconValue, placeholder: iconPlaceholder } = useBoundProp( iconPropTypeUtil );
	const previewButtonRef = useRef< HTMLButtonElement >( null );

	const hasOwnValue =
		( svgValue !== null && svgValue !== undefined ) || ( iconValue !== null && iconValue !== undefined );
	const previewSvgValue = ( hasOwnValue ? svgValue : svgPlaceholder ) ?? null;
	const previewIconValue = ( hasOwnValue ? iconValue : iconPlaceholder ) ?? null;

	const { data: attachment, isFetching } = useWpMediaAttachment( previewSvgValue?.id?.value || null );
	const src = attachment?.url ?? previewSvgValue?.url?.value ?? null;
	const selectedIconClass = typeof previewIconValue?.value?.value === 'string' ? previewIconValue.value.value : null;
	const selectedIconLibrary =
		typeof previewIconValue?.library?.value === 'string' ? previewIconValue.library.value : null;
	const hasPreview = Boolean( previewSvgValue || previewIconValue || src );

	const { isAdmin, handleUpload, handleOpenIconLibrary, shellProps } = useSvgMediaActions( {
		anchorRef: previewButtonRef,
		matchAnchorWidth: false,
		selectedIconClass,
		selectedIconLibrary,
	} );

	return (
		<SvgMediaControlShell { ...shellProps }>
			<SvgMediaCompact
				isAdmin={ isAdmin }
				isFetching={ isFetching }
				src={ src }
				iconClassName={ selectedIconClass }
				iconLibrary={ selectedIconLibrary }
				hasPreview={ hasPreview }
				previewButtonRef={ previewButtonRef }
				onUpload={ handleUpload }
				onOpenIconLibrary={ handleOpenIconLibrary }
				infotipTitle={ UNFILTERED_UPLOAD_INFOTIP_TITLE }
				infotipDescription={ <UnfilteredUploadInfotipDescription /> }
				endCell={ endCell }
				mutedPreview={ mutedPreview }
			/>
		</SvgMediaControlShell>
	);
};
