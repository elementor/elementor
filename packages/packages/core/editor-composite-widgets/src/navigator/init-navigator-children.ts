import { type V1Element } from '@elementor/editor-elements';
import { addLegacyFilter } from '@elementor/editor-v1-adapters';

import { getPlaceholderState } from '../handlers/widget-handlers';
import { type ElementModel } from './types';

export const NAVIGATOR_SHOW_CHILDREN_FILTER = 'navigator/element/show-children';

export function initNavigatorChildren() {
	addLegacyFilter( NAVIGATOR_SHOW_CHILDREN_FILTER, resolveShowChildren );
}

// The canvas doesn't render a placeholder root's children, so Structure doesn't list them either.
export function resolveShowChildren( show: boolean, model: ElementModel ): boolean {
	return getPlaceholderState( model as unknown as V1Element[ 'model' ] ) ? false : show;
}
