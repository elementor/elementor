import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ChooseFeatures from 'elementor/app/modules/onboarding/assets/js/pages/choose-features';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';

const mockNavigate = jest.fn();

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

jest.mock( 'elementor-app/hooks/use-ajax', () => () => ( {
	ajaxState: { status: 'initial' },
	setAjax: jest.fn(),
} ) );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => <div>{ props.children }</div> );

jest.mock( 'elementor-app/ui/grid/grid', () => ( { children, className } ) => <div className={ className }>{ children }</div> );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		onStepLoad: jest.fn(),
		setupAllUpgradeButtons: jest.fn(),
		trackStepAction: jest.fn(),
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

		const value = {
			state: {
				isHelloThemeActivated,
				helloInstalledInSession,
				currentStep: 'chooseFeatures',
				steps: { chooseFeatures: false },
			},
			updateState: jest.fn(),
			getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<ChooseFeatures />
			</OnboardingContext.Provider>,
		);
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

		expect( container.querySelector( '.e-onboarding__footer-start' ) ).not.toBeNull();

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( mockNavigate ).toHaveBeenCalledWith( expected );
	} );

	it( 'does not render Back or the footer start wrapper in the existing variant', () => {
		const { container } = renderPage( 'existing' );

		expect( screen.queryByText( 'Back' ) ).toBeNull();
		expect( container.querySelector( '.e-onboarding__footer-start' ) ).toBeNull();
	} );
} );
