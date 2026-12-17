import { BrowserContext, expect, Locator, Page } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import EditorSelectors from '../../../../selectors/editor-selectors';

import { createComponent, createContentForComponent, uniqueName } from './utils/creation';
import { exitComponentEditMode, openComponentsTab } from './utils/navigation';

test.describe( 'Atomic Components @v4-tests', () => {
	let wpAdminPage: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let page: Page;

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdminPage = new WpAdminPage( page, testInfo, apiRequests );

		await wpAdminPage.setExperiments( {
			e_atomic_elements: 'active',
		} );
	} );

	test.afterAll( async () => {
		await wpAdminPage?.resetExperiments();
		await context?.close();
	} );

	test.beforeEach( async () => {
		editor = await wpAdminPage.openNewPage();
	} );

	test( 'should create, place and render a component without Pro', async () => {
		const componentName = uniqueName( 'Smoke Component' );
		let flexbox: Locator;

		await test.step( 'Create a flexbox container with a heading widget', async () => {
			const { locator } = await createContentForComponent( editor );
			flexbox = locator;
		} );

		await test.step( 'Open the context menu and verify "Create component" is available without an upgrade prompt', async () => {
			await flexbox.click( { button: 'right' } );
			await page.waitForSelector( EditorSelectors.contextMenu.menu );

			const createItem = page.getByRole( 'menuitem', { name: 'Create component' } );
			await expect( createItem ).toBeVisible();
			await expect( createItem ).toBeEnabled();
			await expect( createItem.locator( 'i.eicon-upgrade-crown' ) ).toHaveCount( 0 );

			await createItem.click();
		} );

		await test.step( 'Create the component and exit edit mode', async () => {
			await createComponent( page, editor, componentName );
			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify the component is listed and can be placed on the canvas', async () => {
			await openComponentsTab( editor, page );

			const componentItem = page.locator( EditorSelectors.components.componentsList ).getByText( componentName );
			await expect( componentItem ).toBeVisible();
			await componentItem.click();

			const componentWidget = editor.getPreviewFrame().locator( EditorSelectors.components.instanceWidget );
			await expect( componentWidget.first() ).toBeVisible();
		} );

		await test.step( 'Verify the component renders on the frontend', async () => {
			await editor.publishAndViewPage();

			await expect( page.locator( 'h2' ).first() ).toBeVisible();
		} );
	} );
} );
