import * as React from 'react';
import { useEffect } from 'react';
import {
	injectIntoMyWidgetsTabActions,
	type MyWidgetsSectionProps,
	type MyWidgetsSectionStatus,
	useMyWidgetsSections,
} from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

import { MyWidgetsTab } from '../my-widgets-tab';

jest.mock( '@elementor/editor-elements-panel', () => ( {
	...jest.requireActual( '@elementor/editor-elements-panel' ),
	useMyWidgetsSections: jest.fn(),
} ) );

const SavedWidgets = () => <p>Saved widgets list</p>;

const createReportingSection = ( status: MyWidgetsSectionStatus, resultsCount = 0 ) =>
	function ReportingSection( { onStatusChange }: MyWidgetsSectionProps ) {
		useEffect( () => {
			onStatusChange?.( status, resultsCount );
		}, [ onStatusChange ] );

		return <p>Reporting section</p>;
	};

const mockSection = ( component: React.ComponentType< MyWidgetsSectionProps > ) =>
	jest
		.mocked( useMyWidgetsSections )
		.mockReturnValue( [ { id: 'my-elements', title: 'My Elements', component, priority: 10 } ] );

describe( 'MyWidgetsTab', () => {
	it( 'should render the empty state when no section is registered', () => {
		// Arrange.
		jest.mocked( useMyWidgetsSections ).mockReturnValue( [] );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
	} );

	it( 'should render each registered section under its title', () => {
		// Arrange.
		jest.mocked( useMyWidgetsSections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( screen.getByText( 'Saved widgets list' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should collapse a section when its title is clicked', () => {
		// Arrange.
		jest.mocked( useMyWidgetsSections ).mockReturnValue( [
			{ id: 'my-elements', title: 'My Elements', component: SavedWidgets, priority: 10 },
		] );
		render( <MyWidgetsTab /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'My Elements' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Elements' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );

	it( 'should show the search only when a section reports listed widgets', () => {
		// Arrange.
		mockSection( createReportingSection( 'listed', 3 ) );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByRole( 'searchbox' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should show the empty state without a search when every section is empty', () => {
		// Arrange.
		mockSection( createReportingSection( 'empty' ) );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByText( 'Turn any idea into a reusable widget' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'searchbox' ) ).not.toBeInTheDocument();
	} );

	it( 'should not show a search in the promotion state', () => {
		// Arrange.
		mockSection( createReportingSection( 'promotion' ) );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.queryByRole( 'searchbox' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Turn any idea into a reusable widget' ) ).not.toBeInTheDocument();
	} );

	it( 'should pass the typed query to the sections and announce the results count', () => {
		// Arrange.
		const Section = ( { searchQuery, onStatusChange }: MyWidgetsSectionProps ) => {
			useEffect( () => {
				onStatusChange?.( 'listed', 2 );
			}, [ onStatusChange ] );

			return <p>query: { searchQuery }</p>;
		};
		mockSection( Section );
		render( <MyWidgetsTab /> );

		// Act.
		fireEvent.change( screen.getByRole( 'searchbox' ), { target: { value: 'hero' } } );

		// Assert.
		expect( screen.getByText( 'query: hero' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'status' ) ).toHaveTextContent( '2 elements found.' );
	} );

	it( 'should label the search input with a unique id', () => {
		// Arrange.
		mockSection( createReportingSection( 'listed' ) );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByRole( 'searchbox' ) ).toHaveAccessibleName( 'Search Widget:' );
		expect( screen.getByRole( 'searchbox' ) ).not.toHaveAttribute( 'id', 'elementor-panel-elements-search-input' );
	} );

	it( 'should show an injected action once when no section is registered', () => {
		// Arrange.
		injectIntoMyWidgetsTabActions( { id: 'test', component: () => <button>Injected action</button> } );
		jest.mocked( useMyWidgetsSections ).mockReturnValue( [] );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Injected action' } ) ).toBeInTheDocument();
	} );

	it( 'should show an injected action above the search', () => {
		// Arrange.
		injectIntoMyWidgetsTabActions( { id: 'test', component: () => <button>Injected action</button> } );
		mockSection( createReportingSection( 'listed', 3 ) );

		// Act.
		render( <MyWidgetsTab /> );

		// Assert.
		const action = screen.getByRole( 'button', { name: 'Injected action' } );
		expect( action.compareDocumentPosition( screen.getByRole( 'searchbox' ) ) ).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	} );

	it.each< MyWidgetsSectionStatus >( [ 'listed', 'empty', 'promotion' ] )(
		'should show an injected action once when the section status is %s',
		( status ) => {
			// Arrange.
			injectIntoMyWidgetsTabActions( {
				id: 'test',
				component: () => <button>Injected action</button>,
			} );
			mockSection( createReportingSection( status ) );

			// Act.
			render( <MyWidgetsTab /> );

			// Assert.
			expect( screen.getByRole( 'button', { name: 'Injected action' } ) ).toBeInTheDocument();
		}
	);
} );
