import { getAngieState, openInstalledAngieSidebar } from '@elementor/editor-angie';
import { type ToggleActionProps } from '@elementor/editor-app-bar';
import { AngieIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';

import { angiePanel } from '../editor-panel';
import { trackAiAssistantClicked } from '../tracking';

export function useAngieToggleProps(): ToggleActionProps {
	const { isOpen } = angiePanel.useFloatingPanelStatus();
	const { toggle } = angiePanel.useFloatingPanelActions();

	const angieState = getAngieState();

	return {
		id: 'e-editor-angie',
		title: __( 'AI', 'elementor' ),
		icon: AngieIcon,
		selected: isOpen,
		visible: angieState !== 'hidden',
		onClick: () => {
			if ( openInstalledAngieSidebar() ) {
				trackAiAssistantClicked( 'ai_opened' );
				return;
			}

			trackAiAssistantClicked( isOpen ? 'panel_closed' : 'panel_opened' );
			toggle();
		},
	};
}
