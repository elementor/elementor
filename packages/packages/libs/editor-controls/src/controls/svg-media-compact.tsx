import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { BanIcon, PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, styled } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import { ConditionalTooltip } from '../components/conditional-tooltip';
import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 16;
const COMPACT_SEGMENT_COLUMNS = 3;
// Each segment is a quarter of the row, like the Overflow control, so the bar spans 75% and sits on the right.
const COMPACT_GROUP_WIDTH_PERCENT = 75;
const COMPACT_TOGGLE_SIZE = 'tiny';

const NONE_TOOLTIP = __( 'None', 'elementor' );
const UPLOAD_SVG_TOOLTIP = __( 'Upload SVG', 'elementor' );
const ICON_LIBRARY_TOOLTIP = __( 'Icon Library', 'elementor' );

const ICON_GROUP_LABEL = __( 'Icon', 'elementor' );

const CompactSegmentGroup = styled( 'div' )( ( { theme } ) => ( {
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	display: 'grid',
	gridTemplateColumns: `repeat(${ COMPACT_SEGMENT_COLUMNS }, minmax(0, 1fr))`,
	marginInlineStart: 'auto',
	overflow: 'hidden',
	width: `${ COMPACT_GROUP_WIDTH_PERCENT }%`,
} ) );

const CompactSegmentCell = styled( 'div' )( ( { theme } ) => ( {
	display: 'flex',
	minWidth: 0,
	width: '100%',
	'&:not( :last-of-type )': {
		borderRight: `1px solid ${ theme.palette.divider }`,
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
	hasCompactPreview: boolean;
	isPreviewSelected: boolean;
	iconClassName: string | null;
	isNoIconActive: boolean;
	isNoneAvailable: boolean;
	iconLibrary: string | null;
	infotipDescription: React.ReactNode;
	infotipTitle: string;
	isAdmin: boolean;
	isFetching: boolean;
	onClear: () => void;
	onOpenIconLibrary: ( event: React.MouseEvent< HTMLElement > ) => void;
	onUpload: () => void;
	previewButtonRef: React.Ref< HTMLButtonElement >;
	src: string | null;
};

export const SvgMediaCompact = ( {
	hasCompactPreview,
	isPreviewSelected,
	iconClassName,
	isNoIconActive,
	isNoneAvailable,
	iconLibrary,
	infotipDescription,
	infotipTitle,
	isAdmin,
	isFetching,
	onClear,
	onOpenIconLibrary,
	onUpload,
	previewButtonRef,
	src,
}: SvgMediaCompactProps ) => {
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
			>
				<CompactSegmentCell>
					<ConditionalTooltip label={ NONE_TOOLTIP } showTooltip>
						{ /* Span wrapper lets the tooltip work while None is disabled. */ }
						<Box component="span">
							<StyledToggleButton
								value="none"
								aria-label={ NONE_TOOLTIP }
								aria-pressed={ isNoIconActive }
								disabled={ ! isNoneAvailable }
								size={ COMPACT_TOGGLE_SIZE }
								isPlaceholder={ false }
								selected={ isNoIconActive }
								onClick={ ( event: React.MouseEvent< HTMLElement > ) => {
									event.preventDefault();
									onClear();
								} }
							>
								<BanIcon fontSize={ COMPACT_TOGGLE_SIZE } />
							</StyledToggleButton>
						</Box>
					</ConditionalTooltip>
				</CompactSegmentCell>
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
					<ConditionalTooltip label={ ICON_LIBRARY_TOOLTIP } showTooltip>
						<StyledToggleButton
							ref={ previewButtonRef }
							value="library"
							aria-label={ ICON_LIBRARY_TOOLTIP }
							aria-pressed={ isPreviewSelected }
							size={ COMPACT_TOGGLE_SIZE }
							isPlaceholder={ false }
							selected={ isPreviewSelected }
							onClick={ onOpenIconLibrary }
						>
							<Box
								sx={ {
									alignItems: 'center',
									display: 'flex',
									height: COMPACT_PREVIEW_SIZE,
									justifyContent: 'center',
									// Icon previews render inline; without this they sit on the text baseline, off-center.
									lineHeight: 0,
									width: COMPACT_PREVIEW_SIZE,
									'& > *': {
										alignItems: 'center',
										display: 'flex',
										justifyContent: 'center',
									},
									'& img, & svg': { display: 'block', maxHeight: '100%', maxWidth: '100%' },
								} }
							>
								{ hasCompactPreview ? (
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
			</CompactSegmentGroup>
		</ControlActions>
	);
};
