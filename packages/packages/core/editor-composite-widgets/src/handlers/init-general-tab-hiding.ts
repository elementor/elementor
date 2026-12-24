import { registerGeneralTabHiddenResolver } from '@elementor/editor-editing-panel';
import { getContainer } from '@elementor/editor-elements';

import { getPlaceholderState } from './widget-handlers';

// A placeholder root has no settings to edit, since its definition isn't available.
export function initGeneralTabHiding() {
	registerGeneralTabHiddenResolver( ( element ) => {
		const model = getContainer( element.id )?.model;

		return !! model && !! getPlaceholderState( model );
	} );
}
