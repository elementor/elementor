import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import GoodToGo from 'elementor/app/modules/onboarding/assets/js/pages/good-to-go';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';

const mockNavigate = jest.fn();

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => <div>{ props.children }</div> );

jest.mock( 'elementor-app/ui/grid/grid', () => ( { children, className } ) => <div className={ className }>{ children }</div> );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		trackBackClicked: jest.fn(),
		markChoosePathRevisit: jest.fn(),
		checkAndSendReturnToStep4: jest.fn(),
		onStepLoad: jest.fn(),
		handleSiteStarterChoice: jest.fn(),
	},
} ) );

describe( 'GoodToGo page Back button', () => {
	const renderPage = ( variant, showWebsiteTemplates = true ) => {
		global.elementorAppConfig = {
			onboarding: {
				flow: { variant, showWebsiteTemplates },
				urls: { kitLibrary: '/kit?a=1', createNewPage: '/new' },
			},
		};

		const value = {
			state: {
				isHelloThemeActivated: false,
				currentStep: 'goodToGo',
				steps: { goodToGo: false },
			},
			updateState: jest.fn(),
			getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<GoodToGo />
			</OnboardingContext.Provider>,
		);
	};

	beforeEach( () => {
		global.__ = ( text ) => text;
		global.elementorCommon = { config: { urls: { assets: '/assets/' } } };
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete global.__;
		delete global.elementorCommon;
		delete global.elementorAppConfig;
	} );

	it.each( [
		[ 'choice_after_theme', true ],
		[ 'choice_after_theme', false ],
		[ 'choice_after_connect', true ],
		[ 'choice_after_connect', false ],
	] )( 'Back goes to Choose Features (%s, templates: %s)', ( variant, showWebsiteTemplates ) => {
		const { container } = renderPage( variant, showWebsiteTemplates );

		expect( container.querySelector( '.e-onboarding__footer-start' ) ).not.toBeNull();

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/chooseFeatures' );
	} );

	it( 'does not render Back or the footer start wrapper in the existing variant', () => {
		const { container } = renderPage( 'existing' );

		expect( screen.queryByText( 'Back' ) ).toBeNull();
		expect( container.querySelector( '.e-onboarding__footer-start' ) ).toBeNull();
	} );
} );
