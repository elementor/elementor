import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetClassPrefix, buildCompositeWidgetId } from './composite-widget-id';

const WIDGET_ID = buildCompositeWidgetId( 'animated-stat' );
const CLASS_PREFIX = buildCompositeWidgetClassPrefix( WIDGET_ID );
const ROOT_TYPE = 'e-div-block';
const SPOKEN_SELECTOR = '[data-e-animated-stat-spoken]';
// The default count takes 2 s.
const COUNT_MS = 4000;
const NARROWEST_PHONE = { width: 320, height: 640 };
const SUBPIXEL_TOLERANCE_PX = 1;

test.describe( 'Native composite widget: Animated stat @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	// Drops the widget the way a panel tile does: `preview/drop` with the widget id. The tiles have their own spec.
	const insertStat = async (): Promise<string> => {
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

	const getPart = ( scope: Locator, part: string ): Locator => scope.locator( `.${ CLASS_PREFIX }__${ part }` );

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

	test( 'General shows the number settings, the texts and the motion settings', async () => {
		// Act
		await insertStat();
		await editor.v4Panel.openTab( 'general' );

		// Assert
		for ( const label of [ 'Start number', 'End number', 'Suffix', 'Caption', 'Thousands separator', 'Duration', 'Delay' ] ) {
			await expect( getField( label ) ).toBeVisible();
		}

		await expect( editor.page.getByRole( 'button', { name: 'Show prefix' } ) ).toBeVisible();
		await expect( editor.page.getByRole( 'button', { name: 'Hide caption' } ) ).toBeVisible();
	} );

	test( 'The editor shows the final number without counting', async () => {
		// Arrange
		const rootId = await insertStat();
		const root = getEditorRoot( rootId );

		// Assert
		await expect( getPart( root, 'number' ) ).toHaveText( '12,500' );
		await expect( getPart( root, 'suffix' ) ).toHaveText( '+' );
		await expect( getPart( root, 'caption' ) ).toHaveText( 'Happy customers' );
		await expect( getPart( root, 'prefix' ) ).toHaveCount( 0 );
		await expect( root.locator( SPOKEN_SELECTOR ) ).toHaveCount( 0 );
	} );

	test( 'The number part shows the end number as it changes', async () => {
		// Arrange
		const rootId = await insertStat();
		const root = getEditorRoot( rootId );

		await editor.v4Panel.openTab( 'general' );

		// Act
		await getField( 'End number' ).locator( 'input' ).fill( '98765.5' );

		// Assert
		await expect( getPart( root, 'number' ) ).toHaveText( '98,765.5' );
		// Flex items with no gap: the suffix starts where the number ends.
		const numberBox = await getPart( root, 'number' ).boundingBox();
		const suffixBox = await getPart( root, 'suffix' ).boundingBox();

		expect( Math.abs( suffixBox.x - ( numberBox.x + numberBox.width ) ) ).toBeLessThanOrEqual( SUBPIXEL_TOLERANCE_PX );
	} );

	test( 'The style presets are on the widget', async () => {
		// Arrange
		const rootId = await insertStat();

		// Act
		await editor.v4Panel.openTab( 'style' );

		// Assert
		for ( const label of [ 'Layout', 'Alignment', 'Look', 'Number size', 'Caption color' ] ) {
			await expect( editor.page.getByText( label, { exact: true } ).first() ).toBeVisible();
		}

		await expect( getEditorRoot( rootId ).locator( `.${ CLASS_PREFIX }__root--layout--below` ) ).toHaveCount( 1 );
	} );

	test( 'On the live page it counts to the final number, and screen readers only get that number', async () => {
		// Arrange
		await insertStat();
		await editor.publishAndViewPage();

		const root = editor.page.locator( `.${ CLASS_PREFIX }__root` );
		const row = getPart( root, 'row' );
		const number = getPart( root, 'number' );

		// Assert: the server prints the final number and the row's direction.
		const html = await editor.page.content();

		expect( html ).toContain( '>12,500</div>' );
		await expect( row ).toHaveAttribute( 'dir', 'ltr' );

		// Assert: it ends on the final number and puts everything back.
		await expect( number ).toHaveText( '12,500', { timeout: COUNT_MS } );
		await expect( root.locator( SPOKEN_SELECTOR ) ).toHaveCount( 0 );
		await expect( number ).not.toHaveAttribute( 'aria-hidden', 'true' );
		expect( await row.evaluate( ( element ) => element.style.minWidth ) ).toBe( '' );
		await editor.axeCoreAccessibilityTest( editor.page, `.${ CLASS_PREFIX }__root` );
	} );

	test( 'Nothing counts for visitors who ask for reduced motion', async () => {
		// Arrange
		await insertStat();
		await editor.publishAndViewPage();
		await editor.page.emulateMedia( { reducedMotion: 'reduce' } );
		await editor.page.reload();

		const number = getPart( editor.page.locator( `.${ CLASS_PREFIX }__root` ), 'number' );

		// Assert
		await expect( number ).toHaveText( '12,500' );
		await expect( number ).not.toHaveCSS( 'font-variant-numeric', 'tabular-nums' );
	} );

	test( 'The widget fits the narrowest phone', async () => {
		// Arrange
		await insertStat();
		await editor.publishAndViewPage();

		// Act
		await editor.page.setViewportSize( NARROWEST_PHONE );

		// Assert
		const overflow = await editor.page.evaluate( () => document.documentElement.scrollWidth - document.documentElement.clientWidth );

		expect( overflow ).toBeLessThanOrEqual( 0 );
	} );
} );
