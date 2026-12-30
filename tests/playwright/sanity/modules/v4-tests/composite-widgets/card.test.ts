import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetClassPrefix, buildCompositeWidgetId } from './composite-widget-id';

const WIDGET_ID = buildCompositeWidgetId( 'card' );
const CLASS_PREFIX = buildCompositeWidgetClassPrefix( WIDGET_ID );
const ROOT_TYPE = 'e-flexbox';
const LINK = '#card-target';
const ZOOMED = 'matrix(1.06, 0, 0, 1.06, 0, 0)';
const LIFTED = 'matrix(1, 0, 0, 1, 0, -8)';

test.describe( 'Native composite widget: Card @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	// Drops the widget the way a panel tile does: `preview/drop` with the widget id. The tiles have their own spec.
	const insertCard = async (): Promise<string> => {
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
	const getLinkInput = (): Locator => editor.page.getByPlaceholder( 'Type or paste your URL' );

	const setButtonLink = async ( url: string ): Promise<void> => {
		await getLinkInput().fill( url );
	};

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

	test( 'General shows the content fields and the button link', async () => {
		// Act
		await insertCard();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Image', 'Label', 'Title', 'Text', 'Button', 'Button link' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}

		await expect( getLinkInput() ).toHaveValue( '#' );
	} );

	test( 'The side layout puts the image next to the text', async () => {
		// Arrange
		const rootId = await insertCard();
		const root = editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) );

		// Act
		await selectLayout( 'Image start' );

		// Assert
		await expect( root ).toHaveClass( new RegExp( `${ CLASS_PREFIX }__root--layout--start` ) );
		await expect( root ).toHaveCSS( 'flex-direction', 'row' );
	} );

	test( 'The slot is off on a new card, and is a drop area once it is on', async () => {
		// Arrange
		const rootId = await insertCard();
		const slot = editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) ).locator( `.${ CLASS_PREFIX }__extra` );

		await editor.v4Panel.openTab( 'general' );

		// Assert
		await expect( slot ).toHaveCount( 0 );
		await expect( editor.page.getByRole( 'button', { name: 'Edit slot' } ) ).toHaveCount( 0 );

		// Act
		await editor.page.getByRole( 'button', { name: 'Show slot' } ).click();

		// Assert
		await expect( slot ).toBeVisible();
		await expect( editor.page.getByRole( 'button', { name: 'Edit slot' } ) ).toBeVisible();
	} );

	test( 'A locked card lists only its slot in Structure, and the slot content can be selected', async () => {
		// Arrange
		const rootId = await insertCard();
		const structure = await editor.openStructurePanel();
		const getRow = ( id: string ): Locator => structure.locator( `.elementor-navigator__element[data-id="${ id }"]` );
		const cardRows = getRow( rootId ).locator( '.elementor-navigator__element' );
		const slot = editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) ).locator( `.${ CLASS_PREFIX }__extra` );

		await editor.v4Panel.openTab( 'general' );
		await expect( cardRows ).toHaveCount( 0 );

		// Act
		await editor.page.getByRole( 'button', { name: 'Show slot' } ).click();
		await expect( slot ).toBeVisible();

		// Assert
		const slotId = await slot.getAttribute( 'data-id' );

		await expect( cardRows ).toHaveCount( 1 );
		await expect( cardRows ).toHaveAttribute( 'data-id', slotId );

		// Act
		const headingId = await editor.addWidget( { widgetType: 'e-heading', container: slotId } );

		await editor.selectElement( headingId );

		// Assert
		await expect( getRow( slotId ).locator( `.elementor-navigator__element[data-id="${ headingId }"]` ) ).toBeVisible();

		// Act
		await editor.selectElement( rootId );
		await editor.v4Panel.openTab( 'general' );
		await editor.page.getByRole( 'button', { name: 'Hide slot' } ).click();

		// Assert
		await expect( cardRows ).toHaveCount( 0 );
	} );

	test( 'On the live page the image zooms on hover and only the button follows the link', async () => {
		// Arrange
		await insertCard();
		await editor.v4Panel.openTab( 'general' );
		await setButtonLink( LINK );
		await editor.publishAndViewPage();

		const image = getLivePart( 'image' );

		await expect( image ).toHaveCSS( 'transform', 'none' );

		// Act
		await image.hover();

		// Assert
		await expect( image ).toHaveCSS( 'transform', ZOOMED );

		// Act
		await image.click();

		// Assert
		await expect( editor.page ).not.toHaveURL( new RegExp( LINK ) );

		// Act
		await getLivePart( 'button' ).click();

		// Assert
		await expect( editor.page ).toHaveURL( new RegExp( `${ LINK }$` ) );
	} );

	test( 'With the Lift option the live card rises on hover', async () => {
		// Arrange
		await insertCard();
		await editor.v4Panel.openTab( 'style' );
		await editor.page.getByRole( 'button', { name: 'Lift', exact: true } ).click();
		await editor.publishAndViewPage();

		const root = getLivePart( 'root' );

		await expect( root ).toHaveCSS( 'transform', 'none' );

		// Act
		await root.hover();

		// Assert
		await expect( root ).toHaveCSS( 'transform', LIFTED );
	} );
} );
