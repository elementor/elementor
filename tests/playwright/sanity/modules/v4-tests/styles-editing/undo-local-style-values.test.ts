import { BrowserContext, expect, type Locator, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { timeouts } from '../../../../config/timeouts';

const PARAGRAPH_INNER_SELECTOR = '.e-paragraph-base';
const OPACITY_INPUT_SELECTOR = '[aria-label="Opacity control"] input';
const TYPED_OPACITY = '30';
const TYPED_OPACITY_CSS = '0.3';
const SAVED_OPACITY = '5';
const SAVED_OPACITY_CSS = '0.05';
const NO_OPACITY_CSS = '1';

async function getHistoryLength( page: Page ): Promise<number> {
	return page.evaluate( () => elementor.documents.getCurrent().history.getItems().length );
}

// A style edit becomes a history item only after the history debounce, so wait for it instead of undoing too early.
async function waitForNewHistoryItem( page: Page, lengthBefore: number ): Promise<void> {
	await expect.poll( () => getHistoryLength( page ), { timeout: timeouts.longAction } ).toBeGreaterThan( lengthBefore );
}

async function undo( page: Page ): Promise<void> {
	await page.evaluate( () => $e.run( 'document/history/undo' ) );
}

test.describe( 'Undo of local style values @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let paragraphId: string;

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		const page = await context.newPage();
		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setExperiments( { e_atomic_elements: 'active' } );
	} );

	test.beforeEach( async () => {
		editor = await wpAdmin.openNewPage();

		const divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );
		paragraphId = await editor.addWidget( { widgetType: 'e-paragraph', container: divBlockId } );
	} );

	test.afterAll( async () => {
		await wpAdmin?.resetExperiments();
		await context?.close();
	} );

	async function openOpacityControl(): Promise<Locator> {
		await ( await getParagraph() ).waitFor();
		await editor.selectElement( paragraphId );
		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.openSection( 'Effects' );

		return editor.page.locator( OPACITY_INPUT_SELECTOR );
	}

	async function getParagraph(): Promise<Locator> {
		return ( await editor.getWidget( paragraphId ) ).locator( PARAGRAPH_INNER_SELECTOR );
	}

	// Known bug from the ED-26502 QA eval run (explore-1-01): keystrokes within the 800 ms history debounce share one
	// history item that keeps the state after the first keystroke, so Undo leaves Opacity at 3% instead of removing it.
	test.fail( 'Undo after typing a multi-digit Opacity removes the new local value', async () => {
		// Arrange
		const opacityInput = await openOpacityControl();
		const paragraph = await getParagraph();
		const historyLength = await getHistoryLength( editor.page );

		// Act
		await opacityInput.click();
		await opacityInput.pressSequentially( TYPED_OPACITY );
		await opacityInput.blur();
		await expect( paragraph ).toHaveCSS( 'opacity', TYPED_OPACITY_CSS );
		await waitForNewHistoryItem( editor.page, historyLength );

		await undo( editor.page );

		// Assert
		await expect( opacityInput ).toHaveValue( '' );
		await expect( paragraph ).toHaveCSS( 'opacity', NO_OPACITY_CSS );
	} );

	// Known bug from the ED-26502 QA eval run (explore-1-03): clearing the only local style value prunes the local style,
	// and Undo then fails with "Style not found", so the cleared Opacity never comes back.
	test.fail( 'Undo restores a cleared Opacity that was the only local style value', async () => {
		// Arrange
		let opacityInput = await openOpacityControl();

		await opacityInput.fill( SAVED_OPACITY );
		await opacityInput.blur();
		await editor.publishPage();
		await editor.page.reload();
		await editor.waitForPanelToLoad();

		opacityInput = await openOpacityControl();
		const paragraph = await getParagraph();

		await expect( opacityInput ).toHaveValue( SAVED_OPACITY );
		await expect( paragraph ).toHaveCSS( 'opacity', SAVED_OPACITY_CSS );

		const historyLength = await getHistoryLength( editor.page );

		// Act
		await opacityInput.clear();
		await opacityInput.blur();
		await expect( paragraph ).toHaveCSS( 'opacity', NO_OPACITY_CSS );
		await waitForNewHistoryItem( editor.page, historyLength );

		await undo( editor.page );

		// Assert
		await expect( opacityInput ).toHaveValue( SAVED_OPACITY );
		await expect( paragraph ).toHaveCSS( 'opacity', SAVED_OPACITY_CSS );
	} );
} );
