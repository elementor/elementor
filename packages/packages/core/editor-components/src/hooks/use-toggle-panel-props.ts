import { useIsLegacyElementsPanelSelected } from '@elementor/editor-elements-panel';
import { ComponentsIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { usePanelActions, usePanelStatus } from '../components/components-panel/panel';
import { trackComponentsPanelToggled } from '../utils/track-sidebar-item';

export function useTogglePanelProps() {
	const { isOpen, isBlocked } = usePanelStatus();
	const isLegacy = useIsLegacyElementsPanelSelected();
	const { open, close } = usePanelActions();

	return {
		id: 'e-editor-components',
		title: __( 'Components', 'elementor' ),
		icon: ComponentsIcon,
		onClick: () => {
			trackComponentsPanelToggled( ! isOpen );

			return isOpen ? close() : open();
		},
		selected: isOpen,
		disabled: isBlocked || isLegacy,
	};
}
