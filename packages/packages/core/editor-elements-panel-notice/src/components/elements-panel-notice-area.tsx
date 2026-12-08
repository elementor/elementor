import * as React from 'react';
import { Box } from '@elementor/ui';

import { ELEMENTS_PANEL_NOTICE_AREA_CLASS } from '../consts';

export function ElementsPanelNoticeArea() {
	return (
		<Box
			className={ ELEMENTS_PANEL_NOTICE_AREA_CLASS }
			sx={ {
				flexShrink: 0,
				'&:not(:empty)': {
					paddingBlockEnd: 0.5,
				},
			} }
		/>
	);
}