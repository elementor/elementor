import { fireEvent, render, screen } from '@testing-library/react';

import { RowAction } from 'elementor/modules/agents/assets/js/admin/scanner/components/fix-row-actions';
import { FIX_WITH_ANGIE, FIX_WITH_MANUAL } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';

const defaultProps = {
	check: {
		id: 'public-api',
		fixWith: FIX_WITH_MANUAL,
	},
	isResolved: false,
	agentAccessUrl: 'https://example.com/agent-access',
	seoPluginSearchUrl: 'https://example.com/seo',
	onOpen: jest.fn(),
	onFixWithAngie: jest.fn(),
	onSetEnabled: jest.fn(),
	onUndo: jest.fn(),
	onRescan: jest.fn(),
};

describe( 'RowAction', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete window.elementorAgentsReadyConfig;
	} );

	it.each( [
		{ scenario: 'without the AI Assistant experiment', isAiInPanelsActive: false, label: 'Fix with Angie' },
		{ scenario: 'with the AI Assistant experiment', isAiInPanelsActive: true, label: 'Fix with AI' },
	] )( 'labels the agent fix button $scenario', ( { isAiInPanelsActive, label } ) => {
		// Arrange
		window.elementorAgentsReadyConfig = { scanner: { isAiInPanelsActive } };
		render( <RowAction { ...defaultProps } check={ { id: 'opening-hours', fixWith: FIX_WITH_ANGIE } } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: label } ) );

		// Assert
		expect( defaultProps.onFixWithAngie ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'renders Manual fix as a clickable button and opens the row on click', () => {
		// Arrange
		render( <RowAction { ...defaultProps } /> );
		const action = screen.getByRole( 'button', { name: 'Manual fix' } );

		// Act
		fireEvent.click( action );

		// Assert
		expect( defaultProps.onOpen ).toHaveBeenCalledTimes( 1 );
		expect( defaultProps.onOpen ).toHaveBeenCalledWith( 'public-api' );
	} );

	it( 'passes the fix row location to onRescan from a completed check', () => {
		// Arrange
		render( <RowAction { ...defaultProps } isResolved /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Rescan' } ) );

		// Assert
		expect( defaultProps.onRescan ).toHaveBeenCalledTimes( 1 );
		expect( defaultProps.onRescan ).toHaveBeenCalledWith( { targetName: 'rescan_button', targetLocation: 'fix_row' } );
	} );
} );
