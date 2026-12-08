import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, fireEvent, screen } from '@testing-library/react';

import { isCustomCssAvailable } from '../../config';
import { setIndicationShown } from '../../legacy/preferences';
import { type LegacyWindow } from '../../legacy/types';
import { setFilterResult } from '../../store/filter-result';
import { getStructureFilters, setStructureFilters } from '../../store/structure-filters';
import { StructureFilterControl } from '../structure-filter-control';

jest.mock( '../../config', () => ( { isCustomCssAvailable: jest.fn() } ) );
jest.mock( '../../legacy/preferences', () => ( {
	...jest.requireActual( '../../legacy/preferences' ),
	setIndicationShown: jest.fn(),
} ) );

const openPopover = () => {
	fireEvent.click( screen.getByRole( 'button', { name: 'Structure filters and indicators' } ) );
};

describe( '<StructureFilterControl />', () => {
	beforeEach( () => {
		sessionStorage.clear();
		( window as LegacyWindow ).elementor = { documents: { getCurrentId: () => 1 }, getPreferences: () => 'yes' };
		jest.mocked( isCustomCssAvailable ).mockReturnValue( true );
		setStructureFilters( { interactions: false, css: false } );
	} );

	afterEach( () => {
		act( () => setFilterResult( { isActive: false, matchCount: 0, isPageEmpty: false } ) );
		delete ( window as LegacyWindow ).elementor;
		jest.clearAllMocks();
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
		// The last "Interactions" control is the filter checkbox; the first is the indication switch.
		fireEvent.click( screen.getAllByRole( 'checkbox', { name: 'Interactions' } ).at( -1 ) as HTMLElement );

		// Assert.
		expect( getStructureFilters() ).toEqual( { interactions: true, css: false } );
		// The open popover hides the rest of the page from the accessibility tree.
		expect( screen.getByRole( 'button', { name: 'Structure filters active', hidden: true } ) ).toBeInTheDocument();
	} );

	it( 'disables the filter on an empty page, and keeps the indication switches', () => {
		// Arrange.
		setFilterResult( { isActive: false, matchCount: 0, isPageEmpty: true } );
		renderWithTheme( <StructureFilterControl /> );

		// Act.
		openPopover();
		const [ indicationSwitch, filterCheckbox ] = screen.getAllByRole( 'checkbox', { name: 'Interactions' } );

		// Assert.
		expect( indicationSwitch ).toBeEnabled();
		expect( filterCheckbox ).toBeDisabled();
	} );

	it( 'saves indication visibility to the user preferences', () => {
		// Arrange.
		renderWithTheme( <StructureFilterControl /> );
		openPopover();

		// Act.
		fireEvent.click( screen.getAllByRole( 'checkbox', { name: 'Custom CSS' } )[ 0 ] );

		// Assert.
		expect( setIndicationShown ).toHaveBeenCalledWith( 'css', false );
	} );

	it( 'offers no Custom CSS options without Custom CSS access', () => {
		// Arrange.
		jest.mocked( isCustomCssAvailable ).mockReturnValue( false );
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
