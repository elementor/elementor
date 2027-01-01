import * as React from 'react';
import { injectIntoElementsTabActions, injectIntoMyWidgetsTabActions } from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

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

const ElementsAction = () => <button>Elements action</button>;
const MyWidgetsAction = () => <button>My Widgets action</button>;

describe( 'AtomicElementsPanel injected actions', () => {
	beforeEach( () => {
		jest.mocked( useAtomicWidgets ).mockReturnValue( {} );
	} );

	it( 'should show an injected action only in the Elements tab', () => {
		// Arrange.
		injectIntoElementsTabActions( { id: 'test', component: ElementsAction } );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Elements action' } ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		// Assert.
		expect( screen.queryByRole( 'button', { name: 'Elements action' } ) ).not.toBeInTheDocument();
	} );

	it( 'should show an injected action in the My Widgets tab when the tab is empty', () => {
		// Arrange.
		injectIntoMyWidgetsTabActions( { id: 'test', component: MyWidgetsAction } );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeVisible();
		expect( screen.getByRole( 'button', { name: 'My Widgets action' } ) ).toBeInTheDocument();
	} );

	it( 'should not show any action when nothing is injected', () => {
		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );
} );
