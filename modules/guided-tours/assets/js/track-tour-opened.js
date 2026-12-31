export const trackTourOpenedFromInvitation = ( tourId, isEditor ) => {
	const eventsManager = window.elementorCommon?.eventsManager;
	const eventName = eventsManager?.config?.names?.guidedTours?.opened;

	if ( ! eventName ) {
		return;
	}

	eventsManager.dispatchEvent( eventName, {
		tour_id: tourId,
		surface: isEditor ? 'editor' : 'wp_admin',
		source: 'invitation',
	}, { transport: 'sendBeacon' } );
};
