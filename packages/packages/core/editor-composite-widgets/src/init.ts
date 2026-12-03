import { injectTab } from '@elementor/editor-elements-panel';
import { registerPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled, sidebarTools } from '@elementor/editor-sidebar';
import { __registerSlice as registerSlice } from '@elementor/store';
import { __ } from '@wordpress/i18n';

import { initStructureGuards } from './closed-structure/structure-guards';
import { initWidgetGeneral } from './general/init-widget-general';
import { initNavigatorIcon } from './navigator/init-navigator-icon';
import { initNavigatorTitle } from './navigator/init-navigator-title';
import { CompositeWidgetsTab } from './panel/composite-widgets-tab';
import { COMPOSITE_WIDGETS_TAB_ID } from './panel/consts';
import { panel } from './panel/panel';
import { useTogglePanelProps } from './panel/use-toggle-panel-props';
import { loadCompositeWidgetsFromConfig } from './store/load-composite-widgets';
import { slice } from './store/store';
import { initWidgetStyle } from './style/init-widget-style';
import { initExpandWidgetOnDrop } from './sync/expand-widget-on-drop';
import { initWidgetStyles } from './widget-styles/init-widget-styles';

export function init() {
	registerSlice( slice );
	loadCompositeWidgetsFromConfig();

	initExpandWidgetOnDrop();
	initStructureGuards();
	initWidgetGeneral();
	initWidgetStyle();
	initWidgetStyles();
	initNavigatorIcon();
	initNavigatorTitle();

	registerCompositeWidgetsEntry();
}

function registerCompositeWidgetsEntry() {
	if ( isEditorExperienceEnabled() ) {
		registerPanel( panel );

		sidebarTools.registerToggleAction( {
			id: 'open-composite-widgets-panel',
			group: 'design',
			priority: 6,
			useProps: useTogglePanelProps,
		} );

		return;
	}

	injectTab( {
		id: COMPOSITE_WIDGETS_TAB_ID,
		label: __( 'Saved widgets', 'elementor' ),
		component: CompositeWidgetsTab,
	} );
}
