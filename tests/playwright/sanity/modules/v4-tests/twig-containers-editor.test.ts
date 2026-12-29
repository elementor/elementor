import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { wpCli } from '../../../assets/wp-cli';
import EditorPage from '../../../pages/editor-page';
import { AtomicHelper, type TextTag } from '../atomic-widgets/helper';

test.describe( 'Twig Containers Editor Rendering @twig-containers', () => {
	const divBlockType = 'e-div-block';
	const flexboxType = 'e-flexbox';

	test.beforeAll( async () => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements' );
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.resetExperiments();
		await page.close();
	} );

	test( 'Div block renders with correct attributes in editor', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: divBlockType }, 'document' );
		const element = editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		// Assert
		await expect( element ).toBeVisible();
		await expect( element ).toHaveAttribute( 'data-id', elementId );
		await expect( element ).toHaveAttribute( 'data-element_type', divBlockType );
		await expect( element ).toHaveAttribute( 'data-e-type', divBlockType );

		const tagName = await element.evaluate( ( el ) => el.tagName.toLowerCase() );
		expect( tagName ).toBe( 'div' );
	} );

	test( 'Flexbox renders with correct attributes in editor', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: flexboxType }, 'document' );
		const element = editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		// Assert
		await expect( element ).toBeVisible();
		await expect( element ).toHaveAttribute( 'data-id', elementId );
		await expect( element ).toHaveAttribute( 'data-element_type', flexboxType );
		await expect( element ).toHaveAttribute( 'data-e-type', flexboxType );

		const tagName = await element.evaluate( ( el ) => el.tagName.toLowerCase() );
		expect( tagName ).toBe( 'div' );
	} );

	test( 'Changing tag setting updates DOM element tag for div-block', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: divBlockType }, 'document' );
		const elementLocator = () => editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		await expect( elementLocator() ).toBeVisible();

		// Act
		await editor.applyElementSettings( elementId, {
			tag: { $$type: 'string', value: 'article' },
		} );

		// Assert
		await expect.poll( async () => {
			return await elementLocator().evaluate( ( el ) => el.tagName.toLowerCase() );
		} ).toBe( 'article' );

		await expect( elementLocator() ).toHaveAttribute( 'data-id', elementId );
	} );

	test( 'Changing tag setting updates DOM element tag for flexbox', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: flexboxType }, 'document' );
		const elementLocator = () => editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		await expect( elementLocator() ).toBeVisible();

		// Act
		await editor.applyElementSettings( elementId, {
			tag: { $$type: 'string', value: 'section' },
		} );

		// Assert
		await expect.poll( async () => {
			return await elementLocator().evaluate( ( el ) => el.tagName.toLowerCase() );
		} ).toBe( 'section' );

		await expect( elementLocator() ).toHaveAttribute( 'data-id', elementId );
	} );

	test( 'Adding a link changes tag to anchor for div-block', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: divBlockType }, 'document' );
		const elementLocator = () => editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		await expect( elementLocator() ).toBeVisible();

		// Act
		await editor.applyElementSettings( elementId, {
			link: {
				$$type: 'link',
				value: {
					destination: {
						$$type: 'url',
						value: 'https://example.com',
					},
				},
			},
		} );

		// Assert
		await expect.poll( async () => {
			return await elementLocator().evaluate( ( el ) => el.tagName.toLowerCase() );
		} ).toBe( 'a' );

		await expect( elementLocator() ).toHaveAttribute( 'href', 'https://example.com' );
		await expect( elementLocator() ).toHaveAttribute( 'data-id', elementId );
	} );

	test( 'Nested div-block renders correctly', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const parentId = await editor.addElement( { elType: divBlockType }, 'document' );
		const childId = await editor.addElement( { elType: divBlockType }, parentId );

		const parent = editor.getPreviewFrame().locator( `[data-id="${ parentId }"]` );
		const child = editor.getPreviewFrame().locator( `[data-id="${ childId }"]` );

		// Assert
		await expect( parent ).toBeVisible();
		await expect( child ).toBeVisible();
		await expect( parent ).toHaveAttribute( 'data-element_type', divBlockType );
		await expect( child ).toHaveAttribute( 'data-element_type', divBlockType );

		const childParentDataId = await child.evaluate( ( el ) => {
			return el.parentElement?.closest( '[data-element_type]' )?.getAttribute( 'data-id' );
		} );

		expect( childParentDataId ).toBe( parentId );
	} );

	test( 'CSS ID setting applies id attribute', async ( { page, apiRequests }, testInfo ) => {
		// Arrange
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		const elementId = await editor.addElement( { elType: flexboxType }, 'document' );
		const element = editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` );

		await expect( element ).toBeVisible();

		// Act
		await editor.applyElementSettings( elementId, {
			_cssid: { $$type: 'string', value: 'my-custom-id' },
		} );

		// Assert
		await expect.poll( async () => {
			return await element.getAttribute( 'id' );
		} ).toBe( 'my-custom-id' );
	} );

	test.describe( 'Heading, paragraph, inline and button tags', () => {
		test( 'Choosing H2 makes the children inline and one undo reverts all of it', async ( { page, apiRequests }, testInfo ) => {
			// Arrange
			const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
			const editor = await wpAdmin.openNewPage();
			const helper = new AtomicHelper( page, editor, wpAdmin );
			const headlineId = await editor.addElement( { elType: flexboxType }, 'document' );
			const headingId = await editor.addWidget( { widgetType: 'e-heading', container: headlineId } );
			const paragraphId = await editor.addWidget( { widgetType: 'e-paragraph', container: headlineId } );
			const partId = await editor.addElement( { elType: divBlockType }, headlineId );
			const childIds = [ headingId, paragraphId, partId ];

			// Act
			await openHtmlTagControl( editor, helper, headlineId );
			await helper.setHtmlTagControl( 'h2' );

			// Assert
			await expect.poll( () => getCanvasTag( editor, headlineId ) ).toBe( 'h2' );
			await expect.poll( () => getTagSettings( editor, childIds ) ).toEqual( [ 'span', 'span', 'span' ] );
			await expect.poll( () => getCanvasTag( editor, partId ) ).toBe( 'span' );

			await test.step( 'One undo restores the container and its children', async () => {
				await page.evaluate( () => $e.run( 'document/history/undo' ) );

				await expect.poll( () => getCanvasTag( editor, headlineId ) ).toBe( 'div' );
				await expect.poll( () => getCanvasTag( editor, partId ) ).toBe( 'div' );
				await expect.poll( async () => ( await getTagSettings( editor, childIds ) ).includes( 'span' ) ).toBe( false );
			} );
		} );

		test( 'Heading and button containers render valid markup on the front end', async ( { page, apiRequests }, testInfo ) => {
			// Arrange
			const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
			const editor = await wpAdmin.openNewPage();
			const headlineId = await editor.addElement( { elType: flexboxType }, 'document' );
			await editor.addWidget( { widgetType: 'e-paragraph', container: headlineId } );
			const partId = await editor.addElement( { elType: divBlockType }, headlineId );
			await editor.addWidget( { widgetType: 'e-heading', container: partId } );
			const buttonId = await editor.addElement( { elType: flexboxType }, 'document' );
			await editor.addElement( { elType: divBlockType }, buttonId );

			await setTag( editor, headlineId, 'h2' );
			await setTag( editor, buttonId, 'button' );
			await expect.poll( () => getCanvasTag( editor, partId ) ).toBe( 'span' );

			// Act
			await editor.publishAndViewPage();

			// Assert
			const headline = page.locator( `h2[data-id="${ headlineId }"]` );
			await expect( headline ).toHaveCount( 1 );
			await expect( headline.locator( 'div, p, section, h1, h2, h3, h4, h5, h6' ) ).toHaveCount( 0 );
			await expect( headline.locator( `span[data-id="${ partId }"]` ) ).toHaveCount( 1 );

			const button = page.locator( `button[data-id="${ buttonId }"]` );
			await expect( button ).toHaveAttribute( 'type', 'button' );
			await expect( button.locator( 'div, button' ) ).toHaveCount( 0 );
			await expect( button.locator( 'span' ) ).toHaveCount( 1 );
		} );
	} );
} );

async function openHtmlTagControl( editor: EditorPage, helper: AtomicHelper, elementId: string ) {
	await editor.selectElement( elementId );
	await editor.v4Panel.openTab( 'general' );

	if ( ! await helper.getHtmlTagControl().isVisible() ) {
		await editor.page.locator( '.MuiButtonBase-root', { hasText: /^Settings$/ } ).click();
	}
}

async function setTag( editor: EditorPage, elementId: string, tag: TextTag ) {
	await editor.applyElementSettings( elementId, { tag: { $$type: 'html-tag', value: tag } } );
	await expect.poll( () => getCanvasTag( editor, elementId ) ).toBe( tag );
}

async function getCanvasTag( editor: EditorPage, elementId: string ) {
	return editor.getPreviewFrame().locator( `[data-id="${ elementId }"]` ).evaluate( ( el ) => el.tagName.toLowerCase() );
}

async function getTagSettings( editor: EditorPage, elementIds: string[] ) {
	return editor.page.evaluate(
		( ids ) => ids.map( ( id ) => elementor.getContainer( id ).settings.get( 'tag' )?.value ?? null ),
		elementIds,
	);
}
