import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetClassPrefix, buildCompositeWidgetId } from './composite-widget-id';

const WIDGET_ID = buildCompositeWidgetId( 'rotating-headline' );
const CLASS_PREFIX = buildCompositeWidgetClassPrefix( WIDGET_ID );
const ROOT_TYPE = 'e-flexbox';
const CURRENT_CLASS = 'e--current';
// The default time per word is 2.5 s and the change takes 0.5 s.
const ONE_CHANGE_MS = 4000;

test.describe( 'Native composite widget: Rotating headline @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	// Drops the widget the way a panel tile does: `preview/drop` with the widget id. The tiles have their own spec.
	const insertHeadline = async (): Promise<string> => {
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

	const getEditorRoot = ( rootId: string ): Locator => editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) );

	const getCurrentWord = ( scope: Locator ): Locator => scope.locator( `.${ CLASS_PREFIX }__word.${ CURRENT_CLASS }` );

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

	test( 'General shows the text, the heading level, the list of words and the motion settings', async () => {
		// Act
		await insertHeadline();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Before', 'After', 'Heading level', 'Start with word', 'Time per word', 'Change speed', 'Loop', 'Typing cursor', 'Pause on hover' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}

		await expect( editor.page.getByRole( 'button', { name: 'Rotating words section' } ) ).toBeVisible();
		await expect( editor.page.getByRole( 'button', { name: 'Hide before' } ) ).toBeVisible();
		await expect( editor.page.getByRole( 'button', { name: 'Hide after' } ) ).toBeVisible();
	} );

	test( 'The editor shows one word and adds a new one to the list', async () => {
		// Arrange
		const rootId = await insertHeadline();
		const root = getEditorRoot( rootId );
		const words = root.locator( `.${ CLASS_PREFIX }__word` );

		// Assert
		await expect( words ).toHaveCount( 3 );
		await expect( getCurrentWord( root ) ).toHaveText( 'Word 1' );
		await expect( words.nth( 0 ) ).toHaveCSS( 'opacity', '1' );
		await expect( words.nth( 1 ) ).toHaveCSS( 'opacity', '0' );

		// Act
		await editor.v4Panel.openTab( 'general' );
		await editor.page.getByRole( 'button', { name: 'Add item' } ).click();

		// Assert
		await expect( words ).toHaveCount( 4 );
		await expect( words.nth( 0 ) ).toHaveClass( new RegExp( CURRENT_CLASS ) );
	} );

	test( 'On the live page the word changes in place and the headline reads as one heading', async () => {
		// Arrange
		await insertHeadline();
		await editor.publishAndViewPage();

		const root = editor.page.locator( `.${ CLASS_PREFIX }__root` );
		const current = getCurrentWord( root );

		// Assert: the server prints the heading, with every word in it.
		await expect( root ).toHaveAttribute( 'role', 'heading' );
		await expect( root ).toHaveAttribute( 'aria-level', '2' );
		await expect( editor.page.getByRole( 'heading', { name: /Before\s*Word 1\s*Word 2\s*Word 3\s*After/ } ) ).toBeVisible();
		await expect( current ).toHaveText( 'Word 1' );

		// Act: the word changes by itself.

		// Assert
		await expect( current ).toHaveText( 'Word 2', { timeout: ONE_CHANGE_MS } );
		await expect( root.locator( `.${ CLASS_PREFIX }__word` ).filter( { hasText: 'Word 3' } ) ).toHaveCSS( 'opacity', '0' );
	} );

	test( 'The animation is a style preset on the words', async () => {
		// Arrange
		const rootId = await insertHeadline();

		// Act
		await editor.v4Panel.openTab( 'style' );

		// Assert
		await expect( editor.page.getByText( 'Animation', { exact: true } ).first() ).toBeVisible();
		await expect( getEditorRoot( rootId ).locator( `.${ CLASS_PREFIX }__word--animation--slide_up` ) ).toHaveCount( 3 );
	} );
} );
