import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { useHasContentOnlyAccess } from '@elementor/editor-current-user';
import { type Element, type ElementType, useSelectedElementSettings } from '@elementor/editor-elements';
import { screen } from '@testing-library/react';

import { EditingPanel, injectIntoPanelHeader } from '../editing-panel';

jest.mock( '@elementor/editor-current-user' );
jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	useSelectedElementSettings: jest.fn(),
} ) );

describe( '<EditingPanel />', () => {
	beforeEach( () => {
		jest.mocked( useHasContentOnlyAccess ).mockReturnValue( false );
	} );

	it( 'should render the selected element editing panel', () => {
		// Arrange
		jest.mocked( useSelectedElementSettings ).mockReturnValue( {
			element: { id: '1', type: 'atomic-heading' },
			elementType: createMockElementType( { key: 'atomic-heading', title: 'Heading' } ),
			settings: {},
		} );

		// Act.
		renderWithTheme( <EditingPanel /> );

		// Assert.
		expect( screen.getByText( 'Edit Heading' ) ).toBeInTheDocument();
	} );

	it.each( [
		{
			title: 'element is empty',
			element: null,
			elementType: createMockElementType( { key: 'atomic-heading', title: 'Heading' } ),
		},
		{
			title: 'element type is empty',
			element: { id: '1', type: 'atomic-heading' },
			elementType: null,
		},
	] )( 'should not render panel when $title', ( { element, elementType } ) => {
		// Arrange.
		jest.mocked( useSelectedElementSettings ).mockReturnValue( {
			element: element as Element,
			elementType: elementType as ElementType,
			settings: {},
		} );

		// Act.
		renderWithTheme( <EditingPanel /> );

		// Assert.
		expect( screen.queryByText( 'Edit Heading' ) ).not.toBeInTheDocument();
	} );

	describe( 'header injection', () => {
		beforeEach( () => {
			jest.mocked( useSelectedElementSettings ).mockReturnValue( {
				element: { id: '1', type: 'atomic-heading' },
				elementType: createMockElementType( { key: 'atomic-heading', title: 'Heading' } ),
				settings: {},
			} );
		} );

		it( 'should replace the default header when the injection condition matches', () => {
			// Arrange.
			injectIntoPanelHeader( {
				id: 'custom-header',
				component: () => <span>Custom header</span>,
				condition: ( { elementType } ) => elementType.key === 'atomic-heading',
			} );

			// Act.
			renderWithTheme( <EditingPanel /> );

			// Assert.
			expect( screen.getByText( 'Custom header' ) ).toBeInTheDocument();
			expect( screen.queryByText( 'Edit Heading' ) ).not.toBeInTheDocument();
		} );

		it( 'should render the default header when no injection condition matches', () => {
			// Arrange.
			injectIntoPanelHeader( {
				id: 'custom-header',
				component: () => <span>Custom header</span>,
				condition: ( { elementType } ) => elementType.key === 'other-type',
			} );

			// Act.
			renderWithTheme( <EditingPanel /> );

			// Assert.
			expect( screen.getByText( 'Edit Heading' ) ).toBeInTheDocument();
			expect( screen.queryByText( 'Custom header' ) ).not.toBeInTheDocument();
		} );
	} );
} );
