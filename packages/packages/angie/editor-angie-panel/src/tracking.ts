import { getMixpanel } from '@elementor/events';

export const trackAiAssistantClicked = ( result: 'ai_opened' | 'panel_opened' | 'panel_closed' ) => {
	const { dispatchEvent, config } = getMixpanel();
	const eventName = config?.names?.topBar?.aiAssistant;

	if ( ! eventName ) {
		return;
	}

	dispatchEvent?.( eventName, {
		location: config?.locations?.topBar,
		trigger: config?.triggers?.click,
		element: config?.elements?.buttonIcon,
		result,
	} );
};
