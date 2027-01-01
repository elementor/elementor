import { type BrowserContext, type Page, expect } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import { cleanupVariables, initVariablesManagerTest } from './utils';
import { createVariableWithSync } from './variables-api-utils';
import VariablesManagerPage from './variables-manager-page';

test.describe( 'Variable Manager @v4-tests', () => {
	let context: BrowserContext;
	let page: Page;
	let wpAdmin: WpAdminPage;
	let variablesManagerPage: VariablesManagerPage;

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = await initVariablesManagerTest( page, testInfo, apiRequests );
		variablesManagerPage = new VariablesManagerPage( page );
	} );

	test.beforeEach( async ( { apiRequests } ) => {
		await cleanupVariables( apiRequests, page );
		await wpAdmin.openNewPage();
		variablesManagerPage = new VariablesManagerPage( page );
	} );

	test.afterAll( async ( { apiRequests } ) => {
		await cleanupVariables( apiRequests, page );
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Empty state', async () => {
		await test.step( 'Display empty state message when no variables exist', async () => {
			await variablesManagerPage.openVariableManager();
			await expect( page.getByText( 'Create your first variable' ) ).toBeVisible();
		} );

		await test.step( 'Show create menu when create button is clicked', async () => {
			await page.getByRole( 'button', { name: 'Create a variable' } ).click();
			await expect( page.getByTestId( 'variable-manager-create-menu' ) ).toBeVisible();
		} );
	} );

	test( 'Font Variable exists after creating in panel', async () => {
		const addedFontVariable = { name: 'test-font-variable', value: 'Arial', type: 'font' as const };
		const variableRow = await variablesManagerPage.createVariableFromManager( addedFontVariable );
		await expect( variableRow ).toBeVisible();
		await expect( variableRow.getByText( addedFontVariable.value ) ).toBeVisible();
		await expect( page.locator( '#elementor-panel' ) ).toHaveScreenshot( 'font-variable-screenshot.png' );
	} );

	test( 'Color variable exists and screenshot', async () => {
		const addedColorVariable = { name: 'test-color-variable', value: '#000000', type: 'color' as const };
		const variableRow = await variablesManagerPage.createVariableFromManager( addedColorVariable );
		await expect( variableRow ).toBeVisible();
		await expect( variableRow.getByText( addedColorVariable.value ) ).toBeVisible();
		await expect( page.locator( '#elementor-panel' ) ).toHaveScreenshot( 'color-variable-screenshot.png' );
	} );

	test( 'Variable name validation error displays and clears in the manager', async () => {
		const variableRow = await variablesManagerPage.createVariableFromManager( { name: 'test-variable', value: '#000000', type: 'color' } );
		const nameField = variableRow.getByRole( 'button' ).nth( 1 );
		await nameField.dblclick();
		const nameInput = variableRow.getByRole( 'textbox' );

		await test.step( 'Display validation error for invalid input', async () => {
			await nameInput.fill( ' ' );
			await expect( page.getByText( 'Give your variable a name.' ) ).toBeVisible();
		} );

		await test.step( 'Clear validation error when input is fixed', async () => {
			await nameInput.fill( 'valid-variable-name' );
			await expect( page.getByText( 'Give your variable a name.' ) ).toBeHidden();
		} );
	} );

	test( 'Filter variables by type and clear the filter', async ( { apiRequests } ) => {
		const colorVariable = { id: 'filter-color', label: 'filter-color', value: '#ff0000', type: 'global-color-variable' };
		const fontVariable = { id: 'filter-font', label: 'filter-font', value: 'Arial', type: 'global-font-variable' };
		const sizeVariable = { id: 'filter-size', label: 'filter-size', value: '10px', type: 'global-size-variable' };
		const variableRows = page.locator( '#elementor-panel tbody tr' );

		await test.step( 'Open the manager with a variable of each type', async () => {
			for ( const variable of [ colorVariable, fontVariable, sizeVariable ] ) {
				await createVariableWithSync( apiRequests, page.context().request, { ...variable, syncToV3: false } );
			}

			await wpAdmin.openNewPage();
			await variablesManagerPage.openVariableManager();
			await expect( variableRows ).toHaveCount( 3 );
		} );

		await test.step( 'Show only variables of the selected type', async () => {
			await page.getByRole( 'button', { name: 'Filters' } ).click();
			await page.getByRole( 'checkbox', { name: 'Color' } ).click();
			await expect( variableRows ).toHaveCount( 1 );
			await expect( variableRows ).toContainText( colorVariable.label );
		} );

		await test.step( 'Show variables of any selected type', async () => {
			await page.getByRole( 'checkbox', { name: 'Size' } ).click();
			await expect( variableRows ).toHaveCount( 2 );
			await expect( variableRows.filter( { hasText: fontVariable.label } ) ).toHaveCount( 0 );
		} );

		await test.step( 'Show all variables after clearing the filter', async () => {
			await page.getByRole( 'button', { name: 'Clear all' } ).click();
			await expect( variableRows ).toHaveCount( 3 );
		} );
	} );
} );
