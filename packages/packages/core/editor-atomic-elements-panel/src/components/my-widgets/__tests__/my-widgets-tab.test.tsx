import * as React from 'react';
import { getMyWidgetsSections } from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

import { MyWidgetsTab } from '../my-widgets-tab';

jest.mock( '@elementor/editor-elements-panel', () => ( { getMyWidgetsSections: jest.fn() } ) );

const SavedWidgets = () => <p>Saved widgets list</p>;

describe( 'MyWidgetsTab', () => {
	it( 'should render the empty state when no section is registered', () => {
		// Arrange.
		jest.mocked( getMyWidgetsSections ).mockReturnValue( [] );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
	} );

	it( 'should render each registered section under its title', () => {
		// Arrange.
		jest.mocked( getMyWidgetsSections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( screen.getByText( 'Saved widgets list' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should collapse a section when its title is clicked', () => {
		// Arrange.
		jest.mocked( getMyWidgetsSections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );
		render( <MyWidgetsTab /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'My Elements' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );
} );
