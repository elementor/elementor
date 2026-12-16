import { injectIntoPageIndication, toolsMenu } from '@elementor/editor-app-bar';
import { registerPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled, sidebarTools } from '@elementor/editor-sidebar';

import { panel } from './components/panel/panel';
import { SiteContentFinderEntry } from './components/panel/site-content-finder-entry';
import RecentlyEdited from './components/top-bar/recently-edited';
import { env } from './env';
import { useToggleButtonProps } from './hooks/use-toggle-button-props';

export function init() {
	registerTopBarMenuItems();
	// TODO 06/06/2023 :  remove if when we are production ready
	if ( env.is_pages_panel_active && env.can_access_site_content_panel ) {
		registerPanel( panel );
		registerButton();
		injectIntoPageIndication( {
			id: 'site-content-finder-entry',
			component: SiteContentFinderEntry,
		} );
	}
}

function registerTopBarMenuItems() {
	injectIntoPageIndication( {
		id: 'document-recently-edited',
		component: RecentlyEdited,
	} );
}

function registerButton() {
	const menu = isEditorExperienceEnabled() ? sidebarTools : toolsMenu;

	menu.registerToggleAction( {
		id: 'toggle-site-navigation-panel',
		priority: 6,
		useProps: useToggleButtonProps,
	} );
}
