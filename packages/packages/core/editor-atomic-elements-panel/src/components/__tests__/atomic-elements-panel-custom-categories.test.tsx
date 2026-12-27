import * as React from 'react';
import { getWidgetsCache } from '@elementor/editor-elements';
import { render, screen } from '@testing-library/react';

import { ElementsTab } from '../elements-tab';

jest.mock( '@elementor/editor-elements' );

describe( 'ElementsTab custom categories', () => {
	afterEach( () => {
		delete ( window as { elementor?: unknown } ).elementor;
	} );

	it( 'should group widgets of an added category and leave other legacy widgets out', () => {
		// Arrange.
		Object.assign( window, {
			elementor: {
				config: {
					document: {
						panel: {
							elements_categories: {
								general: { title: 'General' },
								'my-plugin': { title: 'My Plugin', isAddedCategory: true },
							},
						},
					},
				},
			},
		} );
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			'my-widget': { title: 'My Widget', categories: [ 'my-plugin' ], controls: {} },
			'legacy-widget': { title: 'Legacy Widget', categories: [ 'general' ], controls: {} },
		} as never );

		// Act.
		render( <ElementsTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Plugin' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'My Widget' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Legacy Widget' } ) ).not.toBeInTheDocument();
	} );

	it( 'should show an empty category that opted out of hiding, collapsed when inactive', () => {
		// Arrange.
		Object.assign( window, {
			elementor: {
				config: {
					document: {
						panel: {
							elements_categories: {
								'my-plugin': {
									title: 'My Plugin',
									isAddedCategory: true,
									active: false,
									hideIfEmpty: false,
								},
								'hidden-when-empty': { title: 'Hidden When Empty', isAddedCategory: true },
							},
						},
					},
				},
			},
		} );
		jest.mocked( getWidgetsCache ).mockReturnValue( {} as never );

		// Act.
		render( <ElementsTab /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'My Plugin' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
		expect( screen.queryByRole( 'button', { name: 'Hidden When Empty' } ) ).not.toBeInTheDocument();
	} );
} );
