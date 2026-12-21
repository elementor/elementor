import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { OnboardingEventTracking } from 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking';
import FooterButtons from 'elementor/app/modules/onboarding/assets/js/components/layout/footer-buttons';
import { OnboardingContext } from 'elementor/app/modules/onboarding/assets/js/context/context';

const mockNavigate = jest.fn();

jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

/* eslint-disable react/prop-types */
jest.mock( 'elementor/app/assets/js/ui/grid/grid', () => ( { children, className } ) => <div className={ className }>{ children }</div> );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: {
		getStepNumber: jest.fn(),
		sendThemeMarked: jest.fn(),
		trackStepAction: jest.fn(),
		sendStepEndState: jest.fn(),
		sendEventOrStore: jest.fn(),
		trackBackClicked: jest.fn(),
		markChoosePathRevisit: jest.fn(),
		trackBypassIfNeeded: jest.fn(),
	},
} ) );

describe( 'FooterButtons', () => {
	const originalConfig = global.elementorAppConfig;

	const renderFooter = ( props ) => {
		global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_theme', isMcpAvailable: true }, eventPlacement: 'onboarding' } };

		const value = {
			state: { currentStep: 'choosePath', isHelloThemeActivated: false, steps: {} },
			updateState: jest.fn(),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<FooterButtons
					actionButton={ { text: 'Continue', onClick: jest.fn() } }
					skipButton={ { text: 'Skip' } }
					{ ...props }
				/>
			</OnboardingContext.Provider>,
		);
	};

	beforeEach( () => {
		mockNavigate.mockClear();
		jest.clearAllMocks();
	} );

	afterEach( () => {
		global.elementorAppConfig = originalConfig;
	} );

	it( 'keeps the current markup when backButton is not set', () => {
		const { container } = renderFooter();

		expect( container.querySelector( '.e-onboarding__footer-back' ) ).toBeNull();
		expect( screen.queryByText( 'Back' ) ).toBeNull();
		expect( screen.getByText( 'Continue' ) ).toBeTruthy();
		expect( screen.getByText( 'Skip' ) ).toBeTruthy();
	} );

	it( 'renders Back on its own row below the footer and navigates to the previous step on click', () => {
		const { container } = renderFooter( { backButton: true } );

		const back = screen.getByText( 'Back' );
		const skip = screen.getByText( 'Skip' );

		expect( back ).not.toBe( skip );
		// Back sits in the dedicated row below the footer; Skip stays in the footer row, unshifted.
		expect( container.querySelector( '.e-onboarding__footer-back' ).contains( back ) ).toBe( true );
		expect( container.querySelector( '.e-onboarding__footer-back' ).contains( skip ) ).toBe( false );
		expect( container.querySelector( '.e-onboarding__footer' ).contains( skip ) ).toBe( true );
		expect( container.querySelector( '.e-onboarding__footer' ).contains( back ) ).toBe( false );

		fireEvent.click( back );

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/hello' );
	} );

	it( 'uses the pageId prop over state.currentStep so Back matches the mounted screen on first render', () => {
		global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_theme', isMcpAvailable: true }, eventPlacement: 'onboarding' } };

		const value = {
			// Layout updates currentStep in an effect after render, so right after
			// navigating to chooseFeatures it still holds the previous step.
			state: { currentStep: 'goodToGo', isHelloThemeActivated: false, steps: {} },
			updateState: jest.fn(),
		};

		render(
			<OnboardingContext.Provider value={ value }>
				<FooterButtons
					actionButton={ { text: 'Continue', onClick: jest.fn() } }
					skipButton={ { text: 'Skip' } }
					backButton={ true }
					pageId="chooseFeatures"
				/>
			</OnboardingContext.Provider>,
		);

		fireEvent.click( screen.getByText( 'Back' ) );

		// Prev of chooseFeatures is choosePath; prev of the stale goodToGo would be chooseFeatures.
		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/choosePath' );
	} );

	it( 'does not navigate when Back is disabled and marks it disabled', () => {
		const { container } = renderFooter( { backButton: true, backButtonDisabled: true } );

		const back = screen.getByText( 'Back' );

		expect( back.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		expect( back.getAttribute( 'tabindex' ) ).toBe( '-1' );
		expect( container.querySelector( '.e-onboarding__button-skip--disabled' ) ).not.toBeNull();

		fireEvent.click( back );
		fireEvent.keyDown( back, { key: 'Enter' } );

		expect( mockNavigate ).not.toHaveBeenCalled();
	} );

	it( 'activates Back with Enter and Space', () => {
		renderFooter( { backButton: true } );

		const back = screen.getByText( 'Back' );

		expect( back.getAttribute( 'role' ) ).toBe( 'button' );
		expect( back.getAttribute( 'tabindex' ) ).toBe( '0' );

		fireEvent.keyDown( back, { key: 'Enter' } );
		fireEvent.keyDown( back, { key: ' ' } );

		expect( mockNavigate ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'checks the bypass with the current page and the real destination when the default Skip navigates', () => {
		global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_theme', isMcpAvailable: false }, eventPlacement: 'onboarding' } };
		global.elementorCommon = { events: { dispatchEvent: jest.fn() } };

		render(
			<OnboardingContext.Provider value={ { state: { currentStep: 'hello', nextStep: 'chooseFeatures', steps: {} }, updateState: jest.fn() } }>
				<FooterButtons actionButton={ { text: 'Continue', onClick: jest.fn() } } skipButton={ { text: 'Skip' } } pageId="hello" />
			</OnboardingContext.Provider>,
		);

		fireEvent.click( screen.getByText( 'Skip' ) );

		expect( OnboardingEventTracking.trackBypassIfNeeded ).toHaveBeenCalledWith( 'hello', 'chooseFeatures' );
		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/chooseFeatures' );
	} );

	it( 'tracks Back with from/to steps and marks the revisit when returning to Choose Path', () => {
		global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_theme', isMcpAvailable: true }, eventPlacement: 'onboarding' } };

		render(
			<OnboardingContext.Provider value={ { state: { currentStep: 'chooseFeatures', isHelloThemeActivated: false, steps: {} }, updateState: jest.fn() } }>
				<FooterButtons actionButton={ { text: 'Continue', onClick: jest.fn() } } backButton={ true } pageId="chooseFeatures" />
			</OnboardingContext.Provider>,
		);

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( OnboardingEventTracking.markChoosePathRevisit ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.trackBackClicked ).toHaveBeenCalledWith( 'chooseFeatures', 'choosePath' );
	} );

	it( 'does not mark a Choose Path revisit when going back to another step', () => {
		renderFooter( { backButton: true } );

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( OnboardingEventTracking.markChoosePathRevisit ).not.toHaveBeenCalled();
		expect( OnboardingEventTracking.trackBackClicked ).toHaveBeenCalledWith( 'choosePath', 'hello' );
	} );

	it( 'does not track anything when Back is disabled', () => {
		renderFooter( { backButton: true, backButtonDisabled: true } );

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( OnboardingEventTracking.trackBackClicked ).not.toHaveBeenCalled();
		expect( OnboardingEventTracking.markChoosePathRevisit ).not.toHaveBeenCalled();
	} );
} );
