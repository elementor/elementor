import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';

const WIDGET_ID = 'elementor/card';
const CLASS_PREFIX = 'e-w-elementor_card';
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
		await getField( 'Hover effect' ).getByRole( 'combobox' ).click();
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

	test( 'General shows the content, link and motion fields', async () => {
		// Act
		await insertCard();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Image', 'Label', 'Title', 'Text', 'Button', 'Link', 'Hover effect', 'Speed' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}

		await expect( editor.page.getByRole( 'button', { name: 'Card link section' } ) ).toBeVisible();
		await expect( getLinkInput() ).toHaveValue( '#' );
	} );

	test( 'The cover layout puts the text over the image', async () => {
		// Arrange
		const rootId = await insertCard();
		const root = editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) );

		// Act
		await selectLayout( 'Cover' );

		// Assert
		await expect( root ).toHaveClass( new RegExp( `${ CLASS_PREFIX }__root--layout--cover` ) );
		await expect( root.locator( `.${ CLASS_PREFIX }__media` ) ).toHaveCSS( 'position', 'absolute' );
	} );

	test( 'An empty slot is a drop area in the editor and is left out of the live page', async () => {
		// Arrange
		const rootId = await insertCard();
		const slot = editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) ).locator( `.${ CLASS_PREFIX }__extra_actions` );

		// Assert
		await expect( slot ).toHaveCSS( 'min-width', '80px' );

		// Act
		await editor.publishAndViewPage();

		// Assert
		await expect( getLivePart( 'button' ) ).toBeVisible();
		await expect( getLivePart( 'extra' ) ).toHaveCount( 0 );
		await expect( getLivePart( 'extra_actions' ) ).toHaveCount( 0 );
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

	test( 'On the live page the hidden text of a cover card opens with the keyboard', async () => {
		// Arrange
		await insertCard();
		await editor.v4Panel.openTab( 'general' );
		await setCardLink( LINK );
		await selectHoverEffect( 'Reveal text' );
		await selectLayout( 'Cover' );
		await editor.publishAndViewPage();

		const text = getLivePart( 'text' );

		await expect( text ).toHaveCSS( 'opacity', '0' );

		// Act
		await getLivePart( 'title' ).getByRole( 'link' ).focus();
		await editor.page.keyboard.press( 'Shift+Tab' );
		await editor.page.keyboard.press( 'Tab' );

		// Assert
		await expect( text ).not.toHaveCSS( 'opacity', '0' );
		await expect( text ).not.toHaveCSS( 'height', '0px' );
	} );
} );
