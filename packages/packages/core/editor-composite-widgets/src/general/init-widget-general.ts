import { injectIntoControlHeader } from '@elementor/editor-controls';
import { injectIntoSettingsTab } from '@elementor/editor-editing-panel';

import { isSelectedWidgetRoot } from '../closed-structure/is-selected-widget-root';
import { RemovablePartControlHeaderSwitch } from './removable-part-control-header-switch';
import { WidgetGeneralTab } from './widget-general-tab';

const REMOVABLE_PART_CONTROL_HEADER_SWITCH_ID = 'composite-widget-removable-part-switch';

export function initWidgetGeneral() {
	injectIntoControlHeader( {
		id: REMOVABLE_PART_CONTROL_HEADER_SWITCH_ID,
		component: RemovablePartControlHeaderSwitch,
		options: { priority: 25 },
	} );

	injectIntoSettingsTab( {
		id: 'composite-widget-general',
		condition: ( { element } ) => isSelectedWidgetRoot( element ),
		component: WidgetGeneralTab,
	} );
}
