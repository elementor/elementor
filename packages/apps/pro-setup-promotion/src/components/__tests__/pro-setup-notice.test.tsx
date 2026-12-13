import * as React from 'react';
import { dispatchRouteOpen, dispatchV1ReadyEvent } from 'test-utils';
import { ELEMENTS_PANEL_SELECTION, setElementsPanelSelection } from '@elementor/editor-elements-panel';
import { act, render, screen } from '@testing-library/react';

import { ATOMIC_PANEL_ROUTE, isWidgetsPanelActive } from '../../utils/is-widgets-panel-active';
import { ProSetupNotice } from '../pro-setup-notice';

jest.mock( '../../utils/is-widgets-panel-active', () => ( {
	...jest.requireActual( '../../utils/is-widgets-panel-active' ),
	isWidgetsPanelActive: jest.fn(),
} ) );

jest.mock( '../pro-setup-panel-promo', () => ( {
	ProSetupPanelPromo: () => <div>Pro setup promo</div>,
} ) );

describe( 'ProSetupNotice', () => {
	beforeEach( () => {
		window.elementor = { config: { proSetupPromotion: {} } } as never;
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( true );
		dispatchV1ReadyEvent();
	} );

	it( 'renders the promo while the widgets panel is active', () => {
		// Act.
		render( <ProSetupNotice /> );

		// Assert.
		expect( screen.getByText( 'Pro setup promo' ) ).toBeInTheDocument();
	} );

	it( 'renders nothing without the promotion config', () => {
		// Arrange.
		window.elementor = { config: {} } as never;

		// Act.
		render( <ProSetupNotice /> );

		// Assert.
		expect( screen.queryByText( 'Pro setup promo' ) ).not.toBeInTheDocument();
	} );

	it( 'hides the promo when the panel route changes away from the widgets panel', () => {
		// Arrange.
		render( <ProSetupNotice /> );
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( false );

		// Act.
		act( () => dispatchRouteOpen( ATOMIC_PANEL_ROUTE ) );

		// Assert.
		expect( screen.queryByText( 'Pro setup promo' ) ).not.toBeInTheDocument();
	} );

	it( 're-checks the widgets panel when the elements panel selection changes', () => {
		// Arrange.
		render( <ProSetupNotice /> );
		jest.mocked( isWidgetsPanelActive ).mockReturnValue( false );

		// Act.
		act( () => setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC ) );

		// Assert.
		expect( screen.queryByText( 'Pro setup promo' ) ).not.toBeInTheDocument();
	} );
} );
