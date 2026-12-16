import PropTypes from 'prop-types';
import Grid from 'elementor-app/ui/grid/grid';
import Card from './card';
import FooterButtons from './layout/footer-buttons';
import { OnboardingEventTracking } from '../utils/onboarding-event-tracking';
import { shouldShowWebsiteTemplates } from '../utils/flow-config';
import Ga4Tracker from '../utils/modules/ga4/ga4-tracker';

export default function GoodToGoContentA( { skipButton, backButton, pageId } ) {
	const kitLibraryLink = elementorAppConfig.onboarding.urls.kitLibrary + '&referrer=onboarding';
	const showWebsiteTemplates = shouldShowWebsiteTemplates();

	return (
		<>
			<h1 className="e-onboarding__page-content-section-title">
				{ elementorAppConfig.onboarding.experiment
					? __( 'Welcome aboard! What\'s next?', 'elementor' )
					: __( 'That\'s a wrap! What\'s next?', 'elementor' ) }
			</h1>
			<div className="e-onboarding__page-content-section-text">
				{ showWebsiteTemplates
					? __( 'There are two ways to get started with Elementor:', 'elementor' )
					: __( 'Start with a blank canvas in the Elementor Editor.', 'elementor' ) }
			</div>
			<Grid container alignItems="center" justify="space-between" className="e-onboarding__cards-grid e-onboarding__page-content">
				<Card
					name="blank"
					image={ elementorCommon.config.urls.assets + 'images/app/onboarding/Blank_Canvas.svg' }
					imageAlt={ __( 'Click here to create a new page and open it in Elementor Editor', 'elementor' ) }
					text={ __( 'Edit a blank canvas with the Elementor Editor', 'elementor' ) }
					link={ elementorAppConfig.onboarding.urls.createNewPage }
					clickAction={ () => {
						OnboardingEventTracking.handleSiteStarterChoice( 'blank_canvas' );

						Ga4Tracker.trackClick( pageId, {
							type: 'cta',
							element_name: 'edit blank canvas',
							outcome: 'open elementor editor',
							english_text: __( 'Edit a blank canvas with the Elementor Editor', 'elementor' ),
						} );
					} }
				/>
				{ showWebsiteTemplates && (
					<Card
						name="template"
						image={ elementorCommon.config.urls.assets + 'images/app/onboarding/Library.svg' }
						imageAlt={ __( 'Click here to go to Elementor\'s Website Templates', 'elementor' ) }
						text={ __( 'Choose a professionally-designed template or import your own', 'elementor' ) }
						link={ kitLibraryLink }
						clickAction={ () => {
							OnboardingEventTracking.handleSiteStarterChoice( 'kit_library' );

							Ga4Tracker.trackClick( pageId, {
								type: 'cta',
								element_name: 'choose template',
								outcome: 'go to template library',
								english_text: __( 'Choose a professionally-designed template or import your own', 'elementor' ),
							} );

							location.href = kitLibraryLink;
							location.reload();
						} }
					/>
				) }
			</Grid>
			<FooterButtons skipButton={ { ...skipButton, target: '_self' } } backButton={ backButton } pageId={ pageId } className="e-onboarding__good-to-go-footer" />
		</>
	);
}

GoodToGoContentA.propTypes = {
	skipButton: PropTypes.object.isRequired,
	backButton: PropTypes.bool,
	pageId: PropTypes.string,
};
