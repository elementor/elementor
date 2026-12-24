import * as React from 'react';
import { renderWithStore } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { CompositeWidgetsList } from '../composite-widgets-list';
import { createDefinition, setupStore } from './panel-definitions-fixture';

describe( 'CompositeWidgetsList', () => {
	it( 'should render the stored site widgets', () => {
		// Arrange.
		const store = setupStore( [
			createDefinition( 'site/card', { title: 'Card' } ),
			createDefinition( 'site/hero', { title: 'Hero' } ),
		] );

		// Act.
		renderWithStore( <CompositeWidgetsList />, store );

		// Assert.
		expect( screen.getByText( 'Card' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Hero' ) ).toBeInTheDocument();
	} );

	it( 'should hide archived and built-in widgets', () => {
		// Arrange.
		const store = setupStore( [
			createDefinition( 'site/card', { title: 'Card' } ),
			createDefinition( 'site/old', { title: 'Old', archived: true } ),
			createDefinition( 'elementor/icon-button', { title: 'Icon button', source: 'code' } ),
		] );

		// Act.
		renderWithStore( <CompositeWidgetsList />, store );

		// Assert.
		expect( screen.getByText( 'Card' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Old' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Icon button' ) ).not.toBeInTheDocument();
	} );

	it( 'should hide in-progress site widgets until they are published', () => {
		// Arrange.
		const store = setupStore( [
			createDefinition( 'site/draft', { title: 'Draft', stage: 'in_progress' } ),
			createDefinition( 'site/live', { title: 'Live', stage: 'published' } ),
		] );

		// Act.
		renderWithStore( <CompositeWidgetsList />, store );

		// Assert.
		expect( screen.queryByText( 'Draft' ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Live' ) ).toBeInTheDocument();
	} );

	it( 'should keep non-insertable site widgets listed, so an expired license shows them disabled', () => {
		// Arrange.
		const store = setupStore( [ createDefinition( 'site/locked', { title: 'Locked', insertable: false } ) ] );

		// Act.
		renderWithStore( <CompositeWidgetsList />, store );

		// Assert.
		expect( screen.getByText( 'Locked' ) ).toBeInTheDocument();
	} );

	it( 'should render items through the given renderer', () => {
		// Arrange.
		const store = setupStore( [ createDefinition( 'site/card', { title: 'Card' } ) ] );

		// Act.
		renderWithStore(
			<CompositeWidgetsList renderItem={ ( definition ) => <span>custom { definition.title }</span> } />,
			store
		);

		// Assert.
		expect( screen.getByText( 'custom Card' ) ).toBeInTheDocument();
	} );

	it( 'should filter widgets by title, case-insensitively', () => {
		// Arrange.
		const store = setupStore( [
			createDefinition( 'site/card', { title: 'Card' } ),
			createDefinition( 'site/hero', { title: 'Hero' } ),
		] );

		// Act.
		renderWithStore( <CompositeWidgetsList searchQuery="HER" />, store );

		// Assert.
		expect( screen.queryByText( 'Card' ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Hero' ) ).toBeInTheDocument();
	} );

	it( 'should show the query and a clear action when nothing matches', () => {
		// Arrange.
		const onClearSearch = jest.fn();
		const store = setupStore( [ createDefinition( 'site/card', { title: 'Card' } ) ] );
		renderWithStore( <CompositeWidgetsList searchQuery="zzz" onClearSearch={ onClearSearch } />, store );

		// Act.
		fireEvent.click( screen.getByText( 'Clear & try again' ) );

		// Assert.
		expect( screen.getByText( /zzz/ ) ).toBeInTheDocument();
		expect( onClearSearch ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should render nothing when there are no site widgets', () => {
		// Arrange.
		const store = setupStore( [ createDefinition( 'elementor/icon-button', { source: 'code' } ) ] );

		// Act.
		const { container } = renderWithStore( <CompositeWidgetsList />, store );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
	} );
} );
