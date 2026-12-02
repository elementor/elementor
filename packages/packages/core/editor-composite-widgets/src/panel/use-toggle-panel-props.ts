import { __ } from '@wordpress/i18n';

import { CompositeWidgetsEicon } from './composite-widgets-eicon';
import { usePanelActions, usePanelStatus } from './panel';

export function useTogglePanelProps() {
	const { isOpen, isBlocked } = usePanelStatus();
	const { open, close } = usePanelActions();

	return {
		title: __( 'Saved widgets', 'elementor' ),
		icon: CompositeWidgetsEicon,
		onClick: () => ( isOpen ? close() : open() ),
		selected: isOpen,
		disabled: isBlocked,
	};
}
