import * as React from 'react';
import { ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT } from '@elementor/editor-elements-panel-notice';
import { render } from '@testing-library/react';

import { useAtomicWidgets } from '../../hooks/use-atomic-widgets';
import { ElementsTab } from '../elements-tab';

jest.mock( '../../hooks/use-atomic-widgets' );

describe( 'ElementsTab notice slot', () => {
	beforeEach( () => {
		jest.mocked( useAtomicWidgets ).mockReturnValue( {} as never );
	} );

	it( 'dispatches slot-changed when the tab unmounts', () => {
		const listener = jest.fn();

		window.addEventListener( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT, listener );

		const { unmount } = render( <ElementsTab /> );

		listener.mockClear();
		unmount();

		expect( listener ).toHaveBeenCalledTimes( 1 );

		window.removeEventListener( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT, listener );
	} );
} );
