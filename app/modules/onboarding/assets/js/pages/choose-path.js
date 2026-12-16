import { useContext, useEffect, useRef } from 'react';
import { useNavigate } from '@reach/router';
import Grid from 'elementor-app/ui/grid/grid';
import Layout from '../components/layout/layout';
import Card from '../components/card';
import FooterButtons from '../components/layout/footer-buttons';
import useButtonAction from '../utils/use-button-action';
import { OnboardingContext } from '../context/context';
import { getNextStep, hasChoosePathOptions, isChoosePathFlow, STEP_CHOOSE_PATH } from '../utils/flow';
import { OnboardingEventTracking } from '../utils/onboarding-event-tracking';
import { getFlowVariant, isMcpAvailable, shouldShowAgentReady } from '../utils/flow-config';
import Ga4Tracker from '../utils/modules/ga4/ga4-tracker';

const IMAGES_PATH = 'images/app/onboarding/';
const HANDOFF_NAVIGATION_DELAY = 100;

export function getMcpUrl() {
	return elementorAppConfig.admin_url + 'admin.php?page=elementor-mcp&source=onboarding&utm_source=onboarding-wizard&utm_medium=wp-dash&utm_campaign=choose-path&utm_content=connect-ai-tool';
}

export function getAgentReadinessUrl() {
	return elementorAppConfig.admin_url + 'admin.php?page=elementor-agents-ready&source=onboarding&flow_variant=' + getFlowVariant() + '&utm_source=onboarding-wizard&utm_medium=wp-dash&utm_campaign=choose-path&utm_content=check-agent-readiness';
}

export default function ChoosePath() {
	const pageId = STEP_CHOOSE_PATH,
		{ state: flowState } = useContext( OnboardingContext ),
		navigate = useNavigate(),
		isEnabled = isChoosePathFlow(),
		hasOptions = hasChoosePathOptions(),
		nextStep = getNextStep( pageId, flowState ),
		{ state, handleAction } = useButtonAction( pageId, nextStep ),
		imagesUrl = elementorCommon.config.urls.assets + IMAGES_PATH,
		viewTrackedRef = useRef( false ),
		handoffStartedRef = useRef( false );

	useEffect( () => {
		if ( ! isEnabled || ! hasOptions || viewTrackedRef.current ) {
			return;
		}

		viewTrackedRef.current = true;
		OnboardingEventTracking.trackChoosePathViewed( flowState );
		Ga4Tracker.trackChoosePathView();
	}, [ isEnabled, hasOptions, flowState ] );

	useEffect( () => {
		if ( ! isEnabled ) {
			navigate( 'onboarding/account', { replace: true } );
		} else if ( ! hasOptions ) {
			OnboardingEventTracking.trackChoosePathBypassed( nextStep );
			navigate( 'onboarding/' + nextStep, { replace: true } );
		}
	}, [ isEnabled, hasOptions, nextStep, navigate ] );

	if ( ! isEnabled || ! hasOptions ) {
		return null;
	}

	const handoffClick = ( path, url ) => ( event ) => {
		if ( event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || 0 !== event.button ) {
			return;
		}

		event.preventDefault();

		if ( handoffStartedRef.current ) {
			return;
		}

		handoffStartedRef.current = true;

		OnboardingEventTracking.trackChoosePathHandoff( path, { transport: 'sendBeacon', send_immediately: true } );

		const ga4Card = 'connect_ai_tool' === path
			? { element_name: 'connect an ai tool', outcome: 'go to mcp page', english_text: __( 'Connect an AI tool', 'elementor' ) }
			: { element_name: 'check agent readiness', outcome: 'go to agent readiness', english_text: __( 'Check Agent Readiness', 'elementor' ) };

		Ga4Tracker.trackClick( pageId, { type: 'cta', ...ga4Card, includeFlowVariant: true } );

		setTimeout( () => {
			window.top.location = url;
		}, HANDOFF_NAVIGATION_DELAY );
	};

	let skipButton;

	if ( 'completed' !== state.steps[ pageId ] ) {
		skipButton = {
			text: __( 'Skip', 'elementor' ),
			action: () => {
				OnboardingEventTracking.clearSelectedPath();
				handleAction( 'skipped' );
			},
		};
	}

	return (
		<Layout pageId={ pageId } nextStep={ nextStep }>
			<h1 className="e-onboarding__page-content-section-title">
				{ __( 'How would you like to continue?', 'elementor' ) }
			</h1>
			<div className="e-onboarding__page-content-section-text">
				{ __( 'Choose what you want to do next with Elementor.', 'elementor' ) }
			</div>
			<Grid container className="e-onboarding__choose-path-cards">
				{ isMcpAvailable() && (
					<Card
						image={ imagesUrl + 'Choose_Path_AI_Tool.svg' }
						imageAlt=""
						title={ __( 'Connect an AI tool', 'elementor' ) }
						text={ __( 'Build and edit your site with AI tools like Codex and Claude.', 'elementor' ) }
						link={ getMcpUrl() }
						clickAction={ handoffClick( 'connect_ai_tool', getMcpUrl() ) }
						target="_top"
					/>
				) }
				{ shouldShowAgentReady() && (
					<Card
						image={ imagesUrl + 'Choose_Path_Agent_Readiness.svg' }
						imageAlt=""
						title={ __( 'Check Agent Readiness', 'elementor' ) }
						text={ __( 'See how easily AI agents can find, read, and act on your site.', 'elementor' ) }
						link={ getAgentReadinessUrl() }
						clickAction={ handoffClick( 'agent_ready', getAgentReadinessUrl() ) }
						target="_top"
					/>
				) }
				<Card
					image={ imagesUrl + 'Choose_Path_Continue_Setup.svg' }
					imageAlt=""
					title={ __( 'Continue setup', 'elementor' ) }
					text={ __( 'Finish setup and start building in the Editor.', 'elementor' ) }
					link="#"
					clickAction={ ( event ) => {
						event.preventDefault();

						OnboardingEventTracking.trackPathSelected( 'continue_setup', nextStep );

						Ga4Tracker.trackClick( pageId, {
							type: 'cta',
							element_name: 'continue setup',
							outcome: Ga4Tracker.continueSetupOutcome( flowState ),
							english_text: __( 'Continue setup', 'elementor' ),
							includeFlowVariant: true,
						} );

						handleAction( 'completed' );
					} }
				/>
			</Grid>
			<FooterButtons skipButton={ skipButton } backButton={ true } pageId={ pageId } className="e-onboarding__choose-path-footer" />
		</Layout>
	);
}
