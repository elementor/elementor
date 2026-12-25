type GuidedTour = {
	id: string;
	label: string;
};

type GuidedToursWindow = Window & {
	elementorGuidedToursConfig?: {
		menuTours?: Array< GuidedTour & { tour?: unknown } >;
	};
};

// Contract with the Core runtime: must match START_TOUR_EVENT in modules/guided-tours/assets/js/constants.js.
const START_TOUR_EVENT = 'elementor/guided-tours/start';

export function useGuidedTours() {
	const menuTours = ( window as GuidedToursWindow ).elementorGuidedToursConfig?.menuTours ?? [];

	const tours: GuidedTour[] = menuTours.map( ( { id, label } ) => ( { id, label } ) );

	const startTour = ( tourId: string ) => {
		window.dispatchEvent( new CustomEvent( START_TOUR_EVENT, { detail: { tourId } } ) );
	};

	return { tours, startTour };
}
