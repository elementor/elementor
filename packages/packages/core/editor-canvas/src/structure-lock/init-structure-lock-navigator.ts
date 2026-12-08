import { STRUCTURE_LOCKED_KEY } from '@elementor/editor-elements';

import { addLegacyFilter, type LegacyFilterModel } from '../legacy/add-legacy-filter';

export const NAVIGATOR_SHOW_CHILDREN_FILTER = 'navigator/element/show-children';

export function initStructureLockNavigator() {
	addLegacyFilter( NAVIGATOR_SHOW_CHILDREN_FILTER, resolveShowChildren );
}

export function resolveShowChildren( show: boolean, model: LegacyFilterModel ): boolean {
	return true === model.get( STRUCTURE_LOCKED_KEY ) ? false : show;
}
