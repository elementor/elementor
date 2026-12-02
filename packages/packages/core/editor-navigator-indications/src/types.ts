export type StructureFilterKind = 'interactions' | 'css';

export type StructureFiltersState = Record< StructureFilterKind, boolean >;

export type StructureIndicationsFilterApi = {
	getIndicationVisibility: () => StructureFiltersState;
	getStructureFilters: () => StructureFiltersState;
	isCustomCssFilterAvailable: () => boolean;
	scheduleStructureIndicationsSync: () => void;
	setIndicationVisibility: ( kind: StructureFilterKind, isVisible: boolean ) => void;
	setStructureFilters: ( filters: StructureFiltersState ) => void;
};

export type StructureFilterPopoverMount = {
	getEmptyFilterMessage: ( filters: StructureFiltersState ) => string;
	popover: null;
	rerender: () => void;
	setEmptyMessage: () => void;
	updateControlChrome: () => void;
};
