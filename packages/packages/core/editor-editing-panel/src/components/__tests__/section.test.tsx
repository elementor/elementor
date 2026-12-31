import * as React from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { fireEvent, render, screen } from '@testing-library/react';

import { type Removable } from '../removable';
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

	it( 'puts the chevron before the title', () => {
		// Arrange.
		render(
			<Section title={ SECTION_TITLE }>
				<span>Content</span>
			</Section>
		);
		const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );
		// eslint-disable-next-line testing-library/no-node-access -- the chevron is a decorative svg with no accessible role.
		const chevron = header.querySelector( 'svg' ) as SVGElement;

		// Assert.
		expect( chevron ).not.toBeNull();
		expect( chevron.compareDocumentPosition( screen.getByText( SECTION_TITLE ) ) ).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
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

	describe( 'removable', () => {
		const createRemovable = ( isShown: boolean ): Removable => ( { label: 'CTA', isShown, onToggle: jest.fn() } );

		it( 'keeps the section open when its hide button is clicked', () => {
			// Arrange.
			const removable = createRemovable( true );
			render(
				<Section title={ SECTION_TITLE } defaultExpanded removable={ removable }>
					<span>Content</span>
				</Section>
			);
			const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );
			const hideButton = screen.getByRole( 'button', { name: 'Hide cta' } );

			// Act.
			fireEvent.click( hideButton );

			// Assert.
			expect( header ).not.toContainElement( hideButton );
			expect( removable.onToggle ).toHaveBeenCalledTimes( 1 );
			expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
		} );

		it( 'keeps a hidden section closed and out of the tab order', () => {
			// Arrange.
			render(
				<Section title={ SECTION_TITLE } defaultExpanded removable={ createRemovable( false ) }>
					<span>Content</span>
				</Section>
			);
			const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );

			// Act.
			fireEvent.click( header );

			// Assert.
			expect( header ).toHaveAttribute( 'tabindex', '-1' );
			expect( header ).not.toHaveAttribute( 'aria-controls' );
			// eslint-disable-next-line testing-library/no-node-access -- the chevron is a decorative svg with no accessible role.
			expect( header.querySelector( 'svg' ) ).toBeNull();
			expect( screen.queryByText( 'Content' ) ).not.toBeInTheDocument();
		} );

		it( 'keeps the show button out of the header, at its end', () => {
			// Arrange.
			render(
				<Section title={ SECTION_TITLE } removable={ createRemovable( false ) }>
					<span>Content</span>
				</Section>
			);
			const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );
			const showButton = screen.getByRole( 'button', { name: 'Show cta' } );

			// Assert.
			expect( header ).not.toContainElement( showButton );
			expect( header.compareDocumentPosition( showButton ) ).toBe( Node.DOCUMENT_POSITION_FOLLOWING );
		} );

		it( 'opens a collapsed section when it is shown', () => {
			// Arrange.
			const { rerender } = render(
				<Section title={ SECTION_TITLE } removable={ createRemovable( false ) }>
					<span>Content</span>
				</Section>
			);

			// Act.
			fireEvent.click( screen.getByRole( 'button', { name: 'Show cta' } ) );
			rerender(
				<Section title={ SECTION_TITLE } removable={ createRemovable( true ) }>
					<span>Content</span>
				</Section>
			);

			// Assert.
			expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
		} );

		it( 'does not collapse a shown section that has no content', () => {
			// Act.
			render( <Section title={ SECTION_TITLE } defaultExpanded removable={ createRemovable( true ) } /> );

			// Assert.
			expect( screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } ) ).toHaveAttribute(
				'tabindex',
				'-1'
			);
		} );
	} );

	it( 'does not play a ripple when a collapsible header is clicked', () => {
		// Arrange.
		render(
			<ThemeProvider>
				<Section title={ SECTION_TITLE }>
					<span>Content</span>
				</Section>
			</ThemeProvider>
		);
		const header = screen.getByRole( 'button', { name: `${ SECTION_TITLE } section` } );

		// Act.
		fireEvent.mouseDown( header );
		fireEvent.click( header );

		// Assert.
		expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
		// eslint-disable-next-line testing-library/no-node-access -- the ripple is a decorative span with no accessible role.
		expect( header.querySelector( '.MuiTouchRipple-root' ) ).not.toBeInTheDocument();
	} );
} );
