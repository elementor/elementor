import React from 'react';
import { render } from '@testing-library/react';
import HelloTheme from 'elementor/app/modules/onboarding/assets/js/pages/hello-theme';
import { OnboardingContext, ContextProvider } from 'elementor/app/modules/onboarding/assets/js/context/context';
import { OnboardingEventTracking } from 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking';

const mockNavigate = jest.fn();
let mockLayoutProps = null;

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

let mockAjaxState = { status: 'initial' };

jest.mock( 'elementor-app/hooks/use-ajax', () => () => ( {
	ajaxState: mockAjaxState,
	setAjax: jest.fn(),
} ) );

jest.mock( 'elementor/app/modules/onboarding/assets/js/components/theme-selection-content-a', () => () => null );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => {
	mockLayoutProps = props;

	return <div>{ props.children }</div>;
} );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		onStepLoad: jest.fn(),
		setupAllUpgradeButtons: jest.fn(),
		sendThemeInstalled: jest.fn(),
		sendStepEndState: jest.fn(),
		reportThemeInstallError: jest.fn(),
	},
} ) );

describe( 'HelloTheme page routing', () => {
	const createContextValue = ( isHelloThemeActivated, helloInstalledInSession = false ) => ( {
		state: {
			isHelloThemeActivated,
			helloInstalledInSession,
			isHelloThemeInstalled: isHelloThemeActivated,
			currentStep: 'hello',
			steps: { hello: false },
		},
		updateState: jest.fn(),
		getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
	} );

	const renderPage = ( variant, isHelloThemeActivated, helloInstalledInSession = false ) => {
		global.elementorAppConfig = { onboarding: { flow: { variant, isMcpAvailable: true }, eventPlacement: 'onboarding' } };

		const ui = ( value ) => (
			<OnboardingContext.Provider value={ value }>
				<HelloTheme />
			</OnboardingContext.Provider>
		);

		const view = render( ui( createContextValue( isHelloThemeActivated, helloInstalledInSession ) ) );

		return { ...view, rerenderWithNewState: () => view.rerender( ui( createContextValue( isHelloThemeActivated, helloInstalledInSession ) ) ) };
	};

	beforeEach( () => {
		global.__ = ( text ) => text;
		global.elementorCommon = { events: { dispatchEvent: jest.fn() } };
		mockLayoutProps = null;
		mockAjaxState = { status: 'initial' };
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete global.__;
		delete global.elementorCommon;
		delete global.elementorAppConfig;
	} );

	it( 'auto-skips once with replace in choice_after_theme', () => {
		const { rerenderWithNewState } = renderPage( 'choice_after_theme', true );

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/choosePath', { replace: true } );

		rerenderWithNewState();

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.onStepLoad ).not.toHaveBeenCalledWith( 2 );
	} );

	it( 'does not auto-skip when Hello was installed this session', () => {
		renderPage( 'choice_after_theme', true, true );

		expect( mockNavigate ).not.toHaveBeenCalled();
		expect( mockLayoutProps.nextStep ).toBe( 'choosePath' );
	} );

	it( 'auto-skips to chooseFeatures with replace in choice_after_connect', () => {
		renderPage( 'choice_after_connect', true );

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/chooseFeatures', { replace: true } );
	} );

	it( 'keeps the push-based auto-skip in the existing variant', () => {
		renderPage( 'existing', true );

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/chooseFeatures' );
		expect( mockNavigate.mock.calls[ 0 ] ).toHaveLength( 1 );
		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledWith( 2 );
	} );

	it( 'does not navigate and points next to choosePath in choice_after_theme when Hello is not active', () => {
		renderPage( 'choice_after_theme', false );

		expect( mockNavigate ).not.toHaveBeenCalled();
		expect( mockLayoutProps.nextStep ).toBe( 'choosePath' );
	} );

	it( 'points next to chooseFeatures in choice_after_connect when Hello is not active', () => {
		renderPage( 'choice_after_connect', false );

		expect( mockNavigate ).not.toHaveBeenCalled();
		expect( mockLayoutProps.nextStep ).toBe( 'chooseFeatures' );
	} );

	it.each( [
		[ 'choice_after_theme', 'onboarding/choosePath' ],
		[ 'choice_after_connect', 'onboarding/chooseFeatures' ],
	] )( 'navigates once with a push after Hello install succeeds in %s', ( variant, expected ) => {
		global.elementorAppConfig = {
			hasPro: false,
			onboarding: {
				flow: { variant, isMcpAvailable: true },
				eventPlacement: 'onboarding',
				helloInstalled: true,
				helloActivated: false,
				isLibraryConnected: true,
				siteName: 'Site',
				siteLogo: null,
			},
		};

		mockAjaxState = { status: 'success', response: { helloThemeActivated: true } };

		render(
			<ContextProvider>
				<HelloTheme />
			</ContextProvider>,
		);

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( expected );
		expect( mockNavigate.mock.calls[ 0 ] ).toHaveLength( 1 );
	} );
} );
