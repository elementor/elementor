import * as React from 'react';
import { render, screen } from '@testing-library/react';

import PanelStickyPromotion from '../panel-sticky-promotion';

describe( 'PanelStickyPromotion', () => {
	afterEach( () => {
		delete ( window as unknown as { elementor?: unknown } ).elementor;
	} );

	it( 'should render the promotion message and upgrade link from the editor config', () => {
		// Arrange.
		( window as unknown as { elementor: unknown } ).elementor = {
			config: {
				editingPanelStickyPromotion: {
					message: 'Access Pro for up to 40% off.',
					button_text: 'Upgrade now',
					url: 'https://go.elementor.com/sticky-panel/',
				},
			},
		};

		// Act.
		render( <PanelStickyPromotion /> );

		// Assert.
		const link = screen.getByRole( 'link', { name: 'Upgrade now' } );
		expect( link ).toHaveAttribute( 'href', 'https://go.elementor.com/sticky-panel/' );
		expect( link ).toHaveAttribute( 'target', '_blank' );
		expect( link ).toHaveAttribute( 'rel', 'noreferrer' );
		expect( screen.getByText( 'Access Pro for up to 40% off.', { exact: false } ) ).toContainElement( link );
	} );

	it.each( [
		[ 'missing', {} ],
		[ 'null', { editingPanelStickyPromotion: null } ],
	] )( 'should render nothing when the promotion is %s', ( _, config ) => {
		// Arrange.
		( window as unknown as { elementor: unknown } ).elementor = { config };

		// Act.
		const { container } = render( <PanelStickyPromotion /> );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
	} );
} );
