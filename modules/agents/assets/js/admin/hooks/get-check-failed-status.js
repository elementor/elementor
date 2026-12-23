import { __ } from '@wordpress/i18n';

import { POPPY_REASON_CHECK_FAILED, POPPY_STATE_UNKNOWN } from '../constants';

export const getCheckFailedStatus = () => ( {
	state: POPPY_STATE_UNKNOWN,
	reason: POPPY_REASON_CHECK_FAILED,
	message: __( 'Elementor couldn’t check the file right now. Try again in a moment.', 'elementor' ),
} );
