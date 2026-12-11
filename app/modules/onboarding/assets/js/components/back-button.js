import { useContext } from 'react';
import { OnboardingContext } from '../context/context';
import { useNavigate } from '@reach/router';

import Button from './button';
import { getPrevStep } from '../utils/flow';

export default function BackButton() {
	const { state } = useContext( OnboardingContext );
	const navigate = useNavigate();
	const prevStep = getPrevStep( state.currentStep, state );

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
