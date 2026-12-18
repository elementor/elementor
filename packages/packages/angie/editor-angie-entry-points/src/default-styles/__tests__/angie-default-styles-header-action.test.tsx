import * as React from 'react';
import { sendPromptToAngie } from '@elementor/editor-mcp';
import { fireEvent, render, screen } from '@testing-library/react';

import { mockAngieEntryPointsEnabled } from '../../__tests__/mock-angie-entry-points-enabled';
import { getGenerateWithAngieLabel } from '../../labels';
import { ANGIE_PROMPTS } from '../../prompts';
import { AngieDefaultStylesHeaderAction } from '../angie-default-styles-header-action';

jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

describe( 'AngieDefaultStylesHeaderAction', () => {
	beforeEach( () => {
		mockAngieEntryPointsEnabled();
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'opens Angie with the default style prompt for the selected tag when clicked', () => {
		// Arrange
		render( <AngieDefaultStylesHeaderAction tag="h1" /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: getGenerateWithAngieLabel() } ) );

		// Assert
		expect( sendPromptToAngie ).toHaveBeenCalledWith( ANGIE_PROMPTS.defaultStylesManager( 'h1' ) );
	} );
} );
