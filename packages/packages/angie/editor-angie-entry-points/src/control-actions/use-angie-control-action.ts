import { useControlActionsTarget } from '@elementor/editor-controls';
import { useSelectedElement } from '@elementor/editor-elements';
import { sendPromptToAngie } from '@elementor/editor-mcp';
import { AIIcon } from '@elementor/icons';

import { getGenerateWithAngieLabel } from '../labels';
import { ANGIE_PROMPTS } from '../prompts';
import { shouldShowAngieEntryPoints } from '../v3/is-angie-entry-points-enabled';

// The AI action in a control's floating action bar (next to dynamic tags). Text and image controls
// describe what they act on through `ControlActionsTargetProvider`; other controls don't, so it stays hidden.
export const useAngieControlAction = () => {
	const target = useControlActionsTarget();
	const { element: selectedElement } = useSelectedElement();
	const elementId = target?.elementId ?? selectedElement?.id;

	const prompt =
		target && elementId
			? ANGIE_PROMPTS.controlHeader( {
					elementId,
					controlType: target.controlType,
					bind: target.bind,
					path: target.path,
			  } )
			: null;

	return {
		visible: Boolean( prompt ) && shouldShowAngieEntryPoints(),
		title: getGenerateWithAngieLabel(),
		icon: AIIcon,
		onClick: () => {
			if ( prompt ) {
				sendPromptToAngie( prompt );
			}
		},
	};
};
