import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, styled } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import { ConditionalTooltip } from '../components/conditional-tooltip';
import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import { KEYBOARD_CLICK_DETAIL, MUTED_PREVIEW_OPACITY, type MutedPreview } from './compact-media-bar';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 16;
// Upload and the icon library, plus an optional end cell.
const COMPACT_SEGMENT_COLUMNS = 2;
// Each segment is a quarter of the row, like the Overflow control, so the bar sits on the right and spans 50%
// (75% with the end cell).
const COMPACT_SEGMENT_WIDTH_PERCENT = 25;
const COMPACT_TOGGLE_SIZE = 'tiny';

const UPLOAD_SVG_TOOLTIP = __( 'Upload SVG', 'elementor' );
const ICON_LIBRARY_TOOLTIP = __( 'Icon Library', 'elementor' );

const ICON_GROUP_LABEL = __( 'Icon', 'elementor' );

const CompactSegmentGroup = styled( 'div', {
	shouldForwardProp: ( prop ) => prop !== 'columns',
} )< { columns: number } >( ( { theme, columns } ) => ( {
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	// The divider is drawn inside this gap, so it doesn't take width from either segment.
	columnGap: '1px',
	display: 'grid',
	gridTemplateColumns: `repeat(${ columns }, minmax(0, 1fr))`,
	marginInlineStart: 'auto',
	overflow: 'hidden',
	width: `${ COMPACT_SEGMENT_WIDTH_PERCENT * columns }%`,
} ) );

const CompactSegmentCell = styled( 'div' )( ( { theme } ) => ( {
	display: 'flex',
	minWidth: 0,
	position: 'relative',
	width: '100%',
	'&:not( :first-of-type )::before': {
		backgroundColor: theme.palette.divider,
		content: '""',
		insetBlock: 0,
		insetInlineStart: '-1px',
		position: 'absolute',
		width: '1px',
	},
	// Tooltip and infotip wrappers sit between the cell and the button, so stretch them to fill the cell.
	'& > *': {
		display: 'flex',
		flex: '1 1 0',
		minWidth: 0,
	},
	'& .MuiToggleButton-root': {
		border: 'none',
		borderRadius: 0,
		flex: '1 1 0',
		minWidth: 0,
		width: '100%',
	},
} ) );

type SvgMediaCompactProps = {
	hasPreview: boolean;
	iconClassName: string | null;
	iconLibrary: string | null;
	infotipDescription: React.ReactNode;
	infotipTitle: string;
	isAdmin: boolean;
	isFetching: boolean;
	onOpenIconLibrary: ( event: React.MouseEvent< HTMLElement > ) => void;
	onUpload: () => void;
	previewButtonRef: React.Ref< HTMLButtonElement >;
	src: string | null;
	// An optional last segment, e.g. a "None" choice that removes the icon from the element.
	endCell?: React.ReactNode;
	// The element doesn't show this icon right now (e.g. its part is hidden): see `MutedPreview`.
	mutedPreview?: MutedPreview | null;
};

export const SvgMediaCompact = ( {
	hasPreview,
	iconClassName,
	iconLibrary,
	infotipDescription,
	infotipTitle,
	isAdmin,
	isFetching,
	onOpenIconLibrary,
	onUpload,
	previewButtonRef,
	src,
	endCell,
	mutedPreview = null,
}: SvgMediaCompactProps ) => {
	const isPreviewSelected = hasPreview && ! mutedPreview;
	// A muted preview of an icon restores that icon; with nothing to restore the cell still opens the library.
	const restore = hasPreview ? mutedPreview : null;
	const libraryLabel = restore?.label ?? ICON_LIBRARY_TOOLTIP;
	const uploadToggle = (
		<StyledToggleButton
			value="upload"
			aria-label={ UPLOAD_SVG_TOOLTIP }
			disabled={ ! isAdmin }
			size={ COMPACT_TOGGLE_SIZE }
			isPlaceholder={ false }
			selected={ false }
			onClick={ ( event: React.MouseEvent< HTMLElement > ) => {
				event.preventDefault();
				if ( isAdmin ) {
					onUpload();
				}
			} }
		>
			<UploadIcon fontSize={ COMPACT_TOGGLE_SIZE } />
		</StyledToggleButton>
	);

	return (
		<ControlActions>
			<CompactSegmentGroup
				data-testid={ SVG_MEDIA_COMPACT_GROUP_TEST_ID }
				role="group"
				aria-label={ ICON_GROUP_LABEL }
				columns={ COMPACT_SEGMENT_COLUMNS + ( endCell ? 1 : 0 ) }
			>
				<CompactSegmentCell>
					<ConditionalTooltip label={ UPLOAD_SVG_TOOLTIP } showTooltip>
						<ConditionalControlInfotip
							description={ infotipDescription }
							isEnabled={ ! isAdmin }
							title={ infotipTitle }
						>
							{ isAdmin ? (
								uploadToggle
							) : (
								<ThemeProvider colorScheme="dark">{ uploadToggle }</ThemeProvider>
							) }
						</ConditionalControlInfotip>
					</ConditionalTooltip>
				</CompactSegmentCell>
				<CompactSegmentCell>
					<ConditionalTooltip label={ libraryLabel } showTooltip>
						<StyledToggleButton
							ref={ previewButtonRef }
							value="library"
							aria-label={ libraryLabel }
							aria-pressed={ isPreviewSelected }
							size={ COMPACT_TOGGLE_SIZE }
							isPlaceholder={ false }
							selected={ isPreviewSelected }
							onClick={
								restore
									? ( event: React.MouseEvent ) =>
											restore.onRestore( event.detail === KEYBOARD_CLICK_DETAIL )
									: onOpenIconLibrary
							}
						>
							<Box
								role="presentation"
								sx={ {
									alignItems: 'center',
									display: 'flex',
									height: COMPACT_PREVIEW_SIZE,
									justifyContent: 'center',
									// Icon previews render inline; without this they sit on the text baseline, off-center.
									lineHeight: 0,
									opacity: restore ? MUTED_PREVIEW_OPACITY : undefined,
									width: COMPACT_PREVIEW_SIZE,
									'& > *': {
										alignItems: 'center',
										display: 'flex',
										justifyContent: 'center',
									},
									'& img, & svg': { display: 'block', maxHeight: '100%', maxWidth: '100%' },
								} }
							>
								{ hasPreview ? (
									<SvgMediaPreview
										iconClassName={ iconClassName }
										iconLibrary={ iconLibrary }
										isFetching={ isFetching }
										previewSize={ COMPACT_PREVIEW_SIZE }
										src={ src }
									/>
								) : (
									<PlusIcon fontSize={ COMPACT_TOGGLE_SIZE } />
								) }
							</Box>
						</StyledToggleButton>
					</ConditionalTooltip>
				</CompactSegmentCell>
				{ endCell && <CompactSegmentCell>{ endCell }</CompactSegmentCell> }
			</CompactSegmentGroup>
		</ControlActions>
	);
};
