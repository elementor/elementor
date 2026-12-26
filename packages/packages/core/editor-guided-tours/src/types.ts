export type GeneratedTourStep = {
	id: string;
	/** The label handle the step was written against; shown when it cannot be found at run time. */
	target?: string;
	/** The handle that revealed the target while the AI walked the path; clicked when the target is off screen. */
	opener?: string;
	title: string;
	description: string;
	side?: 'top' | 'right' | 'bottom' | 'left';
	clickBeforeNext?: boolean;
	/** Open the target's context menu (right-click) when the user advances, so the next step can point into it. */
	rightClickBeforeNext?: boolean;
	/** The box to highlight: the whole control a label belongs to. */
	resolveTarget: () => Element | null;
	/** The control itself, for `clickBeforeNext`; defaults to the highlighted element. */
	resolveClickTarget?: () => Element | null;
};

export type TourSpecStep = {
	target: string;
	title: string;
	text: string;
	side?: 'top' | 'right' | 'bottom' | 'left';
	clickBeforeNext: boolean;
	rightClickBeforeNext: boolean;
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
	/** Shows a "Start tour" prompt and starts the tour when the user clicks it. */
	offerGeneratedTour?: ( tour: GeneratedTour ) => boolean;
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
