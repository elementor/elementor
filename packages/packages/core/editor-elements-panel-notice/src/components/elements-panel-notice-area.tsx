import * as React from 'react';
import { Box } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ELEMENTS_PANEL_NOTICE_AREA_CLASS } from '../consts';

const NOTICE_REGION_LABEL = __( 'Elements panel notices', 'elementor' );

export function ElementsPanelNoticeArea() {
	return (
		<Box
			role="region"
			aria-label={ NOTICE_REGION_LABEL }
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
