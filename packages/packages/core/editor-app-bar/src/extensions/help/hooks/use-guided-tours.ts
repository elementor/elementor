import { useEffect, useState } from 'react';

export type GuidedTour = {
	id: string;
	label: string;
	/** Tours the user saved from a generated tour can be deleted; the fixed ones from the assets index cannot. */
	isSaved: boolean;
};

type SavedTour = { id: string; title: string };

type GuidedToursWindow = Window & {
	elementorGuidedToursConfig?: {
		menuTours?: Array< { id: string; label: string; tour?: unknown } >;
		savedTours?: SavedTour[];
	};
	elementorGuidedTours?: {
		getSavedTours?: () => SavedTour[];
		deleteSavedTour?: ( tourId: string ) => Promise< boolean >;
	};
};

// Contract with the Core runtime: must match the constants in modules/guided-tours/assets/js/constants.js.
const START_TOUR_EVENT = 'elementor/guided-tours/start';
const SAVED_TOURS_CHANGED_EVENT = 'elementor/guided-tours/saved-tours-changed';

const getWindow = () => window as GuidedToursWindow;

const readSavedTours = (): SavedTour[] => {
	const runtime = getWindow().elementorGuidedTours;

	if ( runtime?.getSavedTours ) {
		return runtime.getSavedTours();
	}

	return getWindow().elementorGuidedToursConfig?.savedTours ?? [];
};

export function useGuidedTours() {
	const [ savedTours, setSavedTours ] = useState< SavedTour[] >( readSavedTours );

	useEffect( () => {
		const sync = () => setSavedTours( readSavedTours() );

		sync();
		window.addEventListener( SAVED_TOURS_CHANGED_EVENT, sync );

		return () => window.removeEventListener( SAVED_TOURS_CHANGED_EVENT, sync );
	}, [] );

	const menuTours = getWindow().elementorGuidedToursConfig?.menuTours ?? [];

	const tours: GuidedTour[] = [
		...menuTours.map( ( { id, label } ) => ( { id, label, isSaved: false } ) ),
		...savedTours.map( ( { id, title } ) => ( { id, label: title, isSaved: true } ) ),
	];

	const startTour = ( tourId: string ) => {
		window.dispatchEvent( new CustomEvent( START_TOUR_EVENT, { detail: { tourId } } ) );
	};

	const deleteTour = ( tourId: string ) => {
		return getWindow().elementorGuidedTours?.deleteSavedTour?.( tourId ) ?? Promise.resolve( false );
	};

	return { tours, startTour, deleteTour };
}
