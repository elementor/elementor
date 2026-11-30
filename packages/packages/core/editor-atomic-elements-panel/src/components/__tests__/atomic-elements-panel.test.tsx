import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { render } from '@testing-library/react';

import { AtomicElementsPanel } from '../atomic-elements-panel';

jest.mock( '@elementor/editor-panels', () => {
	const Passthrough = ( { children }: React.PropsWithChildren ) => <>{ children }</>;
	const Throwing = () => {
		throw new Error( 'render failed' );
	};

	return {
		Panel: Throwing,
		PanelHeader: Passthrough,
		PanelHeaderTitle: Passthrough,
		PanelBody: Passthrough,
		PanelStickyPromotion: () => null,
	};
} );

describe( 'AtomicElementsPanel', () => {
	it( 'should fall back to the legacy panel when the atomic panel fails to render', () => {
		// Arrange.
		jest.spyOn( console, 'error' ).mockImplementation( () => {} );
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		const close = jest.fn();

		// Act.
		render( <AtomicElementsPanel isBlocked={ false } open={ jest.fn() } close={ close } /> );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		expect( close ).toHaveBeenCalled();
	} );
} );
