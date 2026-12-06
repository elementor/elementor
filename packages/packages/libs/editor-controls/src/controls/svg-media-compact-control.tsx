import * as React from 'react';
import { useRef, useState } from 'react';
import {
	iconPropTypeUtil,
	type PropType,
	type PropValue,
	stringPropTypeUtil,
	svgSrcPropTypeUtil,
} from '@elementor/editor-props';
import { useWpMediaAttachment } from '@elementor/wp-media';

import { useBoundProp } from '../bound-prop-context';
import { SvgMediaCompact } from './svg-media-compact';
import {
	SvgMediaControlShell,
	UNFILTERED_UPLOAD_INFOTIP_TITLE,
	UnfilteredUploadInfotipDescription,
	useSvgMediaActions,
} from './use-svg-media-actions';

// Stored when the user picks "None": render no icon. `null`/unset keeps meaning "use the default".
const SVG_NONE_VALUE = 'none';

// A union opts in to "None" by accepting `{ $$type: 'string', value: 'none' }`.
const acceptsNoneValue = ( propType: PropType ) => {
	if ( propType.kind !== 'union' ) {
		return false;
	}

	const allowedValues = propType.prop_types.string?.settings?.enum;

	return Array.isArray( allowedValues ) && allowedValues.includes( SVG_NONE_VALUE );
};

const isNoneValue = ( value: unknown ) =>
	stringPropTypeUtil.isValid( value ) && stringPropTypeUtil.extract( value ) === SVG_NONE_VALUE;

const isIconSelection = ( value: unknown ) => svgSrcPropTypeUtil.isValid( value ) || iconPropTypeUtil.isValid( value );

// Compact states:
// - unset / null → the default renders, so preview it and keep "None" off.
// - "none" → "None" on, canvas empty. The icon segment still shows the icon used before "None"
//   (or the default), unselected, and one click brings it back.
// - user pick (svg-src / icon) → preview that asset.
export const SvgMediaCompactControl = () => {
	const { propType: unionPropType, setValue: setUnionValue, value: unionValue } = useBoundProp();
	const { value: svgValue, placeholder: svgPlaceholder } = useBoundProp( svgSrcPropTypeUtil );
	const { value: iconValue, placeholder: iconPlaceholder } = useBoundProp( iconPropTypeUtil );
	const [ valueBeforeNone, setValueBeforeNone ] = useState< PropValue | null >( null );
	const previewButtonRef = useRef< HTMLButtonElement >( null );

	const isNoneAvailable = acceptsNoneValue( unionPropType );
	const isNoneSelected = isNoneAvailable && isNoneValue( unionValue );
	const restorableValue = valueBeforeNone ?? unionPropType.default ?? null;

	const hasOwnValue =
		( svgValue !== null && svgValue !== undefined ) || ( iconValue !== null && iconValue !== undefined );
	const previewSvgValue = isNoneSelected
		? svgSrcPropTypeUtil.extract( restorableValue )
		: ( hasOwnValue ? svgValue : svgPlaceholder ) ?? null;
	const previewIconValue = isNoneSelected
		? iconPropTypeUtil.extract( restorableValue )
		: ( hasOwnValue ? iconValue : iconPlaceholder ) ?? null;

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

	const handleSelectNone = () => {
		if ( ! isNoneAvailable || isNoneSelected ) {
			return;
		}

		// `null` means the default was showing; writing `null` back restores it.
		setValueBeforeNone( isIconSelection( unionValue ) ? ( unionValue as PropValue ) : null );
		setUnionValue( stringPropTypeUtil.create( SVG_NONE_VALUE ) );
	};

	const handlePreviewClick = ( event: React.MouseEvent< HTMLElement > ) => {
		if ( isNoneSelected && restorableValue ) {
			setUnionValue( valueBeforeNone );

			return;
		}

		handleOpenIconLibrary( event );
	};

	return (
		<SvgMediaControlShell { ...shellProps }>
			<SvgMediaCompact
				isAdmin={ isAdmin }
				isFetching={ isFetching }
				src={ src }
				iconClassName={ selectedIconClass }
				iconLibrary={ selectedIconLibrary }
				hasCompactPreview={ hasPreview }
				isPreviewSelected={ hasPreview && ! isNoneSelected }
				isNoIconActive={ isNoneSelected }
				isNoneAvailable={ isNoneAvailable }
				previewButtonRef={ previewButtonRef }
				onClear={ handleSelectNone }
				onUpload={ handleUpload }
				onOpenIconLibrary={ handlePreviewClick }
				infotipTitle={ UNFILTERED_UPLOAD_INFOTIP_TITLE }
				infotipDescription={ <UnfilteredUploadInfotipDescription /> }
			/>
		</SvgMediaControlShell>
	);
};
