import React from 'react';
import { render } from '@testing-library/react';
import Layout from 'elementor/app/modules/onboarding/assets/js/components/layout/layout';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/header', () => () => null );
jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/connect', () => () => null );
jest.mock( 'elementor/app/assets/js/layout/content', () => ( { children } ) => <div>{ children }</div> );
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/progress-bar/progress-bar', () => () => <div data-testid="progress-bar" /> );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/utils', () => ( {
	addExperimentTrackingToUrl: ( url ) => url,
} ) );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		getStepNumber: jest.fn( () => 1 ),
		sendEventOrStore: jest.fn(),
		setupSingleUpgradeButton: jest.fn(),
		trackStepAction: jest.fn(),
	},
} ) );

describe( 'Layout progress bar', () => {
	const renderLayout = ( variant ) => {
		global.__ = ( text ) => text;
		global.elementorAppConfig = {
			onboarding: {
				flow: { variant },
				urls: { signUp: 'https://example.test/' },
				utms: { connectTopBar: '?utm=1' },
				onboardingVersion: 'v1',
				eventPlacement: 'onboarding',
			},
		};
		global.elementorCommon = {
			events: { dispatchEvent: jest.fn() },
			config: { library_connect: { is_connected: false } },
		};

		const value = {
			state: { isLibraryConnected: false, hasPro: false, currentStep: 'account' },
			updateState: jest.fn(),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<Layout pageId="account"><span>child</span></Layout>
			</OnboardingContext.Provider>,
		);
	};

	it( 'renders the real progress bar for the existing flow', () => {
		const { queryByTestId, container } = renderLayout( 'existing' );

		expect( queryByTestId( 'progress-bar' ) ).not.toBeNull();
		expect( container.querySelector( '.e-onboarding__progress-bar--placeholder' ) ).toBeNull();
	} );

	it.each( [ 'choice_after_theme', 'choice_after_connect' ] )( 'renders a hidden placeholder instead of the bar for %s', ( variant ) => {
		const { queryByTestId, container } = renderLayout( variant );
		const placeholder = container.querySelector( '.e-onboarding__progress-bar.e-onboarding__progress-bar--placeholder' );

		expect( queryByTestId( 'progress-bar' ) ).toBeNull();
		expect( placeholder ).not.toBeNull();
		expect( placeholder.getAttribute( 'aria-hidden' ) ).toBe( 'true' );
	} );
} );
