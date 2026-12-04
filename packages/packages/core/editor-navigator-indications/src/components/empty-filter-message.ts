import { __ } from '@wordpress/i18n';

import { type StructureFilters } from '../store/structure-filters';

export const getEmptyFilterMessage = ( filters: StructureFilters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};
