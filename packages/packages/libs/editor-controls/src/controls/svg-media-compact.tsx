import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { ArrowLeftIcon, BanIcon, UploadIcon } from '@elementor/icons';
import { Box } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ConditionalControlInfotip } from '../components/conditional-control-infotip';
import { ConditionalTooltip } from '../components/conditional-tooltip';
import { StyledToggleButton, StyledToggleButtonGroup } from '../components/control-toggle-button-group';
import ControlActions from '../control-actions/control-actions';
import { SvgMediaPreview } from './svg-media-preview';

export const SVG_MEDIA_COMPACT_GROUP_TEST_ID = 'svg-media-compact-group';

const COMPACT_PREVIEW_SIZE = 16;
const COMPACT_SEGMENT_COLUMNS = 3;
const COMPACT_SEGMENT_WIDTH_PERCENT = 25;
const COMPACT_TOGGLE_SIZE = 'tiny';

const NONE_TOOLTIP = __( 'None', 'elementor' );
const UPLOAD_SVG_TOOLTIP = __( 'Upload SVG', 'elementor' );
const ICON_LIBRARY_TOOLTIP = __( 'Icon Library', 'elementor' );

const ICON_GROUP_LABEL = __( 'Icon', 'elementor' );

function resolveCompactGroupValue( isNoIconActive: boolean, hasCompactPreview: boolean ): CompactSegmentValue | null {
	if ( isNoIconActive ) {
		return 'none';
	}

	if ( hasCompactPreview ) {
		return 'library';
	}

	return null;
}

const compactGroupGridSx = {
	display: 'grid',
	gridTemplateColumns: `repeat(${ COMPACT_SEGMENT_COLUMNS }, minmax(0, ${ COMPACT_SEGMENT_WIDTH_PERCENT }%))`,
	width: '100%',
};

type CompactSegmentValue = 'none' | 'upload' | 'library';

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
}: SvgMediaCompactProps ) => {
	const groupValue = resolveCompactGroupValue( isNoIconActive, hasCompactPreview );

	const handleGroupChange = ( event: React.MouseEvent< HTMLElement >, newValue: CompactSegmentValue | null ) => {
		if ( newValue === 'none' ) {
			onClear();
			return;
		}

		if ( newValue === 'upload' ) {
			onUpload();
			return;
		}

		if ( newValue === 'library' || ( newValue === null && hasCompactPreview ) ) {
			onOpenIconLibrary( event );
		}
	};

	return (
		<ControlActions>
			<StyledToggleButtonGroup
				data-testid={ SVG_MEDIA_COMPACT_GROUP_TEST_ID }
				aria-label={ ICON_GROUP_LABEL }
				exclusive
				justify="end"
				value={ groupValue }
				onChange={ handleGroupChange }
				sx={ compactGroupGridSx }
			>
				<ConditionalTooltip label={ NONE_TOOLTIP } showTooltip>
					<StyledToggleButton
						value="none"
						aria-label={ NONE_TOOLTIP }
						size={ COMPACT_TOGGLE_SIZE }
						isPlaceholder={ false }
					>
						<BanIcon fontSize={ COMPACT_TOGGLE_SIZE } />
					</StyledToggleButton>
				</ConditionalTooltip>
				<ConditionalControlInfotip
					description={ infotipDescription }
					isEnabled={ ! isAdmin }
					title={ infotipTitle }
				>
					<Box component="span" sx={ { display: 'flex', width: '100%' } }>
						{ isAdmin ? (
							<ConditionalTooltip label={ UPLOAD_SVG_TOOLTIP } showTooltip>
								<StyledToggleButton
									value="upload"
									aria-label={ UPLOAD_SVG_TOOLTIP }
									size={ COMPACT_TOGGLE_SIZE }
									isPlaceholder={ false }
								>
									<UploadIcon fontSize={ COMPACT_TOGGLE_SIZE } />
								</StyledToggleButton>
							</ConditionalTooltip>
						) : (
							<ConditionalTooltip label={ UPLOAD_SVG_TOOLTIP } showTooltip>
								<ThemeProvider colorScheme="dark">
									<StyledToggleButton
										value="upload"
										aria-label={ UPLOAD_SVG_TOOLTIP }
										disabled
										size={ COMPACT_TOGGLE_SIZE }
										isPlaceholder={ false }
									>
										<UploadIcon fontSize={ COMPACT_TOGGLE_SIZE } />
									</StyledToggleButton>
								</ThemeProvider>
							</ConditionalTooltip>
						) }
					</Box>
				</ConditionalControlInfotip>
				<ConditionalTooltip label={ ICON_LIBRARY_TOOLTIP } showTooltip>
					<StyledToggleButton
						ref={ previewButtonRef }
						value="library"
						aria-label={ ICON_LIBRARY_TOOLTIP }
						size={ COMPACT_TOGGLE_SIZE }
						isPlaceholder={ false }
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
								<ArrowLeftIcon fontSize={ COMPACT_TOGGLE_SIZE } />
							) }
						</Box>
					</StyledToggleButton>
				</ConditionalTooltip>
			</StyledToggleButtonGroup>
		</ControlActions>
	);
};
