import { injectIntoInteractionsTab } from '@elementor/editor-editing-panel';

import { isSelectedWidgetRoot } from '../closed-structure/is-selected-widget-root';
import { WidgetInteractionsTab } from './widget-interactions-tab';

export function initWidgetInteractions() {
	injectIntoInteractionsTab( {
		id: 'composite-widget-interactions',
		condition: ( { element } ) => isSelectedWidgetRoot( element ),
		component: WidgetInteractionsTab,
	} );
}
