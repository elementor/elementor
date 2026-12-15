import { BrowserContext, expect, Page, test } from '@playwright/test';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import EditorSelectors from '../../../../selectors/editor-selectors';
import { DriverFactory } from '../../../../drivers/driver-factory';
import {
	addBasicInstanceToCanvas,
	createBasicComponent,
	getComponentByName,
} from './utils/instance-panel';
import { timeouts } from '../../../../config/timeouts';
import { selectComponentInstance } from './utils/selection';

const BASIC_COMPONENT_NAME = 'E2E - Instance Panel Basic';

test.describe( 'Instance Editing Panel @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let page: Page;
	let basicComponentId: number;

	test.beforeAll( async ( { browser } ) => {
		await DriverFactory.setExperiments( browser, {
			e_atomic_elements: 'active',
		} );

		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page );
	} );

	test.beforeEach( async () => {
		await wpAdmin.openNewPage();
		editor = new EditorPage( page );

		const existingBasic = await getComponentByName( page, BASIC_COMPONENT_NAME );
		basicComponentId = existingBasic?.id ?? await createBasicComponent( page, BASIC_COMPONENT_NAME );
	} );

	test.afterAll( async ( { browser } ) => {
		await DriverFactory.resetExperiments( browser );
		await context?.close();
	} );

	test.describe( 'Basic cases', () => {
		test( 'should open instance editing panel when clicking component instance on canvas', async () => {
			let instanceId: string;

			await test.step( 'Add component instance to canvas', async () => {
				instanceId = await addBasicInstanceToCanvas( page, editor, basicComponentId );
			} );

			await test.step( 'Select component instance', async () => {
				await selectComponentInstance( editor, instanceId );
			} );

			await test.step( 'Instance editing panel is visible', async () => {
				const panel = page.locator( EditorSelectors.components.instanceEditingPanel );
				await expect( panel ).toBeVisible( { timeout: timeouts.longAction } );
			} );
		} );

		test( 'should display overridable props with their labels in the instance editing panel', async () => {
			let instanceId: string;

			await test.step( 'Add component instance to canvas', async () => {
				instanceId = await addBasicInstanceToCanvas( page, editor, basicComponentId );
			} );

			await test.step( 'Select component instance', async () => {
				await selectComponentInstance( editor, instanceId );
			} );

			await test.step( 'Overridable prop label is visible in panel', async () => {
				const panel = page.locator( EditorSelectors.components.instanceEditingPanel );
				await expect( panel.getByText( 'Title', { exact: true } ) ).toBeVisible();
			} );
		} );
	} );
} );
