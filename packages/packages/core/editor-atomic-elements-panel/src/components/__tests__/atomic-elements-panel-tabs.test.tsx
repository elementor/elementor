import * as React from 'react';
import {
	consumeElementsPanelRestoreTab,
	getPublishedElementsPanelTab,
	setElementsPanelRestoreTab,
} from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

import { useAtomicWidgets } from '../../hooks/use-atomic-widgets';
import { AtomicElementsPanel } from '../atomic-elements-panel';

jest.mock( '../../hooks/use-atomic-widgets' );
jest.mock( '../elements-panel-switcher', () => ( { ElementsPanelSwitcher: () => null } ) );
jest.mock( '@elementor/editor-panels', () => {
	const Passthrough = ( { children }: React.PropsWithChildren ) => <div>{ children }</div>;

	const Main = ( { children }: React.PropsWithChildren ) => <main>{ children }</main>;

	return {
		Panel: Passthrough,
		PanelBody: Main,
		PanelHeader: Passthrough,
		PanelHeaderTitle: Passthrough,
		PanelStickyPromotion: () => <aside>Sticky promotion</aside>,
	};
} );

const widgets = {
	'e-flexbox': { title: 'Flexbox', atomic: true, controls: {} },
	'e-heading': { title: 'Heading', atomic: true, controls: {} },
};

const props = { isBlocked: false, open: jest.fn(), close: jest.fn() };

describe( 'AtomicElementsPanel tabs', () => {
	beforeEach( () => {
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
	} );

	it( 'should render Elements and My Widgets tabs with Elements selected by default', () => {
		render( <AtomicElementsPanel { ...props } /> );

		expect( screen.getByRole( 'region', { name: 'Elements panel notices' } ) ).toBeInTheDocument();

		expect( screen.getAllByRole( 'tab' ).map( ( { textContent } ) => textContent ) ).toEqual( [
			'Elements',
			'My Widgets',
		] );
		expect( screen.getByRole( 'tab', { name: 'Elements' } ) ).toHaveAttribute( 'aria-selected', 'true' );
		expect( screen.getByRole( 'searchbox' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should show only the My Widgets empty state when My Widgets is selected', () => {
		render( <AtomicElementsPanel { ...props } /> );

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		expect( screen.queryByRole( 'region', { name: 'Elements panel notices' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'tab', { name: 'My Widgets' } ) ).toHaveAttribute( 'aria-selected', 'true' );
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'searchbox' ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Layout' } ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Flexbox' } ) ).not.toBeInTheDocument();
		expect( screen.queryByText( /No elements found/ ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Sticky promotion' ) ).toBeInTheDocument();
	} );

	it( 'should keep the Elements search query after switching tabs and back', () => {
		render( <AtomicElementsPanel { ...props } /> );
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'head' } } );

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );
		fireEvent.click( screen.getByRole( 'tab', { name: 'Elements' } ) );

		expect( screen.getByRole( 'searchbox' ) ).toHaveValue( 'head' );
		expect( screen.getByRole( 'button', { name: 'Heading' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Flexbox' } ) ).not.toBeInTheDocument();
	} );

	it( 'should keep collapsed groups collapsed after switching tabs and back', () => {
		render( <AtomicElementsPanel { ...props } /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Layout' } ) );

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );
		fireEvent.click( screen.getByRole( 'tab', { name: 'Elements' } ) );

		expect( screen.getByRole( 'button', { name: 'Layout' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );

	it( 'should restore the Elements scroll position after switching tabs and back', () => {
		render( <AtomicElementsPanel { ...props } /> );
		const scrollContainer = screen.getByRole( 'main' );
		scrollContainer.scrollTop = 120;

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );
		scrollContainer.scrollTop = 0;
		fireEvent.click( screen.getByRole( 'tab', { name: 'Elements' } ) );

		expect( scrollContainer.scrollTop ).toBe( 120 );
	} );

	it( 'should label each tab panel by its tab', () => {
		render( <AtomicElementsPanel { ...props } /> );

		const panel = screen.getByRole( 'tabpanel' );

		expect( panel ).toHaveAttribute( 'aria-labelledby', screen.getByRole( 'tab', { name: 'Elements' } ).id );

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		expect( screen.getByRole( 'tabpanel' ) ).toHaveAttribute(
			'aria-labelledby',
			screen.getByRole( 'tab', { name: 'My Widgets' } ).id
		);
	} );

	it( 'should make the My Widgets tab panel focusable since it has no focusable content', () => {
		render( <AtomicElementsPanel { ...props } /> );

		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		expect( screen.getByRole( 'tabpanel' ) ).toHaveAttribute( 'tabindex', '0' );
	} );

	it( 'should expose stable guided tour anchors on the tabs', () => {
		// Arrange.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'tab', { name: 'Elements' } ) ).toHaveAttribute( 'data-guided-tour', 'elements-tab' );
		expect( screen.getByRole( 'tab', { name: 'My Widgets' } ) ).toHaveAttribute(
			'data-guided-tour',
			'my-widgets-tab'
		);
	} );

	it( 'should open on the restore tab when one is pending, once', () => {
		// Arrange.
		setElementsPanelRestoreTab( 'my-widgets' );

		// Act.
		const { unmount } = render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'tab', { name: 'My Widgets' } ) ).toHaveAttribute( 'aria-selected', 'true' );

		// Act: a later mount has nothing left to restore.
		unmount();
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'tab', { name: 'Elements' } ) ).toHaveAttribute( 'aria-selected', 'true' );
	} );

	it( 'should publish the selected tab', () => {
		// Arrange.
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.click( screen.getByRole( 'tab', { name: 'My Widgets' } ) );

		// Assert.
		expect( getPublishedElementsPanelTab() ).toBe( 'my-widgets' );

		// Cleanup.
		consumeElementsPanelRestoreTab();
	} );
} );
