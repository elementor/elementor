import * as React from 'react';
import { getMyWidgetsSections } from '@elementor/editor-elements-panel';
import { Box } from '@elementor/ui';

import { MyWidgetsEmptyState } from './my-widgets-empty-state';
import { MyWidgetsSectionGroup } from './my-widgets-section-group';

export function MyWidgetsTab() {
	const sections = getMyWidgetsSections();

	if ( ! sections.length ) {
		return <MyWidgetsEmptyState />;
	}

	return (
		<Box sx={ { px: 2, pt: 1 } }>
			{ sections.map( ( { id, title, component: SectionComponent } ) => (
				<MyWidgetsSectionGroup key={ id } id={ id } title={ title }>
					<SectionComponent />
				</MyWidgetsSectionGroup>
			) ) }
		</Box>
	);
}
