import { ELEMENT_WIDGET_MARKER_CHANGE_EVENT, type ElementID } from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, windowEvent } from '@elementor/editor-v1-adapters';

import { readWidgetConfig, type WidgetConfig } from './widget-config';

export function useWidgetConfig( rootId: ElementID ): WidgetConfig {
	return useListenTo( windowEvent( ELEMENT_WIDGET_MARKER_CHANGE_EVENT ), () => readWidgetConfig( rootId ), [
		rootId,
	] );
}
