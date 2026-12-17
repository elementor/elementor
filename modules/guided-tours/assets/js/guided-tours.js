import { START_TOUR_EVENT } from './constants';
import { waitForEditorTourReady } from './editor-readiness';
import { GuidedTours } from './tours-manager';

export { GuidedTours };

let guidedTours = null;

const bootstrapGuidedTours = () => {
	const config = window.elementorGuidedToursConfig;

	if ( guidedTours || ! config ) {
		return guidedTours;
	}

	guidedTours = new GuidedTours( config );
	guidedTours.init();

	// Intentionally global for manual QA and future in-editor integrations; not a stable public API.
	window.elementorGuidedTours = guidedTours;

	return guidedTours;
};

/**
 * "Take a tour" can be clicked before the panel is ready; start right away instead of waiting.
 * Once the runtime is up it listens for the event itself, so this listener is removed first.
 *
 * @param {CustomEvent} event
 */
const startBeforeReady = ( event ) => {
	window.removeEventListener( START_TOUR_EVENT, startBeforeReady );
	bootstrapGuidedTours()?.restartTour( event?.detail?.tourId );
};

if ( 'editor' === window.elementorGuidedToursConfig?.context ) {
	window.addEventListener( START_TOUR_EVENT, startBeforeReady );
	waitForEditorTourReady( () => {
		window.removeEventListener( START_TOUR_EVENT, startBeforeReady );
		bootstrapGuidedTours();
	} );
} else {
	bootstrapGuidedTours();
}
