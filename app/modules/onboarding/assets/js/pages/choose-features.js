import { useContext, useEffect, useState, useMemo } from 'react';
import useAjax from 'elementor-app/hooks/use-ajax';
import Message from '../components/message';
import { getOptions, setSelectedFeatureList, addExperimentTrackingToUrl } from '../utils/utils';
import Layout from '../components/layout/layout';
import PageContentLayout from '../components/layout/page-content-layout';
import useButtonAction from '../utils/use-button-action';
import { OnboardingContext } from '../context/context';
import { getNextStep, isChoosePathFlow } from '../utils/flow';
import { OnboardingEventTracking } from '../utils/onboarding-event-tracking';
import Ga4Tracker from '../utils/modules/ga4/ga4-tracker';

export default function ChooseFeatures() {
	const isEditorOneActive = elementorAppConfig?.onboarding?.isEditorOneActive ?? false;
	const options = useMemo( () => getOptions( isEditorOneActive ), [ isEditorOneActive ] );
	const { setAjax } = useAjax(),
		tiers = {
			one: __( 'One', 'elementor' ),
			advanced: __( 'Advanced', 'elementor' ),
			essential: __( 'Essential', 'elementor' ),
		},
		[ selectedFeatures, setSelectedFeatures ] = useState( { one: [], essential: [], advanced: [] } ),
		[ tierName, setTierName ] = useState( tiers.essential ),
		[ tierKey, setTierKey ] = useState( 'essential' ),
		pageId = 'chooseFeatures',
		{ state: flowState } = useContext( OnboardingContext ),
		nextStep = getNextStep( pageId, flowState ),
		{ state, handleAction } = useButtonAction( pageId, nextStep ),
		upgradeUrl = elementorAppConfig.onboarding.urls.upgrade,
		pageHeading = elementorAppConfig.onboarding.pageHeading,
		pageSubheading = elementorAppConfig.onboarding.pageSubheading,
		actionButton = {
			text: __( 'Upgrade Now', 'elementor' ),
			href: addExperimentTrackingToUrl( upgradeUrl, 'upgrade-step3' ),
			target: '_blank',
			onClick: () => {
				OnboardingEventTracking.trackStepAction( 3, 'upgrade_now', {
					pro_features_checked: OnboardingEventTracking.extractSelectedFeatureKeys( selectedFeatures ),
				} );

				elementorCommon.events.dispatchEvent( {
					event: 'next',
					version: '',
					details: {
						placement: elementorAppConfig.onboarding.eventPlacement,
						step: state.currentStep,
					},
				} );

				OnboardingEventTracking.sendUpgradeNowStep3( selectedFeatures, state.currentStep );
				OnboardingEventTracking.sendStepEndState( 3 );

				const selectedTexts = [
					...selectedFeatures.one,
					...selectedFeatures.essential,
					...selectedFeatures.advanced,
				];
				Ga4Tracker.trackClick( pageId, {
					type: 'cta',
					element_name: 'upgrade now',
					outcome: 'go to pricing page',
					english_text: 'Upgrade Now',
					level_1: tierKey,
					additional_description: options
						.filter( ( option ) => selectedTexts.includes( option.text ) )
						.map( ( option ) => option.englishText.toLowerCase() )
						.join( ', ' ),
				} );

				setAjax( {
					data: {
						action: 'elementor_save_onboarding_features',
						data: JSON.stringify( {
							features: selectedFeatures,
						} ),
					},
				} );

				handleAction( 'completed' );
			},
		};

	let skipButton;

	if ( 'completed' !== state.steps[ pageId ] ) {
		skipButton = {
			text: __( 'Skip', 'elementor' ),
			action: () => {
				OnboardingEventTracking.trackStepAction( 3, 'skipped' );
				OnboardingEventTracking.trackProFeaturesSelected( selectedFeatures, false );
				OnboardingEventTracking.sendStepEndState( 3 );

				// Only save when something is selected. selectedFeatures resets to
				// empty on remount (e.g. after navigating Back here), and an empty
				// but shaped payload still clears the saved option server-side, so
				// skipping with nothing selected must not overwrite an earlier save.
				if ( isFeatureSelected( selectedFeatures ) ) {
					setAjax( {
						data: {
							action: 'elementor_save_onboarding_features',
							data: JSON.stringify( {
								features: selectedFeatures,
							} ),
						},
					} );
				}

				handleAction( 'skipped' );
			},
		};
	}

	if ( ! isFeatureSelected( selectedFeatures ) ) {
		actionButton.className = 'e-onboarding__button--disabled';
	}

	useEffect( () => {
		if ( isEditorOneActive && selectedFeatures.one && selectedFeatures.one.length > 0 ) {
			setTierName( tiers.one );
			setTierKey( 'one' );
		} else if ( selectedFeatures.advanced && selectedFeatures.advanced.length > 0 ) {
			setTierName( tiers.advanced );
			setTierKey( 'advanced' );
		} else {
			setTierName( tiers.essential );
			setTierKey( 'essential' );
		}
	}, [ selectedFeatures, isEditorOneActive, tiers.one, tiers.advanced, tiers.essential ] );

	useEffect( () => {
		OnboardingEventTracking.setupAllUpgradeButtons( state.currentStep );
	}, [ state.currentStep ] );

	// The step is only viewed once per visit, so send the step-view once per mount (like the other steps) rather than
	// on every state.currentStep change. A revisit remounts the page and sends it again.
	useEffect( () => {
		OnboardingEventTracking.onStepLoad( 3 );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [] );

	function isFeatureSelected( features ) {
		return !! features.one.length || !! features.advanced.length || !! features.essential.length;
	}

	return (
		<Layout pageId={ pageId } nextStep={ nextStep }>
			<PageContentLayout
				image={ elementorCommon.config.urls.assets + 'images/app/onboarding/Illustration_Setup.svg' }
				title={ pageHeading }
				actionButton={ actionButton }
				skipButton={ skipButton }
				backButton={ isChoosePathFlow() }
				pageId={ pageId }
			>
				<p>
					{ pageSubheading }
				</p>

				<form className="e-onboarding__choose-features-section">
					{
						options.map( ( option, index ) => {
							const itemId = `${ option.plan }-${ index }`;

							return (
								<label
									key={ itemId }
									className="e-onboarding__choose-features-section__label"
									htmlFor={ itemId }
								>
									<input
										className="e-onboarding__choose-features-section__checkbox"
										type="checkbox"
										onChange={ ( event ) => {
											const checked = event.currentTarget.checked;

											setSelectedFeatureList( { checked, id: event.target.value, text: option.text, selectedFeatures, setSelectedFeatures } );

											Ga4Tracker.trackClick( pageId, {
												type: 'ui',
												element_name: 'feature checkbox',
												outcome: checked ? 'select feature' : 'unselect feature',
												english_text: option.englishText,
												level_1: option.englishText.toLowerCase(),
											} );
										} }
										id={ itemId }
										value={ itemId }
									/>
									{ option.text }
								</label>
							);
						} )
					}
				</form >
				<p className="e-onboarding__choose-features-section__message">
					{ isFeatureSelected( selectedFeatures ) &&
						<Message tier={ tierName } />
					}
				</p>

			</PageContentLayout>
		</Layout>
	);
}
