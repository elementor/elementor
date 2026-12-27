import { addLegacyFilter } from '@elementor/editor-v1-adapters';

import { getSlotTitle, getWidgetRootTitle } from '../sync/get-element-titles';
import { type ElementModel } from './types';

export const NAVIGATOR_TITLE_FILTER = 'navigator/element/title';

export const DRAG_HELPER_TITLE_FILTER = 'editor/element/drag-helper/title';

export function initNavigatorTitle() {
	addLegacyFilter( NAVIGATOR_TITLE_FILTER, resolveNavigatorTitle );
	addLegacyFilter( DRAG_HELPER_TITLE_FILTER, resolveNavigatorTitle );
}

export function resolveNavigatorTitle( title: string, model: ElementModel ): string {
	return getWidgetRootTitle( model ) || getSlotTitle( model ) || title;
}
