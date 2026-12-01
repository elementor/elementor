import * as React from 'react';
import { render, screen } from '@testing-library/react';

import { MyWidgetsTab } from '../my-widgets-tab';

describe( 'MyWidgetsTab', () => {
	it( 'should render the empty state title and description', () => {
		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'Widgets you create with AI will appear here, ready to use across your site.' )
		).toBeInTheDocument();
	} );

	it( 'should not render any button, search field or tile', () => {
		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'searchbox' ) ).not.toBeInTheDocument();
	} );

	it( 'should render a decorative illustration hidden from assistive tech', () => {
		// Act.
		const { container } = render( <MyWidgetsTab /> );

		// Assert.
		// eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the illustration is a decorative svg with no accessible role.
		expect( container.querySelector( 'svg' ) ).toHaveAttribute( 'aria-hidden', 'true' );
	} );
} );
