import { ELEMENTS_PANEL_SELECTION, getElementsPanelSelection } from '@elementor/editor-elements-panel';
import { __useIsPanelOpen as useIsPanelOpen } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateOpenRoute as openRoute,
	__privateUseRouteStatus as useRouteStatus,
} from '@elementor/editor-v1-adapters';
import { PlusIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { type ExtendedWindow } from '../../../types';
import { getRailLocation } from '../../../utils/get-rail-location';

const ATOMIC_ELEMENTS_PANEL_ID = 'atomic-elements-panel';

const getShownPanel = () =>
	isEditorExperienceEnabled() && getElementsPanelSelection() === ELEMENTS_PANEL_SELECTION.ATOMIC
		? 'atomic'
		: 'classic';

export default function useActionProps() {
	const { isActive, isBlocked } = useRouteStatus( 'panel/elements' );
	const isAtomicPanelOpen = useIsPanelOpen( ATOMIC_ELEMENTS_PANEL_ID );

	return {
		title: __( 'Add Element', 'elementor' ),
		icon: PlusIcon,
		id: 'ele-add-element',
		onClick: () => {
			const extendedWindow = window as unknown as ExtendedWindow;
			const config = extendedWindow?.elementorCommon?.eventsManager?.config;

			if ( config ) {
				extendedWindow.elementorCommon.eventsManager.dispatchEvent( config.names.topBar.widgetPanel, {
					location: getRailLocation( config.locations ),
					secondaryLocation: config.secondaryLocations[ 'widget-panel' ],
					trigger: config.triggers.toggleClick,
					element: config.elements.buttonIcon,
					panel: getShownPanel(),
				} );
			}

			openRoute( 'panel/elements/categories' );
		},
		selected: isActive || isAtomicPanelOpen,
		disabled: isBlocked,
	};
}
