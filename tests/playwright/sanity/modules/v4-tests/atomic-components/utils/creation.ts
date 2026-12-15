import { expect, Locator, Page } from '@playwright/test';
import EditorSelectors from '../../../../../selectors/editor-selectors';
import { timeouts } from '../../../../../config/timeouts';
import EditorPage from '../../../../../pages/editor-page';
import { captureNextElementCreation } from '../../../../../assets/elements-utils';

const V4_FLEXBOX = 'e-flexbox';
const V4_HEADING = 'e-heading';

export const uniqueName = ( baseName: string ): string => `${ baseName } ${ Date.now() }`;

export const createContentForComponent = async ( editor: EditorPage ): Promise< { id: string, locator: Locator, headingId: string } > => {
	const flexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );
	const headingId = await editor.addWidget( V4_HEADING, flexboxId );

	const locator = editor.getFrame().locator( `[data-id="${ flexboxId }"]` );
	return { id: flexboxId, locator, headingId };
};

export const createComponent = async ( page: Page, editor: EditorPage, componentName: string ): Promise<string> => {
	const createComponentForm = page.locator( EditorSelectors.components.createComponentForm );
	await expect( createComponentForm ).toBeVisible();

	const nameInput = createComponentForm.getByRole( 'textbox' ).first();
	await nameInput.clear();
	await nameInput.fill( componentName );

	const instanceIdPromise = captureNextElementCreation( page, 'e-component' );

	const createButton = createComponentForm.getByRole( 'button', { name: 'Create' } );
	await createButton.click();

	const instanceId = await instanceIdPromise;

	await waitForAutosave( page );

	const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
	await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );

	await dismissOnboardingDialog( page );

	return instanceId;
};

export const createOverridableProp = async ( page: Page, propLabel: string ): Promise< void > => {
	const exposeIndicator = page.locator( EditorSelectors.components.overridableIndicator ).first();
	await exposeIndicator.click();

	const overridablePropForm = page.locator( EditorSelectors.components.overridablePropForm );
	await overridablePropForm.waitFor( { state: 'visible', timeout: timeouts.longAction } );

	const labelInput = overridablePropForm.getByRole( 'textbox' ).first();
	await labelInput.fill( propLabel );

	const confirmButton = page.getByRole( 'button', { name: 'Create' } );
	await confirmButton.click();

	await overridablePropForm.waitFor( { state: 'hidden', timeout: timeouts.longAction } );
};

export const waitForAutosave = async ( page: Page ): Promise< void > => {
	await page.waitForResponse(
		( response ) => response.url().includes( '/wp-admin/admin-ajax.php' ) && 200 === response.status(),
	);
};

const dismissOnboardingDialog = async ( page: Page ): Promise< void > => {
	const onboardingDismiss = page.getByRole( 'button', { name: 'Got it' } );

	const isVisible = await onboardingDismiss.isVisible( { timeout: timeouts.longAction } ).catch( () => false );
	if ( isVisible ) {
		await onboardingDismiss.click();
	}
};
