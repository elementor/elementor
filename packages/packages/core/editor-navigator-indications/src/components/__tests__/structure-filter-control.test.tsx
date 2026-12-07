import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, fireEvent, screen } from '@testing-library/react';

import { resetLegacyWindow, setupLegacyWindow } from '../../__tests__/test-helpers';
import { PREFERENCE_KEYS } from '../../store/indication-visibility';
import { getStructureFilters, setStructureFilters } from '../../store/structure-filters';
import { StructureFilterControl } from '../structure-filter-control';

jest.mock( '@elementor/editor-documents', () => ( { getCurrentDocument: () => ( { id: 1 } ) } ) );

const openPopover = () => {
	fireEvent.click( screen.getByRole( 'button', { name: 'Structure filters and indicators' } ) );
};

describe( '<StructureFilterControl />', () => {
	beforeEach( () => {
		sessionStorage.clear();
		setupLegacyWindow();
		setStructureFilters( { interactions: false, css: false } );
	} );

	afterEach( () => {
		resetLegacyWindow();
	} );

	it( 'opens the filters popover from the header button', () => {
		// Arrange.
		renderWithTheme( <StructureFilterControl /> );

		// Act.
		openPopover();

		// Assert.
		expect( screen.getByText( 'Show indications' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Filter structure items' ) ).toBeInTheDocument();
	} );

	it( 'filters the structure by the checked kind', () => {
		// Arrange.
		renderWithTheme( <StructureFilterControl /> );
		openPopover();

		// Act.
		fireEvent.click( screen.getAllByRole( 'checkbox', { name: 'Interactions' } ).at( -1 ) as HTMLElement );

		// Assert.
		expect( getStructureFilters() ).toEqual( { interactions: true, css: false } );
		// The open popover hides the rest of the page from the accessibility tree.
		expect( screen.getByRole( 'button', { name: 'Structure filters active', hidden: true } ) ).toBeInTheDocument();
	} );

	it( 'saves indication visibility to the user preferences', () => {
		// Arrange.
		const { preferencesModel } = setupLegacyWindow();
		renderWithTheme( <StructureFilterControl /> );
		openPopover();

		// Act.
		// The first "Custom CSS" control is the indication switch; the second is the filter checkbox.
		fireEvent.click( screen.getAllByRole( 'checkbox', { name: 'Custom CSS' } )[ 0 ] );

		// Assert.
		expect( preferencesModel.set ).toHaveBeenCalledWith( PREFERENCE_KEYS.css, '' );
	} );

	it( 'offers no Custom CSS options without Custom CSS access', () => {
		// Arrange.
		setupLegacyWindow( { isCustomCssAvailable: false } );
		renderWithTheme( <StructureFilterControl /> );

		// Act.
		openPopover();

		// Assert.
		expect( screen.queryByText( 'Custom CSS' ) ).not.toBeInTheDocument();
	} );

	it( 'clears all filters', () => {
		// Arrange.
		act( () => setStructureFilters( { interactions: true, css: true } ) );
		renderWithTheme( <StructureFilterControl /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Structure filters active' } ) );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear all' } ) );

		// Assert.
		expect( getStructureFilters() ).toEqual( { interactions: false, css: false } );
	} );
} );
