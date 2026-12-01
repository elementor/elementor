import { expect } from '@playwright/test';
import { wpCli } from '../../../assets/wp-cli';
import WpAdminPage from '../../../pages/wp-admin-page';
import { parallelTest as test } from '../../../parallelTest';

const ADMIN_NAVIGATION_EXPERIMENT = 'e_admin_navigation';
const CSS_PRINT_METHOD_SELECTOR = 'select[name="elementor_css_print_method"]';
const LEAVE_DIALOG_TITLE = 'You have unsaved changes';
const SETTINGS_TAB = 'tab-advanced';
const TOOLS_NAV_SELECTOR = '#editor-one-sidebar-navigation [data-elementor-sidebar-nav-url*="page=elementor-tools"]';

test.describe( 'Settings unsaved leave dialog', () => {
	test.beforeAll( async () => {
		await wpCli( `wp elementor experiments activate ${ ADMIN_NAVIGATION_EXPERIMENT }` );
	} );

	test.beforeEach( async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );

		await wpAdmin.openElementorSettings( SETTINGS_TAB );
		await expect( page.locator( '#tab-advanced' ) ).toHaveClass( /elementor-active/ );

		const cssPrintMethod = page.locator( CSS_PRINT_METHOD_SELECTOR );
		await cssPrintMethod.waitFor( { state: 'attached' } );
		await cssPrintMethod.scrollIntoViewIfNeeded();
		await expect( cssPrintMethod ).toBeVisible();
	} );

	test( 'discards and navigates when leaving with unsaved changes', async ( { page } ) => {
		const submit = page.locator( '#elementor-settings-form #submit' );

		await expect( submit ).toBeDisabled();

		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await expect( submit ).toBeEnabled();

		await page.locator( TOOLS_NAV_SELECTOR ).click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await expect( dialog ).toBeVisible();
		await dialog.getByRole( 'button', { name: 'Discard' } ).click();

		await expect( page ).toHaveURL( /page=elementor-tools/ );
	} );

	test( 'closes dialog without leaving and keeps save enabled', async ( { page } ) => {
		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await page.locator( TOOLS_NAV_SELECTOR ).click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await expect( dialog ).toBeVisible();
		await dialog.locator( '.dialog-close-button' ).click();

		await expect( dialog ).toBeHidden();
		await expect( page ).toHaveURL( /page=elementor-settings/ );
		await expect( page.locator( '#elementor-settings-form #submit' ) ).toBeEnabled();
	} );

	test( 'save changes from leave dialog persists and continues navigation', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const submit = page.locator( '#elementor-settings-form #submit' );
		const currentValue = await page.locator( CSS_PRINT_METHOD_SELECTOR ).inputValue();
		const alternateValue = 'internal' === currentValue ? 'external' : 'internal';

		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( alternateValue );
		await page.locator( TOOLS_NAV_SELECTOR ).click();

		const dialog = page.getByRole( 'dialog', { name: LEAVE_DIALOG_TITLE } );
		await dialog.getByRole( 'button', { name: 'Save changes' } ).click();

		await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible( { timeout: 15000 } );
		await expect( page ).toHaveURL( /page=elementor-tools/, { timeout: 15000 } );

		await wpAdmin.openElementorSettings( SETTINGS_TAB );
		await page.locator( CSS_PRINT_METHOD_SELECTOR ).waitFor( { state: 'visible' } );
		await page.locator( CSS_PRINT_METHOD_SELECTOR ).selectOption( currentValue );
		await expect( submit ).toBeEnabled();
		await wpAdmin.submitElementorSettingsForm();
		await expect( page.locator( '#setting-error-settings_updated' ) ).toBeVisible( { timeout: 15000 } );
	} );
} );
