import { parallelTest as test } from '../../../parallelTest';
import { expect } from '@playwright/test';
import { resetAdminNavigation, useLegacyAdminNavigation } from '../../../assets/admin-navigation';

test.describe( 'Home screen tests', () => {
	test.beforeAll( async () => {
		await useLegacyAdminNavigation();
	} );

	test.afterAll( async () => {
		await resetAdminNavigation();
	} );

	test( `'Create a new page' button opens the editor in a new page`, async ( { page } ) => {
		await page.goto( 'wp-admin/admin.php?page=elementor' );

		await page.waitForURL( ( url ) => {
			const urlString = url.toString();
			if ( urlString.includes( 'onboarding' ) ) {
				page.goto( 'wp-admin/admin.php?page=elementor' );
				return false;
			}
			return true;
		} );

		const createNewPageButton = page.locator( '[data-testid="e-create-button"]' );

		await expect( createNewPageButton ).toHaveAttribute( 'href', /wp-admin\/edit\.php\?action=elementor_new_post&post_type=page&_wpnonce=.*/ );
	} );
} );
