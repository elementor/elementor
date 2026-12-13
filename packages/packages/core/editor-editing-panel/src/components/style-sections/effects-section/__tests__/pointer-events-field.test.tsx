import * as React from 'react';
import { createMockPropType, renderField } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { useStylesFields } from '../../../../hooks/use-styles-fields';
import { PointerEventsField } from '../pointer-events-field';

jest.mock( '@elementor/editor-styles' );
jest.mock( '../../../../hooks/use-styles-fields' );
jest.mock( '../../../../styles-inheritance/components/styles-inheritance-indicator' );
jest.mock( '../../../../contexts/styles-inheritance-context', () => ( {
	useStylesInheritanceChain: () => [],
	useInheritedValues: () => ( {} ),
} ) );

const renderPointerEventsField = () => {
	renderField( <PointerEventsField />, {
		propTypes: { 'pointer-events': createMockPropType( { kind: 'plain', key: 'string' } ) },
	} );
};

describe( '<PointerEventsField />', () => {
	it( 'should render Auto and None buttons', () => {
		// Arrange.
		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { 'pointer-events': null },
			setValues: jest.fn(),
			canEdit: true,
		} );

		// Act.
		renderPointerEventsField();

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Auto' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'None' } ) ).toBeInTheDocument();
	} );

	it( 'should call setValues with auto when Auto is clicked', () => {
		// Arrange.
		const setValues = jest.fn();

		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { 'pointer-events': { $$type: 'string', value: 'none' } },
			setValues,
			canEdit: true,
		} );

		// Act.
		renderPointerEventsField();
		fireEvent.click( screen.getByRole( 'button', { name: 'Auto' } ) );

		// Assert.
		expect( setValues ).toHaveBeenCalledWith(
			{ 'pointer-events': { $$type: 'string', value: 'auto' } },
			{ history: { propDisplayName: 'Pointer events' } }
		);
	} );

	it( 'should not show the info alert when pointer events is auto', () => {
		// Arrange.
		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { 'pointer-events': { $$type: 'string', value: 'auto' } },
			setValues: jest.fn(),
			canEdit: true,
		} );

		// Act.
		renderPointerEventsField();

		// Assert.
		expect(
			screen.queryByText( "To keep the element editable, 'none' only applies on the front end" )
		).not.toBeInTheDocument();
	} );

	it( 'should show the info alert when pointer events is none', () => {
		// Arrange.
		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { 'pointer-events': { $$type: 'string', value: 'none' } },
			setValues: jest.fn(),
			canEdit: true,
		} );

		// Act.
		renderPointerEventsField();

		// Assert.
		expect(
			screen.getByText( "To keep the element editable, 'none' only applies on the front end" )
		).toBeInTheDocument();
	} );

	it( 'should call setValues with none when None is clicked', () => {
		// Arrange.
		const setValues = jest.fn();

		jest.mocked( useStylesFields ).mockReturnValue( {
			values: { 'pointer-events': null },
			setValues,
			canEdit: true,
		} );

		// Act.
		renderPointerEventsField();
		fireEvent.click( screen.getByRole( 'button', { name: 'None' } ) );

		// Assert.
		expect( setValues ).toHaveBeenCalledWith(
			{ 'pointer-events': { $$type: 'string', value: 'none' } },
			{ history: { propDisplayName: 'Pointer events' } }
		);
	} );
} );
