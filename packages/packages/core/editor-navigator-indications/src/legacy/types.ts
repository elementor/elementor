export type LegacyCollection = {
	models: LegacyModel[];
};

export type LegacyModel = {
	get: ( key: string ) => unknown;
	trigger?: ( event: string, options?: Record< string, unknown > ) => void;
};

export type StructureFilter = {
	isActive: boolean;
	matchIds: Set< string >;
	contextIds: Set< string >;
};

export type NavigatorLayout = {
	getRootModel: () => LegacyModel | null;
	getHeaderActionsElement: () => HTMLElement;
	getElementsFooterElement: () => HTMLElement;
	refreshElementBadges: () => void;
	applyStructureFilter: ( filter: StructureFilter ) => void;
	onRowsChange: ( callback: () => void ) => () => void;
};

export type NavigatorBadge = {
	id: string;
	icon: string;
	label: string;
	title?: string;
	countLabel?: string;
	onClick: ( model: LegacyModel ) => void;
};

// The legacy Structure panel (Marionette) views, as far as this package reads them.
export type LegacyView = {
	el: HTMLElement;
	model: LegacyModel;
	children?: { each: ( callback: ( child: LegacyView ) => void ) => void };
	toggleList?: ( state: boolean ) => void;
};

export type LegacyLayout = {
	el: HTMLElement;
	isRendered?: boolean;
	elements: { currentView?: LegacyView };
	once: ( event: string, callback: () => void ) => void;
};

type EditorPreferencesModel = {
	get: ( key: string ) => unknown;
	set: ( key: string, value: unknown ) => void;
	on: ( event: string, callback: () => void ) => void;
	off: ( event: string, callback: () => void ) => void;
};

export type LegacyWindow = Window & {
	$e?: {
		run: ( command: string, args?: Record< string, unknown > ) => unknown;
	};
	elementor?: {
		navigator?: {
			getLayout?: () => LegacyLayout | null | undefined;
			on?: ( event: string, callback: ( view: LegacyLayout ) => void ) => void;
			off?: ( event: string, callback: ( view: LegacyLayout ) => void ) => void;
		};
		helpers?: {
			isAtomicWidget?: ( model: LegacyModel ) => boolean;
		};
		config?: {
			elements?: Record< string, { meta?: { is_compound?: boolean } } >;
			structureIndications?: {
				isCustomCssAvailable?: boolean;
			};
		};
		settings?: {
			editorPreferences?: {
				model?: EditorPreferencesModel;
			};
		};
	};
};

export const getLegacyWindow = () => window as unknown as LegacyWindow;
