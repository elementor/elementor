import { injectIntoTop } from '@elementor/editor';

import Sidebar from './components/sidebar';
import { isEditorExperienceEnabled } from './gate';

export function init() {
	if ( ! isEditorExperienceEnabled() ) {
		return;
	}

	injectIntoTop( { id: 'editor-sidebar', component: Sidebar } );
}
