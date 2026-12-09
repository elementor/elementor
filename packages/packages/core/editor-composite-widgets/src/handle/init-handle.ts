import { addLegacyFilter } from '@elementor/editor-v1-adapters';
import { WIDGET_MARKER_KEYS } from '@elementor/editor-elements';

import { COMPOSITE_WIDGET_ICON_NAME } from '../navigator/init-navigator-icon';
import { resolveNavigatorTitle } from '../navigator/init-navigator-title';
import { type ElementModel } from '../navigator/types';

export const HANDLE_ICON_FILTER = 'editor/element/handle/icon';
export const HANDLE_TITLE_FILTER = 'editor/element/handle/title';

export function initHandle() {
	addLegacyFilter( HANDLE_ICON_FILTER, resolveHandleIcon );
	addLegacyFilter( HANDLE_TITLE_FILTER, resolveNavigatorTitle );
}

export function resolveHandleIcon( icon: string, model: ElementModel ): string {
	return model.get( WIDGET_MARKER_KEYS.widget ) ? COMPOSITE_WIDGET_ICON_NAME : icon;
}
