import { canAuthorCode } from './code-effects-clipboard';

export const getCodeEffectsRemovedMessage = ( count ) => {
	const message = canAuthorCode()
		/* Translators: %d: Number of interactions */
		? __( '%d interaction(s) with custom code were left out because the code isn’t recognized on this site.', 'elementor' )
		/* Translators: %d: Number of interactions */
		: __( '%d interaction(s) with custom code were left out because you don’t have permission to save custom code.', 'elementor' );

	return sprintf( message, count );
};

export const notifyCodeLeftOut = () => elementor.notifications.showToast( {
	message: canAuthorCode()
		? __( 'Custom code was left out because it isn’t recognized on this site.', 'elementor' )
		: __( 'Custom code was left out because you don’t have permission to save custom code.', 'elementor' ),
} );
