import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { useAtomicWidgets } from '../../hooks/use-atomic-widgets';
import { AtomicElementsPanel } from '../atomic-elements-panel';

jest.mock( '../../hooks/use-atomic-widgets' );
jest.mock( '../elements-panel-switcher', () => ( { ElementsPanelSwitcher: () => null } ) );
jest.mock( '@elementor/editor-panels', () => {
	const Passthrough = ( { children }: React.PropsWithChildren ) => <div>{ children }</div>;

	const Main = ( { children, className }: React.PropsWithChildren< { className?: string } > ) => (
		<main className={ className }>{ children }</main>
	);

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
	'e-form-input': { title: 'Input', atomic: true, controls: {}, categories: [ 'atomic-form' ] },
};

const props = { isBlocked: false, open: jest.fn(), close: jest.fn() };

function getGroupWrapper( name: string ) {
	return screen.getByRole( 'button', { name } ).parentElement as HTMLElement;
}

describe( 'AtomicElementsPanel groups', () => {
	it( 'should render a labeled group per non-empty category with its tiles', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getAllByRole( 'button', { expanded: true } ).map( ( { textContent } ) => textContent ) ).toEqual(
			[ 'Layout', 'Content', 'Form' ]
		);
		expect( screen.getByRole( 'button', { name: 'Flexbox' } ) ).toBeInTheDocument();
	} );

	it( 'should collapse and expand a group and update aria-expanded', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );
		const header = screen.getByRole( 'button', { name: 'Layout' } );

		// Act.
		fireEvent.click( header );

		// Assert.
		expect( header ).toHaveAttribute( 'aria-expanded', 'false' );

		// Act.
		fireEvent.click( header );

		// Assert.
		expect( header ).toHaveAttribute( 'aria-expanded', 'true' );
	} );

	it( 'should render the empty state when there are no eligible widgets', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( {} );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByText( 'No atomic elements available.' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { expanded: true } ) ).not.toBeInTheDocument();
	} );

	it( 'should divide the groups from each other, but not after the last group', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		const [ layout, content, form ] = [ 'Layout', 'Content', 'Form' ].map( getGroupWrapper );

		expect( getComputedStyle( layout ).borderBottomWidth ).toBe( '1px' );
		expect( getComputedStyle( content ).borderBottomWidth ).toBe( '1px' );
		expect( getComputedStyle( form ).borderBottomWidth ).not.toBe( '1px' );
	} );

	it( 'should fade the panel body in when it opens', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'main' ) ).toHaveClass( 'e-elements-panel-enter' );
	} );

	it( 'should not show a panel title', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.queryByRole( 'heading', { level: 2 } ) ).not.toBeInTheDocument();
	} );
} );

describe( 'AtomicElementsPanel search', () => {
	afterEach( () => {
		delete ( window as unknown as { elementor?: unknown } ).elementor;
	} );

	it( 'should filter tiles by title and hide empty groups', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'HEAD' } } );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Heading' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Flexbox' } ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Layout' } ) ).not.toBeInTheDocument();
	} );

	it( 'should match by keyword', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( {
			'e-heading': { title: 'Heading', atomic: true, controls: {}, keywords: [ 'title' ] },
		} as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'title' } } );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Heading' } ) ).toBeInTheDocument();
	} );

	it( 'should show a no-results message, and restore the list when cleared', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'zzz' } } );

		// Assert.
		expect( screen.getAllByText( /No elements found/ ).length ).toBeGreaterThan( 0 );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: '' } } );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Layout' } ) ).toBeInTheDocument();
	} );

	it( 'should show the "nothing matched" state with the query and clear the search from it', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'pricing' } } );

		// Assert.
		expect( screen.getByText( 'Sorry, nothing matched' ) ).toBeInTheDocument();
		expect( screen.getByText( 'pricing' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Try something else.' ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear & try again' } ) );

		// Assert.
		expect( screen.getByRole( 'searchbox' ) ).toHaveValue( '' );
		expect( screen.getByRole( 'button', { name: 'Layout' } ) ).toBeInTheDocument();
	} );

	it( 'should clear the search with the clear button in the search field', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );
		expect( screen.queryByRole( 'button', { name: 'Clear' } ) ).not.toBeInTheDocument();
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'head' } } );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear' } ) );

		// Assert.
		expect( screen.getByRole( 'searchbox' ) ).toHaveValue( '' );
	} );

	it( 'should match by widget type', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'e-flex' } } );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Flexbox' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Heading' } ) ).not.toBeInTheDocument();
	} );

	it( 'should announce the results count', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'e-' } } );

		// Assert.
		expect( screen.getByRole( 'status' ) ).toHaveTextContent( '3 elements found.' );
	} );

	it( 'should keep a matching locked tile in the results', () => {
		// Arrange.
		( window as unknown as { elementor: unknown } ).elementor = {
			config: {
				atomicWidgetPromotions: [
					{ type: 'pro', widgets: [ { name: 'e-pro-carousel', title: 'Pro Carousel', categories: '[]' } ] },
				],
			},
		};
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'carousel' } } );

		// Assert.
		expect( screen.getAllByRole( 'button', { name: /Pro Carousel/ } ) ).toHaveLength( 1 );
		expect( screen.queryByRole( 'button', { name: 'Flexbox' } ) ).not.toBeInTheDocument();
	} );

	it( 'should use the singular form for a single result', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'flexbox' } } );

		// Assert.
		expect( screen.getByRole( 'status' ) ).toHaveTextContent( '1 element found.' );
	} );

	it( 'should show matches of a collapsed group while searching', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Layout' } ) );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'flexbox' } } );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Flexbox' } ) ).toBeInTheDocument();
	} );

	it( 'should clear the search on Escape', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );
		render( <AtomicElementsPanel { ...props } /> );
		const input = screen.getByRole( 'searchbox' );
		fireEvent.change( input, { target: { value: 'flexbox' } } );

		// Act.
		fireEvent.keyDown( input, { key: 'Escape' } );

		// Assert.
		expect( input ).toHaveValue( '' );
	} );

	it( 'should use a short "Search…" placeholder', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		expect( screen.getByRole( 'searchbox' ) ).toHaveAttribute( 'placeholder', 'Search…' );
	} );

	it( 'should mark the search area as atomic, so only it gets the rounded styling', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		// eslint-disable-next-line testing-library/no-node-access -- the area is a plain wrapper with no accessible role.
		expect( screen.getByRole( 'searchbox' ).closest( '#elementor-panel-elements-search-area' ) ).toHaveClass(
			'e-atomic-elements-search'
		);
	} );
} );

describe( 'AtomicElementsPanel sticky promotion', () => {
	it( 'should render the sticky promotion after the panel body, outside the scrolling list', () => {
		// Arrange.
		jest.mocked( useAtomicWidgets ).mockReturnValue( widgets as never );

		// Act.
		render( <AtomicElementsPanel { ...props } /> );

		// Assert.
		const promotion = screen.getByRole( 'complementary' );
		expect( promotion ).toHaveTextContent( 'Sticky promotion' );
		expect( screen.getByRole( 'main' ) ).not.toContainElement( promotion );
	} );
} );
