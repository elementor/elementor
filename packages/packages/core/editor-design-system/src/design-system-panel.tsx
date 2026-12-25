import * as React from 'react';
import { createPanel } from '@elementor/editor-panels';
import { changeEditMode } from '@elementor/editor-v1-adapters';

import { DesignSystemPanelContent } from './components/design-system-panel-content';
import { startSession } from './design-system-session';
import { leaveDesignSystem } from './leave-design-system';

const PANEL_ID = 'design-system';

export const { panel, usePanelStatus, usePanelActions } = createPanel( {
	id: PANEL_ID,
	component: DesignSystemPanelRoot,
	allowedEditModes: [ 'edit', PANEL_ID ],
	onOpen: () => {
		startSession();
		changeEditMode( PANEL_ID );
	},
	onClose: () => leaveDesignSystem( { restoreContext: true } ),
} );

function DesignSystemPanelRoot() {
	const { close: closePanel } = usePanelActions();
	return <DesignSystemPanelContent onRequestClose={ closePanel } />;
}
