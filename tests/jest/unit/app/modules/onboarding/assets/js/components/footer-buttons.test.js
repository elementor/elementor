import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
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
	} );

	afterEach( () => {
		global.elementorAppConfig = originalConfig;
	} );

	it( 'keeps the current markup when backButton is not set', () => {
		const { container } = renderFooter();

		expect( container.querySelector( '.e-onboarding__footer-start' ) ).toBeNull();
		expect( screen.queryByText( 'Back' ) ).toBeNull();
		expect( screen.getByText( 'Continue' ) ).toBeTruthy();
		expect( screen.getByText( 'Skip' ) ).toBeTruthy();
	} );

	it( 'renders Back and Skip as separate elements and navigates to the previous step on click', () => {
		const { container } = renderFooter( { backButton: true } );

		const back = screen.getByText( 'Back' );
		const skip = screen.getByText( 'Skip' );

		expect( back ).not.toBe( skip );
		expect( container.querySelector( '.e-onboarding__footer-start' ).contains( back ) ).toBe( true );
		expect( container.querySelector( '.e-onboarding__footer-start' ).contains( skip ) ).toBe( false );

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
} );
