import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ChooseFeatures from 'elementor/app/modules/onboarding/assets/js/pages/choose-features';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';
import { OnboardingEventTracking } from 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking';

const mockNavigate = jest.fn();
const mockSetAjax = jest.fn();

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

jest.mock( 'elementor-app/hooks/use-ajax', () => () => ( {
	ajaxState: { status: 'initial' },
	setAjax: mockSetAjax,
} ) );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => <div>{ props.children }</div> );

jest.mock( 'elementor-app/ui/grid/grid', () => ( { children, className } ) => <div className={ className }>{ children }</div> );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		trackBackClicked: jest.fn(),
		markChoosePathRevisit: jest.fn(),
		onStepLoad: jest.fn(),
		setupAllUpgradeButtons: jest.fn(),
		trackStepAction: jest.fn(),
		trackProFeaturesSelected: jest.fn(),
		sendStepEndState: jest.fn(),
		sendEventOrStore: jest.fn(),
		getStepNumber: jest.fn( () => null ),
		getExperimentConfigs: jest.fn( () => ( {} ) ),
	},
} ) );

describe( 'ChooseFeatures page Back button', () => {
	const renderPage = ( variant, { isHelloThemeActivated = false, helloInstalledInSession = false } = {} ) => {
		global.elementorAppConfig = {
			onboarding: {
				flow: { variant, isMcpAvailable: true },
				eventPlacement: 'onboarding',
				pageHeading: 'Heading',
				pageSubheading: 'Subheading',
				urls: { upgrade: 'https://upgrade.test/' },
			},
		};

		const makeValue = () => ( {
			state: {
				isHelloThemeActivated,
				helloInstalledInSession,
				currentStep: 'chooseFeatures',
				steps: { chooseFeatures: false },
			},
			updateState: jest.fn(),
			getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
		} );

		const ui = ( value ) => (
			<OnboardingContext.Provider value={ value }>
				<ChooseFeatures />
			</OnboardingContext.Provider>
		);

		const view = render( ui( makeValue() ) );

		return { ...view, rerenderWithNewState: () => view.rerender( ui( makeValue() ) ) };
	};

	beforeEach( () => {
		global.__ = ( text ) => text;
		global.elementorCommon = {
			config: { urls: { assets: '/assets/' } },
			events: { dispatchEvent: jest.fn() },
		};
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete global.__;
		delete global.elementorCommon;
		delete global.elementorAppConfig;
	} );

	it.each( [
		[ 'choice_after_theme', { isHelloThemeActivated: false }, 'onboarding/choosePath' ],
		[ 'choice_after_connect', { isHelloThemeActivated: false }, 'onboarding/hello' ],
	] )( 'Back goes to the previous step (%s)', ( variant, options, expected ) => {
		const { container } = renderPage( variant, options );

		expect( container.querySelector( '.e-onboarding__footer-back' ) ).not.toBeNull();

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( mockNavigate ).toHaveBeenCalledWith( expected );
	} );

	it( 'does not render Back or the footer back row in the existing variant', () => {
		const { container } = renderPage( 'existing' );

		expect( screen.queryByText( 'Back' ) ).toBeNull();
		expect( container.querySelector( '.e-onboarding__footer-back' ) ).toBeNull();
	} );

	it( 'sends the step view once on mount, even when context state changes', () => {
		const { rerenderWithNewState } = renderPage( 'choice_after_connect' );

		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledWith( 3 );

		// The step view fires from a mount-only effect, so a later state change must not send it again.
		rerenderWithNewState();

		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not save on Skip when nothing is selected, so Back then Skip keeps an earlier selection', () => {
		// SelectedFeatures starts empty on (re)mount; an empty but shaped payload
		// still clears the saved option server-side, so Skip must not post it.
		renderPage( 'choice_after_theme' );

		fireEvent.click( screen.getByText( 'Skip' ) );

		expect( mockSetAjax ).not.toHaveBeenCalled();
	} );
} );
