import { __ } from '@wordpress/i18n';

import { type StructureFiltersState } from './types';

export const STRUCTURE_FILTER_POPOVER_WIDTH_PX = 256;

export const getEmptyFilterMessage = ( filters: StructureFiltersState ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};
