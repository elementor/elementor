type EventsWindow = Window & {
	elementorCommon?: {
		eventsManager?: {
			dispatchEvent: ( name: string, data: Record< string, string >, options?: Record< string, string > ) => void;
			config?: { names?: { guidedTours?: { opened?: string } } };
		};
	};
};

export const trackGuidedTourOpened = ( tourId: string ) => {
	const eventsManager = ( window as EventsWindow ).elementorCommon?.eventsManager;
	const eventName = eventsManager?.config?.names?.guidedTours?.opened;

	if ( ! eventName ) {
		return;
	}

	eventsManager.dispatchEvent(
		eventName,
		{ tour_id: tourId, surface: 'wp_admin', source: 'top_bar' },
		{ transport: 'sendBeacon' }
	);
};
