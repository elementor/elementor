export const getEmptyFilterMessage = ( filters ) => {
	if ( filters.interactions && filters.css ) {
		return __( 'No elements on this page have Interactions or Custom CSS.', 'elementor' );
	}

	if ( filters.interactions ) {
		return __( 'No elements on this page have Interactions.', 'elementor' );
	}

	return __( 'No elements on this page have Custom CSS.', 'elementor' );
};

export const resolveEmptyFilterMessage = ( filters ) => {
	const fromPackage = window.elementorV2?.editorNavigatorIndications?.getEmptyFilterMessage;

	if ( fromPackage ) {
		return fromPackage( filters );
	}

	return getEmptyFilterMessage( filters );
};
