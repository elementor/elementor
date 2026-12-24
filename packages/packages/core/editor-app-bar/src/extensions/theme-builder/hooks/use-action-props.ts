import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';
import { ThemeBuilderIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { type ActionProps, type ExtendedWindow } from '../../../types';
import { getRailLocation, getRailSecondaryLocation } from '../../../utils/get-rail-location';

export default function useActionProps(): ActionProps {
	return {
		id: 'e-editor-theme-builder',
		icon: ThemeBuilderIcon,
		title: __( 'Theme Builder', 'elementor' ),
		onClick: () => {
			const extendedWindow = window as unknown as ExtendedWindow;
			const config = extendedWindow?.elementorCommon?.eventsManager?.config;

			if ( config ) {
				extendedWindow.elementorCommon.eventsManager.dispatchEvent( config.names.topBar.themeBuilder, {
					location: getRailLocation( config.locations ),
					secondaryLocation: getRailSecondaryLocation( config.secondaryLocations, 'themeBuilder' ),
					trigger: config.triggers.click,
					element: config.elements.link,
				} );
			}

			runCommand( 'app/open' );
		},
	};
}
