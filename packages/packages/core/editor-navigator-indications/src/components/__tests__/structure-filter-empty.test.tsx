import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, fireEvent, screen } from '@testing-library/react';

import { type LegacyWindow } from '../../legacy/types';
import { setFilterResult } from '../../store/filter-result';
import { getStructureFilters, setStructureFilters } from '../../store/structure-filters';
import { StructureFilterEmpty } from '../structure-filter-empty';

jest.mock( '../../config', () => ( { isCustomCssAvailable: () => true } ) );

describe( '<StructureFilterEmpty />', () => {
	beforeEach( () => {
		sessionStorage.clear();
		( window as LegacyWindow ).elementor = { documents: { getCurrentId: () => 1 } };
		setStructureFilters( { interactions: true, css: false } );
	} );

	afterEach( () => {
		act( () => setFilterResult( { isActive: false, matchCount: 0, isPageEmpty: false } ) );
		delete ( window as LegacyWindow ).elementor;
	} );

	it( 'renders nothing while the filter has matches', () => {
		// Arrange.
		setFilterResult( { isActive: true, matchCount: 2, isPageEmpty: false } );

		// Act.
		renderWithTheme( <StructureFilterEmpty /> );

		// Assert.
		expect( screen.queryByText( 'No matching elements' ) ).not.toBeInTheDocument();
	} );

	it( 'leaves an empty page to the Structure panel own empty state', () => {
		// Arrange.
		setFilterResult( { isActive: true, matchCount: 0, isPageEmpty: true } );

		// Act.
		renderWithTheme( <StructureFilterEmpty /> );

		// Assert.
		expect( screen.queryByText( 'No matching elements' ) ).not.toBeInTheDocument();
	} );

	it( 'explains an empty result and clears the filters', () => {
		// Arrange.
		setFilterResult( { isActive: true, matchCount: 0, isPageEmpty: false } );
		renderWithTheme( <StructureFilterEmpty /> );

		// Act.
		const message = screen.getByText( 'No elements on this page have Interactions.' );
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear filters' } ) );

		// Assert.
		expect( message ).toBeInTheDocument();
		expect( getStructureFilters() ).toEqual( { interactions: false, css: false } );
	} );
} );
