import * as React from 'react';
import { __flushAllInjections as flushAllInjections } from '@elementor/locations';
import { render, screen, within } from '@testing-library/react';

import { injectIntoComponentsTabHeader } from '../../components-tab/components-tab-header-location';
import { ComponentsPanel } from '../components-panel';

jest.mock( '@elementor/editor-elements-panel', () => ( {
	getTab: jest.fn( () => undefined ),
} ) );

jest.mock( '@elementor/editor-panels', () => ( {
	Panel: ( { children }: { children: React.ReactNode } ) => <div>{ children }</div>,
	PanelBody: ( { children }: { children: React.ReactNode } ) => <div>{ children }</div>,
	PanelHeader: ( { children }: { children: React.ReactNode } ) => <header>{ children }</header>,
	PanelHeaderTitle: ( { children }: { children: React.ReactNode } ) => <h2>{ children }</h2>,
} ) );

jest.mock( '../../components-tab/components', () => ( {
	Components: () => <div>Components tab</div>,
} ) );

describe( 'ComponentsPanel', () => {
	afterEach( () => {
		flushAllInjections();
	} );

	it( 'should render the header slot in the panel header, after the title', () => {
		// Arrange.
		const TestAction = () => <button type="button">Angie</button>;
		injectIntoComponentsTabHeader( { id: 'test-action', component: TestAction } );

		// Act.
		render( <ComponentsPanel /> );

		// Assert.
		const header = screen.getByRole( 'banner' );

		expect( within( header ).getByRole( 'heading', { level: 2, name: 'Components' } ) ).toBeInTheDocument();
		expect( within( header ).getByRole( 'button', { name: 'Angie' } ) ).toBeInTheDocument();
		expect( header ).toHaveTextContent( /^Components\s*Angie$/ );
	} );
} );
