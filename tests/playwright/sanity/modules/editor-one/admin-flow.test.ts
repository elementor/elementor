import { expect, request, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { wpCli } from '../../../assets/wp-cli';
import { timeouts } from '../../../config/timeouts';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { login } from '../../../wp-authentication';

const EXPERIMENT = 'e_admin_navigation';
const CUSTOM_ROLE = 'e_test_role';
const THIRD_PARTY_OPTION = 'e_test_third_party_submenu';
const THIRD_PARTY_LABEL = 'Third Party Addon';
const ACTIVE_BODY_CLASS = /e-admin-navigation-active/;

const SUBMENU = '#toplevel_page_elementor-home .wp-submenu';
const CURRENT_ITEM = `${ SUBMENU } li.current`;
const ELEMENTOR_MENU = '#toplevel_page_elementor-home';
const SECONDARY_BAR = '#editor-one-secondary-bar';
const TOP_BAR = '#elementor-home-app-top-bar';

const HTTP_FORBIDDEN = 403;
const ADMIN_ONLY_LABELS = [ 'Home', 'Settings', 'Tools', 'Role Manager', 'Account' ];
const ADMIN_ONLY_URLS = [
	'/wp-admin/admin.php?page=elementor-settings',
	'/wp-admin/admin.php?page=elementor-tools',
	'/wp-admin/admin.php?page=elementor-role-manager',
	'/wp-admin/admin.php?page=elementor-system-info',
	'/wp-admin/admin.php?page=elementor-home',
];

const SETTINGS_URL = '/wp-admin/admin.php?page=elementor-settings';
const TOOLS_URL = '/wp-admin/admin.php?page=elementor-tools';
const HOME_URL = '/wp-admin/admin.php?page=elementor-home';

const MOBILE_VIEWPORT = { width: 375, height: 667 };
const ZOOM_200_VIEWPORT = { width: 640, height: 360 };
const DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const LONG_LABEL = 'Extraordinarily long translated navigation label '.repeat( 3 );

const LEGACY_URLS = [
	{ url: '/wp-admin/edit.php?post_type=elementor_library', highlight: 'Templates' },
	{ url: '/wp-admin/admin.php?page=elementor-role-manager', highlight: 'Settings' },
	{ url: '/wp-admin/admin.php?page=elementor-system-info', highlight: 'Account' },
];

type TestUser = { id: string; username: string; password: string };

const hasHorizontalOverflow = ( page: Page ) => page.evaluate(
	() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
);

const setAdminFlow = ( active: boolean ) => wpCli( `wp option update elementor_experiment-${ EXPERIMENT } ${ active ? 'active' : 'inactive' }` );

const openContextAs = async ( browser: Browser, testInfo: TestInfo, user: TestUser ): Promise<BrowserContext> => {
	const authContext = await login( request, user.username, user.password, testInfo.project.use.baseURL as string );
	const storageState = await authContext.storageState();
	await authContext.dispose();

	return browser.newContext( { storageState } );
};

const currentItemText = async ( page: Page ) => ( await page.locator( CURRENT_ITEM ).first().innerText() ).trim();

test.describe.serial( 'Admin flow E2E @admin-flow', () => {
	const users: { editor?: TestUser; author?: TestUser; contributor?: TestUser; custom?: TestUser } = {};

	test.beforeAll( async ( { browser, apiRequests } ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const request = page.context().request;

		await wpCli( `wp role create ${ CUSTOM_ROLE } "Test Role"` );
		await wpCli( `wp cap add ${ CUSTOM_ROLE } read edit_posts` );

		users.editor = await apiRequests.createNewUser( request, { username: 'flowEditor', password: 'password', roles: [ 'editor' ] } );
		users.author = await apiRequests.createNewUser( request, { username: 'flowAuthor', password: 'password', roles: [ 'author' ] } );
		users.contributor = await apiRequests.createNewUser( request, { username: 'flowContributor', password: 'password', roles: [ 'contributor' ] } );
		users.custom = await apiRequests.createNewUser( request, { username: 'flowCustom', password: 'password', roles: [ CUSTOM_ROLE ] } );

		await setAdminFlow( true );
		await context.close();
	} );

	test.afterAll( async ( { browser, apiRequests } ) => {
		const context = await browser.newContext();
		const page = await context.newPage();

		for ( const user of Object.values( users ) ) {
			await apiRequests.deleteUser( page.context().request, user.id );
		}

		await wpCli( `wp role delete ${ CUSTOM_ROLE }` );
		await wpCli( `wp option delete ${ THIRD_PARTY_OPTION }` );
		await setAdminFlow( false );
		await context.close();
	} );

	test( 'Admin sees the admin flow menu and secondary bar', async ( { page } ) => {
		// Act
		await page.goto( SETTINGS_URL );

		// Assert
		await expect( page.locator( 'body' ) ).toHaveClass( ACTIVE_BODY_CLASS );

		for ( const label of [ 'Home', 'Templates', 'Settings', 'Tools', 'Account' ] ) {
			await expect( page.locator( SUBMENU ).getByRole( 'link', { name: label, exact: true } ) ).toBeVisible();
		}

		await expect( page.locator( `${ SECONDARY_BAR } a[href*="elementor-tools"], ${ SECONDARY_BAR } a[href*="elementor-role-manager"]` ).first() ).toBeVisible();
		await expect( page.locator( '#editor-one-sidebar-navigation' ) ).toHaveCount( 0 );
		await expect( page.locator( ELEMENTOR_MENU ) ).toHaveScreenshot( 'admin-flow-menu-desktop.png' );
	} );

	for ( const role of [ 'editor', 'author', 'contributor', 'custom' ] as const ) {
		test( `${ role } role sees only permitted items`, async ( { browser }, testInfo ) => {
			// Arrange
			const context = await openContextAs( browser, testInfo, users[ role ] );
			const rolePage = await context.newPage();

			// Act
			await rolePage.goto( '/wp-admin/index.php' );

			// Assert
			await expect( rolePage.locator( 'body' ) ).not.toHaveClass( ACTIVE_BODY_CLASS );

			const itemLabels = ( await rolePage.locator( `${ SUBMENU } li:not(.wp-submenu-head)` ).allInnerTexts() ).map( ( label ) => label.trim() );
			expect( itemLabels ).toContain( 'Editor' );

			for ( const label of ADMIN_ONLY_LABELS ) {
				expect( itemLabels ).not.toContain( label );
			}

			for ( const url of ADMIN_ONLY_URLS ) {
				const response = await rolePage.goto( url );
				expect( response?.status() ).toBe( HTTP_FORBIDDEN );
			}

			await context.close();
		} );
	}

	test( 'Mobile width keeps the layout intact', async ( { page } ) => {
		// Arrange
		await page.setViewportSize( MOBILE_VIEWPORT );

		// Act
		await page.goto( SETTINGS_URL );

		// Assert
		await expect( page.locator( SECONDARY_BAR ) ).toBeVisible();
		expect( await hasHorizontalOverflow( page ) ).toBe( false );
		await expect( page.locator( SECONDARY_BAR ) ).toHaveScreenshot( 'admin-flow-secondary-bar-mobile.png' );
	} );

	test( 'RTL layout is correct', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		test.setTimeout( timeouts.singleTest );
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setSiteLanguage( 'he_IL' );
		await wpAdmin.updateTranslations();
		await wpCli( 'wp language plugin install elementor he_IL' );

		try {
			// Act
			await page.goto( SETTINGS_URL );

			// Assert
			await expect( page.locator( 'html' ) ).toHaveAttribute( 'dir', 'rtl' );
			await expect( page.locator( SECONDARY_BAR ) ).toBeVisible();
			await expect( page.locator( SUBMENU ) ).toBeAttached();
			expect( await hasHorizontalOverflow( page ) ).toBe( false );
			await expect( page.locator( ELEMENTOR_MENU ) ).toHaveScreenshot( 'admin-flow-menu-rtl.png' );
		} finally {
			await wpAdmin.setSiteLanguage( '' );
		}
	} );

	test( 'Back and forward restore the correct highlight', async ( { page } ) => {
		// Arrange
		await page.goto( SETTINGS_URL );
		await page.goto( TOOLS_URL );
		expect( await currentItemText( page ) ).toBe( 'Tools' );

		// Act
		await page.goBack();

		// Assert
		await expect( page ).toHaveURL( /page=elementor-settings/ );
		expect( await currentItemText( page ) ).toBe( 'Settings' );

		// Act
		await page.goForward();

		// Assert
		await expect( page ).toHaveURL( /page=elementor-tools/ );
		expect( await currentItemText( page ) ).toBe( 'Tools' );
	} );

	test( 'Old URLs open the correct page with the correct highlight', async ( { page } ) => {
		for ( const { url, highlight } of LEGACY_URLS ) {
			// Act
			const response = await page.goto( url );

			// Assert
			expect( response?.ok() ).toBe( true );
			expect( await currentItemText( page ) ).toBe( highlight );
		}
	} );

	test( 'Third-party submenu appears in the addons', async ( { page } ) => {
		// Arrange
		await wpCli( `wp option update ${ THIRD_PARTY_OPTION } 1` );

		try {
			// Act
			await page.goto( SETTINGS_URL );

			// Assert
			const addons = await page.evaluate( () => (
				window as unknown as { editorOneSecondaryBarConfig?: { addons: { label: string }[] } }
			).editorOneSecondaryBarConfig?.addons ?? [] );
			expect( addons.map( ( addon: { label: string } ) => addon.label ) ).toContain( THIRD_PARTY_LABEL );
		} finally {
			await wpCli( `wp option delete ${ THIRD_PARTY_OPTION }` );
		}
	} );

	test( 'Pages stay reachable when the secondary bar script fails', async ( { page } ) => {
		// Arrange
		await page.route( /editor-one-secondary-bar.*\.js/, ( route ) => route.abort() );

		// Act
		await page.goto( SETTINGS_URL );

		// Assert
		const toolsLink = page.locator( `${ SECONDARY_BAR } a[href*="elementor-tools"]` ).first();
		await expect( toolsLink ).toBeAttached();

		await page.goto( await toolsLink.getAttribute( 'href' ) );
		await expect( page ).toHaveURL( /page=elementor-tools/ );
	} );

	test( '200% zoom, long translations and resize do not break the layout', async ( { page } ) => {
		// Arrange
		await page.setViewportSize( ZOOM_200_VIEWPORT );
		await page.goto( SETTINGS_URL );
		await expect( page.locator( SECONDARY_BAR ) ).toBeVisible();

		// Assert
		expect( await hasHorizontalOverflow( page ) ).toBe( false );

		// Act
		await page.locator( `${ SECONDARY_BAR } a` ).first().evaluate( ( el, label ) => {
			el.textContent = label;
		}, LONG_LABEL );
		await page.setViewportSize( DESKTOP_VIEWPORT );
		await page.setViewportSize( MOBILE_VIEWPORT );

		// Assert
		expect( await hasHorizontalOverflow( page ) ).toBe( false );
	} );

	test( 'Black header and Home are unchanged by the experiment', async ( { page } ) => {
		// Arrange
		const readHeader = async () => {
			await page.goto( HOME_URL );
			await expect( page.locator( TOP_BAR ) ).toBeAttached();

			return page.locator( TOP_BAR ).evaluate( ( el ) => {
				const { height, width } = el.getBoundingClientRect();

				return { height, width, background: getComputedStyle( el ).backgroundColor };
			} );
		};

		// Act
		const withExperiment = await readHeader();
		await setAdminFlow( false );
		const withoutExperiment = await readHeader();
		await setAdminFlow( true );

		// Assert
		expect( withExperiment ).toEqual( withoutExperiment );
		await expect( page.locator( '#toplevel_page_elementor-home > a' ) ).toHaveAttribute( 'href', /page=elementor-home$/ );
	} );

	test( 'Experiment off is identical to today', async ( { page } ) => {
		// Arrange
		await setAdminFlow( false );

		try {
			// Act
			await page.goto( SETTINGS_URL );

			// Assert
			await expect( page.locator( 'body' ) ).not.toHaveClass( ACTIVE_BODY_CLASS );
			await expect( page.locator( '#editor-one-sidebar-navigation' ) ).toBeVisible();
			await expect( page.locator( SECONDARY_BAR ) ).toHaveCount( 0 );
		} finally {
			await setAdminFlow( true );
		}
	} );
} );
