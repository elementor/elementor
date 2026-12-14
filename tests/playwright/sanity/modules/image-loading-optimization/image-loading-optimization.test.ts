import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';

const OMIT_THRESHOLD = 3;
const IMAGE_COUNT = OMIT_THRESHOLD + 2;

test.describe( 'Image loading optimization @image_loading_optimization', () => {
	test( 'Frontend images get fetchpriority and lazy loading attributes', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();

		await page.evaluate( async ( count ) => {
			const media = await window.wp.apiFetch( { path: `/wp/v2/media?per_page=${ count }&media_type=image` } );
			const container = window.$e.run( 'document/elements/create', {
				container: window.elementor.getPreviewContainer(),
				model: { elType: 'container' },
			} );

			media.forEach( ( { id, source_url: url } ) => {
				window.$e.run( 'document/elements/create', {
					container,
					model: { elType: 'widget', widgetType: 'image', settings: { image: { id, url } } },
				} );
			} );
		}, IMAGE_COUNT );

		await editor.publishAndViewPage();

		const images = page.locator( '.elementor-widget-image img' );
		await expect( images ).toHaveCount( IMAGE_COUNT );

		await expect( images.first() ).toHaveAttribute( 'fetchpriority', 'high' );
		await expect( images.first() ).not.toHaveAttribute( 'loading', 'lazy' );

		for ( let i = OMIT_THRESHOLD; i < IMAGE_COUNT; i++ ) {
			await expect( images.nth( i ) ).toHaveAttribute( 'loading', 'lazy' );
		}
	} );
} );
