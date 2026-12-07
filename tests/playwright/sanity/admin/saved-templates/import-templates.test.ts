import path from 'path';
import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';

const TEMPLATE_LIBRARY_URL = '/wp-admin/edit.php?post_type=elementor_library&tabs_group=library';
const TEMPLATE_FILE = path.resolve( __dirname, '../../../templates/rating-flex-wrap.json' );

test.describe( 'Saved Templates import', () => {
	// Known bug from the ED-26578 QA eval run (plan-1-03): the dashboard tracking submit handler reads `form.action`,
	// which is the hidden `action` input of the import form instead of its URL, and throws
	// "targetUrl.startsWith is not a function" on every submit.
	test.fail( 'Submitting the Import Templates form throws no JavaScript error', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		new WpAdminPage( page, testInfo, apiRequests );

		const pageErrors: string[] = [];
		page.on( 'pageerror', ( error ) => pageErrors.push( error.message ) );

		await page.goto( TEMPLATE_LIBRARY_URL );
		await page.locator( '#elementor-import-template-trigger' ).click();
		await page.locator( '#elementor-import-template-form input[type="file"]' ).setInputFiles( TEMPLATE_FILE );

		// Act
		await page.locator( '#e-import-template-action' ).click();

		// Assert
		await expect( page.getByText( 'JSON files may be unsafe' ) ).toBeVisible();
		expect( pageErrors ).toEqual( [] );
	} );
} );
