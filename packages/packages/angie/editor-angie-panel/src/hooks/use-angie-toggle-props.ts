import { getAngieState, openInstalledAngieSidebar } from '@elementor/editor-angie';
import { type ToggleActionProps } from '@elementor/editor-app-bar';
import { AngieIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { angiePanel } from '../editor-panel';

const ANGIE_GUIDE_TOGGLE_EVENT = 'elementor/editor/toggle-angie-guide';

export function useAngieToggleProps(): ToggleActionProps {
	const { isOpen } = angiePanel.useFloatingPanelStatus();
	const { toggle } = angiePanel.useFloatingPanelActions();

	const angieState = getAngieState();

	return {
		id: 'e-editor-angie',
		title: __( 'AI Assistant', 'elementor' ),
		icon: AngieIcon,
		selected: isOpen,
		visible: angieState !== 'hidden',
		onClick: () => {
			if ( angieState === 'promo' ) {
				window.dispatchEvent( new CustomEvent( ANGIE_GUIDE_TOGGLE_EVENT ) );
				return;
			}

			if ( openInstalledAngieSidebar() ) {
				return;
			}

			toggle();
		},
	};
}
