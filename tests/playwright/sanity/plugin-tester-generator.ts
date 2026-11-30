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

const openLawFirmAboutInElementor = async ( page: Page, wpAdmin: WpAdminPage, customPanelTimeout?: number ): Promise<void> => {
	await page.goto( lawFirmAboutEditorUrl, {
		waitUntil: 'domcontentloaded',
		timeout: timeouts.heavyAction,
	} );
	await wpAdmin.waitForPanel( customPanelTimeout );
};

const pluginList: { pluginName: string, installSource: 'api' | 'cli' | 'zip', hasInstallationPage?: boolean, dependency?: string, minPhp?: string, minWp?: string }[] = [
	{ pluginName: 'essential-addons-for-elementor-lite', installSource: 'api' },
	{ pluginName: 'jetsticky-for-elementor', installSource: 'api' },
	{ pluginName: 'jetgridbuilder', installSource: 'api' },
	{ pluginName: 'the-plus-addons-for-elementor-page-builder', installSource: 'api' },
	{ pluginName: 'stratum', installSource: 'api' },
	// { pluginName: 'bdthemes-prime-slider-lite', installSource: 'api' },
	{ pluginName: 'addon-elements-for-elementor-page-builder', installSource: 'api' },
	{ pluginName: 'anywhere-elementor', installSource: 'api' },
	{ pluginName: 'astra-sites', installSource: 'api', hasInstallationPage: true },
	// { pluginName: 'connect-polylang-elementor', installSource: 'api', dependency: 'polylang' },
	{ pluginName: 'dynamic-visibility-for-elementor', installSource: 'api' },
	{ pluginName: 'elementskit-lite', installSource: 'api' },
	{ pluginName: 'exclusive-addons-for-elementor', installSource: 'api', hasInstallationPage: true },
	{ pluginName: 'header-footer-elementor', installSource: 'api' },
	{ pluginName: 'jeg-elementor-kit', installSource: 'cli' },
	{ pluginName: 'make-column-clickable-elementor', installSource: 'api' },
	{ pluginName: 'metform', installSource: 'cli' },
	{ pluginName: 'music-player-for-elementor', installSource: 'cli' },
	{ pluginName: 'ooohboi-steroids-for-elementor', installSource: 'api' },
	{ pluginName: 'post-grid-elementor-addon', installSource: 'api' },
	{ pluginName: 'powerpack-lite-for-elementor', installSource: 'api', hasInstallationPage: true },
	{ pluginName: 'premium-addons-for-elementor', installSource: 'cli', hasInstallationPage: true },
	{ pluginName: 'rife-elementor-extensions', installSource: 'api' },
	{ pluginName: 'royal-elementor-addons', installSource: 'cli' },
	{ pluginName: 'sb-elementor-contact-form-db', installSource: 'cli' },
	{ pluginName: 'skyboot-custom-icons-for-elementor', installSource: 'api', hasInstallationPage: true },
	{ pluginName: 'sticky-header-effects-for-elementor', installSource: 'api' },
	{ pluginName: 'timeline-widget-addon-for-elementor', installSource: 'cli', hasInstallationPage: true },
	{ pluginName: 'unlimited-elements-for-elementor', installSource: 'api' },
	{ pluginName: 'visibility-logic-elementor', installSource: 'api' },
	{ pluginName: 'ht-mega-for-elementor', installSource: 'api' },
	{ pluginName: 'tutor-lms-elementor-addons', installSource: 'api' },
	{ pluginName: 'code-block-for-elementor', installSource: 'api' },
	{ pluginName: 'jetwidgets-for-elementor', installSource: 'api' },
	{ pluginName: 'happy-elementor-addons', installSource: 'cli', hasInstallationPage: true },
	{ pluginName: 'enqueue-media-on-front', installSource: 'zip' },
	{ pluginName: 'akismet', installSource: 'api' },
	{ pluginName: 'wordpress-seo', installSource: 'api', hasInstallationPage: true, minWp: '6.9' },
	{ pluginName: 'hello-plus', installSource: 'cli' },
	{ pluginName: 'template-kit-import', installSource: 'api', minPhp: '8.3' },
	{ pluginName: 'template-kit-export', installSource: 'api' },
];

export const generatePluginTests = ( testType: string ) => {
	for ( const plugin of pluginList ) {
		test( `"${ plugin.pluginName }" plugin: @pluginTester1_${ testType }`, async ( { page, apiRequests }, testInfo ) => {
			test.skip( isBelowVersion( process.env.PHP_VERSION, plugin.minPhp ), `Requires PHP ${ plugin.minPhp }+` );
			test.skip( isBelowVersion( process.env.WP_CORE_VERSION, plugin.minWp ), `Requires WordPress ${ plugin.minWp }+` );

			const isHeaderFooterElementor = 'header-footer-elementor' === plugin.pluginName;
			if ( isHeaderFooterElementor ) {
				test.setTimeout( timeouts.singleTest * 2 );
			}

			let pluginTechnicalName: string;
			if ( plugin.dependency ) {
				await wpCli( `wp plugin install ${ plugin.dependency } --activate` );
			}
			switch ( plugin.installSource ) {
				case 'api':
					pluginTechnicalName = await apiRequests.installPlugin( page.context().request, plugin.pluginName, true );
					break;
				case 'cli':
					await wpCli( `wp plugin install ${ plugin.pluginName } --activate` );
					break;
				case 'zip':
					await wpCli( `wp plugin install elementor-playwright/plugin-tester-plugins/${ plugin.pluginName }.zip --activate` );
					break;
			}

			try {
				const editor = new EditorPage( page, testInfo );
				const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
				const adminBar = 'wpadminbar';

				await page.goto( '/law-firm-about/' );
				await page.locator( `#${ adminBar }` ).waitFor();
				await page.evaluate( ( selector ) => {
					const admin = document.getElementById( selector );
					admin.remove();
				}, adminBar );
				await editor.removeClasses( 'elementor-motion-effects-element' );
				const progressWidget = page.locator( '[data-widget_type="progress.default"]' ).first();
				await progressWidget.scrollIntoViewIfNeeded();
				await expect( progressWidget ).toBeVisible();
				await expect.soft( page ).toHaveScreenshot( 'frontPage.png', { fullPage: true } );

				if ( plugin.hasInstallationPage ) {
					try {
						await page.goto( '/wp-admin/index.php' );
					} catch ( error ) {
						throw Error( `Error during navigation: ${ error.message }` );
					}
				}

				const panelTimeout = isHeaderFooterElementor ? timeouts.panelLoad : undefined;

				await openLawFirmAboutInElementor( page, wpAdmin, panelTimeout );

				if ( 'connect-polylang-elementor' === plugin.pluginName && page.url().includes( 'page=mlang_wizard' ) ) {
					await page.getByRole( 'link', { name: 'Not right now' } ).click();
					await openLawFirmAboutInElementor( page, wpAdmin, panelTimeout );
				}

				if ( isHeaderFooterElementor && page.url().includes( 'page=hfe' ) ) {
					await page.getByText( 'Exit Guided Setup' ).click();
					await openLawFirmAboutInElementor( page, wpAdmin, panelTimeout );
				}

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
			} finally {
				if ( 'api' === plugin.installSource ) {
					await apiRequests.deactivatePlugin( page.context().request, pluginTechnicalName );
					await apiRequests.deletePlugin( page.context().request, pluginTechnicalName );
				} else {
					await wpCli( `wp plugin uninstall ${ plugin.pluginName } --deactivate` );
				}
			}
		} );
	}
};
