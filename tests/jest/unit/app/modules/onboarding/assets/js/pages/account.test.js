import React from 'react';
import { render } from '@testing-library/react';
import Account from 'elementor/app/modules/onboarding/assets/js/pages/account';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';

const mockNavigate = jest.fn();
let mockLayoutProps = null;
let mockContentProps = null;

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => {
	mockLayoutProps = props;

	return <div>{ props.children }</div>;
} );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/components/account-content-a', () => ( props ) => {
	mockContentProps = props;

	return null;
} );

jest.mock( 'elementor/app/modules/onboarding/assets/js/components/account-content-b', () => () => null );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/connect', () => () => null );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/utils', () => ( { safeDispatchEvent: jest.fn() } ) );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	ONBOARDING_STORAGE_KEYS: { EXPERIMENT101_VARIANT: 'experiment101Variant' },
	OnboardingEventTracking: {
		onStepLoad: jest.fn(),
		setupAllUpgradeButtons: jest.fn(),
		trackStepAction: jest.fn(),
		sendEventOrStore: jest.fn(),
		sendStepEndState: jest.fn(),
		sendConnectionFailureEvents: jest.fn(),
	},
} ) );

describe( 'Account page routing', () => {
	const renderPage = ( variant, isHelloThemeActivated ) => {
		global.elementorAppConfig = {
			onboarding: {
				flow: { variant, isMcpAvailable: true },
				experiment: true,
				eventPlacement: 'onboarding',
				urls: { signUp: '/sign-up', connect: '/connect' },
				utms: { connectCta: '', connectCtaLink: '' },
			},
		};

		const value = {
			state: {
				isHelloThemeActivated,
				isLibraryConnected: false,
				currentStep: 'account',
				steps: { account: false },
			},
			updateState: jest.fn(),
			getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<Account />
			</OnboardingContext.Provider>,
		);
	};

	beforeEach( () => {
		global.__ = ( text ) => text;
		global.elementorCommon = { events: { dispatchEvent: jest.fn() }, config: { urls: { assets: '/assets/' } } };
		mockLayoutProps = null;
		mockContentProps = null;
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete global.__;
		delete global.elementorCommon;
		delete global.elementorAppConfig;
	} );

	it( 'goes to hello in existing when Hello is not active', () => {
		renderPage( 'existing', false );

		expect( mockLayoutProps.nextStep ).toBe( 'hello' );
	} );

	it( 'goes to chooseFeatures in existing when Hello is active', () => {
		renderPage( 'existing', true );

		expect( mockLayoutProps.nextStep ).toBe( 'chooseFeatures' );
	} );

	it( 'goes to choosePath in choice_after_theme when Hello is active', () => {
		renderPage( 'choice_after_theme', true );

		expect( mockLayoutProps.nextStep ).toBe( 'choosePath' );
	} );

	it( 'goes to choosePath in choice_after_connect when Hello is not active', () => {
		renderPage( 'choice_after_connect', false );

		expect( mockLayoutProps.nextStep ).toBe( 'choosePath' );
	} );

	it( 'navigates to choosePath on Skip in choice_after_connect', () => {
		renderPage( 'choice_after_connect', false );

		mockContentProps.skipButton.action();

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/choosePath' );
	} );
} );
