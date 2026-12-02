import { createPanel } from '@elementor/editor-panels';

import { CompositeWidgetsPanel } from './composite-widgets-panel';

export const { panel, usePanelStatus, usePanelActions } = createPanel( {
	id: 'composite-widgets-panel',
	component: CompositeWidgetsPanel,
} );
