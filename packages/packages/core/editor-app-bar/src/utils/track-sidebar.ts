import { type ExtendedWindow } from '../types';
import { getRailLocation } from './get-rail-location';

const trackSidebarEvent = (
	eventKey: 'sidebarItemClicked' | 'helpMenuItemClicked',
	data: Record< string, string >
) => {
	const extendedWindow = window as unknown as ExtendedWindow;
	const config = extendedWindow?.elementorCommon?.eventsManager?.config;
	const eventName = config?.names?.editorOne?.[ eventKey ];

	if ( ! config || ! eventName ) {
		return;
	}

	extendedWindow.elementorCommon.eventsManager.dispatchEvent( eventName, {
		location: getRailLocation( config.locations ),
		trigger: config.triggers.click,
		...data,
	} );
};

export const trackHelpMenuOpened = () =>
	trackSidebarEvent( 'sidebarItemClicked', { target_name: 'help', state: 'opened' } );

export const trackHelpMenuItemClicked = ( item: 'take_a_tour' | 'ask_ai', data: Record< string, string > = {} ) =>
	trackSidebarEvent( 'helpMenuItemClicked', { item, ...data } );
