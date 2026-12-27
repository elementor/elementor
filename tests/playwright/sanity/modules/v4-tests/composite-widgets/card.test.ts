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

	const selectHoverEffect = async ( option: string ): Promise<void> => {
		await editor.v4Panel.openTab( 'general' );
		await getField( 'Hover' ).getByRole( 'combobox' ).click();
		await editor.page.getByRole( 'option', { name: option } ).click();
	};

	const selectLayout = async ( option: string ): Promise<void> => {
		await editor.v4Panel.openTab( 'style' );
		await editor.page.getByRole( 'combobox', { name: 'Layout', exact: true } ).click();
		await editor.page.getByRole( 'option', { name: option } ).click();
	};

	const getLinkInput = (): Locator => editor.page.getByPlaceholder( 'Type or paste your URL' );

	const setCardLink = async ( url: string ): Promise<void> => {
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

	test( 'General shows the content, link and hover fields', async () => {
		// Act
		await insertCard();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Image', 'Label', 'Title', 'Text', 'Button', 'Link', 'Hover', 'Speed' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}

		await expect( editor.page.getByRole( 'button', { name: 'Card link section' } ) ).toBeVisible();
		await expect( editor.page.getByRole( 'button', { name: 'Hover section' } ) ).toBeVisible();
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

	test( 'The slot is off on a new card, and once on, an empty slot is a drop area left out of the live page', async () => {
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

		// Act
		await editor.publishAndViewPage();

		// Assert
		await expect( getLivePart( 'button' ) ).toBeVisible();
		await expect( getLivePart( 'extra' ) ).toHaveCount( 0 );
	} );

	test( 'On the live page the image zooms on hover and a click on the card follows its link', async () => {
		// Arrange
		await insertCard();
		await editor.v4Panel.openTab( 'general' );
		await setCardLink( LINK );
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
		await expect( editor.page ).toHaveURL( new RegExp( `${ LINK }$` ) );
	} );

	test( 'A new card slides in with a native interaction and still lifts on hover', async () => {
		// Arrange
		await insertCard();
		await selectHoverEffect( 'Lift' );

		// Act
		await editor.page.getByRole( 'tab', { name: 'Interactions' } ).click();

		// Assert
		await expect( editor.page.getByText( 'Scroll into view: Slide In' ) ).toBeVisible();

		// Act
		await editor.publishAndViewPage();

		// Assert: an interaction that ended leaves an inline transform behind.
		const root = getLivePart( 'root' );

		await expect( root ).toHaveAttribute( 'style', /transform: none/ );

		// Act
		await root.hover();

		// Assert
		await expect( root ).toHaveCSS( 'transform', LIFTED );
	} );
} );
