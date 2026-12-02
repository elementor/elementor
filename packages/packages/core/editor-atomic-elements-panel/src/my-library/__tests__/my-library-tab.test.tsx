import * as React from 'react';
import { getMyLibrarySections } from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

import { MyLibraryTab } from '../my-library-tab';

jest.mock( '@elementor/editor-elements-panel', () => ( { getMyLibrarySections: jest.fn() } ) );

const SavedWidgets = () => <p>Saved widgets list</p>;

describe( 'MyLibraryTab', () => {
	it( 'should render the empty state when no section is registered', () => {
		// Arrange.
		jest.mocked( getMyLibrarySections ).mockReturnValue( [] );

		// Act.
		render( <MyLibraryTab /> );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
	} );

	it( 'should render each registered section under its title', () => {
		// Arrange.
		jest.mocked( getMyLibrarySections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );

		// Act.
		render( <MyLibraryTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( screen.getByText( 'Saved widgets list' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should collapse a section when its title is clicked', () => {
		// Arrange.
		jest.mocked( getMyLibrarySections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );
		render( <MyLibraryTab /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'My Elements' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );
} );
