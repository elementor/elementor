import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act } from '@testing-library/react';

import { CreateWidget } from '../create-widget';

const mockIsAngieAvailable = jest.fn();
const mockTrackEvent = jest.fn();
const mockOpenAngie = jest.fn();
const mockSendPromptToAngie = jest.fn();

jest.mock( '@elementor/editor-mcp', () => {
	const { toolPrompts } = jest.requireActual( '@elementor/editor-mcp' ) as { toolPrompts: unknown };
	return {
		toolPrompts,
		isAngieAvailable: () => mockIsAngieAvailable(),
		sendPromptToAngie: ( ...args: unknown[] ) => mockSendPromptToAngie( ...args ),
	};
} );

jest.mock( '@elementor/events', () => ( {
	trackEvent: ( ...args: unknown[] ) => mockTrackEvent( ...args ),
} ) );

const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';

type DispatchDetail = {
	prompt?: string;
	entry_point: string;
};

function dispatchCreateWidgetEvent( detail: DispatchDetail ) {
	window.dispatchEvent( new CustomEvent( CREATE_WIDGET_EVENT, { detail } ) );
}

describe( 'CreateWidget', () => {
	const originalElementorV2 = window.elementorV2;

	beforeEach( () => {
		mockIsAngieAvailable.mockReset();
		mockTrackEvent.mockReset();
		mockOpenAngie.mockReset().mockResolvedValue( undefined );
		mockSendPromptToAngie.mockReset();
		window.elementorV2 = {
			editorAngie: {
				openAngie: mockOpenAngie,
			},
		};
	} );

	afterEach( () => {
		window.elementorV2 = originalElementorV2;
	} );

	it( 'fires ai_widget_cta_clicked with correct entry_point when Angie is NOT installed', () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( false );
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		expect( mockTrackEvent ).toHaveBeenCalledWith( {
			eventName: 'ai_widget_cta_clicked',
			entry_point: 'top_bar_icon',
			has_angie_installed: false,
		} );
	} );

	it( 'fires ai_widget_cta_clicked with has_angie_installed: true when Angie IS installed', () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( true );
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'Build me a widget', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		expect( mockTrackEvent ).toHaveBeenCalledWith( {
			eventName: 'ai_widget_cta_clicked',
			entry_point: 'top_bar_icon',
			has_angie_installed: true,
		} );
	} );

	it( 'routes create-widget events through openAngie', async () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( false );
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		await Promise.resolve();
		expect( mockOpenAngie ).toHaveBeenCalledWith( {
			prompt: 'My prompt',
		} );
	} );

	it( 'does nothing when the Angie host is unavailable', async () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( false );
		window.elementorV2 = {};
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		await Promise.resolve();
		expect( mockOpenAngie ).not.toHaveBeenCalled();
		expect( mockSendPromptToAngie ).not.toHaveBeenCalled();
	} );

	it( 'falls back to sendPromptToAngie when Angie is installed but the host is unavailable', async () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( true );
		window.elementorV2 = {};
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		await Promise.resolve();
		expect( mockOpenAngie ).not.toHaveBeenCalled();
		expect( mockSendPromptToAngie ).toHaveBeenCalledWith( 'My prompt' );
	} );

	it( 'does not fall back to sendPromptToAngie when Angie is not installed and the host is unavailable', async () => {
		// Arrange
		mockIsAngieAvailable.mockReturnValue( false );
		window.elementorV2 = {};
		renderWithTheme( <CreateWidget /> );

		// Act
		act( () => {
			dispatchCreateWidgetEvent( { prompt: 'My prompt', entry_point: 'top_bar_icon' } );
		} );

		// Assert
		await Promise.resolve();
		expect( mockSendPromptToAngie ).not.toHaveBeenCalled();
	} );
} );
