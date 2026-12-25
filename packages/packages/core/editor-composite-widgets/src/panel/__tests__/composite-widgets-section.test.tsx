import * as React from 'react';
import { buildCompositeWidgetId, renderWithStore } from 'test-utils';
import { hasProInstalled } from '@elementor/utils';
import { screen } from '@testing-library/react';

import { CompositeWidgetsSection } from '../composite-widgets-section';
import { createDefinition, setupStore } from './panel-definitions-fixture';

jest.mock( '@elementor/utils', () => ( {
	...jest.requireActual( '@elementor/utils' ),
	hasProInstalled: jest.fn(),
} ) );

describe( 'CompositeWidgetsSection', () => {
	it( 'should render only the upgrade promo when Pro is not installed', () => {
		// Arrange.
		jest.mocked( hasProInstalled ).mockReturnValue( false );
		const store = setupStore( [ createDefinition( buildCompositeWidgetId( 'card', 'site' ), { title: 'Card' } ) ] );

		// Act.
		renderWithStore( <CompositeWidgetsSection />, store );

		// Assert.
		expect( screen.getByRole( 'link', { name: 'Upgrade now' } ) ).toHaveAttribute(
			'href',
			'https://go.elementor.com/go-pro-saved-widgets/'
		);
		expect( screen.queryByText( 'Card' ) ).not.toBeInTheDocument();
	} );

	it( 'should render the saved widgets when Pro is installed', () => {
		// Arrange.
		jest.mocked( hasProInstalled ).mockReturnValue( true );
		const store = setupStore( [ createDefinition( buildCompositeWidgetId( 'card', 'site' ), { title: 'Card' } ) ] );

		// Act.
		renderWithStore( <CompositeWidgetsSection />, store );

		// Assert.
		expect( screen.getByText( 'Card' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'link', { name: 'Upgrade now' } ) ).not.toBeInTheDocument();
	} );

	it( 'should render nothing and report the empty status when Pro is installed and nothing is saved', () => {
		// Arrange.
		jest.mocked( hasProInstalled ).mockReturnValue( true );
		const store = setupStore( [] );

		// Act.
		const onStatusChange = jest.fn();
		const { container } = renderWithStore( <CompositeWidgetsSection onStatusChange={ onStatusChange } />, store );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
		expect( onStatusChange ).toHaveBeenCalledWith( 'empty', 0 );
	} );
} );
