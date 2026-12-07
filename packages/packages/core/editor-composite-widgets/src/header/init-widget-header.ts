import { injectIntoPanelHeader } from '@elementor/editor-editing-panel';
import { type Element, getContainer } from '@elementor/editor-elements';

import { isElementLocked, isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WidgetHeader } from './widget-header';

export function initWidgetHeader() {
	injectIntoPanelHeader( {
		id: 'composite-widget-header',
		component: WidgetHeader,
		condition: ( { element } ) => isInsideWidgetStructure( element ),
	} );
}

export function isInsideWidgetStructure( element: Element ): boolean {
	const container = getContainer( element.id );

	return !! container && ( isRegisteredWidgetRoot( container ) || isElementLocked( container ) );
}
