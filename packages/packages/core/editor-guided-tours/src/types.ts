export type GeneratedTourStep = {
	id: string;
	title: string;
	description: string;
	side?: 'top' | 'right' | 'bottom' | 'left';
	clickBeforeNext?: boolean;
	resolveTarget: () => Element | null;
};

export type TourSpecStep = {
	target: string;
	title: string;
	text: string;
	side?: 'top' | 'right' | 'bottom' | 'left';
	clickBeforeNext: boolean;
};

/** Serializable form of a generated tour: what gets saved and replayed. */
export type TourSpec = {
	id?: string;
	title: string;
	intro: string;
	steps: TourSpecStep[];
};

export type SavedTour = TourSpec & { id: string; created?: number };

export type GeneratedTour = {
	id: string;
	title?: string;
	intro?: string;
	steps: GeneratedTourStep[];
	spec?: TourSpec;
};

export type GuidedToursRunner = {
	startGeneratedTour?: ( tour: GeneratedTour ) => boolean;
	saveGeneratedTour?: ( title?: string ) => Promise< SavedTour | null >;
	getLastGeneratedTour?: () => SavedTour | null;
	getSavedTours?: () => SavedTour[];
	deleteSavedTour?: ( tourId: string ) => Promise< boolean >;
	startSavedTour?: ( tourId: string ) => boolean;
};

declare global {
	interface Window {
		elementorGuidedTours?: GuidedToursRunner;
	}
}

export const getGuidedToursRunner = (): GuidedToursRunner | null => {
	const runner = window.elementorGuidedTours;

	return runner && 'function' === typeof runner.startGeneratedTour ? runner : null;
};
