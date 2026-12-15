import { type BrowserContext, expect, type Page } from '@playwright/test';
import { compareVersions, getCoreVersion } from '../../../assets/version-utils';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { wpCli } from '../../../assets/wp-cli';

const NEW_BADGE_EXPIRES_AT_CORE = '4.5';

test.describe( 'Atomic panel New badge (ED-25847) @v4-tests', () => {
	// eslint-disable-next-line playwright/no-skipped-test -- badges expire at Core 4.5 (ED-25847)
	test.skip(
		compareVersions( getCoreVersion(), NEW_BADGE_EXPIRES_AT_CORE ) >= 0,
		`Panel New badges expire at Core ${ NEW_BADGE_EXPIRES_AT_CORE }`,
	);

	test.beforeAll( async () => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements' );
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.resetExperiments();
		await page.close();
	} );

	const expectNewBadgeOnTile = async (
		page: Page,
		categorySelector: string,
		libraryElementType: string,
	) => {
		const tile = page.locator(
			`${ categorySelector } .elementor-panel-category-items [data-library-element-type="${ libraryElementType }"]`,
		);
		await expect( tile ).toBeVisible();
		await expect( tile.locator( '.e-widget-new-badge' ) ).toBeVisible();
	};

	const expectNoNewBadgeOnTile = async (
		page: Page,
		categorySelector: string,
		libraryElementType: string,
	) => {
		const tile = page.locator(
			`${ categorySelector } .elementor-panel-category-items [data-library-element-type="${ libraryElementType }"]`,
		);
		await expect( tile ).toBeVisible();
		await expect( tile.locator( '.eicon-atomic' ) ).toBeVisible();
		await expect( tile.locator( '.e-widget-new-badge' ) ).toHaveCount( 0 );
	};

	test( 'v4-elements tiles show New badge for 4.4 atoms', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		await editor.openElementsPanel();

		const categorySelector = '#elementor-panel-category-v4-elements';

		await expectNewBadgeOnTile( page, categorySelector, 'e-list' );
		await expectNewBadgeOnTile( page, categorySelector, 'e-svg' );
		await expectNewBadgeOnTile( page, categorySelector, 'e-google-maps' );
		await expectNoNewBadgeOnTile( page, categorySelector, 'e-accordion' );
	} );
} );

test.describe( 'Atomic elements panel New badge (ED-26487) @v4-tests', () => {
	const NEW_WIDGET = 'e-button';
	const REGULAR_WIDGET = 'e-heading';

	let wpAdmin: WpAdminPage;
	let page: Page;
	let context: BrowserContext;

	const tile = ( widgetType: string ) => page.locator( `[data-nav-item="tile"][data-widget-type="${ widgetType }"]` );

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setExperiments( {
			e_atomic_elements: 'active',
			e_editor_experience: 'active',
		} );
	} );

	test.afterAll( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'shows the New badge only on atomic tiles that are new in the current version', async () => {
		await test.step( 'Open the Atomic panel', async () => {
			await wpAdmin.openNewPage();
			await expect( tile( NEW_WIDGET ) ).toBeVisible();
		} );

		await test.step( 'No tile is marked new by default on this Core version', async () => {
			await expect( tile( NEW_WIDGET ).locator( '.e-widget-new-badge' ) ).toHaveCount( 0 );
		} );

		await test.step( 'Mark one widget as new for the current version', async () => {
			await page.evaluate( ( widgetType ) => {
				const editor = ( window as unknown as {
					elementor: {
						config: { version: string };
						widgetsCache: Record<string, { new_until_version?: string }>;
						hooks: { doAction: ( name: string ) => void };
					};
				} ).elementor;

				const [ major, minor ] = editor.config.version.split( '.' );

				editor.widgetsCache[ widgetType ].new_until_version = `${ major }.${ minor }`;
				editor.hooks.doAction( 'elementor/widgets/refreshed' );
			}, NEW_WIDGET );
		} );

		await test.step( 'Only that tile shows the badge', async () => {
			await expect( tile( NEW_WIDGET ).locator( '.e-widget-new-badge' ) ).toBeVisible();
			await expect( tile( NEW_WIDGET ).locator( '.e-widget-new-badge' ) ).toHaveText( 'New' );
			await expect( tile( REGULAR_WIDGET ).locator( '.e-widget-new-badge' ) ).toHaveCount( 0 );
		} );
	} );
} );
