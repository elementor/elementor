import * as React from 'react';
import { getMyLibrarySections } from '@elementor/editor-elements-panel';
import { Box } from '@elementor/ui';

import { MyWidgetsTab } from '../components/my-widgets/my-widgets-tab';
import { MyLibrarySectionGroup } from './my-library-section-group';

export function MyLibraryTab() {
	const sections = getMyLibrarySections();

	if ( ! sections.length ) {
		return <MyWidgetsTab />;
	}

	return (
		<Box sx={ { px: 2, pt: 1 } }>
			{ sections.map( ( { id, title, component: SectionComponent } ) => (
				<MyLibrarySectionGroup key={ id } id={ id } title={ title }>
					<SectionComponent />
				</MyLibrarySectionGroup>
			) ) }
		</Box>
	);
}
