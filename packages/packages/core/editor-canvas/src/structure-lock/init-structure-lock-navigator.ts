import { STRUCTURE_LOCKED_KEY } from '@elementor/editor-elements';
import { addLegacyFilter } from '@elementor/editor-v1-adapters';

type LegacyFilterModel = { get: ( key: string ) => unknown };

export const NAVIGATOR_SHOW_CHILDREN_FILTER = 'navigator/element/show-children';

export function initStructureLockNavigator() {
	addLegacyFilter( NAVIGATOR_SHOW_CHILDREN_FILTER, resolveShowChildren );
}

export function resolveShowChildren( show: boolean, model: LegacyFilterModel ): boolean {
	return true === model.get( STRUCTURE_LOCKED_KEY ) ? false : show;
}
