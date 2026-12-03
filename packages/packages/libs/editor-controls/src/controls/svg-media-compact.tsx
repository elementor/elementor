import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { ArrowLeftIcon, BanIcon, UploadIcon } from '@elementor/icons';
import { Box, Button, Stack, styled, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import ControlActions from '../control-actions/control-actions';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 18;
const SEGMENT_MIN_HEIGHT = 32;

const NONE_TOOLTIP = __( 'None', 'elementor' );
const UPLOAD_SVG_TOOLTIP = __( 'Upload SVG', 'elementor' );
const ICON_LIBRARY_TOOLTIP = __( 'Icon Library', 'elementor' );

const CompactGroupAlign = styled( Box )( {
	display: 'flex',
	justifyContent: 'flex-end',
	width: '100%',
} );

const CompactGroup = styled( Stack )( ( { theme } ) => ( {
	display: 'grid',
	gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
	width: 'auto',
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	overflow: 'hidden',
} ) );

const SegmentCell = styled( Box )( ( { theme } ) => ( {
	display: 'flex',
	minHeight: SEGMENT_MIN_HEIGHT,
	minWidth: 0,
	width: '100%',
	'&:not( :last-of-type )': {
		borderRight: `1px solid ${ theme.palette.divider }`,
	},
	'& > *': {
		display: 'flex',
		flex: '1 1 0',
		minWidth: 0,
		width: '100%',
	},
} ) );

const segmentButtonSx = {
	borderRadius: 0,
	flex: '1 1 0',
	minHeight: SEGMENT_MIN_HEIGHT,
	minWidth: 0,
	width: '100%',
};

type SvgMediaCompactProps = {
	hasCompactPreview: boolean;
	iconClassName: string | null;
	isNoIconActive: boolean;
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
	iconClassName,
	isNoIconActive,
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
}: SvgMediaCompactProps ) => (
	<ControlActions>
		<CompactGroupAlign>
			<CompactGroup
				data-testid={ SVG_MEDIA_COMPACT_GROUP_TEST_ID }
				role="group"
				aria-label={ __( 'Icon', 'elementor' ) }
			>
				<SegmentCell>
					<Tooltip placement="top" title={ NONE_TOOLTIP }>
						<Button
							aria-label={ NONE_TOOLTIP }
							aria-pressed={ isNoIconActive }
							color="inherit"
							onClick={ onClear }
							size="tiny"
							sx={ {
								...segmentButtonSx,
								backgroundColor: isNoIconActive ? 'action.selected' : undefined,
							} }
							variant="text"
						>
							<BanIcon fontSize="tiny" />
						</Button>
					</Tooltip>
				</SegmentCell>
				<SegmentCell>
					<ConditionalControlInfotip
						description={ infotipDescription }
						isEnabled={ ! isAdmin }
						title={ infotipTitle }
					>
						<Box component="span" sx={ { display: 'flex', width: '100%' } }>
							{ isAdmin ? (
								<Tooltip placement="top" title={ UPLOAD_SVG_TOOLTIP }>
									<Button
										aria-label={ UPLOAD_SVG_TOOLTIP }
										color="inherit"
										onClick={ onUpload }
										size="tiny"
										sx={ segmentButtonSx }
										variant="text"
									>
										<UploadIcon fontSize="tiny" />
									</Button>
								</Tooltip>
							) : (
								<Tooltip placement="top" title={ UPLOAD_SVG_TOOLTIP }>
									<ThemeProvider colorScheme="dark">
										<Button
											aria-label={ UPLOAD_SVG_TOOLTIP }
											color="inherit"
											disabled
											size="tiny"
											sx={ segmentButtonSx }
											variant="text"
										>
											<UploadIcon fontSize="tiny" />
										</Button>
									</ThemeProvider>
								</Tooltip>
							) }
						</Box>
					</ConditionalControlInfotip>
				</SegmentCell>
				<SegmentCell>
					<Tooltip placement="top" title={ ICON_LIBRARY_TOOLTIP }>
						<Button
							ref={ previewButtonRef }
							aria-label={ ICON_LIBRARY_TOOLTIP }
							aria-pressed={ hasCompactPreview }
							color="inherit"
							onClick={ onOpenIconLibrary }
							size="tiny"
							sx={ {
								...segmentButtonSx,
								backgroundColor: hasCompactPreview ? 'action.selected' : undefined,
							} }
							variant="text"
						>
							<Box
								sx={ {
									alignItems: 'center',
									display: 'flex',
									height: COMPACT_PREVIEW_SIZE,
									justifyContent: 'center',
									width: COMPACT_PREVIEW_SIZE,
									'& img, & svg': { maxHeight: '100%', maxWidth: '100%' },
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
									<ArrowLeftIcon fontSize="tiny" />
								) }
							</Box>
						</Button>
					</Tooltip>
				</SegmentCell>
			</CompactGroup>
		</CompactGroupAlign>
	</ControlActions>
);
