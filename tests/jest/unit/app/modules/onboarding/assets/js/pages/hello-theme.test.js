import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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

let mockUseRealThemeContent = false;

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/theme-selection-content-a', () => {
	const Actual = jest.requireActual( 'elementor/app/modules/onboarding/assets/js/components/theme-selection-content-a' ).default;

	return {
		__esModule: true,
		default: ( props ) => ( mockUseRealThemeContent ? <Actual { ...props } /> : null ),
	};
} );

jest.mock( 'elementor-app/ui/grid/grid', () => ( { children, className } ) => <div className={ className }>{ children }</div> );
/* eslint-enable react/prop-types */

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/layout', () => ( props ) => {
	mockLayoutProps = props;

	return <div>{ props.children }</div>;
} );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		trackBackClicked: jest.fn(),
		markChoosePathRevisit: jest.fn(),
		onStepLoad: jest.fn(),
		setupAllUpgradeButtons: jest.fn(),
		sendThemeInstalled: jest.fn(),
		sendStepEndState: jest.fn(),
		reportThemeInstallError: jest.fn(),
		trackBypassIfNeeded: jest.fn(),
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

	const renderPage = ( variant, isHelloThemeActivated, helloInstalledInSession = false, isMcpAvailable = true ) => {
		global.elementorAppConfig = { onboarding: { flow: { variant, isMcpAvailable }, eventPlacement: 'onboarding' } };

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
		mockUseRealThemeContent = false;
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

	it.each( [
		[ 'choice_after_theme', 'chooseFeatures' ],
		[ 'choice_after_connect', 'chooseFeatures' ],
	] )( 'checks the bypass once before the auto-skip in %s', ( variant, destination ) => {
		const { rerenderWithNewState } = renderPage( variant, true, false, false );

		rerenderWithNewState();

		expect( OnboardingEventTracking.trackBypassIfNeeded ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.trackBypassIfNeeded ).toHaveBeenCalledWith( 'hello', destination );
	} );

	it( 'keeps the push-based auto-skip in the existing variant', () => {
		renderPage( 'existing', true );

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/chooseFeatures' );
		expect( mockNavigate.mock.calls[ 0 ] ).toHaveLength( 1 );
		expect( OnboardingEventTracking.onStepLoad ).not.toHaveBeenCalledWith( 2 );
	} );

	it( 'sends the step view once per visit, even when state changes while Hello is mounted', () => {
		const { rerenderWithNewState } = renderPage( 'existing', false );

		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledWith( 2 );

		// The effect re-runs on the next state change; the ref keeps the step view from being sent again.
		rerenderWithNewState();

		expect( OnboardingEventTracking.onStepLoad ).toHaveBeenCalledTimes( 1 );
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

	it( 'checks the bypass before Continue navigates', () => {
		mockUseRealThemeContent = true;
		global.elementorCommon = { config: { urls: { assets: '/assets/' } }, events: { dispatchEvent: jest.fn() } };

		renderPage( 'choice_after_theme', true, true );
		global.elementorAppConfig.onboarding.urls = {};
		OnboardingEventTracking.trackBypassIfNeeded.mockClear();
		mockNavigate.mockClear();

		fireEvent.click( screen.getByText( 'Next' ) );

		expect( OnboardingEventTracking.trackBypassIfNeeded ).toHaveBeenCalledWith( 'hello', 'choosePath' );
		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/choosePath' );
	} );

	describe( 'Back button', () => {
		const renderWithRealContent = ( variant ) => {
			mockUseRealThemeContent = true;
			global.elementorCommon = { config: { urls: { assets: '/assets/' } }, events: { dispatchEvent: jest.fn() } };

			const view = renderPage( variant, false );

			global.elementorAppConfig.onboarding.urls = {};

			return view;
		};

		it.each( [
			[ 'choice_after_theme', 'onboarding/account' ],
			[ 'choice_after_connect', 'onboarding/choosePath' ],
		] )( 'renders Back and goes to the previous step in %s', ( variant, expected ) => {
			const { container } = renderWithRealContent( variant );

			expect( container.querySelector( '.e-onboarding__footer-back' ) ).not.toBeNull();

			fireEvent.click( screen.getByText( 'Back' ) );

			expect( mockNavigate ).toHaveBeenCalledWith( expected );
		} );

		it( 'does not render Back or the footer back row in the existing variant', () => {
			const { container } = renderWithRealContent( 'existing' );

			expect( screen.queryByText( 'Back' ) ).toBeNull();
			expect( container.querySelector( '.e-onboarding__footer-back' ) ).toBeNull();
		} );
	} );
} );
