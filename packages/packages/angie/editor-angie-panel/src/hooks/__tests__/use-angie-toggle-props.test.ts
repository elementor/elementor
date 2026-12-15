import { getAngieState } from '@elementor/editor-angie';
import { renderHook } from '@testing-library/react';

import { angiePanel } from '../../editor-panel';
import { useAngieToggleProps } from '../use-angie-toggle-props';

jest.mock( '@elementor/editor-angie', () => ( {
	getAngieState: jest.fn(),
	openInstalledAngieSidebar: jest.fn(),
} ) );

jest.mock( '../../editor-panel', () => ( {
	angiePanel: {
		useFloatingPanelStatus: jest.fn(),
		useFloatingPanelActions: jest.fn(),
	},
} ) );

describe( 'useAngieToggleProps', () => {
	it( 'should expose a stable id for the guided tour', () => {
		// Arrange.
		jest.mocked( getAngieState ).mockReturnValue( 'ready' as never );
		jest.mocked( angiePanel.useFloatingPanelStatus ).mockReturnValue( { isOpen: false } as never );
		jest.mocked( angiePanel.useFloatingPanelActions ).mockReturnValue( { toggle: jest.fn() } as never );

		// Act.
		const { result } = renderHook( () => useAngieToggleProps() );

		// Assert.
		expect( result.current.id ).toBe( 'e-editor-angie' );
	} );
} );
