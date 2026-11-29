import * as React from 'react';
import { Stack } from '@elementor/ui';

import ContentPanelSort from './content-panel-sort';
import ContentPanelStatusFilter from './content-panel-status-filter';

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
		</Stack>
	);
}
