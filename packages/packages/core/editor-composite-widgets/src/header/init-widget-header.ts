import { registerEditingPanelHeaderReplacement } from '@elementor/editor-editing-panel';
import { type Element, getContainer } from '@elementor/editor-elements';

import { isElementLocked, isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WidgetHeader } from './widget-header';

export function initWidgetHeader() {
	registerEditingPanelHeaderReplacement( {
		id: 'composite-widget-header',
		condition: isInsideWidgetStructure,
		component: WidgetHeader,
	} );
}

export function isInsideWidgetStructure( element: Element ): boolean {
	const container = getContainer( element.id );

	return !! container && ( isRegisteredWidgetRoot( container ) || isElementLocked( container ) );
}
