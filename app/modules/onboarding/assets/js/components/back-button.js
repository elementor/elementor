import { useContext } from 'react';
import PropTypes from 'prop-types';
import { OnboardingContext } from '../context/context';
import { useNavigate } from '@reach/router';

import Button from './button';
import { getPrevStep, STEP_CHOOSE_PATH } from '../utils/flow';
import { OnboardingEventTracking } from '../utils/onboarding-event-tracking';
import Ga4Tracker from '../utils/modules/ga4/ga4-tracker';

export default function BackButton( { pageId, disabled = false } ) {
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
	const onActivate = () => {
		// Disabled while a page-level action is in progress (e.g. Hello theme
		// install); leaving then would unmount the page before its success
		// callback runs, matching how Skip and Continue lock during that window.
		if ( disabled ) {
			return;
		}

		if ( STEP_CHOOSE_PATH === prevStep ) {
			OnboardingEventTracking.markChoosePathRevisit();
		}

		OnboardingEventTracking.trackBackClicked( currentStep, prevStep );

		Ga4Tracker.trackClick( currentStep, {
			type: 'ui',
			element_name: 'back',
			outcome: Ga4Tracker.backOutcome( currentStep, state ),
			english_text: __( 'Back', 'elementor' ),
			includeFlowVariant: true,
		} );

		navigate( 'onboarding/' + prevStep );
	};

	const className = disabled
		? 'e-onboarding__button-back e-onboarding__button-skip--disabled'
		: 'e-onboarding__button-back';

	const button = {
		text: __( 'Back', 'elementor' ),
		className,
		role: 'button',
		tabIndex: disabled ? -1 : 0,
		'aria-disabled': disabled,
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
	disabled: PropTypes.bool,
};
