import { isStructureCustomCssAvailable } from './feature';
import {
	getIndicationVisibility,
	getStructureFilters,
	setIndicationVisibility,
	setStructureFilters,
} from './state';
import { scheduleStructureIndicationsSync } from './sync';

export const canUseReactFilterPopover = () => {
	return Boolean( window.elementorV2?.editorNavigatorIndications?.mountStructureFilterPopover );
};

const createFilterApi = () => ( {
	getIndicationVisibility,
	getStructureFilters,
	isCustomCssFilterAvailable: isStructureCustomCssAvailable,
	scheduleStructureIndicationsSync,
	setIndicationVisibility,
	setStructureFilters,
} );

export const mountReactStructureFilterPopover = ( { host } ) => {
	return window.elementorV2.editorNavigatorIndications.mountStructureFilterPopover( host, createFilterApi() );
};
