// The legacy (V1) editor objects this package reads. Only accessed through `./navigator.ts` and `./preferences.ts`.

export type LegacyModel = {
	get: ( key: string ) => unknown;
};

export type NavigatorIndicator = {
	title: string;
	icon: string;
	inline?: boolean;
	isActive?: ( model: LegacyModel ) => boolean;
	getCount?: ( model: LegacyModel ) => number;
	getLabel?: ( model: LegacyModel ) => string;
	onClick?: ( model: LegacyModel ) => void;
};

export type LegacyCollection = {
	models: LegacyModel[];
};

export type StructureFilter = {
	isActive: boolean;
	matchIds: Set< string >;
	contextIds: Set< string >;
};

// The Structure panel layout (`regions/navigator/layout.js`).
export type NavigatorLayout = {
	refreshIndicators: ( elementIds?: string[] | null ) => void;
	getRootModel: () => LegacyModel | null;
	getHeaderActionsElement: () => HTMLElement;
	getElementsFooterElement: () => HTMLElement;
	applyStructureFilter: ( filter: StructureFilter ) => void;
};

export type LegacyWindow = Window & {
	elementor?: {
		navigator?: {
			indicators?: Record< string, NavigatorIndicator >;
			getLayout?: () => NavigatorLayout | null | undefined;
			isOpen?: () => boolean;
		};
		getPreferences?: ( key: string ) => unknown;
		documents?: {
			getCurrentId?: () => number | undefined;
		};
		settings?: {
			editorPreferences?: {
				getEditedView?: () => { getContainer: () => unknown };
			};
		};
	};
};

export const getLegacyWindow = () => window as unknown as LegacyWindow;
