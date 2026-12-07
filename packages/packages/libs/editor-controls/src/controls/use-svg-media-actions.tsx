import * as React from 'react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { iconPropTypeUtil, svgSrcPropTypeUtil, urlPropTypeUtil } from '@elementor/editor-props';
import { Box, Stack, usePopupState } from '@elementor/ui';
import { type OpenOptions, useWpMediaFrame } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { useBoundProp } from '../bound-prop-context';
import { EnableUnfilteredModal } from '../components/enable-unfiltered-modal';
import { useUnfilteredFilesUpload } from '../hooks/use-unfiltered-files-upload';
import { type IconLibraryAnchor, measureIconLibraryAnchor } from './icon-library/get-icon-library-anchor';
import { ICON_LIBRARY_POPOVER_WIDTH } from './icon-library/icon-library-popover';
import { createIconPropValue } from './open-icon-library';
import { SvgMediaIconLibraryPopover } from './svg-media-icon-library-popover';
import { SVG_MEDIA_CONTROL_CONTAINER_TEST_ID } from './svg-media-overlay';

const MODE_BROWSE: OpenOptions = { mode: 'browse' };
const MODE_UPLOAD: OpenOptions = { mode: 'upload' };

export const UNFILTERED_UPLOAD_INFOTIP_TITLE = __( "Sorry, you can't upload that file yet.", 'elementor' );

type UseSvgMediaActionsOptions = {
	// The element the icon library popover is measured against.
	anchorRef: RefObject< HTMLElement >;
	// Card: the popover matches the anchor's width. Compact: the popover keeps its standard width.
	matchAnchorWidth: boolean;
	selectedIconClass: string | null;
	selectedIconLibrary: string | null;
};

// What both svg-media variants share: the WP media frame, unfiltered-upload gating and the icon library popover.
export function useSvgMediaActions( {
	anchorRef,
	matchAnchorWidth,
	selectedIconClass,
	selectedIconLibrary,
}: UseSvgMediaActionsOptions ) {
	const { value: svgValue, setValue: setSvgValue } = useBoundProp( svgSrcPropTypeUtil );
	const { setValue: setIconValue } = useBoundProp( iconPropTypeUtil );
	const { data: allowSvgUpload } = useUnfilteredFilesUpload();
	const [ isUnfilteredModalOpen, setIsUnfilteredModalOpen ] = useState( false );
	const iconLibraryPopoverState = usePopupState( { variant: 'popover' } );
	const controlContainerRef = useRef< HTMLDivElement >( null );
	const [ iconLibraryAnchor, setIconLibraryAnchor ] = useState< IconLibraryAnchor | null >( null );
	const { isAdmin } = useCurrentUserCapabilities();

	const { open } = useWpMediaFrame( {
		mediaTypes: [ 'svg' ],
		multiple: false,
		selected: svgValue?.id?.value || null,
		onSelect: ( selectedAttachment ) => {
			setSvgValue( {
				id: {
					$$type: 'image-attachment-id',
					value: selectedAttachment.id,
				},
				url: urlPropTypeUtil.create( selectedAttachment.url ),
			} );
		},
	} );

	const handleCloseUnfilteredModal = ( enabled: boolean ) => {
		setIsUnfilteredModalOpen( false );

		if ( enabled ) {
			open( MODE_UPLOAD );
		}
	};

	const handleClick = ( openOptions?: OpenOptions ) => {
		if ( ! allowSvgUpload && openOptions === MODE_UPLOAD ) {
			setIsUnfilteredModalOpen( true );
		} else {
			open( openOptions );
		}
	};

	const handleSelectSvg = () => {
		handleClick( MODE_BROWSE );
	};

	const handleUpload = () => {
		handleClick( MODE_UPLOAD );
	};

	const handleCloseIconLibrary = () => {
		iconLibraryPopoverState.close();
		setIconLibraryAnchor( null );
	};

	const handleIconLibrarySelect = ( icon: { value: string; library: string } ) => {
		setIconValue( createIconPropValue( icon.value, icon.library ) );
	};

	const handleOpenIconLibrary = ( event: React.MouseEvent< HTMLElement > ) => {
		const anchor = measureIconLibraryAnchor( controlContainerRef.current, anchorRef.current );

		if ( ! anchor ) {
			return;
		}

		setIconLibraryAnchor( anchor );
		iconLibraryPopoverState.open( event );
	};

	useEffect( () => {
		if ( ! iconLibraryPopoverState.isOpen ) {
			return;
		}

		const handleResize = () => {
			const nextAnchor = measureIconLibraryAnchor( controlContainerRef.current, anchorRef.current );

			if ( nextAnchor ) {
				setIconLibraryAnchor( nextAnchor );
			}
		};

		window.addEventListener( 'resize', handleResize );

		return () => {
			window.removeEventListener( 'resize', handleResize );
		};
	}, [ iconLibraryPopoverState.isOpen, anchorRef ] );

	const iconLibraryWidth = matchAnchorWidth
		? iconLibraryAnchor?.width ?? ICON_LIBRARY_POPOVER_WIDTH
		: ICON_LIBRARY_POPOVER_WIDTH;

	return {
		isAdmin,
		handleSelectSvg,
		handleUpload,
		handleOpenIconLibrary,
		shellProps: {
			controlContainerRef,
			isUnfilteredModalOpen,
			onCloseUnfilteredModal: handleCloseUnfilteredModal,
			iconLibrary: iconLibraryAnchor
				? {
						anchor: iconLibraryAnchor,
						isOpen: iconLibraryPopoverState.isOpen,
						width: iconLibraryWidth,
						selectedIconClass,
						selectedIconLibrary,
						onClose: handleCloseIconLibrary,
						onSelect: handleIconLibrarySelect,
				  }
				: null,
		},
	};
}

type SvgMediaControlShellProps = ReturnType< typeof useSvgMediaActions >[ 'shellProps' ] & {
	children: React.ReactNode;
};

// The wrapper both variants render: the unfiltered-upload modal, the icon library popover and the measured container.
export const SvgMediaControlShell = ( {
	controlContainerRef,
	isUnfilteredModalOpen,
	onCloseUnfilteredModal,
	iconLibrary,
	children,
}: SvgMediaControlShellProps ) => (
	<Stack gap={ 1 } aria-label={ __( 'SVG control', 'elementor' ) }>
		<EnableUnfilteredModal open={ isUnfilteredModalOpen } onClose={ onCloseUnfilteredModal } />
		{ iconLibrary ? <SvgMediaIconLibraryPopover { ...iconLibrary } /> : null }
		<Box ref={ controlContainerRef } data-testid={ SVG_MEDIA_CONTROL_CONTAINER_TEST_ID } sx={ { width: '100%' } }>
			{ children }
		</Box>
	</Stack>
);

export const UnfilteredUploadInfotipDescription = () => (
	<>
		{ __( 'To upload them anyway, ask the site administrator to enable unfiltered', 'elementor' ) }
		<br />
		{ __( 'file uploads.', 'elementor' ) }
	</>
);
