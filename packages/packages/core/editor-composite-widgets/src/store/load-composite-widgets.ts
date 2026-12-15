import { __dispatch as dispatch, type AnyAction, type Dispatch } from '@elementor/store';

import { apiClient } from '../api';
import { type CompositeWidgetDefinitions } from '../types';
import { slice } from './store';
import { toDefinitionsMap } from './to-definitions-map';

type WindowWithElementorConfig = Window & {
	ElementorConfig?: {
		compositeWidgets?: CompositeWidgetDefinitions | [];
	};
};

/**
 * Runs from the package init, when the package script is evaluated. That is before WordPress prints the
 * inline `ElementorConfig` script, so the config can't be read here. A thunk is dispatched instead: the
 * store holds it until the editor creates the store (after `ElementorConfig` exists) and the thunk reads
 * the config then, so the definitions are there before the panel, the canvas or the Navigator first render.
 */
export function loadCompositeWidgetsFromConfig() {
	dispatch( ( innerDispatch: Dispatch< AnyAction > ) => {
		const definitions = ( window as unknown as WindowWithElementorConfig ).ElementorConfig?.compositeWidgets;

		innerDispatch( slice.actions.load( toDefinitionsMap( definitions ) ) );
	} );
}

export async function loadCompositeWidgets() {
	const definitions = await apiClient.getDefinitions();

	dispatch( slice.actions.load( definitions ) );
}
