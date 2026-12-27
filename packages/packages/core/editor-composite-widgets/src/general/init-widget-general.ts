import { injectIntoSettingsTab, registerElementPanelDefaultsResolver } from '@elementor/editor-editing-panel';

import { isSelectedWidgetRoot } from '../closed-structure/is-selected-widget-root';
import { WidgetGeneralTab } from './widget-general-tab';

// A widget's root is a container, which would open on Style; the widget's own fields are on General.
const WIDGET_ROOT_PANEL_DEFAULTS = {
	defaultSectionsExpanded: {
		settings: [ 'content', 'settings' ],
		style: [],
	},
	defaultTab: 'settings',
};

export function initWidgetGeneral() {
	injectIntoSettingsTab( {
		id: 'composite-widget-general',
		condition: ( { element } ) => isSelectedWidgetRoot( element ),
		component: WidgetGeneralTab,
	} );

	registerElementPanelDefaultsResolver( ( element ) =>
		isSelectedWidgetRoot( element ) ? WIDGET_ROOT_PANEL_DEFAULTS : null
	);
}
