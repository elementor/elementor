import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../../../../../parallelTest';
import WpAdminPage from '../../../../../../../pages/wp-admin-page';

test( 'Image Carousel widget sanity test lazyload', async ( { page, apiRequests }, testInfo ) => {
	const wpAdmin = new WpAdminPage( page, testInfo, apiRequests ),
		editor = await wpAdmin.openNewPage();
	const images = [ 'elementor1.png', 'elementor2.png', 'elementor3.png', 'elementor4.png' ];

	await editor.addWidget( { widgetType: 'image-carousel' } );
	await editor.openPanelTab( 'content' );
	await editor.addImagesToGalleryControl( { images } );
	await editor.setSelectControlValue( 'slides_to_show', '1' );
	await editor.openSection( 'section_additional_options' );
	await editor.setSwitcherControlValue( 'lazyload', true );
	await editor.setSwitcherControlValue( 'autoplay', false );

	const widgetImages = editor.getPreviewFrame().locator( '.elementor-image-carousel .swiper-slide:not(.swiper-slide-duplicate) img' );
	await expect( widgetImages ).toHaveCount( images.length );

	// The lazyload loads images from data-src into src.
	// If the src does not exist, the data-src should exist with the image src.
	for ( const image of await widgetImages.all() ) {
		const src = await image.getAttribute( 'src' );

		if ( src ) {
			expect( src ).toContain( '.png' );
		} else {
			const dataSrc = await image.getAttribute( 'data-src' );
			expect( dataSrc ).toContain( '.png' );
		}
	}
} );
