import { expect, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { timeouts } from '../../../config/timeouts';

const STYLE_ID = 'fade-then-hover';
const ENTRANCE_DURATION_MS = 300;
const ELEMENT_HEIGHT_PX = 200;
const RESTING_OPACITY_PERCENT = 70;
const HOVER_OPACITY_PERCENT = 40;
const HOVER_LIFT_PX = -8;
const PERCENT = 100;

const string = ( value: string ) => ( { $$type: 'string', value } );
const size = ( value: number, unit: string ) => ( { $$type: 'size', value: { size: value, unit } } );

const hoverLift = {
	$$type: 'transform',
	value: {
		'transform-functions': {
			$$type: 'transform-functions',
			value: [ { $$type: 'transform-move', value: { x: size( 0, 'px' ), y: size( HOVER_LIFT_PX, 'px' ), z: size( 0, 'px' ) } } ],
		},
	},
};

const fadeInFromBottom = {
	$$type: 'interaction-item',
	value: {
		trigger: string( 'load' ),
		animation: {
			$$type: 'animation-preset-props',
			value: {
				effect: string( 'fade' ),
				type: string( 'in' ),
				direction: string( 'bottom' ),
				timing_config: {
					$$type: 'timing-config',
					value: { duration: size( ENTRANCE_DURATION_MS, 'ms' ), delay: size( 0, 'ms' ) },
				},
				config: {
					$$type: 'config',
					value: { replay: { $$type: 'boolean', value: false }, easing: string( 'easeIn' ) },
				},
			},
		},
	},
};

const elementWithEntranceAndHover = {
	elType: 'e-flexbox',
	settings: { classes: { $$type: 'classes', value: [ STYLE_ID ] } },
	styles: {
		[ STYLE_ID ]: {
			id: STYLE_ID,
			type: 'class',
			label: 'local',
			variants: [
				{
					meta: { breakpoint: 'desktop', state: null },
					props: { 'min-height': size( ELEMENT_HEIGHT_PX, 'px' ), opacity: size( RESTING_OPACITY_PERCENT, '%' ) },
					custom_css: null,
				},
				{
					meta: { breakpoint: 'desktop', state: 'hover' },
					props: { opacity: size( HOVER_OPACITY_PERCENT, '%' ), transform: hoverLift },
					custom_css: null,
				},
			],
		},
	},
	interactions: { version: 1, items: [ fadeInFromBottom ] },
};

// The entrance ends where the element already rests, so only the inline value it writes tells that it ran.
const markWhenFadeEnds = ( page: Page ) => page.addInitScript( () => {
	new MutationObserver( ( records ) => {
		const hasFadedIn = records.some( ( { target } ) => '1' === ( target as HTMLElement ).style.opacity );

		if ( hasFadedIn ) {
			document.documentElement.dataset.fadeEnded = 'true';
		}
	} ).observe( document, { subtree: true, attributes: true, attributeFilter: [ 'style' ] } );
} );

test.describe( 'Interactions inline styles @v4-tests', () => {
	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const wpAdmin = new WpAdminPage( await context.newPage(), testInfo, apiRequests );

		await wpAdmin.setExperiments( { e_atomic_elements: 'active' } );
		await context.close();
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const wpAdmin = new WpAdminPage( await context.newPage(), testInfo, apiRequests );

		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Hover opacity and transform work after a fade in entrance', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( elementWithEntranceAndHover, 'document' );
		await editor.publishPage();
		const pageId = await editor.getPageId();
		const element = page.locator( `[data-interaction-id="${ elementId }"]` );

		// Act
		await markWhenFadeEnds( page );
		await page.goto( `/?p=${ pageId }` );
		await page.locator( 'html[data-fade-ended]' ).waitFor( { state: 'attached', timeout: timeouts.longAction } );

		// Assert
		await expect( element ).toHaveCSS( 'opacity', String( RESTING_OPACITY_PERCENT / PERCENT ) );

		// Act
		await element.hover();

		// Assert
		await expect( element ).toHaveCSS( 'opacity', String( HOVER_OPACITY_PERCENT / PERCENT ) );
		await expect( element ).toHaveCSS( 'transform', `matrix(1, 0, 0, 1, 0, ${ HOVER_LIFT_PX })` );
	} );
} );
