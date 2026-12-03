import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { BanIcon, UploadIcon } from '@elementor/icons';
import { Box, Button, Stack, styled } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import ControlActions from '../control-actions/control-actions';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 18;
const SEGMENT_MIN_HEIGHT = 32;

const CompactGroup = styled( Stack )( ( { theme } ) => ( {
	width: '100%',
	flexDirection: 'row',
	border: `1px solid ${ theme.palette.divider }`,
	borderRadius: '8px',
	overflow: 'hidden',
	'& > *:not( :last-of-type )': {
		borderRight: `1px solid ${ theme.palette.divider }`,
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
	hasSelection: boolean;
	iconClassName: string | null;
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
	hasSelection,
	iconClassName,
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
		<CompactGroup
			data-testid={ SVG_MEDIA_COMPACT_GROUP_TEST_ID }
			role="group"
			aria-label={ __( 'Icon', 'elementor' ) }
		>
			<Button
				aria-label={ __( 'No icon', 'elementor' ) }
				color="inherit"
				onClick={ onClear }
				size="tiny"
				sx={ segmentButtonSx }
				variant="text"
			>
				<BanIcon fontSize="tiny" />
			</Button>
			<ConditionalControlInfotip
				description={ infotipDescription }
				isEnabled={ ! isAdmin }
				title={ infotipTitle }
			>
				<Box component="span" sx={ { display: 'flex', flex: '1 1 0' } }>
					{ isAdmin ? (
						<Button
							aria-label={ __( 'Upload', 'elementor' ) }
							color="inherit"
							onClick={ onUpload }
							size="tiny"
							sx={ segmentButtonSx }
							variant="text"
						>
							<UploadIcon fontSize="tiny" />
						</Button>
					) : (
						<ThemeProvider colorScheme="dark">
							<Button
								aria-label={ __( 'Upload', 'elementor' ) }
								color="inherit"
								disabled
								size="tiny"
								sx={ segmentButtonSx }
								variant="text"
							>
								<UploadIcon fontSize="tiny" />
							</Button>
						</ThemeProvider>
					) }
				</Box>
			</ConditionalControlInfotip>
			<Button
				ref={ previewButtonRef }
				aria-label={ __( 'Icon library', 'elementor' ) }
				color="inherit"
				onClick={ onOpenIconLibrary }
				size="tiny"
				sx={ {
					...segmentButtonSx,
					backgroundColor: hasSelection ? 'action.selected' : undefined,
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
					<SvgMediaPreview
						iconClassName={ iconClassName }
						iconLibrary={ iconLibrary }
						isFetching={ isFetching }
						previewSize={ COMPACT_PREVIEW_SIZE }
						src={ src }
					/>
				</Box>
			</Button>
		</CompactGroup>
	</ControlActions>
);
