import { injectIntoTop } from '@elementor/editor';
import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { StructureIndicationsUI } from './components/structure-indications-ui';
import { registerIndicators } from './indicators';
import { refreshNavigatorIndicators } from './legacy/navigator';
import { trackNavigatorLayout } from './store/navigator-layout';
import { syncIndicators } from './sync-indicators';

export function init() {
	listenTo( v1ReadyEvent(), () => {
		registerIndicators();

		// Rows rendered before the indicators were registered.
		refreshNavigatorIndicators();

		// Not before v1 is ready: it subscribes to the styles repository, which needs the editor store.
		syncIndicators();
	} );

	trackNavigatorLayout();

	injectIntoTop( { id: 'structure-indications', component: StructureIndicationsUI } );
}
