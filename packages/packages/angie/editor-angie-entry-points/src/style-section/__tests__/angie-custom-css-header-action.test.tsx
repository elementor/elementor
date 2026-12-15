import * as React from 'react';
import { sendPromptToAngie } from '@elementor/editor-mcp';
import { fireEvent, render, screen } from '@testing-library/react';

import { mockAngieEntryPointsEnabled } from '../../__tests__/mock-angie-entry-points-enabled';
import { getGenerateWithAngieLabel } from '../../labels';
import { ANGIE_PROMPTS } from '../../prompts';
import { AngieCustomCssHeaderAction } from '../angie-custom-css-header-action';

jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

const ELEMENT_ID = 'el-css';

describe( 'AngieCustomCssHeaderAction', () => {
	beforeEach( () => {
		mockAngieEntryPointsEnabled();
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'opens Angie with the custom CSS prompt when clicked', () => {
		// Arrange
		const props = { elementId: ELEMENT_ID };
		render( <AngieCustomCssHeaderAction { ...props } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: getGenerateWithAngieLabel() } ) );

		// Assert
		expect( sendPromptToAngie ).toHaveBeenCalledWith( ANGIE_PROMPTS.customCss( props ) );
	} );
} );
