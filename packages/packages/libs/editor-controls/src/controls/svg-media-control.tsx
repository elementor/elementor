import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { iconPropTypeUtil, type PropValue, svgSrcPropTypeUtil, urlPropTypeUtil } from '@elementor/editor-props';
import { Box, Card, CardOverlay, Stack, styled, usePopupState } from '@elementor/ui';
import { type OpenOptions, useWpMediaAttachment, useWpMediaFrame } from '@elementor/wp-media';
import { __ } from '@wordpress/i18n';

import { useBoundProp } from '../bound-prop-context';
import { EnableUnfilteredModal } from '../components/enable-unfiltered-modal';
import ControlActions from '../control-actions/control-actions';
import { createControl } from '../create-control';
import { useUnfilteredFilesUpload } from '../hooks/use-unfiltered-files-upload';
import { type ControlVariant } from '../utils/types';
import {
	coerceUnionPropValue,
	createUnionNoneValue,
	isUnionNoneValue,
	normalizeEmptyUnionValue,
	resolveUnionSchemaDefault,
	supportsUnionNoneValue,
} from './compact-union-value';
import { type IconLibraryAnchor, measureIconLibraryAnchor } from './icon-library/get-icon-library-anchor';
import { ICON_LIBRARY_POPOVER_WIDTH } from './icon-library/icon-library-popover';
import { createIconPropValue } from './open-icon-library';
import { SvgMediaCompact } from './svg-media-compact';
import { SvgMediaIconLibraryPopover } from './svg-media-icon-library-popover';
import { SVG_MEDIA_CONTROL_CONTAINER_TEST_ID, SvgMediaOverlay } from './svg-media-overlay';
import { SvgMediaPreview } from './svg-media-preview';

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

const MODE_BROWSE: OpenOptions = { mode: 'browse' };
const MODE_UPLOAD: OpenOptions = { mode: 'upload' };

type SvgMediaControlProps = {
	controlVariant?: ControlVariant;
	label?: string;
};

const DEFAULT_CONTROL_VARIANT: ControlVariant = 'default';

export const SvgMediaControl = createControl(
	( { label, controlVariant = DEFAULT_CONTROL_VARIANT }: SvgMediaControlProps ) => {
		const groupLabel = label ?? __( 'SVG', 'elementor' );
		const { propType: unionPropType, setValue: setUnionValue, value: unionRawValue } = useBoundProp();
		const {
			value: svgValue,
			setValue: setSvgValue,
			placeholder: svgPlaceholder,
		} = useBoundProp( svgSrcPropTypeUtil );
		const {
			value: iconValue,
			setValue: setIconValue,
			placeholder: iconPlaceholder,
		} = useBoundProp( iconPropTypeUtil );
		const id = svgValue?.id;

		// Preview only: when there's no own value of either type (e.g. a component instance with no
		// override yet), fall back to the bound placeholder (the inherited/origin value) so the preview
		// isn't broken. If there IS an own value, use it as-is — even if it's only one of the two types —
		// so we never mix an own value with an unrelated inherited placeholder. This never affects what
		// setValue writes.
		const hasOwnValue =
			( svgValue !== null && svgValue !== undefined ) || ( iconValue !== null && iconValue !== undefined );

		const resolveDefaultPreviewValue = < T, >( ownValue: T, placeholderValue: T ) => {
			if ( hasOwnValue ) {
				return ownValue;
			}

			return placeholderValue;
		};

		let previewSvgValue = resolveDefaultPreviewValue( svgValue, svgPlaceholder );
		let previewIconValue = resolveDefaultPreviewValue( iconValue, iconPlaceholder );

		// Compact states:
		// - unset / null → the schema default is what renders, so preview it and keep "None" off.
		// - explicit "none" value → "None" on, canvas empty. The third segment still shows the icon used
		//   before "None" (or the schema default) unselected, so one click brings it back.
		// - user pick (svg-src / icon) → preview that asset.
		const isCompactVariant = controlVariant === 'compact';
		const isNoneSupported = isCompactVariant && supportsUnionNoneValue( unionPropType );
		const isNoneSelected = isNoneSupported && isUnionNoneValue( unionRawValue );
		const [ valueBeforeNone, setValueBeforeNone ] = useState< PropValue | null >( null );
		const compactSchemaDefault = isCompactVariant ? resolveUnionSchemaDefault( unionPropType ) : null;
		const restorableValue = valueBeforeNone ?? compactSchemaDefault;

		if ( isCompactVariant ) {
			if ( isNoneSelected ) {
				previewSvgValue = svgSrcPropTypeUtil.extract( restorableValue ) ?? undefined;
				previewIconValue = iconPropTypeUtil.extract( restorableValue ) ?? undefined;
			} else if ( ! hasOwnValue ) {
				const ownUnionValue = coerceUnionPropValue( unionPropType, normalizeEmptyUnionValue( unionRawValue ) );
				const source = ownUnionValue ?? compactSchemaDefault;

				previewSvgValue = svgSrcPropTypeUtil.extract( source ) ?? previewSvgValue;
				previewIconValue = iconPropTypeUtil.extract( source ) ?? previewIconValue;
			}
		}

		const { data: attachment, isFetching } = useWpMediaAttachment( previewSvgValue?.id?.value || null );
		const src = attachment?.url ?? previewSvgValue?.url?.value ?? null;
		const { data: allowSvgUpload } = useUnfilteredFilesUpload();
		const [ unfilteredModalOpenState, setUnfilteredModalOpenState ] = useState( false );
		const iconLibraryPopoverState = usePopupState( { variant: 'popover' } );
		const controlContainerRef = useRef< HTMLDivElement >( null );
		const buttonGroupRef = useRef< HTMLDivElement >( null );
		const compactPreviewRef = useRef< HTMLButtonElement >( null );
		const [ iconLibraryAnchor, setIconLibraryAnchor ] = useState< IconLibraryAnchor | null >( null );
		const { isAdmin } = useCurrentUserCapabilities();
		const selectedIconClass =
			typeof previewIconValue?.value?.value === 'string' ? previewIconValue.value.value : null;
		const selectedIconLibrary =
			typeof previewIconValue?.library?.value === 'string' ? previewIconValue.library.value : null;

		const { open } = useWpMediaFrame( {
			mediaTypes: [ 'svg' ],
			multiple: false,
			selected: id?.value || null,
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
			setUnfilteredModalOpenState( false );

			if ( enabled ) {
				open( MODE_UPLOAD );
			}
		};

		const handleClick = ( openOptions?: OpenOptions ) => {
			if ( ! allowSvgUpload && openOptions === MODE_UPLOAD ) {
				setUnfilteredModalOpenState( true );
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
			const measureTarget = controlVariant === 'compact' ? compactPreviewRef.current : buttonGroupRef.current;
			const anchor = measureIconLibraryAnchor( controlContainerRef.current, measureTarget );

			if ( ! anchor ) {
				return;
			}

			setIconLibraryAnchor( anchor );
			iconLibraryPopoverState.open( event );
		};

		const handleSelectNone = () => {
			if ( ! isNoneSupported ) {
				setUnionValue( null );

				return;
			}

			if ( ! isNoneSelected ) {
				const currentValue = coerceUnionPropValue( unionPropType, normalizeEmptyUnionValue( unionRawValue ) );
				const isRestorable =
					svgSrcPropTypeUtil.isValid( currentValue ) || iconPropTypeUtil.isValid( currentValue );

				// `null` here means "was on the default", which is restored by writing `null` back.
				setValueBeforeNone( isRestorable ? ( currentValue as PropValue ) : null );
			}

			setUnionValue( createUnionNoneValue() );
		};

		const handleCompactPreviewClick = ( event: React.MouseEvent< HTMLElement > ) => {
			if ( isNoneSelected && restorableValue ) {
				setUnionValue( valueBeforeNone );

				return;
			}

			handleOpenIconLibrary( event );
		};

		useEffect( () => {
			if ( ! iconLibraryPopoverState.isOpen ) {
				return;
			}

			const handleResize = () => {
				const measureTarget = controlVariant === 'compact' ? compactPreviewRef.current : buttonGroupRef.current;
				const nextAnchor = measureIconLibraryAnchor( controlContainerRef.current, measureTarget );

				if ( nextAnchor ) {
					setIconLibraryAnchor( nextAnchor );
				}
			};

			window.addEventListener( 'resize', handleResize );

			return () => {
				window.removeEventListener( 'resize', handleResize );
			};
		}, [ iconLibraryPopoverState.isOpen, controlVariant ] );

		const iconLibraryWidth = isCompactVariant
			? ICON_LIBRARY_POPOVER_WIDTH
			: iconLibraryAnchor?.width ?? ICON_LIBRARY_POPOVER_WIDTH;
		const hasCompactPreview = Boolean( previewSvgValue || previewIconValue || src );

		const iconLibraryPopover =
			iconLibraryAnchor !== null ? (
				<SvgMediaIconLibraryPopover
					anchor={ iconLibraryAnchor }
					isOpen={ iconLibraryPopoverState.isOpen }
					selectedIconClass={ selectedIconClass }
					selectedIconLibrary={ selectedIconLibrary }
					width={ iconLibraryWidth }
					onClose={ handleCloseIconLibrary }
					onSelect={ handleIconLibrarySelect }
				/>
			) : null;

		if ( controlVariant === 'compact' ) {
			return (
				<Stack gap={ 1 } aria-label={ __( 'SVG control', 'elementor' ) }>
					<EnableUnfilteredModal open={ unfilteredModalOpenState } onClose={ handleCloseUnfilteredModal } />
					{ iconLibraryPopover }
					<Box
						ref={ controlContainerRef }
						data-testid={ SVG_MEDIA_CONTROL_CONTAINER_TEST_ID }
						sx={ { width: '100%' } }
					>
						<SvgMediaCompact
							isAdmin={ isAdmin }
							isFetching={ isFetching }
							src={ src }
							iconClassName={ selectedIconClass }
							iconLibrary={ selectedIconLibrary }
							hasCompactPreview={ hasCompactPreview }
							isPreviewSelected={ hasCompactPreview && ! isNoneSelected }
							isNoIconActive={ isNoneSelected }
							previewButtonRef={ compactPreviewRef }
							onClear={ handleSelectNone }
							onUpload={ handleUpload }
							onOpenIconLibrary={ handleCompactPreviewClick }
							infotipTitle={ __( "Sorry, you can't upload that file yet.", 'elementor' ) }
							infotipDescription={ <UnfilteredUploadInfotipDescription /> }
						/>
					</Box>
				</Stack>
			);
		}

		return (
			<Stack gap={ 1 } aria-label={ __( 'SVG control', 'elementor' ) }>
				<EnableUnfilteredModal open={ unfilteredModalOpenState } onClose={ handleCloseUnfilteredModal } />
				{ iconLibraryPopover }
				<Box
					ref={ controlContainerRef }
					data-testid={ SVG_MEDIA_CONTROL_CONTAINER_TEST_ID }
					sx={ { width: '100%' } }
				>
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
									infotipTitle={ __( "Sorry, you can't upload that file yet.", 'elementor' ) }
									infotipDescription={ <UnfilteredUploadInfotipDescription /> }
								/>
							</CardOverlay>
						</StyledCard>
					</ControlActions>
				</Box>
			</Stack>
		);
	}
);

const UnfilteredUploadInfotipDescription = () => (
	<>
		{ __( 'To upload them anyway, ask the site administrator to enable unfiltered', 'elementor' ) }
		<br />
		{ __( 'file uploads.', 'elementor' ) }
	</>
);
