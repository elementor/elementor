import * as React from 'react';
import { ArrowLeftIcon, PageTypeIcon, PostTypeIcon } from '@elementor/icons';
import { IconButton, Rotate, Stack, Typography, useTheme } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { postTypesMap, type Slug } from '../../api/post';
import { type ContentPanelSectionId } from '../../contexts/content-panel-coordinator';
import { getIconsMap } from '../../icons-map';
import { getSiteContentSections } from '../../site-content-sections';

const POST_TYPE_ICONS: Record< Slug, typeof PageTypeIcon > = {
	page: PageTypeIcon,
	post: PostTypeIcon,
};

function getSectionTitle( sectionId: ContentPanelSectionId ): string {
	if ( sectionId in postTypesMap ) {
		return postTypesMap[ sectionId as Slug ].labels.plural_name;
	}

	const registered = getSiteContentSections().find( ( section ) => section.id === sectionId );
	return registered?.label ?? sectionId;
}

function getSectionIcon( sectionId: ContentPanelSectionId ) {
	if ( sectionId in POST_TYPE_ICONS ) {
		return POST_TYPE_ICONS[ sectionId as Slug ];
	}

	return getIconsMap()[ sectionId ] ?? PageTypeIcon;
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
