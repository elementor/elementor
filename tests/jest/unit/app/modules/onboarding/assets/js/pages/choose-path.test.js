import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { OnboardingEventTracking } from 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking';
import ChoosePath from 'elementor/app/modules/onboarding/assets/js/pages/choose-path';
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
		getStepNumber: jest.fn( () => null ),
		trackStepAction: jest.fn(),
		sendStepEndState: jest.fn(),
		sendEventOrStore: jest.fn(),
		sendThemeMarked: jest.fn(),
		trackChoosePathViewed: jest.fn(),
		trackChoosePathBypassed: jest.fn(),
		trackPathSelected: jest.fn(),
		trackChoosePathHandoff: jest.fn(),
		// By default simulate the queue flushing right away, so the page navigates through the ready callback.
		sendChoosePathHandoff: jest.fn( ( path, options, onReady ) => onReady?.() ),
		clearSelectedPath: jest.fn(),
		trackBackClicked: jest.fn(),
		markChoosePathRevisit: jest.fn(),
	},
} ) );

const HEADING = 'How would you like to continue?';
const MCP_TITLE = 'Connect an AI tool';
const AGENT_READINESS_TITLE = 'Check Agent Readiness';
const CONTINUE_TITLE = 'Continue setup';
const ADMIN_URL = 'https://site.test/wp-admin/';
const MCP_URL = ADMIN_URL + 'admin.php?page=elementor-mcp&source=onboarding&utm_source=onboarding-wizard&utm_medium=wp-dash&utm_campaign=choose-path&utm_content=connect-ai-tool';
const getAgentReadinessUrl = ( variant ) => ADMIN_URL + 'admin.php?page=elementor-agents-ready&source=onboarding&flow_variant=' + variant + '&utm_source=onboarding-wizard&utm_medium=wp-dash&utm_campaign=choose-path&utm_content=check-agent-readiness';

const NEXT_STEP_CASES = [
	[ 'choice_after_theme', false, 'onboarding/chooseFeatures' ],
	[ 'choice_after_connect', false, 'onboarding/hello' ],
	[ 'choice_after_connect', true, 'onboarding/chooseFeatures' ],
];

describe( 'ChoosePath page', () => {
	const renderPage = ( { variant = 'choice_after_theme', isMcpAvailable = true, showAgentReady = true, isHelloThemeActivated = false } = {} ) => {
		global.elementorAppConfig = {
			admin_url: ADMIN_URL,
			onboarding: {
				flow: { variant, isMcpAvailable, showAgentReady },
				eventPlacement: 'onboarding',
			},
		};

		const value = {
			state: {
				isHelloThemeActivated,
				currentStep: 'choosePath',
				steps: { choosePath: false },
			},
			updateState: jest.fn(),
			getStateObjectToUpdate: ( s, a, b, v ) => ( { ...s, [ a ]: { ...s[ a ], [ b ]: v } } ),
		};

		return render(
			<OnboardingContext.Provider value={ value }>
				<ChoosePath />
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

	it( 'shows three cards when MCP is available', () => {
		renderPage( { isMcpAvailable: true } );

		expect( screen.getByText( HEADING ) ).toBeTruthy();
		expect( screen.getByText( MCP_TITLE ) ).toBeTruthy();
		expect( screen.getByText( AGENT_READINESS_TITLE ) ).toBeTruthy();
		expect( screen.getByText( CONTINUE_TITLE ) ).toBeTruthy();
	} );

	it( 'hides the MCP card when MCP is unavailable', () => {
		renderPage( { isMcpAvailable: false } );

		expect( screen.queryByText( MCP_TITLE ) ).toBeNull();
		expect( screen.getByText( AGENT_READINESS_TITLE ) ).toBeTruthy();
		expect( screen.getByText( CONTINUE_TITLE ) ).toBeTruthy();
	} );

	it( 'hides the Agent Readiness card unless it is turned on', () => {
		renderPage( { isMcpAvailable: true, showAgentReady: false } );

		expect( screen.getByText( MCP_TITLE ) ).toBeTruthy();
		expect( screen.queryByText( AGENT_READINESS_TITLE ) ).toBeNull();
		expect( screen.getByText( CONTINUE_TITLE ) ).toBeTruthy();
		expect( document.querySelectorAll( '.e-onboarding__choose-path-cards a' ) ).toHaveLength( 2 );
	} );

	it.each( [
		[ 'choice_after_theme', false, 'onboarding/chooseFeatures' ],
		[ 'choice_after_connect', false, 'onboarding/hello' ],
		[ 'choice_after_connect', true, 'onboarding/chooseFeatures' ],
	] )( 'without MCP and Agent Readiness, goes on to the next step (%s, Hello active: %s)', ( variant, isHelloThemeActivated, expected ) => {
		const { container } = renderPage( { variant, isMcpAvailable: false, showAgentReady: false, isHelloThemeActivated } );

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( expected, { replace: true } );
		expect( container.textContent ).toBe( '' );
	} );

	it.each( [
		[ 'choice_after_theme', false, 'chooseFeatures' ],
		[ 'choice_after_connect', false, 'hello' ],
		[ 'choice_after_connect', true, 'chooseFeatures' ],
	] )( 'tracks the bypass with the destination before the guard redirect (%s, Hello active: %s)', ( variant, isHelloThemeActivated, destination ) => {
		renderPage( { variant, isMcpAvailable: false, showAgentReady: false, isHelloThemeActivated } );

		expect( OnboardingEventTracking.trackChoosePathBypassed ).toHaveBeenCalledTimes( 1 );
		expect( OnboardingEventTracking.trackChoosePathBypassed ).toHaveBeenCalledWith( destination );
	} );

	it( 'does not track a bypass when options exist', () => {
		renderPage( { isMcpAvailable: true } );

		expect( OnboardingEventTracking.trackChoosePathBypassed ).not.toHaveBeenCalled();
	} );

	it.each( [
		'choice_after_theme',
		'choice_after_connect',
	] )( 'MCP and Agent Readiness leave through the top window (%s)', ( variant ) => {
		renderPage( { variant, isMcpAvailable: true } );

		const mcpLink = screen.getByText( MCP_TITLE ).closest( 'a' );
		const agentReadinessLink = screen.getByText( AGENT_READINESS_TITLE ).closest( 'a' );

		expect( mcpLink.getAttribute( 'href' ) ).toBe( MCP_URL );
		expect( mcpLink.getAttribute( 'target' ) ).toBe( '_top' );
		expect( agentReadinessLink.getAttribute( 'href' ) ).toBe( getAgentReadinessUrl( variant ) );
		expect( agentReadinessLink.getAttribute( 'target' ) ).toBe( '_top' );
	} );

	it.each( NEXT_STEP_CASES )( 'Continue setup goes to the next step of the variant (%s, Hello active: %s)', ( variant, isHelloThemeActivated, expected ) => {
		renderPage( { variant, isHelloThemeActivated } );

		const notPrevented = fireEvent.click( screen.getByText( CONTINUE_TITLE ) );

		expect( notPrevented ).toBe( false );
		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( expected );
	} );

	it.each( NEXT_STEP_CASES )( 'Skip goes where Continue goes (%s, Hello active: %s)', ( variant, isHelloThemeActivated, expected ) => {
		renderPage( { variant, isHelloThemeActivated } );

		fireEvent.click( screen.getByText( 'Skip' ) );

		expect( mockNavigate ).toHaveBeenCalledTimes( 1 );
		expect( mockNavigate ).toHaveBeenCalledWith( expected );
	} );

	it( 'redirects to Connect in the existing flow', () => {
		const { container } = renderPage( { variant: 'existing' } );

		expect( mockNavigate ).toHaveBeenCalledWith( 'onboarding/account', { replace: true } );
		expect( screen.queryByText( HEADING ) ).toBeNull();
		expect( container.textContent ).toBe( '' );
	} );

	it.each( [
		[ 'choice_after_theme', 'onboarding/hello' ],
		[ 'choice_after_connect', 'onboarding/account' ],
	] )( 'Back goes to the previous step (%s)', ( variant, expected ) => {
		const { container } = renderPage( { variant } );

		expect( container.querySelector( '.e-onboarding__footer-back' ) ).not.toBeNull();

		fireEvent.click( screen.getByText( 'Back' ) );

		expect( mockNavigate ).toHaveBeenCalledWith( expected );
	} );

	describe( 'tracking', () => {
		it( 'tracks the view once per mount, even when context state changes', () => {
			const { rerender } = renderPage();

			expect( OnboardingEventTracking.trackChoosePathViewed ).toHaveBeenCalledTimes( 1 );
			expect( OnboardingEventTracking.trackChoosePathViewed ).toHaveBeenCalledWith( expect.objectContaining( { currentStep: 'choosePath' } ) );

			rerender(
				<OnboardingContext.Provider value={ { state: { isHelloThemeActivated: false, currentStep: 'choosePath', steps: { choosePath: false }, other: 1 }, updateState: jest.fn() } }>
					<ChoosePath />
				</OnboardingContext.Provider>,
			);

			expect( OnboardingEventTracking.trackChoosePathViewed ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'does not track the view when the page redirects away', () => {
			renderPage( { variant: 'existing' } );
			renderPage( { isMcpAvailable: false, showAgentReady: false } );

			expect( OnboardingEventTracking.trackChoosePathViewed ).not.toHaveBeenCalled();
		} );

		it( 'Continue setup tracks path_selected with the next step and no summary', () => {
			renderPage( { variant: 'choice_after_theme' } );

			fireEvent.click( screen.getByText( CONTINUE_TITLE ) );

			expect( OnboardingEventTracking.trackPathSelected ).toHaveBeenCalledWith( 'continue_setup', 'chooseFeatures' );
			expect( OnboardingEventTracking.sendChoosePathHandoff ).not.toHaveBeenCalled();
		} );

		it.each( [
			[ MCP_TITLE, 'connect_ai_tool', MCP_URL ],
			[ AGENT_READINESS_TITLE, 'agent_ready', getAgentReadinessUrl( 'choice_after_theme' ) ],
		] )( '%s card hands off with sendBeacon and navigates once the handoff is flushed', ( title, path, url ) => {
			jest.useFakeTimers();
			const topWindow = { location: 'initial' };
			const topSpy = jest.spyOn( window, 'top', 'get' ).mockReturnValue( topWindow );

			renderPage();

			const notPrevented = fireEvent.click( screen.getByText( title ) );

			expect( notPrevented ).toBe( false );
			expect( OnboardingEventTracking.sendChoosePathHandoff ).toHaveBeenCalledWith(
				path,
				{ transport: 'sendBeacon', send_immediately: true },
				expect.any( Function ),
			);
			expect( OnboardingEventTracking.sendEventOrStore ).not.toHaveBeenCalledWith( 'EXIT', expect.anything() );
			// The default mock flushes synchronously, so navigation runs through the ready callback, not the fallback timer.
			expect( topWindow.location ).toBe( url );

			topSpy.mockRestore();
			jest.clearAllTimers();
			jest.useRealTimers();
		} );

		it.each( [
			[ 'metaKey', { metaKey: true } ],
			[ 'ctrlKey', { ctrlKey: true } ],
			[ 'shiftKey', { shiftKey: true } ],
			[ 'altKey', { altKey: true } ],
			[ 'middle button', { button: 1 } ],
		] )( 'AI card leaves modified clicks to the browser: %s', ( label, eventInit ) => {
			jest.useFakeTimers();
			renderPage();

			const notPrevented = fireEvent.click( screen.getByText( MCP_TITLE ), eventInit );

			jest.advanceTimersByTime( 200 );

			expect( notPrevented ).toBe( true );
			expect( OnboardingEventTracking.sendChoosePathHandoff ).not.toHaveBeenCalled();

			jest.useRealTimers();
		} );

		it( 'AI card double click hands off only once', () => {
			jest.useFakeTimers();
			const topWindow = { location: 'initial' };
			const topSpy = jest.spyOn( window, 'top', 'get' ).mockReturnValue( topWindow );

			renderPage();

			const card = screen.getByText( MCP_TITLE );

			fireEvent.click( card );
			const notPrevented = fireEvent.click( card );

			expect( notPrevented ).toBe( false );
			expect( OnboardingEventTracking.sendChoosePathHandoff ).toHaveBeenCalledTimes( 1 );

			expect( topWindow.location ).toBe( MCP_URL );

			topSpy.mockRestore();
			jest.clearAllTimers();
			jest.useRealTimers();
		} );

		it( 'navigates on the fallback timer when the handoff never flushes', () => {
			jest.useFakeTimers();
			const topWindow = { location: 'initial' };
			const topSpy = jest.spyOn( window, 'top', 'get' ).mockReturnValue( topWindow );
			// Analytics never becomes ready, so the ready callback is never invoked and only the fallback timer leaves.
			OnboardingEventTracking.sendChoosePathHandoff.mockImplementationOnce( () => {} );

			renderPage();

			fireEvent.click( screen.getByText( MCP_TITLE ) );

			expect( topWindow.location ).toBe( 'initial' );

			jest.advanceTimersByTime( 1000 );

			expect( topWindow.location ).toBe( MCP_URL );

			topSpy.mockRestore();
			jest.clearAllTimers();
			jest.useRealTimers();
		} );

		it( 'Skip clears the selected path and tracks the skip as choose_path', () => {
			renderPage();

			fireEvent.click( screen.getByText( 'Skip' ) );

			expect( OnboardingEventTracking.clearSelectedPath ).toHaveBeenCalledTimes( 1 );
			expect( OnboardingEventTracking.sendEventOrStore ).toHaveBeenCalledWith( 'SKIP', { currentStep: 'choosePath' } );
		} );
	} );
} );
