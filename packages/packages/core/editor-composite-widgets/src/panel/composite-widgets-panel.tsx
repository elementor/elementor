import * as React from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { Divider } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { CompositeWidgetsTab } from './composite-widgets-tab';

export function CompositeWidgetsPanel() {
	return (
		<Panel>
			<PanelHeader>
				<PanelHeaderTitle>{ __( 'Saved widgets', 'elementor' ) }</PanelHeaderTitle>
			</PanelHeader>
			<Divider />
			<PanelBody sx={ { display: 'flex', flexDirection: 'column' } }>
				<CompositeWidgetsTab />
			</PanelBody>
		</Panel>
	);
}
