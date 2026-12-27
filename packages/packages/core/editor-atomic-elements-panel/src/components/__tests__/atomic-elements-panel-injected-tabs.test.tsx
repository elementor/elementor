import * as React from 'react';
import { __resetInjectedTabs, injectTab } from '@elementor/editor-elements-panel';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { useAtomicWidgets } from '../../hooks/use-atomic-widgets';
import { AtomicElementsPanel } from '../atomic-elements-panel';

jest.mock( '../../hooks/use-atomic-widgets' );
jest.mock( '../elements-panel-switcher', () => ( { ElementsPanelSwitcher: () => null } ) );
jest.mock( '@elementor/editor-panels', () => {
	const Passthrough = ( { children }: React.PropsWithChildren ) => <div>{ children }</div>;

	return {
		Panel: Passthrough,
		PanelBody: Passthrough,
		PanelHeader: Passthrough,
		PanelStickyPromotion: () => null,
	};
} );

const props = { isBlocked: false, open: jest.fn(), close: jest.fn() };

describe( 'AtomicElementsPanel injected tabs', () => {
	beforeEach( () => {
		__resetInjectedTabs();
		jest.mocked( useAtomicWidgets ).mockReturnValue( {} );
	} );

	it( 'should show an injected tab and mount its content only when selected', () => {
		// Arrange.
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		act( () => injectTab( { id: 'seo', label: 'SEO', component: () => <p>SEO content</p> } ) );

		// Assert.
		expect( screen.queryByText( 'SEO content' ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'tab', { name: 'SEO' } ) );

		// Assert.
		expect( screen.getByText( 'SEO content' ) ).toBeInTheDocument();
	} );

	it( 'should not show a tab injected only into the legacy panel', () => {
		// Arrange.
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		act( () => {
			injectTab( { id: 'old-only', label: 'Old only', component: () => null, panel: 'legacy' } );
			injectTab( { id: 'new-only', label: 'New only', component: () => null, panel: 'atomic' } );
		} );

		// Assert.
		expect( screen.queryByRole( 'tab', { name: 'Old only' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'tab', { name: 'New only' } ) ).toBeInTheDocument();
	} );
} );
