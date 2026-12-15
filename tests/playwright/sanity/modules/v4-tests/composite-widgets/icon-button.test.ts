import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';

const WIDGET_ID = 'elementor/icon-button';
const CLASS_PREFIX = 'e-w-elementor_icon-button';
const ROOT_TYPE = 'e-flexbox';

test.describe( 'Native composite widget: Icon button @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	// Drops the widget the way a panel tile does: `preview/drop` with the widget id. The tiles have their own spec.
	const insertIconButton = async (): Promise<string> => {
		return await editor.page.evaluate( ( { widgetId, rootType } ) => {
			const element = $e.run( 'preview/drop', {
				container: elementor.getPreviewContainer(),
				model: { elType: rootType, custom: { compositeWidgetId: widgetId } },
				options: {},
			} );

			return element.id;
		}, { widgetId: WIDGET_ID, rootType: ROOT_TYPE } );
	};

	const getRoot = ( rootId: string ): Locator => {
		return editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) );
	};

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements,e_composite_widgets' );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Drop renders a button with the label, the icon and the default preset class', async () => {
		// TEMP PROBE (remove after diagnosing CI)
		const probe = await editor.page.evaluate( () => {
			const config = ( window as any ).elementor?.config?.compositeWidgets;
			const envConfig = ( window as any ).ElementorConfig?.compositeWidgets;
			const packages = ( window as any ).elementor?.config?.v2Packages;

			return {
				configType: Array.isArray( config ) ? 'array' : typeof config,
				configKeys: config && ! Array.isArray( config ) ? Object.keys( config ) : null,
				envConfigKeys: envConfig && ! Array.isArray( envConfig ) ? Object.keys( envConfig ) : String( envConfig ),
				scripts: Array.from( document.scripts ).map( ( s ) => s.src ).filter( ( s ) => s.includes( 'composite' ) ),
				packages,
			};
		} );
		console.log( 'COMPOSITE_PROBE', JSON.stringify( probe ) );

		// Act
		const rootId = await insertIconButton();

		// Assert
		const root = getRoot( rootId );

		await expect( root ).toHaveJSProperty( 'tagName', 'BUTTON' );
		await expect( root ).toHaveClass( new RegExp( `${ CLASS_PREFIX }__root--icon_position--right` ) );
		await expect( root ).toContainText( 'Get started' );
		await expect( root.locator( 'svg' ) ).toHaveCount( 1 );
	} );

	test( 'General shows the label and icon fields', async () => {
		// Arrange
		const rootId = await insertIconButton();
		await editor.selectElement( rootId );
		await editor.waitForPanelToLoad();

		// Act
		await editor.v4Panel.openTab( 'general' );

		// Assert
		const fields = editor.page.locator( '[data-type="settings-field"]' );

		await expect( fields.filter( { hasText: 'Label' } ).first() ).toBeVisible();
		await expect( fields.filter( { hasText: 'Icon' } ).first() ).toBeVisible();
	} );

	test( 'Style shows an Icon section, and the position preset switches the root class', async () => {
		// Arrange
		const rootId = await insertIconButton();
		await editor.selectElement( rootId );
		await editor.waitForPanelToLoad();
		await editor.v4Panel.openTab( 'style' );

		const iconSection = editor.page.getByLabel( 'Icon section content' );

		// Act
		await iconSection.getByRole( 'button', { name: 'Left' } ).click();

		// Assert
		await expect( editor.page.getByRole( 'button', { name: 'Icon section' } ) ).toBeVisible();
		await expect( iconSection.getByRole( 'button', { name: 'Left' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		await expect( getRoot( rootId ) ).toHaveClass( new RegExp( `${ CLASS_PREFIX }__root--icon_position--left` ) );
	} );
} );
