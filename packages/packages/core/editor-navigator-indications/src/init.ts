import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { registerIndicators } from './indicators';
import { refreshNavigatorIndicators } from './legacy/navigator';
import { syncIndicators } from './sync-indicators';

export function init() {
	listenTo( v1ReadyEvent(), () => {
		registerIndicators();

		// Rows rendered before the indicators were registered.
		refreshNavigatorIndicators();
	} );

	syncIndicators();
}
