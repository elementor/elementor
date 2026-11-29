import * as React from 'react';
import { Stack } from '@elementor/ui';

import { useSiteContentSectionToolbar } from '../../contexts/site-content-section-toolbar';
import { isSiteContentTrashFilterActive } from '../../site-content-status-filter';
import ContentPanelSort from './content-panel-sort';
import ContentPanelStatusFilter from './content-panel-status-filter';
import SectionAddButton from './section-add-button';

function SiteContentSectionHeaderAdd() {
	const { statusFilters } = useSiteContentSectionToolbar();

	if ( isSiteContentTrashFilterActive( statusFilters ) ) {
		return null;
	}

	return <SectionAddButton />;
}

export default function ContentPanelSectionHeaderActions() {
	return (
		<Stack
			alignItems="center"
			direction="row"
			spacing={ 0.5 }
			sx={ {
				flexShrink: 0,
				marginInlineStart: 'auto',
			} }
		>
			<ContentPanelStatusFilter />
			<ContentPanelSort />
			<SiteContentSectionHeaderAdd />
		</Stack>
	);
}