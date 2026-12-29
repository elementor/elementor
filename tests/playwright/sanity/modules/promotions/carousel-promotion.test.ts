import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { expect, type Page } from '@playwright/test';
import { wpCli } from '../../../assets/wp-cli';
import { DriverFactory } from '../../../drivers/driver-factory';
import {
	expandPanelCategory,
	getPromotionWidgetByType,
	openPromotionPopover,
	searchPanelWidgets,
} from './promotion-popover-helper';
import _path from 'path';
import { timeouts } from '../../../config/timeouts';

const CAROUSEL_PROMOTION_CONTENT_PATTERN = /engaging slideshows with customizable slides/i;
const categorySelector = '#elementor-panel-category-v4-elements';
const carouselFixturePath = _path.resolve( __dirname, './templates/carousel-promotion.json' );

const openEditorWithV4ElementsCategory = async (
	wpAdmin: WpAdminPage,
	page: Page,
	panelCategorySelector: string,
): Promise<void> => {
	await wpAdmin.createNewPostWithAPI();
	await page.waitForLoadState( 'load', { timeout: 20_000 } );
	await page.waitForSelector( '.elementor-panel-loading', { state: 'detached', timeout: timeouts.heavyAction } );
	await page.waitForFunction(
		( categorySelector ) => {
			const isTargetVisible = ( element: Element | null ) => {
				if ( ! element ) {
					return false;
				}
				const style = window.getComputedStyle( element );
				if ( 'none' === style.display || 'hidden' === style.visibility ) {
					return false;
				}
				const rect = element.getBoundingClientRect();
				return rect.width > 0 && rect.height > 0 && parseFloat( style.opacity ) > 0;
			};
			if ( document.body.classList.contains( 'elementor-panel-loading' ) ) {
				return false;
			}
			const loadingOverlaySelectors = [ '#elementor-loading', '#elementor-preview-loading' ];
			if ( loadingOverlaySelectors.some( ( selector ) => isTargetVisible( document.querySelector( selector ) ) ) ) {
				return false;
			}
			if ( ! isTargetVisible( document.querySelector( '#elementor-panel' ) ) ) {
				return false;
			}
			return Boolean( document.querySelector( categorySelector ) );
		},
		panelCategorySelector,
		{ timeout: timeouts.heavyAction },
	);
	await page.waitForFunction(
		() => Boolean( ( window as unknown as { elementor?: { getContainer?: ( id: string ) => unknown } } ).elementor?.getContainer?.( 'document' ) ),
		null,
		{ timeout: timeouts.heavyAction },
	);
	await wpAdmin.closeAnnouncementsIfVisible();
};

test.describe( 'Carousel promotion test @promotions', () => {
	test.describe.configure( { mode: 'serial' } );

	test.beforeAll( async () => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements' );
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		await DriverFactory.resetExperiments( browser, testInfo, apiRequests );
	} );

	test( 'Carousel widget visible in Atomic Elements with nested-carousel icon', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await openEditorWithV4ElementsCategory( wpAdmin, page, categorySelector );

		const category = page.locator( categorySelector );
		await expandPanelCategory( category );

		const carouselWidget = getPromotionWidgetByType( category, 'e-carousel' );
		await expect( carouselWidget ).toBeVisible( { timeout: timeouts.longAction } );
		await carouselWidget.evaluate( ( element ) => {
			element.scrollIntoView( { block: 'center', inline: 'nearest', behavior: 'instant' } );
		} );
		await expect( carouselWidget.locator( '.eicon-nested-carousel' ) ).toHaveCount( 1 );
	} );

	test( 'Promotion popover shown on Carousel widget click', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.openNewPage();

		await searchPanelWidgets( page, 'Carousel' );

		const carouselWidget = page.locator( '[data-library-element-type="e-carousel"]' ).first();
		await expect( carouselWidget ).toBeVisible( { timeout: timeouts.longAction } );

		const popover = await openPromotionPopover( carouselWidget, { hasText: 'Carousel' } );
		await expect( popover.getByText( 'Carousel', { exact: true } ) ).toBeVisible();
		await expect( popover.getByText( CAROUSEL_PROMOTION_CONTENT_PATTERN ) ).toBeVisible();
		await expect( popover.getByRole( 'link', { name: 'Upgrade now' } ) ).toHaveAttribute( 'href', /go-pro-carousel-modal/ );
	} );

	test( 'Imported carousel shows locked canvas placeholder and publishes no markup', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();

		await editor.loadTemplate( carouselFixturePath, false );

		const preview = editor.getPreviewFrame();
		await expect( preview.locator( '.e-pro-promotion-placeholder' ) ).toBeVisible();
		await expect( preview.getByText( 'Carousel is a Pro feature' ) ).toBeVisible();
		await expect( preview.getByRole( 'link', { name: 'Unlock with Pro' } ) ).toHaveAttribute( 'href', /go-pro-carousel-canvas-upgrade/ );

		await editor.publishAndViewPage();

		await expect( page.locator( '.e-pro-promotion-placeholder' ) ).toHaveCount( 0 );
		await expect( page.locator( '[data-e-type="e-carousel"]' ) ).toHaveCount( 0 );
	} );
} );
