import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { PlusIcon, UploadIcon } from '@elementor/icons';
import { Box, styled } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import { ConditionalTooltip } from '../components/conditional-tooltip';
import { StyledToggleButton } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 16;
const COMPACT_SEGMENT_COLUMNS = 2;
// Each segment is a quarter of the row, like the Overflow control, so the bar spans 50% and sits on the right.
const COMPACT_GROUP_WIDTH_PERCENT = 50;
const COMPACT_TOGGLE_SIZE = 'tiny';

const UPLOAD_SVG_TOOLTIP = __( 'Upload SVG', 'elementor' );
const ICON_LIBRARY_TOOLTIP = __( 'Icon Library', 'elementor' );

const ICON_GROUP_LABEL = __( 'Icon', 'elementor' );

const CompactSegmentGroup = styled( 'div' )( ( { theme } ) => ( {
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	// The divider is drawn inside this gap, so it doesn't take width from either segment.
	columnGap: '1px',
	display: 'grid',
	gridTemplateColumns: `repeat(${ COMPACT_SEGMENT_COLUMNS }, minmax(0, 1fr))`,
	marginInlineStart: 'auto',
	overflow: 'hidden',
	width: `${ COMPACT_GROUP_WIDTH_PERCENT }%`,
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
							aria-pressed={ hasPreview }
							size={ COMPACT_TOGGLE_SIZE }
							isPlaceholder={ false }
							selected={ hasPreview }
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
			</CompactSegmentGroup>
		</ControlActions>
	);
};
