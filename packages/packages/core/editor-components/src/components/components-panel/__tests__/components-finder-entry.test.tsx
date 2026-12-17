import * as React from 'react';
import { ELEMENTS_PANEL_SELECTION, setElementsPanelSelection } from '@elementor/editor-elements-panel';
import { render } from '@testing-library/react';

import { ComponentsFinderEntry } from '../components-finder-entry';
import { usePanelActions } from '../panel';

jest.mock( '@elementor/editor-elements-panel', () => ( {
	ELEMENTS_PANEL_SELECTION: { ATOMIC: 'atomic', NON_ATOMIC: 'non_atomic' },
	setElementsPanelSelection: jest.fn(),
} ) );
jest.mock( '../panel', () => ( { usePanelActions: jest.fn() } ) );

describe( 'ComponentsFinderEntry', () => {
	it( 'should select the atomic panel and open components when the finder requests it', () => {
		// Arrange.
		const open = jest.fn();
		jest.mocked( usePanelActions ).mockReturnValue( { open, close: jest.fn() } );
		render( <ComponentsFinderEntry /> );

		// Act.
		window.dispatchEvent( new CustomEvent( 'elementor/finder/open-panel', { detail: { panel: 'components' } } ) );

		// Assert.
		expect( setElementsPanelSelection ).toHaveBeenCalledWith( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( open ).toHaveBeenCalledTimes( 1 );
	} );
} );
