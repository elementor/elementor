import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { CreateWidget } from '../create-widget';

const mockIsAngieAvailable = jest.fn();
const mockTrackEvent = jest.fn();
const mockSaveAngieConsent = jest.fn();
const mockSendPromptToAngie = jest.fn();
const mockOpenAngieInAskMode = jest.fn();

jest.mock( '@elementor/editor-mcp', () => {
	const { toolPrompts } = jest.requireActual( '@elementor/editor-mcp' ) as { toolPrompts: unknown };
	const { AngieInteractionMode } = jest.requireActual( '@elementor/editor-angie-sdk' ) as {
		AngieInteractionMode: { ASK: string; AGENT: string; PLAN: string };
	};
	return {
		toolPrompts,
		AngieInteractionMode,
		isAngieAvailable: () => mockIsAngieAvailable(),
		openAngieInAskMode: ( ...args: unknown[] ) => mockOpenAngieInAskMode( ...args ),
		saveAngieConsent: ( ...args: unknown[] ) => mockSaveAngieConsent( ...args ),
		sendPromptToAngie: ( ...args: unknown[] ) => mockSendPromptToAngie( ...args ),
	};
} );

jest.mock( '@elementor/events', () => ( {
	trackEvent: ( ...args: unknown[] ) => mockTrackEvent( ...args ),
} ) );

const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';

type DispatchDetail = {
	prompt?: string;
	mode?: string;
	entry_point: string;
};

function dispatchCreateWidgetEvent( detail: DispatchDetail ) {
	window.dispatchEvent( new CustomEvent( CREATE_WIDGET_EVENT, { detail } ) );
}

describe( 'CreateWidget — analytics instrumentation', () => {
	beforeEach( () => {
		mockIsAngieAvailable.mockReset();
		mockTrackEvent.mockReset();
		mockSaveAngieConsent.mockReset().mockResolvedValue( undefined );
		mockSendPromptToAngie.mockReset();
		mockOpenAngieInAskMode.mockReset();
		delete ( window as Window & { elementorEditorAngie?: unknown } ).elementorEditorAngie;
	} );

	describe( 'ai_widget_cta_clicked', () => {
		it( 'fires ai_widget_cta_clicked with correct entry_point when Angie is NOT installed', () => {
			mockIsAngieAvailable.mockReturnValue( false );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith( {
				eventName: 'ai_widget_cta_clicked',
				entry_point: 'top_bar_icon',
				has_angie_installed: false,
			} );
		} );

		it( 'fires ai_widget_cta_clicked with has_angie_installed: true when Angie IS installed', () => {
			mockIsAngieAvailable.mockReturnValue( true );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
			} );

			expect( mockTrackEvent ).toHaveBeenCalledWith( {
				eventName: 'ai_widget_cta_clicked',
				entry_point: 'top_bar_icon',
				has_angie_installed: true,
			} );
		} );

		it( 'does NOT open the consent modal and instead calls sendPromptToAngie when Angie is installed', () => {
			mockIsAngieAvailable.mockReturnValue( true );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
			expect( mockSendPromptToAngie ).toHaveBeenCalledWith( 'My prompt' );
		} );
	} );

	describe( 'consent modal', () => {
		it( 'shows the consent modal when the SDK is not available yet', () => {
			mockIsAngieAvailable.mockReturnValue( false );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
			} );

			expect( screen.getByRole( 'dialog' ) ).toBeInTheDocument();
		} );
	} );

	describe( 'angie_install_abandoned', () => {
		it( 'fires angie_install_abandoned with abandon_step: install_modal when closing the modal', () => {
			mockIsAngieAvailable.mockReturnValue( false );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
			} );

			fireEvent.click( screen.getByLabelText( 'Close' ) );

			expect( mockTrackEvent ).toHaveBeenCalledWith( {
				eventName: 'angie_install_abandoned',
				abandon_step: 'install_modal',
				trigger_source: 'top_bar_icon',
			} );
		} );
	} );

	describe( 'consent saving', () => {
		it( 'saves consent to DB and sends prompt when Continue is clicked with a prompt', async () => {
			// Arrange
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = {
				hasConsent: true,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledTimes( 1 );
				expect( mockSendPromptToAngie ).toHaveBeenCalledWith( 'My prompt' );
			} );
		} );

		it( 'saves consent to DB and opens Angie in ask mode when Continue is clicked without a prompt', async () => {
			// Arrange
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = {
				hasConsent: true,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledTimes( 1 );
				expect( mockOpenAngieInAskMode ).toHaveBeenCalledTimes( 1 );
			} );
		} );

		it( 'allows closing the modal when saveAngieConsent rejects', async () => {
			mockIsAngieAvailable.mockReturnValue( false );
			mockSaveAngieConsent.mockRejectedValue( new Error( 'save failed' ) );
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledTimes( 1 );
			} );

			expect( mockSendPromptToAngie ).not.toHaveBeenCalled();
			expect( mockOpenAngieInAskMode ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'dialog' ) ).toBeInTheDocument();
			expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeEnabled();

			fireEvent.click( screen.getByLabelText( 'Close' ) );

			await waitFor( () => {
				expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
			} );
		} );

		it( 'forwards canSaveSiteConsent from the editor config to saveAngieConsent', async () => {
			// Arrange — non-admin (e.g. Editor) cannot save site consent.
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { canSaveSiteConsent?: boolean } } ).elementorEditorAngie = {
				canSaveSiteConsent: false,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledWith( { saveSiteConsent: false } );
			} );
		} );

		it( 'defaults to saving site consent when the editor config is missing', async () => {
			// Arrange — admin path does not print canSaveSiteConsent:false.
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = {
				hasConsent: true,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledWith( { saveSiteConsent: true } );
			} );
		} );

		it( 'replays the prompt in Ask mode after consent when the request mode is ASK', async () => {
			// Arrange
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = {
				hasConsent: true,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Help me with ', mode: 'ask', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockOpenAngieInAskMode ).toHaveBeenCalledWith( 'Help me with ' );
				expect( mockSendPromptToAngie ).not.toHaveBeenCalled();
			} );
		} );

		it( 'replays the prompt in Agent mode after consent when the request mode is AGENT', async () => {
			// Arrange
			mockIsAngieAvailable.mockReturnValue( false );
			( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = {
				hasConsent: true,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'Build a heading', mode: 'agent', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSendPromptToAngie ).toHaveBeenCalledWith( 'Build a heading' );
				expect( mockOpenAngieInAskMode ).not.toHaveBeenCalled();
			} );
		} );

		it( 'does not open Angie or close the modal when site consent is missing for a non-admin', async () => {
			// Arrange — non-admin without site consent: saveAngieConsent only saves user consent,
			// so the global hasConsent stays false and Angie must not be claimed as consented.
			mockIsAngieAvailable.mockReturnValue( false );
			(
				window as Window & { elementorEditorAngie?: { canSaveSiteConsent?: boolean; hasConsent?: boolean } }
			 ).elementorEditorAngie = {
				canSaveSiteConsent: false,
				hasConsent: false,
			};
			renderWithTheme( <CreateWidget /> );

			act( () => {
				dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
			} );

			// Act
			fireEvent.click( screen.getByRole( 'checkbox' ) );
			fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

			// Assert
			await waitFor( () => {
				expect( mockSaveAngieConsent ).toHaveBeenCalledWith( { saveSiteConsent: false } );
			} );
			expect( mockSendPromptToAngie ).not.toHaveBeenCalled();
			expect( mockOpenAngieInAskMode ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'dialog' ) ).toBeInTheDocument();
		} );
	} );
} );
