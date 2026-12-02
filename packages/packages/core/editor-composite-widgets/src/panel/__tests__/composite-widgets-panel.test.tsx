import * as React from 'react';
import { renderWithStore } from 'test-utils';
import { getTab } from '@elementor/editor-elements-panel';
import { screen } from '@testing-library/react';

import { CompositeWidgetsPanel } from '../composite-widgets-panel';
import { setupStore } from './panel-definitions-fixture';

jest.mock( '@elementor/editor-elements-panel', () => ( { getTab: jest.fn() } ) );
jest.mock( '@elementor/editor-panels', () => ( {
	Panel: ( { children }: React.PropsWithChildren ) => <div>{ children }</div>,
	PanelHeader: ( { children }: React.PropsWithChildren ) => <div>{ children }</div>,
	PanelHeaderTitle: ( { children }: React.PropsWithChildren ) => <div>{ children }</div>,
	PanelBody: ( { children }: React.PropsWithChildren ) => <div>{ children }</div>,
} ) );

describe( 'CompositeWidgetsPanel', () => {
	it( 'should render the registered tab override', () => {
		// Arrange.
		jest.mocked( getTab ).mockReturnValue( {
			label: 'Saved widgets',
			priority: 1,
			component: () => <span>extended tab</span>,
		} );

		// Act.
		renderWithStore( <CompositeWidgetsPanel />, setupStore( [] ) );

		// Assert.
		expect( getTab ).toHaveBeenCalledWith( 'composite-widgets' );
		expect( screen.getByText( 'extended tab' ) ).toBeInTheDocument();
	} );

	it( 'should fall back to the core tab', () => {
		// Arrange.
		jest.mocked( getTab ).mockReturnValue( null );

		// Act.
		renderWithStore( <CompositeWidgetsPanel />, setupStore( [] ) );

		// Assert.
		expect( screen.getByText( 'No saved widgets yet.' ) ).toBeInTheDocument();
	} );
} );
