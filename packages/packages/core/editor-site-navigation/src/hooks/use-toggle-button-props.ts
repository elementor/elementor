import { type ToggleActionProps } from '@elementor/editor-app-bar';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { PagesIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { usePanelActions, usePanelStatus } from '../components/panel/panel';
import { type ExtendedWindow } from '../types';

export function useToggleButtonProps(): ToggleActionProps {
	const { isOpen: selectedState, isBlocked } = usePanelStatus();
	const { open, close } = usePanelActions();

	return {
		id: 'e-editor-site-content',
		title: __( 'Site content', 'elementor' ),
		icon: PagesIcon,
		onClick: () => {
			const extendedWindow = window as unknown as ExtendedWindow;
			const config = extendedWindow?.elementorCommon?.eventsManager?.config;

			if ( config ) {
				extendedWindow.elementorCommon.eventsManager.dispatchEvent( 'top_bar_pages', {
					location: isEditorExperienceEnabled() ? config.locations.sidebar : config.locations.topBar,
					secondaryLocation: config.secondaryLocations.siteContent,
					trigger: config.triggers.click,
					element: config.elements.buttonIcon,
					state: selectedState ? 'closed' : 'opened',
				} );
			}

			return selectedState ? close() : open();
		},
		selected: selectedState,
		disabled: isBlocked,
	};
}
