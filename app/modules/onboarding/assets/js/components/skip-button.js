import { useContext } from 'react';
import { OnboardingContext } from '../context/context';
import { useNavigate } from '@reach/router';

import Button from './button';
import { OnboardingEventTracking } from '../utils/onboarding-event-tracking';
import Ga4Tracker from '../utils/modules/ga4/ga4-tracker';

export default function SkipButton( props ) {
	const { button, className } = props,
		{ state, updateState } = useContext( OnboardingContext ),
		navigate = useNavigate(),
		skipStep = () => {
			const mutatedState = JSON.parse( JSON.stringify( state ) );

			mutatedState.steps[ state.currentStep ] = 'skipped';

			updateState( mutatedState );

			if ( state.nextStep ) {
				OnboardingEventTracking.trackBypassIfNeeded( state.currentStep, state.nextStep );
				navigate( 'onboarding/' + state.nextStep );
			}
		},
		action = button.action || skipStep,
		ga4EnglishText = button.englishText ?? 'Skip';

	// Make sure the 'action' prop doesn't get printed on the button markup which causes an error.
	delete button.action;
	delete button.englishText;

	// Handle both href and non-href skip buttons properly
	button.onClick = ( event ) => {
		const stepNumber = OnboardingEventTracking.getStepNumber( state.currentStep );

		if ( 2 === stepNumber ) {
			OnboardingEventTracking.sendThemeMarked();
		}

		OnboardingEventTracking.trackStepAction( stepNumber, 'skipped' );
		OnboardingEventTracking.sendStepEndState( stepNumber );
		OnboardingEventTracking.sendEventOrStore( 'SKIP', { currentStep: null === stepNumber ? state.currentStep : stepNumber } );

		Ga4Tracker.trackClick( state.currentStep, {
			type: 'ui',
			element_name: 'skip',
			outcome: Ga4Tracker.skipOutcome( state.currentStep, state ),
			english_text: ga4EnglishText,
			includeFlowVariant: true,
		} );

		if ( 4 === stepNumber ) {
			OnboardingEventTracking.sendEventOrStore( 'EXIT', {
				currentStep: stepNumber,
				exitType: 'skip_button',
			} );
		}

		elementorCommon.events.dispatchEvent( {
			event: 'skip',
			version: '',
			details: {
				placement: elementorAppConfig.onboarding.eventPlacement,
				step: state.currentStep,
			},
		} );

		if ( button.href ) {
			event.preventDefault();

			setTimeout( () => {
				window.location.href = button.href;
			}, 100 );
		} else {
			action();
		}
	};

	return <Button buttonSettings={ button } className={ className } type="skip" />;
}

SkipButton.propTypes = {
	button: PropTypes.object.isRequired,
	className: PropTypes.string,
};
