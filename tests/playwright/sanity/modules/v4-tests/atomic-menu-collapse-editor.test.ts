import { expect, type BrowserContext } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import {
	addMenu,
	type EditorWindow,
	getChildId,
	getItems,
	getMenuRoot,
	getToggle,
	styleItemsLayout,
} from './atomic-menu-collapse-helpers';

test.describe( 'Atomic Menu toggle and collapse - Editor @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements' );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test.describe( 'Editor', () => {
		test( 'A new menu contains the locked toggle with closed and open content, after the items', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			// Assert
			await expect( menu.locator( ':scope > button[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 1 );
			await expect( menu.locator( ':scope > ul + button' ) ).toHaveCount( 1 );
			await expect( menu.locator( '[data-element_type="e-menu-toggle-closed"] svg' ) ).toHaveCount( 1 );
			await expect( menu.locator( '[data-element_type="e-menu-toggle-open"] svg' ) ).toHaveCount( 1 );
		} );

		test( 'The toggle and its containers are locked and hidden from the Elements panel', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			// Act
			const state = await editor.page.evaluate( ( ids ) => {
				const { elementor } = window as unknown as EditorWindow;

				return ids.map( ( { id, type } ) => {
					const container = elementor.getContainer( id ) as { model: { get: ( key: string ) => unknown } };
					const config = elementor.config.elements[ type ] as { show_in_panel: boolean };

					return { type, locked: container.model.get( 'isLocked' ), inPanel: config.show_in_panel };
				} );
			}, [
				{ id: await getChildId( menu, 'e-menu-toggle' ), type: 'e-menu-toggle' },
				{ id: await getChildId( menu, 'e-menu-toggle-closed' ), type: 'e-menu-toggle-closed' },
				{ id: await getChildId( menu, 'e-menu-toggle-open' ), type: 'e-menu-toggle-open' },
			] );

			// Assert
			for ( const { locked, inPanel } of state ) {
				expect( locked ).toBe( true );
				expect( inPanel ).toBe( false );
			}
		} );

		test( 'The collapsed menu settings appear open with their defaults', async () => {
			// Arrange
			const menuId = await addMenu( editor );

			await editor.selectElement( menuId );
			await editor.waitForPanelToLoad();
			await editor.v4Panel.openTab( 'general' );

			// Assert - Menu Settings is open by default, with its Collapsed Menu group.
			await expect( editor.page.getByText( 'Menu Settings', { exact: true } ) ).toBeVisible();
			await expect( editor.page.getByRole( 'group', { name: 'Collapsed Menu' } ) ).toBeVisible();

			for ( const label of [ 'Collapse at', 'Submenu behavior', 'Menu position' ] ) {
				await expect( editor.page.locator( '[data-type="settings-field"]' ).filter( { hasText: label } ) ).toBeVisible();
			}

			const stored = await editor.page.evaluate( ( id ) => {
				const { elementor } = window as unknown as EditorWindow;
				const container = elementor.getContainer( id ) as { settings: { get: ( key: string ) => unknown } };

				return container.settings.get( 'collapse-breakpoint' );
			}, menuId );

			expect( stored ).toEqual( { $$type: 'string', value: 'tablet' } );
		} );

		test( 'At the collapse breakpoint the toggle shows and the items hide, above it the reverse', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			// Assert - desktop
			await expect( getToggle( menu ) ).toBeHidden();
			await expect( getItems( menu ) ).toBeVisible();

			// Act
			await editor.changeResponsiveView( 'tablet' );

			// Assert - tablet
			await expect( getToggle( menu ) ).toBeVisible();
			await expect( getItems( menu ) ).toBeHidden();
		} );

		test( 'Closed and Open states can be previewed from the Structure panel', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );
			const openContentId = await getChildId( menu, 'e-menu-toggle-open' );
			const closedContentId = await getChildId( menu, 'e-menu-toggle-closed' );

			await editor.changeResponsiveView( 'tablet' );
			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();

			// Act - preview Open
			await editor.selectElementInStructurePanel( openContentId );

			// Assert
			await expect( menu ).toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeVisible();

			// Act - preview Closed
			await editor.selectElementInStructurePanel( closedContentId );

			// Assert
			await expect( menu ).not.toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeHidden();
		} );

		test( 'Both states stay editable in Structure while only one is visible on the canvas', async () => {
			// Arrange
			const menuId = await addMenu( editor );

			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();

			const titles = editor.getStructureTitles();

			// Assert
			await expect( titles.filter( { hasText: /^Menu toggle$/ } ) ).toHaveCount( 1 );
			await expect( titles.filter( { hasText: /^Toggle closed content$/ } ) ).toHaveCount( 1 );
			await expect( titles.filter( { hasText: /^Toggle open content$/ } ) ).toHaveCount( 1 );
		} );

		test( 'With Atomic Widgets off none of the menu types are registered', async () => {
			// Arrange
			await wpCli( 'wp elementor experiments deactivate e_atomic_elements' );
			editor = await wpAdmin.openNewPage();

			// Act
			const registered = await editor.page.evaluate( () => {
				const { elements } = ( window as unknown as EditorWindow ).elementor.config;

				return [ 'e-menu', 'e-menu-items', 'e-menu-toggle', 'e-menu-toggle-closed', 'e-menu-toggle-open' ]
					.filter( ( type ) => Boolean( elements[ type ] ) );
			} );

			// Assert
			expect( registered ).toEqual( [] );
		} );
	} );

	test.describe( 'Collapsed panel in the editor canvas', () => {
		const previewOpenState = async ( menuId: string ) => {
			const menu = getMenuRoot( editor, menuId );
			const openContentId = await getChildId( menu, 'e-menu-toggle-open' );

			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();
			await editor.selectElementInStructurePanel( openContentId );

			await expect( menu ).toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeVisible();
		};

		test( 'At tablet the open panel hugs its content and stacks by default', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			const menuBox = ( await menu.boundingBox() )!;
			const itemsBox = ( await getItems( menu ).boundingBox() )!;

			expect( itemsBox.width ).toBeLessThan( menuBox.width / 2 );
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'A desktop row on the items still stacks at tablet while collapsed', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			await styleItemsLayout( editor, menuId, 'row' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'A tablet row set by the author wins over the collapsed default', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			await styleItemsLayout( editor, menuId, 'row', 'tablet' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'Switching between desktop and tablet views updates the layout without a reload', async () => {
			// Arrange
			const menuId = await addMenu( editor );
			const menu = getMenuRoot( editor, menuId );

			// Assert - desktop
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert - tablet
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );

			// Act
			await editor.changeResponsiveView( 'desktop' );

			// Assert - desktop again
			await expect( getItems( menu ) ).toBeVisible();
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );
		} );
	} );
} );
