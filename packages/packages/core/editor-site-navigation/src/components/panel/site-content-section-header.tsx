import * as React from 'react';
import { ArrowLeftIcon, PageTypeIcon } from '@elementor/icons';
import { IconButton, Rotate, Stack, Typography, useTheme } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getSiteContentType, isSiteContentType } from '../../content-types';
import { type ContentPanelSectionId } from '../../contexts/content-panel-coordinator';

function getSectionTitle( sectionId: ContentPanelSectionId ): string {
	return isSiteContentType( sectionId ) ? getSiteContentType( sectionId ).labels.plural_name : sectionId;
}

function getSectionIcon( sectionId: ContentPanelSectionId ) {
	return isSiteContentType( sectionId ) ? getSiteContentType( sectionId ).icon : PageTypeIcon;
}

export type SiteContentSectionHeaderProps = {
	sectionId: ContentPanelSectionId;
	onBack: () => void;
};

export function SiteContentSectionHeader( { sectionId, onBack }: SiteContentSectionHeaderProps ) {
	const isRtl = 'rtl' === useTheme().direction;
	const Icon = getSectionIcon( sectionId );

	return (
		<Stack direction="row" alignItems="center" spacing={ 0.5 } sx={ { minWidth: 0, flex: 1 } }>
			<IconButton
				size="small"
				aria-label={ __( 'Back', 'elementor' ) }
				onClick={ onBack }
				sx={ { flexShrink: 0 } }
			>
				<Rotate in={ isRtl }>
					<ArrowLeftIcon fontSize="small" />
				</Rotate>
			</IconButton>
			<Icon fontSize="small" color="action" />
			<Typography variant="subtitle2" fontWeight="bold" noWrap sx={ { flex: 1, minWidth: 0 } }>
				{ getSectionTitle( sectionId ) }
			</Typography>
		</Stack>
	);
}
