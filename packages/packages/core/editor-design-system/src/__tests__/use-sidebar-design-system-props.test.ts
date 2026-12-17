import { useIsLegacyElementsPanelSelected } from '@elementor/editor-elements-panel';
import { renderHook } from '@testing-library/react';

import { useOpenDesignSystemToolbar } from '../use-open-design-system-toolbar';
import { useSidebarDesignSystemProps } from '../use-sidebar-design-system-props';

jest.mock( '@elementor/editor-elements-panel', () => ( {
	useIsLegacyElementsPanelSelected: jest.fn(),
} ) );

jest.mock( '../use-open-design-system-toolbar', () => ( {
	useOpenDesignSystemToolbar: jest.fn(),
} ) );

describe( 'useSidebarDesignSystemProps', () => {
	const onClick = jest.fn();

	beforeEach( () => onClick.mockClear() );

	const mockToolbar = ( selected: boolean ) => {
		jest.mocked( useOpenDesignSystemToolbar ).mockReturnValue( {
			title: 'Design System',
			icon: () => null,
			onClick,
			selected,
		} as ReturnType< typeof useOpenDesignSystemToolbar > );
	};

	it.each( [
		[ 'Legacy + closed', true, false, true ],
		[ 'Legacy + open', true, true, false ],
		[ 'Atomic + closed', false, false, false ],
		[ 'Atomic + open', false, true, false ],
	] )( 'should compute disabled for %s', ( _label, isLegacy, isOpen, expected ) => {
		// Arrange.
		mockToolbar( isOpen );
		jest.mocked( useIsLegacyElementsPanelSelected ).mockReturnValue( isLegacy );

		// Act.
		const { result } = renderHook( () => useSidebarDesignSystemProps() );

		// Assert.
		expect( result.current.disabled ).toBe( expected );
	} );

	it( 'should keep selected from the toolbar hook and delegate the click when closed', () => {
		// Arrange.
		mockToolbar( false );
		jest.mocked( useIsLegacyElementsPanelSelected ).mockReturnValue( false );

		// Act.
		const { result } = renderHook( () => useSidebarDesignSystemProps() );
		result.current.onClick();

		// Assert.
		expect( result.current.selected ).toBe( false );
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should ask Design System to close when the rail icon is clicked while it is open', () => {
		// Arrange.
		mockToolbar( true );
		jest.mocked( useIsLegacyElementsPanelSelected ).mockReturnValue( false );
		const listener = jest.fn();
		window.addEventListener( 'elementor/toggle-design-system', listener );

		// Act.
		const { result } = renderHook( () => useSidebarDesignSystemProps() );
		result.current.onClick();

		// Assert.
		expect( result.current.selected ).toBe( true );
		expect( onClick ).not.toHaveBeenCalled();
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( ( listener.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { close: true } );

		window.removeEventListener( 'elementor/toggle-design-system', listener );
	} );

	it( 'should expose a stable id for the guided tour', () => {
		// Arrange.
		mockToolbar( false );
		jest.mocked( useIsLegacyElementsPanelSelected ).mockReturnValue( false );

		// Act.
		const { result } = renderHook( () => useSidebarDesignSystemProps() );

		// Assert.
		expect( result.current.id ).toBe( 'e-editor-design-system' );
	} );
} );
