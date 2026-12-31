import { expect, type Page } from '@playwright/test';
import { parallelTest as test } from '../parallelTest';
import { wpCli } from '../assets/wp-cli';
import { timeouts } from '../config/timeouts';
import EditorPage from '../pages/editor-page';
import WpAdminPage from '../pages/wp-admin-page';
import ImportTemplatesModal from '../pages/plugins/the-plus-addons/import-templates-modal';

const isBelowVersion = ( currentVersion?: string, minVersion?: string ) => {
	return !! minVersion && !! currentVersion && currentVersion.localeCompare( minVersion, undefined, { numeric: true } ) < 0;
};

const lawFirmAboutEditorUrl = '/law-firm-about/?elementor';

type OnboardingRedirect = {
	urlPart: string,
	dismiss: ( page: Page ) => Promise<void>,
};

type PluginConfig = {
	pluginName: string,
	installSource: 'api' | 'cli' | 'zip',
	dependency?: string,
	minPhp?: string,
	minWp?: string,
	// Some plugins redirect the first admin request after activation to their own setup wizard.
	onboardingRedirect?: OnboardingRedirect,
};

const gotoLawFirmAboutEditor = async ( page: Page ): Promise<void> => {
	await page.goto( lawFirmAboutEditorUrl, {
		waitUntil: 'domcontentloaded',
		timeout: timeouts.heavyAction,
	} );
};

const isEditorUrl = ( url: string ) => url.includes( 'action=elementor' );

const openLawFirmAboutInElementor = async ( page: Page, wpAdmin: WpAdminPage, onboardingRedirect?: OnboardingRedirect ): Promise<void> => {
	await gotoLawFirmAboutEditor( page );

	// The redirect to a plugin's setup wizard is server-side, so the final URL is known right after `goto`.
	// It must be handled before `waitForPanel`, which would otherwise wait for `window.elementor` on a page that never has it.
	if ( onboardingRedirect && page.url().includes( onboardingRedirect.urlPart ) ) {
		await onboardingRedirect.dismiss( page );
		await gotoLawFirmAboutEditor( page );
	}

	if ( ! isEditorUrl( page.url() ) ) {
		throw new Error( `Expected the Elementor editor, but the page was redirected to ${ page.url() }` );
	}

	await wpAdmin.waitForPanel();
};

// Plugins commonly flag a one-time activation redirect with a short-lived transient (e.g. Royal Addons, 60s),
// so whether it fires depends on how fast the test reaches wp-admin. Clearing transients and loading wp-admin
// once consumes any remaining one-shot redirect before the editor is opened.
const skipPluginOnboarding = async ( page: Page, onboardingRedirect?: OnboardingRedirect ): Promise<void> => {
	await wpCli( 'wp transient delete --all' );
	await page.goto( '/wp-admin/index.php', {
		waitUntil: 'domcontentloaded',
		timeout: timeouts.heavyAction,
	} );

	if ( onboardingRedirect && page.url().includes( onboardingRedirect.urlPart ) ) {
		await onboardingRedirect.dismiss( page );
	}
};

const lawFirmProgressBarSelector = '[data-widget_type="progress.default"] .elementor-progress-bar';

const areLawFirmProgressBarsSettled = async ( page: Page ): Promise<boolean> => {
	return page.evaluate( ( progressBarSelector ) => {
		const progressBars = document.querySelectorAll<HTMLElement>( progressBarSelector );

		return Array.from( progressBars ).every( ( progressBar ) => {
			const maxPercent = parseFloat( progressBar.getAttribute( 'data-max' ) ?? '' );

			if ( Number.isNaN( maxPercent ) ) {
				return true;
			}

			const progressWrapper = progressBar.parentElement;

			if ( ! progressWrapper ) {
				return true;
			}

			const wrapperWidth = progressWrapper.getBoundingClientRect().width;

			if ( wrapperWidth <= 0 ) {
				return false;
			}

			const widthPercent = ( progressBar.getBoundingClientRect().width / wrapperWidth ) * 100;

			return Math.abs( widthPercent - maxPercent ) < 1;
		} );
	}, lawFirmProgressBarSelector );
};

const waitForLawFirmProgressBarsToSettle = async ( page: Page ): Promise<void> => {
	await expect.poll( () => areLawFirmProgressBarsSettled( page ), {
		timeout: timeouts.longAction,
	} ).toBe( true );
};

const uninstallPlugin = async ( pluginName: string ): Promise<void> => {
	try {
		await wpCli( `wp plugin uninstall ${ pluginName } --deactivate` );
	} catch {
		await wpCli( `wp plugin deactivate ${ pluginName } --skip-plugins=${ pluginName }` );
		await wpCli( `wp plugin uninstall ${ pluginName } --skip-plugins=${ pluginName }` );
	}
};

const pluginList: PluginConfig[] = [
	{ pluginName: 'essential-addons-for-elementor-lite', installSource: 'api' },
	{ pluginName: 'jetsticky-for-elementor', installSource: 'api' },
	{ pluginName: 'jetgridbuilder', installSource: 'api' },
	// Temporarily skipped: closed on WordPress.org on 2026-12-10, pending review. Re-enable once reopened. [ED-26924]
	// { pluginName: 'the-plus-addons-for-elementor-page-builder', installSource: 'api' },
	{ pluginName: 'stratum', installSource: 'api' },
	// { pluginName: 'bdthemes-prime-slider-lite', installSource: 'api' },
	{ pluginName: 'addon-elements-for-elementor-page-builder', installSource: 'api' },
	{ pluginName: 'anywhere-elementor', installSource: 'api' },
	{ pluginName: 'astra-sites', installSource: 'api' },
	// { pluginName: 'connect-polylang-elementor', installSource: 'api', dependency: 'polylang', onboardingRedirect: { urlPart: 'page=mlang_wizard', dismiss: ( page ) => page.getByRole( 'link', { name: 'Not right now' } ).click() } },
	{ pluginName: 'dynamic-visibility-for-elementor', installSource: 'api' },
	{ pluginName: 'elementskit-lite', installSource: 'api' },
	{ pluginName: 'exclusive-addons-for-elementor', installSource: 'api' },
	{
		pluginName: 'header-footer-elementor',
		installSource: 'api',
		onboardingRedirect: {
			urlPart: 'page=hfe',
			dismiss: ( page ) => page.getByText( 'Exit Guided Setup' ).click(),
		},
	},
	{ pluginName: 'jeg-elementor-kit', installSource: 'cli' },
	{ pluginName: 'make-column-clickable-elementor', installSource: 'api' },
	// { pluginName: 'metform', installSource: 'cli' },
	// Freemius redirects the first admin request after activation to the plugin's dashboard.
	{
		pluginName: 'music-player-for-elementor',
		installSource: 'cli',
		onboardingRedirect: { urlPart: 'page=mpfe-dashboard', dismiss: async () => {} },
	},
	{ pluginName: 'ooohboi-steroids-for-elementor', installSource: 'api' },
	{ pluginName: 'post-grid-elementor-addon', installSource: 'api' },
	{ pluginName: 'powerpack-lite-for-elementor', installSource: 'api' },
	{ pluginName: 'premium-addons-for-elementor', installSource: 'cli' },
	{ pluginName: 'rife-elementor-extensions', installSource: 'api' },
	// Freemius redirects the first admin request after activation to the plugin's dashboard.
	{
		pluginName: 'royal-elementor-addons',
		installSource: 'cli',
		onboardingRedirect: { urlPart: 'page=wpr-addons', dismiss: async () => {} },
	},
	{ pluginName: 'sb-elementor-contact-form-db', installSource: 'cli' },
	{ pluginName: 'skyboot-custom-icons-for-elementor', installSource: 'api' },
	{ pluginName: 'sticky-header-effects-for-elementor', installSource: 'api' },
	{ pluginName: 'timeline-widget-addon-for-elementor', installSource: 'cli' },
	{ pluginName: 'unlimited-elements-for-elementor', installSource: 'api' },
	{ pluginName: 'visibility-logic-elementor', installSource: 'api' },
	{ pluginName: 'ht-mega-for-elementor', installSource: 'api' },
	{ pluginName: 'tutor-lms-elementor-addons', installSource: 'api' },
	{ pluginName: 'code-block-for-elementor', installSource: 'api' },
	{ pluginName: 'jetwidgets-for-elementor', installSource: 'api' },
	// Temporarily skipped: closed on WordPress.org on 2026-12-10, pending review. Re-enable once reopened. [ED-26924]
	// { pluginName: 'happy-elementor-addons', installSource: 'cli' },
	{ pluginName: 'enqueue-media-on-front', installSource: 'zip' },
	{ pluginName: 'akismet', installSource: 'api' },
	{
		pluginName: 'wordpress-seo',
		installSource: 'api',
		minWp: '6.9',
		onboardingRedirect: {
			urlPart: 'page=wpseo_installation_successful_free',
			dismiss: async ( page ) => {
				await page.goto( '/wp-admin/admin.php?page=wpseo_dashboard', {
					waitUntil: 'domcontentloaded',
					timeout: timeouts.heavyAction,
				} );
			},
		},
	},
	{ pluginName: 'hello-plus', installSource: 'cli' },
	{ pluginName: 'template-kit-import', installSource: 'api', minPhp: '8.3' },
	{ pluginName: 'template-kit-export', installSource: 'api' },
];

export const generatePluginTests = ( testType: string ) => {
	for ( const plugin of pluginList ) {
		test( `"${ plugin.pluginName }" plugin: @pluginTester1_${ testType }`, async ( { page, apiRequests }, testInfo ) => {
			test.skip( isBelowVersion( process.env.PHP_VERSION, plugin.minPhp ), `Requires PHP ${ plugin.minPhp }+` );
			test.skip( isBelowVersion( process.env.WP_CORE_VERSION, plugin.minWp ), `Requires WordPress ${ plugin.minWp }+` );

			if ( testInfo.retry > 0 ) {
				// A previous attempt may have failed before its cleanup finished, leaving the plugin folder behind.
				// Installing over it fails with `folder_exists`, so every retry would fail for an unrelated reason.
				await uninstallPlugin( plugin.pluginName ).catch( () => {} );
			}

			if ( plugin.dependency ) {
				await wpCli( `wp plugin install ${ plugin.dependency } --activate` );
			}
			switch ( plugin.installSource ) {
				case 'api':
					await apiRequests.installPlugin( page.context().request, plugin.pluginName, true );
					break;
				case 'cli':
					await wpCli( `wp plugin install ${ plugin.pluginName } --activate` );
					break;
				case 'zip':
					await wpCli( `wp plugin install elementor-playwright/plugin-tester-plugins/${ plugin.pluginName }.zip --activate` );
					break;
			}

			let testError: unknown;

			try {
				const editor = new EditorPage( page, testInfo );
				const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
				const adminBar = 'wpadminbar';

				await skipPluginOnboarding( page, plugin.onboardingRedirect );

				await page.goto( '/law-firm-about/' );
				await page.locator( `#${ adminBar }` ).waitFor();
				await page.evaluate( ( selector ) => {
					const admin = document.getElementById( selector );
					admin.remove();
				}, adminBar );
				await editor.removeClasses( 'elementor-motion-effects-element' );
				await editor.scrollPage();
				await waitForLawFirmProgressBarsToSettle( page );
				const progressWidget = page.locator( '[data-widget_type="progress.default"]' ).first();
				await expect( progressWidget ).toBeVisible();
				await expect.soft( page ).toHaveScreenshot( 'frontPage.png', { fullPage: true } );

				await openLawFirmAboutInElementor( page, wpAdmin, plugin.onboardingRedirect );

				await wpAdmin.closeAnnouncementsIfVisible();

				if ( 'the-plus-addons-for-elementor-page-builder' === plugin.pluginName ) {
					const plusAddonTemplateModal = new ImportTemplatesModal( page );
					await plusAddonTemplateModal.skipTemplatesImportIfVisible();
				}

				if ( 'wordpress-seo' === plugin.pluginName ) {
					const gotItButton = editor.page.locator( '#yoast-introduction-editor-v2 .dialog-buttons-ok' );

					if ( await gotItButton.isVisible() ) {
						await gotItButton.click();
					}
				}

				await editor.closeNavigatorIfOpen();

				await expect.soft( page ).toHaveScreenshot( 'editor.png', { fullPage: true } );
			} catch ( error ) {
				testError = error;
				throw error;
			} finally {
				// Uninstall through WP-CLI rather than the REST API: it runs PHP directly instead of going through
				// the web server, so it isn't bound by the 5s API request timeout or queued behind the open editor's requests.
				try {
					await uninstallPlugin( plugin.pluginName );
				} catch ( cleanupError ) {
					// Don't let a cleanup failure hide the real reason the test failed.
					if ( ! testError ) {
						throw cleanupError;
					}

					// eslint-disable-next-line no-console
					console.warn( `Failed to uninstall "${ plugin.pluginName }" after a failed test:`, cleanupError );
				}
			}
		} );
	}
};
