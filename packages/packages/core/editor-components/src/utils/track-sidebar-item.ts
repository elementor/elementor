import { getMixpanel } from '@elementor/events';

export const trackComponentsPanelToggled = ( isOpening: boolean ) => {
	const { dispatchEvent, config } = getMixpanel();
	const eventName = config?.names?.editorOne?.sidebarItemClicked;

	if ( ! eventName ) {
		return;
	}

	dispatchEvent?.( eventName, {
		location: config?.locations?.sidebar,
		trigger: config?.triggers?.click,
		target_name: 'components',
		state: isOpening ? 'opened' : 'closed',
	} );
};
