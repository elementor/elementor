import * as React from 'react';
import { createMockPropType, renderField } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { useStylesFields } from '../../../../hooks/use-styles-fields';
import { CursorField } from '../cursor-field';

jest.mock( '@elementor/editor-styles' );
jest.mock( '../../../../hooks/use-styles-fields' );
jest.mock( '../../../../styles-inheritance/components/styles-inheritance-indicator' );
jest.mock( '../../../../contexts/styles-inheritance-context', () => ( {
	useStylesInheritanceChain: () => [],
	useInheritedValues: () => ( {} ),
} ) );

const renderCursorField = () => {
	renderField( <CursorField />, {
		propTypes: { cursor: createMockPropType( { kind: 'plain', key: 'string' } ) },
	} );
};

describe( '<CursorField />', () => {
	it( 'should render the cursor select', () => {
		// Arrange.
		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { cursor: null },
			setValues: jest.fn(),
			canEdit: true,
		} );

		// Act.
		renderCursorField();

		// Assert.
		expect( screen.getByText( 'Cursor' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'combobox' ) ).toBeInTheDocument();
	} );

	it( 'should call setValues with the selected keyword', () => {
		// Arrange.
		const setValues = jest.fn();

		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { cursor: null },
			setValues,
			canEdit: true,
		} );

		// Act.
		renderCursorField();
		fireEvent.mouseDown( screen.getByRole( 'combobox' ) );
		fireEvent.click( screen.getByRole( 'option', { name: 'Grab' } ) );

		// Assert.
		expect( setValues ).toHaveBeenCalledWith(
			{ cursor: { $$type: 'string', value: 'grab' } },
			{ history: { propDisplayName: 'Cursor' } }
		);
	} );
} );
