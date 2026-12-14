import { useContext } from 'react';
import PropTypes from 'prop-types';
import { OnboardingContext } from '../context/context';
import { useNavigate } from '@reach/router';

import Button from './button';
import { getPrevStep } from '../utils/flow';

export default function BackButton( { pageId } ) {
	const { state } = useContext( OnboardingContext );
	const navigate = useNavigate();
	// Prefer the mounted page's own id: Layout updates state.currentStep in an
	// effect after this renders, so on the first paint after navigation it still
	// holds the previous step. Fall back to it only when no pageId is supplied.
	const currentStep = pageId || state.currentStep;
	const prevStep = getPrevStep( currentStep, state );

	if ( ! prevStep ) {
		return null;
	}

	// Push (not replace) so the browser Back button returns to the screen the user came from.
	const onActivate = () => navigate( 'onboarding/' + prevStep );

	const button = {
		text: __( 'Back', 'elementor' ),
		className: 'e-onboarding__button-back',
		role: 'button',
		tabIndex: 0,
		onClick: onActivate,
		onKeyDown: ( event ) => {
			if ( 'Enter' === event.key || ' ' === event.key ) {
				event.preventDefault();
				onActivate();
			}
		},
	};

	return <Button buttonSettings={ button } type="skip" />;
}

BackButton.propTypes = {
	pageId: PropTypes.string,
};
