import * as React from 'react';
import { getTab } from '@elementor/editor-elements-panel';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { Divider } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { CompositeWidgetsTab } from './composite-widgets-tab';
import { COMPOSITE_WIDGETS_TAB_ID } from './consts';

export function CompositeWidgetsPanel() {
	const Tab = getTab( COMPOSITE_WIDGETS_TAB_ID )?.component ?? CompositeWidgetsTab;

	return (
		<Panel>
			<PanelHeader>
				<PanelHeaderTitle>{ __( 'Saved widgets', 'elementor' ) }</PanelHeaderTitle>
			</PanelHeader>
			<Divider />
			<PanelBody sx={ { display: 'flex', flexDirection: 'column' } }>
				<Tab />
			</PanelBody>
		</Panel>
	);
}
