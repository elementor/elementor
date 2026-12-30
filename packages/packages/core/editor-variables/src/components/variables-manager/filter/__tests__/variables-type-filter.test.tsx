import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, within } from '@testing-library/react';

import { ActiveTypeFilters } from '../active-type-filters';
import { VariablesTypeFilter } from '../variables-type-filter';

const options = [
	{ type: 'color', label: 'Color', count: 3 },
	{ type: 'font', label: 'Font', count: 0 },
	{ type: 'size', label: 'Size', count: 2 },
];

describe( 'VariablesTypeFilter', () => {
	const renderAndOpen = ( selectedTypes: string[] ) => {
		const onChange = jest.fn();

		renderWithTheme(
			<VariablesTypeFilter options={ options } selectedTypes={ selectedTypes } onChange={ onChange } />
		);
		fireEvent.click( screen.getByRole( 'button', { name: 'Filters' } ) );

		return { onChange };
	};

	it( 'should list every type with its count and checked state', () => {
		// Arrange & Act
		renderAndOpen( [ 'size' ] );

		// Assert
		const rows = screen.getAllByRole( 'menuitem' );

		expect( screen.getByText( 'Filters' ) ).toBeInTheDocument();
		expect( rows.map( ( row ) => row.textContent ) ).toEqual( [ 'Color3', 'Font0', 'Size2' ] );
		expect( within( rows[ 0 ] ).getByRole( 'checkbox' ) ).not.toBeChecked();
		expect( within( rows[ 2 ] ).getByRole( 'checkbox' ) ).toBeChecked();
	} );

	it( 'should add a type to the current selection', () => {
		// Arrange
		const { onChange } = renderAndOpen( [ 'color' ] );

		// Act
		fireEvent.click( screen.getByText( 'Font' ) );

		// Assert
		expect( onChange ).toHaveBeenCalledWith( [ 'color', 'font' ] );
	} );

	it( 'should toggle a selected type off once when its checkbox is clicked', () => {
		// Arrange
		const { onChange } = renderAndOpen( [ 'color', 'font' ] );

		// Act
		fireEvent.click( screen.getByRole( 'checkbox', { name: 'Color' } ) );

		// Assert
		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( [ 'font' ] );
	} );

	it( 'should clear all selected types', () => {
		// Arrange
		const { onChange } = renderAndOpen( [ 'color', 'font' ] );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear all' } ) );

		// Assert
		expect( onChange ).toHaveBeenCalledWith( [] );
	} );

	it( 'should not show the clear action when no filter is active', () => {
		// Arrange & Act
		renderAndOpen( [] );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Clear all' } ) ).not.toBeInTheDocument();
	} );
} );

describe( 'ActiveTypeFilters', () => {
	it( 'should render nothing when no filter is active', () => {
		// Arrange & Act
		renderWithTheme( <ActiveTypeFilters options={ options } selectedTypes={ [] } onChange={ jest.fn() } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Clear Filters' } ) ).not.toBeInTheDocument();
	} );

	it( 'should show only active types and clear them', () => {
		// Arrange
		const onChange = jest.fn();
		renderWithTheme(
			<ActiveTypeFilters options={ options } selectedTypes={ [ 'color', 'size' ] } onChange={ onChange } />
		);

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear Filters' } ) );

		// Assert
		expect( screen.getByText( 'Color' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Size' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Font' ) ).not.toBeInTheDocument();
		expect( onChange ).toHaveBeenCalledWith( [] );
	} );
} );
