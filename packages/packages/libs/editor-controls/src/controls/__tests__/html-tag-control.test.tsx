import * as React from 'react';
import { createMockPropType, renderControl } from 'test-utils';
import { getPhrasingRestriction, type PhrasingRestriction } from '@elementor/editor-elements';
import { htmlTagPropTypeUtil } from '@elementor/editor-props';
import { fireEvent, screen } from '@testing-library/react';

import { HtmlTagControl } from '../html-tag-control';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: jest.fn( () => 'Flexbox' ),
	getPhrasingRestriction: jest.fn(),
} ) );

const propType = createMockPropType( { kind: 'plain', key: 'html-tag' } );

const CONTAINER_OPTIONS = [
	{ label: 'Div', value: 'div' },
	{ label: 'Section', value: 'section' },
	{ label: 'Nav', value: 'nav' },
	{ label: 'H1', value: 'h1' },
	{ label: 'H2', value: 'h2' },
	{ label: 'Paragraph', value: 'p' },
	{ label: 'Inline (span)', value: 'span' },
	{ label: 'Button', value: 'button' },
];

const NO_RESTRICTION: PhrasingRestriction = { shouldRestrict: false };

function renderTagControl( value: string | null, options = CONTAINER_OPTIONS ) {
	const setValue = jest.fn();

	renderControl( <HtmlTagControl options={ options } context={ { elementId: 'container' } } />, {
		setValue,
		value: value ? htmlTagPropTypeUtil.create( value ) : null,
		bind: 'tag',
		propType,
	} );

	return { setValue, open: () => fireEvent.mouseDown( screen.getByRole( 'combobox' ) ) };
}

describe( 'HtmlTagControl', () => {
	beforeEach( () => {
		jest.mocked( getPhrasingRestriction ).mockReturnValue( NO_RESTRICTION );
	} );

	it( 'lists the layout tags first and keeps the text tags under "Show more"', () => {
		// Arrange.
		const { setValue, open } = renderTagControl( 'div' );

		// Act.
		open();

		// Assert.
		expect( screen.getByRole( 'option', { name: 'Nav' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'option', { name: 'H2' } ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByText( 'Show more' ) );

		// Assert.
		expect( screen.getByRole( 'option', { name: 'H2' } ) ).toBeInTheDocument();
		expect( screen.getByText( 'Show less' ) ).toBeInTheDocument();
		expect( setValue ).not.toHaveBeenCalled();

		// Act.
		fireEvent.click( screen.getByRole( 'option', { name: 'H2' } ) );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( htmlTagPropTypeUtil.create( 'h2' ) );
	} );

	it( 'shows the text tags when Enter is pressed on "Show more"', () => {
		// Arrange.
		const { open } = renderTagControl( 'div' );

		open();

		const row = screen.getByRole( 'option', { name: 'Show more' } );

		// Act.
		row.focus();
		fireEvent.keyDown( row, { key: 'Enter' } );

		// Assert.
		expect( screen.getByRole( 'option', { name: 'Paragraph' } ) ).toBeInTheDocument();
	} );

	it( 'starts collapsed again each time the list opens', () => {
		// Arrange.
		const { open } = renderTagControl( 'div' );

		open();
		fireEvent.click( screen.getByText( 'Show more' ) );

		// Act.
		fireEvent.keyDown( screen.getByRole( 'listbox' ), { key: 'Escape' } );
		open();

		// Assert.
		expect( screen.queryByRole( 'option', { name: 'H2' } ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Show more' ) ).toBeInTheDocument();
	} );

	it( 'shows every tag, with no "Show more", when a text tag is chosen', () => {
		// Arrange.
		const { open } = renderTagControl( 'h2' );

		// Act.
		open();

		// Assert.
		expect( screen.getByRole( 'option', { name: 'H2' } ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Show more' ) ).not.toBeInTheDocument();
	} );

	it( 'shows every tag inside a heading or paragraph container, where only inline tags are allowed', () => {
		// Arrange.
		jest.mocked( getPhrasingRestriction ).mockReturnValue( {
			shouldRestrict: true,
			reason: 'ancestor',
			elementId: 'headline',
			insideButton: false,
		} );

		const { open } = renderTagControl( null );

		// Act.
		open();

		// Assert.
		expect( screen.getByRole( 'option', { name: 'Inline (span)' } ) ).not.toHaveAttribute( 'aria-disabled' );
		expect( screen.getByRole( 'option', { name: 'Div' } ) ).toHaveAttribute( 'aria-disabled', 'true' );
		expect( screen.queryByText( 'Show more' ) ).not.toBeInTheDocument();
	} );

	it( 'keeps a list of text tags only whole', () => {
		// Arrange.
		const { open } = renderTagControl( 'p', [
			{ label: 'p', value: 'p' },
			{ label: 'span', value: 'span' },
		] );

		// Act.
		open();

		// Assert.
		expect( screen.getByRole( 'option', { name: 'span' } ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Show more' ) ).not.toBeInTheDocument();
	} );
} );
