import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetClassPrefix, buildCompositeWidgetId } from './composite-widget-id';

const WIDGET_ID = buildCompositeWidgetId( 'cta' );
const CLASS_PREFIX = buildCompositeWidgetClassPrefix( WIDGET_ID );
const ROOT_TYPE = 'e-flexbox';
const LINK = '#cta-target';

test.describe( 'Native composite widget: Call to action @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	// Drops the widget the way a panel tile does: `preview/drop` with the widget id. The tiles have their own spec.
	const insertCta = async (): Promise<string> => {
		const rootId = await editor.page.evaluate( ( { widgetId, rootType } ) => {
			const element = $e.run( 'preview/drop', {
				container: elementor.getPreviewContainer(),
				model: { elType: rootType, custom: { compositeWidgetId: widgetId } },
				options: {},
			} );

			return element.id;
		}, { widgetId: WIDGET_ID, rootType: ROOT_TYPE } );

		await editor.selectElement( rootId );
		await editor.waitForPanelToLoad();

		return rootId;
	};

	const getField = ( label: string ): Locator => {
		return editor.page.locator( '[data-type="settings-field"]' ).filter( { hasText: label } ).first();
	};

	const selectLayout = async ( layout: string ): Promise<void> => {
		await editor.v4Panel.openTab( 'style' );
		await editor.page.getByRole( 'combobox', { name: 'Layout', exact: true } ).click();
		await editor.page.getByRole( 'option', { name: layout } ).click();
	};

	const getCanvasPart = ( rootId: string, part: string ): Locator =>
		editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) ).locator( `.${ CLASS_PREFIX }__${ part }` );

	const getLivePart = ( part: string ): Locator => editor.page.locator( `.${ CLASS_PREFIX }__${ part }` );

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

	test( 'General shows the content, image, button and below-the-buttons fields', async () => {
		// Act
		await insertCta();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Label', 'Title', 'Text', 'Badge', 'Main button', 'Main button link', 'Note' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}
	} );

	test( 'The image background layout puts the image behind the text', async () => {
		// Arrange
		const rootId = await insertCta();

		// Act
		await selectLayout( 'Image background' );

		// Assert
		await expect( getCanvasPart( rootId, 'media' ) ).toHaveClass( new RegExp( `${ CLASS_PREFIX }__media--layout--image_background` ) );
		await expect( getCanvasPart( rootId, 'media' ) ).toHaveCSS( 'position', 'absolute' );
		await expect( getCanvasPart( rootId, 'image' ) ).toHaveCSS( 'opacity', '0.25' );
	} );

	test( 'The slot is off on a new copy, and is a drop area once it is on', async () => {
		// Arrange
		const rootId = await insertCta();
		const slot = getCanvasPart( rootId, 'extra' );

		await editor.v4Panel.openTab( 'general' );

		// Assert
		await expect( slot ).toHaveCount( 0 );

		// Act
		await editor.page.getByRole( 'button', { name: 'Show extra content' } ).click();

		// Assert
		await expect( slot ).toBeVisible();
	} );

	test( 'The live page is a section with a heading and two working links', async () => {
		// Arrange
		await insertCta();
		await editor.v4Panel.openTab( 'general' );
		await editor.page.getByPlaceholder( 'Type or paste your URL' ).first().fill( LINK );
		await editor.publishAndViewPage();

		// Assert
		await expect( editor.page.locator( `section.${ CLASS_PREFIX }__root` ) ).toBeVisible();
		await expect( editor.page.locator( `h2.${ CLASS_PREFIX }__title` ) ).toHaveText( 'Ready to start your next project?' );
		await expect( getLivePart( 'item' ) ).toHaveCount( 3 );
		await expect( getLivePart( 'second_button' ) ).toHaveText( 'Ask a question' );

		// Act
		await getLivePart( 'button' ).click();

		// Assert
		await expect( editor.page ).toHaveURL( new RegExp( `${ LINK }$` ) );
	} );
} );
