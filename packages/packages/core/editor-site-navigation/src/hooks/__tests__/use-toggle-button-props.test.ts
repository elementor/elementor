import { renderHook } from '@testing-library/react';

import { usePanelActions, usePanelStatus } from '../../components/panel/panel';
import { useToggleButtonProps } from '../use-toggle-button-props';

jest.mock( '../../components/panel/panel', () => ( {
	usePanelStatus: jest.fn(),
	usePanelActions: jest.fn(),
} ) );

describe( 'useToggleButtonProps', () => {
	it( 'should expose a stable id for the guided tour', () => {
		// Arrange.
		jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } as never );
		jest.mocked( usePanelActions ).mockReturnValue( { open: jest.fn(), close: jest.fn() } as never );

		// Act.
		const { result } = renderHook( () => useToggleButtonProps() );

		// Assert.
		expect( result.current.id ).toBe( 'e-editor-site-content' );
	} );
} );
