import { registerMyWidgetsSection } from '@elementor/editor-elements-panel';
import { __registerSlice as registerSlice } from '@elementor/store';
import { __ } from '@wordpress/i18n';

import { initPartSelectionGuard } from './closed-structure/part-selection-guard';
import { initStructureGuards } from './closed-structure/structure-guards';
import { initWidgetGeneral } from './general/init-widget-general';
import { initHandle } from './handle/init-handle';
import { initGeneralTabHiding } from './handlers/init-general-tab-hiding';
import { initWidgetPlaceholder } from './handlers/init-widget-placeholder';
import { initWidgetHeader } from './header/init-widget-header';
import { initInitialState } from './initial-state/init-initial-state';
import { initDeclaredEvents } from './interactions/init-declared-events';
import { initWidgetInteractions } from './interactions/init-widget-interactions';
import { initNavigatorChildren } from './navigator/init-navigator-children';
import { initNavigatorIcon } from './navigator/init-navigator-icon';
import { initNavigatorTitle } from './navigator/init-navigator-title';
import { CompositeWidgetsSection } from './panel/composite-widgets-section';
import { MY_ELEMENTS_SECTION_ID } from './panel/consts';
import { initElementTiles } from './panel/init-element-tiles';
import { loadCompositeWidgetsFromConfig } from './store/load-composite-widgets';
import { slice } from './store/store';
import { initWidgetStructureLock } from './structure-lock/init-widget-structure-lock';
import { initWidgetStyle } from './style/init-widget-style';
import { initExpandWidgetOnDrop } from './sync/expand-widget-on-drop';
import { initWidgetSettings } from './widget-settings/init-widget-settings';
import { initWidgetStyles } from './widget-styles/init-widget-styles';

export function init() {
	registerSlice( slice );
	loadCompositeWidgetsFromConfig();

	initExpandWidgetOnDrop();
	initWidgetPlaceholder();
	initGeneralTabHiding();
	initStructureGuards();
	initWidgetStructureLock();
	initPartSelectionGuard();
	initWidgetGeneral();
	initWidgetHeader();
	initWidgetInteractions();
	initWidgetStyle();
	initWidgetStyles();
	initInitialState();
	initDeclaredEvents();
	initWidgetSettings();
	initNavigatorIcon();
	initNavigatorTitle();
	initNavigatorChildren();
	initHandle();
	initElementTiles();

	registerMyWidgetsSection( {
		id: MY_ELEMENTS_SECTION_ID,
		title: __( 'My Elements', 'elementor' ),
		component: CompositeWidgetsSection,
	} );
}
