import { getAngieState, openInstalledAngieSidebar } from '@elementor/editor-angie';
import { type ToggleActionProps } from '@elementor/editor-app-bar';
import { AngieIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { angiePanel } from '../editor-panel';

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
			if ( openInstalledAngieSidebar() ) {
				return;
			}

			toggle();
		},
	};
}
