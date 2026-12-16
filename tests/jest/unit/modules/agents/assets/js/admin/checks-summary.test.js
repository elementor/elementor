import { render, screen } from '@testing-library/react';

import { ChecksSummary } from 'elementor/modules/agents/assets/js/admin/scanner/components/checks-summary';

describe( 'ChecksSummary', () => {
	afterEach( () => {
		delete window.elementorAgentsReadyConfig;
	} );

	it.each( [
		{ scenario: 'without the AI Assistant experiment', isAiInPanelsActive: false, fixer: 'Angie' },
		{ scenario: 'with the AI Assistant experiment', isAiInPanelsActive: true, fixer: 'the AI Assistant' },
	] )( 'names the agent fixer $scenario', ( { isAiInPanelsActive, fixer } ) => {
		// Arrange
		window.elementorAgentsReadyConfig = { scanner: { isAiInPanelsActive } };

		// Act
		render( <ChecksSummary checks={ [ { id: 'a' }, { id: 'b' } ] } activationFixes={ 1 } onToggle={ jest.fn() } /> );

		// Assert
		expect( screen.getByText( `2 failed checks to be fixed. Activating agent access settings fixes 1 of them, the others require ${ fixer } or a manual fix.` ) ).toBeTruthy();
	} );
} );
