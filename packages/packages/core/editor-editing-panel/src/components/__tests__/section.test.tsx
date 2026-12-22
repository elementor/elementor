import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { Section } from '../section';

jest.mock( '../../hooks/use-state-by-element', () => ( {
	useStateByElement: ( _key: string, initialValue: boolean ) =>
		jest.requireActual( 'react' ).useState( initialValue ),
} ) );

const SECTION_TITLE = 'Typography';

describe( 'Section', () => {
	it( 'does not toggle the section when a title action is clicked', () => {
		// Arrange.
		const onActionClick = jest.fn();
		render(
			<Section
				title={ SECTION_TITLE }
				titleActions={
					<button type="button" onClick={ onActionClick }>
						Action
					</button>
				}
			>
				<span>Content</span>
			</Section>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Action' } ) );

		// Assert.
		expect( onActionClick ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByText( 'Content' ) ).not.toBeInTheDocument();
	} );

	it( 'toggles the section when the header is clicked', () => {
		// Arrange.
		render(
			<Section title={ SECTION_TITLE }>
				<span>Content</span>
			</Section>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } ) );

		// Assert.
		expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
	} );

	it( 'opens and scrolls to the section when it is revealed', () => {
		// Arrange.
		const onRevealed = jest.fn();
		const scrollIntoView = jest.fn();
		window.HTMLElement.prototype.scrollIntoView = scrollIntoView;

		// Act.
		render(
			<Section title={ SECTION_TITLE } reveal onRevealed={ onRevealed }>
				<span>Content</span>
			</Section>
		);

		// Assert.
		expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
		expect( scrollIntoView ).toHaveBeenCalled();
		expect( onRevealed ).toHaveBeenCalled();
	} );

	it( 'reveals once per request, however often it re-renders', () => {
		// Arrange.
		const scrollIntoView = jest.fn();
		window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
		const onRevealed = jest.fn();
		const { rerender } = render(
			<Section title={ SECTION_TITLE } reveal onRevealed={ () => onRevealed() }>
				<span>Content</span>
			</Section>
		);

		// Act.
		rerender(
			<Section title={ SECTION_TITLE } reveal onRevealed={ () => onRevealed() }>
				<span>Content</span>
			</Section>
		);

		// Assert.
		expect( scrollIntoView ).toHaveBeenCalledTimes( 1 );
		expect( onRevealed ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'scrolls to a disabled section when it is revealed, without opening it', () => {
		// Arrange.
		const onRevealed = jest.fn();
		window.HTMLElement.prototype.scrollIntoView = jest.fn();

		// Act.
		render(
			<Section
				title={ SECTION_TITLE }
				action={ { component: <span>Upgrade</span>, onClick: jest.fn() } }
				reveal
				onRevealed={ onRevealed }
			>
				<span>Content</span>
			</Section>
		);

		// Assert.
		expect( screen.queryByText( 'Content' ) ).not.toBeInTheDocument();
		expect( onRevealed ).toHaveBeenCalled();
	} );

	it( 'renders the header action beside the header, so clicking it does not toggle the section', () => {
		// Arrange.
		const onActionClick = jest.fn();
		render(
			<Section
				title={ SECTION_TITLE }
				headerAction={
					<button type="button" onClick={ onActionClick }>
						Hide
					</button>
				}
			>
				<span>Content</span>
			</Section>
		);
		const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );
		const action = screen.getByRole( 'button', { name: 'Hide' } );

		// Act.
		fireEvent.click( action );

		// Assert.
		expect( header ).not.toContainElement( action );
		expect( onActionClick ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByText( 'Content' ) ).not.toBeInTheDocument();
	} );

	it( 'keeps a section that is not collapsible closed and out of the tab order', () => {
		// Arrange.
		render(
			<Section title={ SECTION_TITLE } defaultExpanded collapsible={ false }>
				<span>Content</span>
			</Section>
		);
		const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );

		// Act.
		fireEvent.click( header );

		// Assert.
		expect( header ).toHaveAttribute( 'tabindex', '-1' );
		expect( header ).not.toHaveAttribute( 'aria-controls' );
		expect( screen.queryByText( 'Content' ) ).not.toBeInTheDocument();
	} );
} );
