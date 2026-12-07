import { toolsMenu } from '@elementor/editor-app-bar';
import { isEditorExperienceEnabled, registerSidebarNavigationGuard, sidebarTools } from '@elementor/editor-sidebar';
import { __privateRegisterNavigableEditMode as registerNavigableEditMode } from '@elementor/editor-v1-adapters';

import { init } from '../init';
import { leaveDesignSystemForNavigation } from '../leave-design-system';
import { requestLeave } from '../leave-requester';
import { useOpenDesignSystemToolbar } from '../use-open-design-system-toolbar';
import { useSidebarDesignSystemProps } from '../use-sidebar-design-system-props';

jest.mock( '@elementor/editor', () => ( { injectIntoLogic: jest.fn() } ) );
jest.mock( '@elementor/editor-app-bar', () => ( { toolsMenu: { registerToggleAction: jest.fn() } } ) );
jest.mock( '@elementor/editor-panels', () => ( { registerPanel: jest.fn() } ) );
jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn(),
	registerSidebarNavigationGuard: jest.fn(),
	sidebarTools: { registerToggleAction: jest.fn() },
} ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( { __privateRegisterNavigableEditMode: jest.fn() } ) );
jest.mock( '../leave-requester', () => ( { requestLeave: jest.fn() } ) );
jest.mock( '../leave-design-system', () => ( { leaveDesignSystemForNavigation: jest.fn() } ) );
jest.mock( '../design-system-panel', () => ( { panel: {} } ) );
jest.mock( '../components/design-system-entrypoints', () => ( { DesignSystemEntrypoints: () => null } ) );
jest.mock( '../use-open-design-system-toolbar', () => ( { useOpenDesignSystemToolbar: jest.fn() } ) );
jest.mock( '../use-sidebar-design-system-props', () => ( { useSidebarDesignSystemProps: jest.fn() } ) );

describe( 'init', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should register the sidebar props hook when the sidebar is enabled', () => {
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

		init();

		expect( sidebarTools.registerToggleAction ).toHaveBeenCalledWith(
			expect.objectContaining( { useProps: useSidebarDesignSystemProps } )
		);
		expect( toolsMenu.registerToggleAction ).not.toHaveBeenCalled();
	} );

	it( 'should register the unchanged toolbar hook in the app bar when the sidebar is off', () => {
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );

		init();

		expect( toolsMenu.registerToggleAction ).toHaveBeenCalledWith(
			expect.objectContaining( { useProps: useOpenDesignSystemToolbar } )
		);
		expect( sidebarTools.registerToggleAction ).not.toHaveBeenCalled();
	} );

	it( 'should register the navigable edit mode and the navigation guard when the sidebar is enabled', () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

		// Act.
		init();

		// Assert.
		expect( registerNavigableEditMode ).toHaveBeenCalledWith( 'design-system' );
		expect( registerSidebarNavigationGuard ).toHaveBeenCalledTimes( 1 );

		// Act: the guard goes through the leave requester, and only leaves once the section dialogs are done.
		const guard = jest.mocked( registerSidebarNavigationGuard ).mock.calls[ 0 ][ 0 ];
		const proceed = jest.fn();
		guard( proceed );

		// Assert.
		expect( requestLeave ).toHaveBeenCalledTimes( 1 );
		expect( leaveDesignSystemForNavigation ).not.toHaveBeenCalled();
		expect( proceed ).not.toHaveBeenCalled();

		// Act: the dialogs finish.
		jest.mocked( requestLeave ).mock.calls[ 0 ][ 0 ]();

		// Assert.
		expect( leaveDesignSystemForNavigation ).toHaveBeenCalledWith( proceed );
	} );

	it( 'should register neither the edit mode nor the guard when the sidebar is off', () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );

		// Act.
		init();

		// Assert.
		expect( registerNavigableEditMode ).not.toHaveBeenCalled();
		expect( registerSidebarNavigationGuard ).not.toHaveBeenCalled();
	} );
} );
