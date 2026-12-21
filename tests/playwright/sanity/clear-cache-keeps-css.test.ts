import { expect, type Page } from '@playwright/test';
import { parallelTest as test } from '../parallelTest';
import WpAdminPage from '../pages/wp-admin-page';

const GENERATED_CSS_PATH = '/uploads/elementor/css/';
const TOOLS_PAGE = '/wp-admin/admin.php?page=elementor-tools';
const CLEAR_CACHE_BUTTON = '#elementor-clear-cache-button';
const CLEAR_CACHE_ACTION = 'elementor_clear_cache';

async function getGeneratedCssUrls( page: Page ): Promise<string[]> {
	const hrefs = await page.locator( 'link[rel="stylesheet"]' ).evaluateAll(
		( links ) => links.map( ( link ) => ( link as HTMLLinkElement ).href ),
	);

	return hrefs.filter( ( href ) => href.includes( GENERATED_CSS_PATH ) );
}

test.describe( 'Clear cache keeps generated CSS files', () => {
	test( 'CSS files referenced by a page still return 200 right after clearing the cache', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setExperiments( { e_optimized_css_files: 'active' } );

		try {
			const editor = await wpAdmin.openNewPage();
			const container = await editor.addElement( { elType: 'container' }, 'document' );
			await editor.addWidget( { widgetType: 'heading', container } );
			await editor.publishAndViewPage();
			await page.waitForSelector( '.e-con' );

			const cssUrls = await getGeneratedCssUrls( page );
			expect( cssUrls.length ).toBeGreaterThan( 0 );

			await page.goto( TOOLS_PAGE );
			const clearCacheResponse = page.waitForResponse( ( response ) => response.url().includes( 'admin-ajax.php' ) &&
				( response.request().postData() ?? '' ).includes( CLEAR_CACHE_ACTION ) );
			await page.locator( CLEAR_CACHE_BUTTON ).click();
			expect( ( await clearCacheResponse ).ok() ).toBe( true );

			for ( const url of cssUrls ) {
				const response = await page.request.get( url );
				expect( response.status(), url ).toBe( 200 );
			}
		} finally {
			await wpAdmin.resetExperiments();
		}
	} );
} );
