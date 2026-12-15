import { __dispatch as dispatch } from '@elementor/store';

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
 * The package script runs before the inline script that defines `ElementorConfig`, so the config is read on
 * DOMContentLoaded. This listener is registered before the editor's own, so the definitions are in the store
 * before the editor starts and the panel, the canvas or the Navigator first render.
 */
export function loadCompositeWidgetsFromConfig() {
	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', dispatchConfigDefinitions, { once: true } );

		return;
	}

	dispatchConfigDefinitions();
}

function dispatchConfigDefinitions() {
	const definitions = ( window as unknown as WindowWithElementorConfig ).ElementorConfig?.compositeWidgets;

	dispatch( slice.actions.load( toDefinitionsMap( definitions ) ) );
}

export async function loadCompositeWidgets() {
	const definitions = await apiClient.getDefinitions();

	dispatch( slice.actions.load( definitions ) );
}
