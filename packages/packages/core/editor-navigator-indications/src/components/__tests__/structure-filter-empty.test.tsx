import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, fireEvent, screen } from '@testing-library/react';

import { resetLegacyWindow, setupLegacyWindow } from '../../__tests__/test-helpers';
import { setFilterResult } from '../../store/filter-result';
import { getStructureFilters, setStructureFilters } from '../../store/structure-filters';
import { StructureFilterEmpty } from '../structure-filter-empty';

jest.mock( '@elementor/editor-documents', () => ( { getCurrentDocument: () => ( { id: 1 } ) } ) );

describe( '<StructureFilterEmpty />', () => {
	beforeEach( () => {
		sessionStorage.clear();
		setupLegacyWindow();
		setStructureFilters( { interactions: true, css: false } );
	} );

	afterEach( () => {
		act( () => setFilterResult( { isActive: false, matchCount: 0 } ) );
		resetLegacyWindow();
	} );

	it( 'renders nothing while the filter has matches', () => {
		// Arrange.
		setFilterResult( { isActive: true, matchCount: 2 } );

		// Act.
		renderWithTheme( <StructureFilterEmpty /> );

		// Assert.
		expect( screen.queryByText( 'No matching elements' ) ).not.toBeInTheDocument();
	} );

	it( 'explains an empty result and clears the filters', () => {
		// Arrange.
		setFilterResult( { isActive: true, matchCount: 0 } );
		renderWithTheme( <StructureFilterEmpty /> );

		// Act.
		const message = screen.getByText( 'No elements on this page have Interactions.' );
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear filters' } ) );

		// Assert.
		expect( message ).toBeInTheDocument();
		expect( getStructureFilters() ).toEqual( { interactions: false, css: false } );
	} );
} );
