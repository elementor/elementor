export const getCodeEffectsRemovedMessage = ( count ) => sprintf(
	/* Translators: %d: Number of interactions */
	__( '%d interaction(s) with custom code were left out because you don’t have permission to save custom code.', 'elementor' ),
	count,
);

export const notifyCodeEffectsRemoved = ( count ) => {
	if ( 0 < count ) {
		elementor.notifications.showToast( { message: getCodeEffectsRemovedMessage( count ) } );
	}
};

export const notifyCodeLeftOut = () => elementor.notifications.showToast( {
	message: __( 'Custom code was left out because you don’t have permission to save custom code.', 'elementor' ),
} );
