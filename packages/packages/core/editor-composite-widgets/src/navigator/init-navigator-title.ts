import { getWidgetRootTitle } from '../sync/get-element-titles';
import { addLegacyFilter } from './add-legacy-filter';
import { type ElementModel } from './types';

export const NAVIGATOR_TITLE_FILTER = 'navigator/element/title';

export function initNavigatorTitle() {
	addLegacyFilter( NAVIGATOR_TITLE_FILTER, resolveNavigatorTitle );
}

export function resolveNavigatorTitle( title: string, model: ElementModel ): string {
	return getWidgetRootTitle( model ) || title;
}
