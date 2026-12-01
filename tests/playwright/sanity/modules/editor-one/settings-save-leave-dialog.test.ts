import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';

const CSS_PRINT_METHOD_SELECTOR = 'select[name="elementor_css_print_method"]';
const LEAVE_DIALOG_TITLE = 'You have unsaved changes';
const SETTINGS_URL = '/wp-admin/admin.php?page=elementor-settings#tab-advanced';
const TOOLS_NAV_SELECTOR = 'a[href*="page=elementor-tools"]';

test.describe( 'Settings unsaved leave dialog', () => {
	test.beforeEach( async ( { page } ) => {
		await page.goto( SETTINGS_URL );
		await page.waitForSelector( '#elementor-settings-form' );
		await page.locator( '#elementor-settings-tab-advanced' ).click();
		await page.locator( CSS_PRINT_METHOD_SELECTOR ).waitFor( { state: 'visible' } );
	} );

	test( 'discards and navigates when leaving with unsaved changes', async ( { page } ) => {
		const submit = page.locator( '#elementor-settings-form #submit' );

		await expect( submit ).toBeDisabled();

		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await expect( submit ).toBeEnabled();

		await page.locator( TOOLS_NAV_SELECTOR ).first().click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await expect( dialog ).toBeVisible();
		await dialog.getByRole( 'button', { name: 'Discard' } ).click();

		await expect( page ).toHaveURL( /page=elementor-tools/ );
	} );

	test( 'closes dialog without leaving and keeps save enabled', async ( { page } ) => {
		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await page.locator( TOOLS_NAV_SELECTOR ).first().click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await expect( dialog ).toBeVisible();
		await dialog.locator( '.dialog-close-button' ).click();

		await expect( dialog ).toBeHidden();
		await expect( page ).toHaveURL( /page=elementor-settings/ );
		await expect( page.locator( '#elementor-settings-form #submit' ) ).toBeEnabled();
	} );

	test( 'save changes from leave dialog persists and continues navigation', async ( { page } ) => {
		const submit = page.locator( '#elementor-settings-form #submit' );
		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await page.locator( TOOLS_NAV_SELECTOR ).first().click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await dialog.getByRole( 'button', { name: 'Save changes' } ).click();

		await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible( { timeout: 15000 } );
		await expect( page ).toHaveURL( /page=elementor-tools/, { timeout: 15000 } );

		await page.goto( SETTINGS_URL );
		await page.locator( CSS_PRINT_METHOD_SELECTOR ).waitFor( { state: 'visible' } );
		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( currentValue );
		await expect( submit ).toBeEnabled();
		await submit.click();
		await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible( { timeout: 15000 } );
	} );
} );
