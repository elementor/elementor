export type LegacyCollection = {
	models: LegacyModel[];
};

export type LegacyModel = {
	get: ( key: string ) => unknown;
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
};

export type NavigatorBadge = {
	id: string;
	icon: string;
	label: string;
	title?: string;
	countLabel?: string;
	replacesIndicator?: string;
	onClick: ( model: LegacyModel ) => void;
};

type Hook< TArgs extends unknown[] > = ( ...args: TArgs ) => unknown;

export type LegacyHooks = {
	addFilter: < T >( name: string, callback: ( value: T, model: LegacyModel ) => T ) => void;
	removeFilter?: ( name: string, callback: Hook< never[] > ) => void;
	addAction: ( name: string, callback: ( layout: NavigatorLayout ) => void ) => void;
	removeAction?: ( name: string, callback: Hook< never[] > ) => void;
};

type EditorPreferencesModel = {
	get: ( key: string ) => unknown;
	set: ( key: string, value: unknown ) => void;
	on: ( event: string, callback: () => void ) => void;
	off: ( event: string, callback: () => void ) => void;
};

export type LegacyWindow = Window & {
	elementor?: {
		hooks?: LegacyHooks;
		navigator?: {
			getLayout?: () => ( NavigatorLayout & { isRendered?: boolean } ) | null | undefined;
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
