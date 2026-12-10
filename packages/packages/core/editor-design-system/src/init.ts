import { injectIntoLogic } from '@elementor/editor';
import { toolsMenu } from '@elementor/editor-app-bar';
import { registerPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled, registerSidebarNavigationGuard, sidebarTools } from '@elementor/editor-sidebar';
import { __privateRegisterNavigableEditMode as registerNavigableEditMode } from '@elementor/editor-v1-adapters';

import { DesignSystemEntrypoints } from './components/design-system-entrypoints';
import { panel } from './design-system-panel';
import { leaveDesignSystemForNavigation } from './leave-design-system';
import { requestLeave } from './leave-requester';
import { useOpenDesignSystemToolbar } from './use-open-design-system-toolbar';
import { useSidebarDesignSystemProps } from './use-sidebar-design-system-props';

export function init() {
	registerPanel( panel );

	injectIntoLogic( {
		id: 'design-system-entrypoints',
		component: DesignSystemEntrypoints,
	} );

	if ( isEditorExperienceEnabled() ) {
		// Rail destinations stay actionable while Design System holds its edit mode; leaving runs the section dialogs.
		registerNavigableEditMode( 'design-system' );
		registerSidebarNavigationGuard( ( proceed ) =>
			requestLeave( () => leaveDesignSystemForNavigation( proceed ) )
		);

		sidebarTools.registerToggleAction( {
			id: 'open-design-system-toolbar',
			group: 'design',
			priority: 4,
			useProps: useSidebarDesignSystemProps,
		} );

		return;
	}

	toolsMenu.registerToggleAction( {
		id: 'open-design-system-toolbar',
		priority: 4,
		useProps: useOpenDesignSystemToolbar,
	} );
}
