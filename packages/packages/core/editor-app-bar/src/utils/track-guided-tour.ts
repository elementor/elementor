import { type ExtendedWindow } from '../types';

export const trackGuidedTourOpened = ( tourId: string ) => {
	const eventsManager = ( window as unknown as ExtendedWindow ).elementorCommon?.eventsManager;
	const eventName = eventsManager?.config?.names?.guidedTours?.opened;

	if ( ! eventName ) {
		return;
	}

	eventsManager.dispatchEvent( eventName, { tour_id: tourId, surface: 'editor', source: 'help_menu' } );
};
