import * as React from 'react';
import { __flushAllInjections as flushAllInjections } from '@elementor/locations';
import { render, screen } from '@testing-library/react';

import { DefaultStylesHeaderSlot, injectIntoDefaultStylesHeader } from '../default-styles-header-location';

describe( 'default styles header location', () => {
	afterEach( () => {
		flushAllInjections();
	} );

	it( 'should render injected items with the selected tag', () => {
		// Arrange.
		const TestAction = ( { tag }: { tag: string } ) => <button type="button">{ `Angie ${ tag }` }</button>;
		injectIntoDefaultStylesHeader( { id: 'test-action', component: TestAction } );

		// Act.
		render( <DefaultStylesHeaderSlot tag="h1" /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Angie h1' } ) ).toBeInTheDocument();
	} );

	it( 'should render nothing when nothing is injected', () => {
		// Act.
		const { container } = render( <DefaultStylesHeaderSlot tag="h1" /> );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
	} );
} );
