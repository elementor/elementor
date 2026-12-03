import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import type EditorPage from '../../../pages/editor-page';

const MOTION_SCRIPT_SELECTOR = 'script#motion-js-js';
const PRESETS_BUILD = 'motion-presets';
const CODE_EFFECTS_BUILD = 'motion-code-effects';
const FULL_BUILD = 'motion-code-effects-drag';
const CODE_INTERACTIONS_EXPERIMENT = 'e_code_interactions';

type CodeInteractionsState = 'active' | 'inactive';

async function setCodeInteractionsExperiment(
	browser: Browser,
	apiRequests: ConstructorParameters<typeof WpAdminPage>[ 2 ],
	testInfo: TestInfo,
	state: CodeInteractionsState,
) {
	const context = await browser.newContext();
	const page = await context.newPage();
	const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );

	await wpAdmin.setExperiments( {
		e_atomic_elements: 'active',
		[ CODE_INTERACTIONS_EXPERIMENT ]: state,
	} );

	await context.close();
}

async function createPublishedPageWithPresetInteraction( page: Page, wpAdmin: WpAdminPage ): Promise<{ editor: EditorPage; pageId: string }> {
	const editor = await wpAdmin.openNewPage();
	const container = await editor.addElement( { elType: 'container' }, 'document' );
	await editor.addWidget( { widgetType: 'e-heading', container } );

	await page.getByRole( 'tab', { name: 'Interactions' } ).click();
	await page.getByRole( 'button', { name: 'Create an interaction' } ).click();
	await page.waitForSelector( '.MuiPopover-root' );
	await page.locator( 'body' ).click();
	await expect( page.locator( '.MuiTag-root' ).first() ).toBeVisible();

	await editor.publishPage();

	return { editor, pageId: await editor.getPageId() };
}

async function getMotionScriptSrc( target: Page | ReturnType<EditorPage['getPreviewFrame']> ): Promise<string> {
	const motionScript = target.locator( MOTION_SCRIPT_SELECTOR );

	await expect( motionScript ).toHaveCount( 1 );

	return await motionScript.getAttribute( 'src' ) ?? '';
}

test.describe( 'Interactions motion build @v4-tests', () => {
	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test.describe( 'Code interactions experiment active', () => {
		test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
			await setCodeInteractionsExperiment( browser, apiRequests, testInfo, 'active' );
		} );

		test( 'Editor preview keeps the full build for a saved page with preset-only interactions', async ( { page, apiRequests }, testInfo ) => {
			const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
			let pageId: string;

			await test.step( 'Save a page that only uses preset interactions', async () => {
				( { pageId } = await createPublishedPageWithPresetInteraction( page, wpAdmin ) );
			} );

			await test.step( 'Reopen the editor so the footer renders the saved interactions', async () => {
				const reopenedEditor = await wpAdmin.editExistingPostWithElementor( pageId, { page, testInfo } );
				await reopenedEditor.getPreviewFrame().locator( '.e-heading-base' ).first().waitFor();

				const src = await getMotionScriptSrc( reopenedEditor.getPreviewFrame() );

				expect( src ).toContain( FULL_BUILD );
			} );
		} );

		test( 'Published frontend loads only the presets build for preset-only interactions', async ( { page, apiRequests }, testInfo ) => {
			const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
			let pageId: string;

			await test.step( 'Save a page that only uses preset interactions', async () => {
				( { pageId } = await createPublishedPageWithPresetInteraction( page, wpAdmin ) );
			} );

			await test.step( 'View the published page', async () => {
				await page.goto( `/?p=${ pageId }` );
				const src = await getMotionScriptSrc( page );

				expect( src ).toContain( PRESETS_BUILD );
				expect( src ).not.toContain( CODE_EFFECTS_BUILD );
			} );
		} );
	} );

	test.describe( 'Code interactions experiment inactive', () => {
		test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
			await setCodeInteractionsExperiment( browser, apiRequests, testInfo, 'inactive' );
		} );

		test( 'Editor preview loads the presets build only', async ( { page, apiRequests }, testInfo ) => {
			const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
			let pageId: string;

			await test.step( 'Save a page that only uses preset interactions', async () => {
				( { pageId } = await createPublishedPageWithPresetInteraction( page, wpAdmin ) );
			} );

			await test.step( 'Reopen the editor and inspect the preview build', async () => {
				const reopenedEditor = await wpAdmin.editExistingPostWithElementor( pageId, { page, testInfo } );
				await reopenedEditor.getPreviewFrame().locator( '.e-heading-base' ).first().waitFor();

				const src = await getMotionScriptSrc( reopenedEditor.getPreviewFrame() );

				expect( src ).toContain( PRESETS_BUILD );
				expect( src ).not.toContain( CODE_EFFECTS_BUILD );
			} );
		} );
	} );
} );
