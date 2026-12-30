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

		const onStatusChange = jest.fn();

		// Act.
		renderWithStore( <CompositeWidgetsSection onStatusChange={ onStatusChange } />, store );

		// Assert.
		expect( screen.getByRole( 'link', { name: 'Unlock with Pro' } ) ).toHaveAttribute(
			'href',
			'https://go.elementor.com/go-pro-custom-widgets/'
		);
		expect( screen.queryByText( 'Card' ) ).not.toBeInTheDocument();
		expect( onStatusChange ).toHaveBeenCalledWith( 'promotion', 0 );
	} );

	it( 'should render nothing and report the empty status when Pro is installed, leaving the list to Pro', () => {
		// Arrange.
		jest.mocked( hasProInstalled ).mockReturnValue( true );
		const store = setupStore( [ createDefinition( buildCompositeWidgetId( 'card', 'site' ), { title: 'Card' } ) ] );
		const onStatusChange = jest.fn();

		// Act.
		const { container } = renderWithStore( <CompositeWidgetsSection onStatusChange={ onStatusChange } />, store );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
		expect( onStatusChange ).toHaveBeenCalledWith( 'empty', 0 );
	} );
} );
