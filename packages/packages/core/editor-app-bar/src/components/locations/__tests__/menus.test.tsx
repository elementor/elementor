import * as React from 'react';
import { createMockMenuAction, createMockMenuLink, createMockMenuToggleAction, renderWithTheme } from 'test-utils';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { __flushAllInjections } from '@elementor/locations';
import { DirectionProvider } from '@elementor/ui';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: () => ( { isAdmin: true, canUser: jest.fn(), capabilities: [] } ),
} ) );

jest.mock( '@elementor/editor-sidebar', () => ( {
	...jest.requireActual( '@elementor/editor-sidebar' ),
	isEditorExperienceEnabled: jest.fn( () => false ),
} ) );

import { DEFAULT_MAX_TOOLBAR_ACTIONS, LOGO_CHEVRON_TEST_ID, SIDEBAR_LOGO_SIZE } from '../../../constants';
import { AppBarSizeProvider } from '../../../contexts/app-bar-size-context';
import { integrationsMenu, mainMenu, toolsMenu, utilitiesMenu } from '../../../locations';
import MainMenuLocation from '../main-menu-location';
import ToolsMenuLocation from '../tools-menu-location';
import UtilitiesMenuLocation from '../utilities-menu-location';

describe( 'Menus components', () => {
	beforeEach( () => {
		integrationsMenu.registerAction( {
			...createMockMenuAction(),
			id: '__reset__',
		} );
		__flushAllInjections();
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
	} );
	describe( 'Main menu', () => {
		it( 'should render ordered menu items in a popover', () => {
			// Arrange.
			mainMenu.registerAction( {
				...createMockMenuAction(),
				id: 'test-action',
			} );

			mainMenu.registerToggleAction( {
				...createMockMenuToggleAction(),
				id: 'test-toggle-action',
			} );

			mainMenu.registerLink( {
				...createMockMenuLink(),
				group: 'exits',
				id: 'test-link',
			} );

			// Act.
			renderWithTheme( <MainMenuLocation /> );

			fireEvent.click( screen.getByRole( 'button' ) ); // Opens the popover menu

			// Assert.
			const menuItems = screen.getAllByRole( 'menuitem' );

			expect( menuItems ).toHaveLength( 3 );

			// Ensure the last one is the link, so the order is correct (`default`, then `exits`).
			expect( menuItems[ 2 ] ).toHaveAttribute( 'href', 'https://elementor.com' );
		} );

		it( 'should render the integrations menu inside the tools menu if there are registered integrations', () => {
			integrationsMenu.registerAction( {
				...createMockMenuAction(),
			} );

			renderWithTheme( <ToolsMenuLocation /> );

			expect( screen.getByLabelText( 'Integrations' ) ).toBeInTheDocument();

			fireEvent.click( screen.getByLabelText( 'Integrations' ) ); // Opens the integrations menu.

			expect( screen.getByText( 'Test' ) ).toBeInTheDocument();
		} );

		it( 'should NOT render the integrations menu inside if there are no registered integrations', () => {
			// Act.
			renderWithTheme( <MainMenuLocation /> );

			fireEvent.click( screen.getByRole( 'button' ) ); // Opens the popover menu

			// Assert.
			expect( screen.queryByText( 'Integrations' ) ).not.toBeInTheDocument();
		} );

		it( 'should open the main menu when the chevron is clicked', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
			mainMenu.registerAction( {
				...createMockMenuAction(),
				id: 'test-action',
			} );

			renderWithTheme( <MainMenuLocation /> );

			// Act.
			// eslint-disable-next-line testing-library/no-test-id-queries -- The chevron is decorative (aria-hidden), so it has no role or name.
			fireEvent.click( screen.getByTestId( LOGO_CHEVRON_TEST_ID ) );

			// Assert.
			expect( screen.getAllByRole( 'menuitem' ) ).toHaveLength( 1 );
		} );

		it.each( [
			[ 'Escape', () => fireEvent.keyDown( screen.getByRole( 'menu' ), { key: 'Escape' } ) ],
			[ 'a menu item click', () => fireEvent.click( screen.getByRole( 'menuitem' ) ) ],
		] )( 'should flip the chevron up while open and back down after %s', async ( _, closeMenu ) => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
			mainMenu.registerAction( {
				...createMockMenuAction(),
				id: 'test-action',
			} );

			renderWithTheme( <MainMenuLocation /> );

			// eslint-disable-next-line testing-library/no-test-id-queries -- The chevron is decorative (aria-hidden), so it has no role or name.
			const chevron = screen.getByTestId( LOGO_CHEVRON_TEST_ID );

			expect( chevron ).toHaveStyle( { transform: 'rotate(0deg)' } );

			// Act.
			fireEvent.click( screen.getByRole( 'button', { name: 'Elementor Logo' } ) );

			// Assert.
			expect( chevron ).toHaveStyle( { transform: 'rotate(180deg)' } );

			// Act.
			act( closeMenu );

			// Assert.
			await waitFor( () => expect( chevron ).toHaveStyle( { transform: 'rotate(0deg)' } ) );
		} );

		it( 'should start the logo at the rail axis instead of centering the wider button when the sidebar is enabled', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

			// Act.
			renderWithTheme( <MainMenuLocation /> );

			// Assert.
			// eslint-disable-next-line testing-library/no-node-access -- no accessible role/label exists for this structural layout container.
			const layout = screen.getByRole( 'button', { name: 'Elementor Logo' } ).parentElement;

			expect( layout ).toHaveStyle( {
				justifyContent: 'flex-start',
				paddingInlineStart: `calc((var(--e-editor-sidebar-width) - ${ SIDEBAR_LOGO_SIZE }px) / 2)`,
			} );
		} );

		it( 'should keep the rail padding on the inline start side in RTL', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

			// Act.
			renderWithTheme(
				<DirectionProvider rtl>
					<MainMenuLocation />
				</DirectionProvider>
			);

			// Assert.
			// eslint-disable-next-line testing-library/no-node-access -- no accessible role/label exists for this structural layout container.
			const layout = screen.getByRole( 'button', { name: 'Elementor Logo' } ).parentElement;

			expect( layout ).toHaveStyle( {
				paddingInlineStart: `calc((var(--e-editor-sidebar-width) - ${ SIDEBAR_LOGO_SIZE }px) / 2)`,
				paddingLeft: '',
				paddingRight: '',
			} );
		} );
	} );

	describe.each( [
		{
			menuName: 'Tools',
			menu: toolsMenu,
			maxItems: DEFAULT_MAX_TOOLBAR_ACTIONS.tools,
			Component: ToolsMenuLocation,
			// Tools sits on the right side of the app bar, so its `More` button is rendered last, closest to the center.
			popoverPosition: 'last' as const,
		},
		{
			menuName: 'Utilities',
			menu: utilitiesMenu,
			maxItems: DEFAULT_MAX_TOOLBAR_ACTIONS.utilities,
			Component: UtilitiesMenuLocation,
			// Utilities sits on the left side of the app bar, so its `More` button is rendered first, closest to the center.
			popoverPosition: 'first' as const,
		},
	] )( '$menuName menu', ( { maxItems, menu, Component, popoverPosition } ) => {
		it( `should render ${ maxItems } menu items in a toolbar and the rest in a popover`, () => {
			// Arrange.
			const extraAfterMax = 2;

			for ( let i = 0; i < maxItems + extraAfterMax; i++ ) {
				menu.registerAction( {
					id: `test-${ i }`,
					props: {
						title: `Test ${ i }`,
						icon: () => <span>a</span>,
					},
				} );
			}

			// Act.
			renderWithTheme( <Component /> );

			// Assert.
			const toolbarButtons = screen.getAllByRole( 'button' );
			const popoverButton = toolbarButtons[ popoverPosition === 'first' ? 0 : maxItems ];

			expect( toolbarButtons ).toHaveLength( maxItems + 1 ); // Including the popover button.
			expect( popoverButton ).toHaveAttribute( 'aria-label', 'More' );

			// Act.
			fireEvent.click( popoverButton );

			// Assert.
			expect( screen.getAllByRole( 'menuitem' ) ).toHaveLength( extraAfterMax );
		} );

		it( 'should show fewer inline items and move the rest to the popover when the app bar is narrow', () => {
			// Arrange.
			const narrowMaxItems = 1;

			for ( let i = 0; i < maxItems; i++ ) {
				menu.registerAction( {
					id: `test-${ i }`,
					props: {
						title: `Test ${ i }`,
						icon: () => <span>a</span>,
					},
				} );
			}

			// Act.
			renderWithTheme(
				<AppBarSizeProvider value={ { tools: narrowMaxItems, utilities: narrowMaxItems } }>
					<Component />
				</AppBarSizeProvider>
			);

			// Assert.
			const toolbarButtons = screen.getAllByRole( 'button' );
			const popoverButton = toolbarButtons[ popoverPosition === 'first' ? 0 : narrowMaxItems ];

			expect( toolbarButtons ).toHaveLength( narrowMaxItems + 1 ); // Including the popover button.
			expect( popoverButton ).toHaveAttribute( 'aria-label', 'More' );

			// Act.
			fireEvent.click( popoverButton );

			// Assert.
			expect( screen.getAllByRole( 'menuitem' ) ).toHaveLength( maxItems - narrowMaxItems );
		} );
	} );

	describe( 'Utilities menu late registration', () => {
		const maxUtilitiesItems = DEFAULT_MAX_TOOLBAR_ACTIONS.utilities;

		it( 'should render a menu item registered after the location has mounted', () => {
			// Arrange.
			renderWithTheme( <UtilitiesMenuLocation /> );

			expect( screen.queryByLabelText( 'Late item' ) ).not.toBeInTheDocument();

			// Act.
			act( () => {
				utilitiesMenu.registerAction( {
					id: 'late-item',
					props: {
						title: 'Late item',
						icon: () => <span>late</span>,
					},
				} );
			} );

			// Assert.
			expect( screen.getByLabelText( 'Late item' ) ).toBeInTheDocument();
		} );

		it( 'should move a late-registered item into the More popover when at inline capacity', () => {
			// Arrange.
			for ( let i = 0; i < maxUtilitiesItems; i++ ) {
				utilitiesMenu.registerAction( {
					id: `test-${ i }`,
					props: {
						title: `Test ${ i }`,
						icon: () => <span>a</span>,
					},
				} );
			}

			renderWithTheme(
				<AppBarSizeProvider
					value={ { tools: DEFAULT_MAX_TOOLBAR_ACTIONS.tools, utilities: maxUtilitiesItems } }
				>
					<UtilitiesMenuLocation />
				</AppBarSizeProvider>
			);

			// Act.
			act( () => {
				utilitiesMenu.registerAction( {
					id: 'late-item',
					props: {
						title: 'Late item',
						icon: () => <span>late</span>,
					},
				} );
			} );

			// Assert.
			const toolbarButtons = screen.getAllByRole( 'button' );
			expect( toolbarButtons ).toHaveLength( maxUtilitiesItems + 1 );
			expect( screen.getByLabelText( 'More' ) ).toBeInTheDocument();
			expect( screen.queryByLabelText( 'Late item' ) ).not.toBeInTheDocument();

			fireEvent.click( screen.getByLabelText( 'More' ) );

			expect( screen.getByText( 'Late item' ) ).toBeInTheDocument();
		} );
	} );
} );
