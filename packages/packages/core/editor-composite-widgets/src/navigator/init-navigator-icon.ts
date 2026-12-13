import { WIDGET_MARKER_KEYS } from '@elementor/editor-elements';
import { addLegacyFilter } from '@elementor/editor-v1-adapters';

import { type ElementModel } from './types';

export const NAVIGATOR_ICON_FILTER = 'navigator/element/icon';
export const DRAG_HELPER_ICON_FILTER = 'editor/element/drag-helper/icon';
export const COMPOSITE_WIDGET_ICON_NAME = 'composite-widgets';
export const COMPOSITE_WIDGET_ICON = `eicon-${ COMPOSITE_WIDGET_ICON_NAME }`;

export function initNavigatorIcon() {
	addLegacyFilter( NAVIGATOR_ICON_FILTER, resolveNavigatorIcon );
	addLegacyFilter( DRAG_HELPER_ICON_FILTER, resolveNavigatorIcon );
}

export function resolveNavigatorIcon( icon: string, model: ElementModel ): string {
	return model.get( WIDGET_MARKER_KEYS.widget ) ? COMPOSITE_WIDGET_ICON : icon;
}
