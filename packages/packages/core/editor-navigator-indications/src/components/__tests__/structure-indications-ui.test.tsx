import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act, screen } from '@testing-library/react';

import { connectStructureFilter } from '../../filter-sync';
import { type NavigatorLayout } from '../../legacy/types';
import { useNavigatorLayout } from '../../store/navigator-layout';
import { StructureIndicationsUI } from '../structure-indications-ui';

jest.mock( '../../filter-sync', () => ( { connectStructureFilter: jest.fn() } ) );
jest.mock( '../../store/navigator-layout', () => ( { useNavigatorLayout: jest.fn() } ) );
jest.mock( '../structure-filter-control', () => ( { StructureFilterControl: () => <span>filter control</span> } ) );
jest.mock( '../structure-filter-empty', () => ( { StructureFilterEmpty: () => <span>empty state</span> } ) );

const createLayout = () => {
	const header = document.createElement( 'span' );
	const footer = document.createElement( 'div' );
	document.body.append( header, footer );

	return {
		header,
		footer,
		layout: {
			getHeaderActionsElement: () => header,
			getElementsFooterElement: () => footer,
		} as unknown as NavigatorLayout,
	};
};

describe( '<StructureIndicationsUI />', () => {
	afterEach( () => {
		document.body.innerHTML = '';
		jest.clearAllMocks();
	} );

	it( 'renders nothing while the Structure panel is not showing', () => {
		// Arrange.
		jest.mocked( useNavigatorLayout ).mockReturnValue( null );

		// Act.
		renderWithTheme( <StructureIndicationsUI /> );

		// Assert.
		expect( screen.queryByText( 'filter control' ) ).not.toBeInTheDocument();
		expect( connectStructureFilter ).not.toHaveBeenCalled();
	} );

	it( 'connects the filter while mounted, and cleans up after', () => {
		// Arrange.
		const { header, layout } = createLayout();
		const disconnect = jest.fn();
		jest.mocked( useNavigatorLayout ).mockReturnValue( layout );
		jest.mocked( connectStructureFilter ).mockReturnValue( disconnect );

		// Act.
		const { unmount } = renderWithTheme( <StructureIndicationsUI /> );
		act( () => unmount() );

		// Assert.
		expect( header ).toBeEmptyDOMElement();
		expect( connectStructureFilter ).toHaveBeenCalledWith( layout );
		expect( disconnect ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'places the control in the header and the empty state below the elements', () => {
		// Arrange.
		const { header, footer, layout } = createLayout();
		jest.mocked( useNavigatorLayout ).mockReturnValue( layout );

		// Act.
		renderWithTheme( <StructureIndicationsUI /> );

		// Assert.
		expect( header ).toHaveTextContent( 'filter control' );
		expect( footer ).toHaveTextContent( 'empty state' );
	} );
} );
