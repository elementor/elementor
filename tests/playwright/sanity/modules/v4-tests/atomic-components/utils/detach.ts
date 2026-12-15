import { expect, Locator, Page } from '@playwright/test';
import EditorSelectors from '../../../../../selectors/editor-selectors';
import { timeouts } from '../../../../../config/timeouts';
import EditorPage from '../../../../../pages/editor-page';
import { selectComponentInstance } from './selection';

const DETACH_MENU_ITEM_NAME = 'Detach from Component';
const DETACH_DIALOG_TITLE = 'Detach from Component?';
const DETACH_DIALOG_BODY =
	'Detaching this instance will break its link to the Component. Changes to the Component will no longer apply. Continue?';
const DETACH_CONFIRM_BUTTON = 'Detach';
const DETACH_CANCEL_BUTTON = 'Not now';

export const openDetachFromContextMenu = async ( target: Locator, page: Page ): Promise< void > => {
	await target.click( { button: 'right' } );
	await page.waitForSelector( EditorSelectors.contextMenu.menu );
	await page.getByRole( 'menuitem', { name: DETACH_MENU_ITEM_NAME } ).click();
};

export const clickDetachInPanelHeader = async (
	editor: EditorPage,
	instanceId: string,
): Promise< void > => {
	await selectComponentInstance( editor, instanceId );

	const instancePanel = editor.page.locator( EditorSelectors.components.instanceEditingPanel );
	await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );

	const detachButton = instancePanel.getByRole( 'button', { name: DETACH_MENU_ITEM_NAME } );
	await expect( detachButton ).toBeVisible( { timeout: timeouts.longAction } );
	await detachButton.click();
};

const getConfirmDialog = ( page: Page ): Locator => {
	return page.getByRole( 'dialog' ).filter( { hasText: DETACH_DIALOG_TITLE } );
};

export const confirmDetachDialog = async ( page: Page ): Promise< void > => {
	const dialog = getConfirmDialog( page );
	await expect( dialog ).toBeVisible( { timeout: timeouts.longAction } );
	await dialog.getByRole( 'button', { name: DETACH_CONFIRM_BUTTON, exact: true } ).click();
	await expect( dialog ).toBeHidden( { timeout: timeouts.longAction } );
};

export const cancelDetachDialog = async ( page: Page ): Promise< void > => {
	const dialog = getConfirmDialog( page );
	await expect( dialog ).toBeVisible( { timeout: timeouts.longAction } );
	await dialog.getByRole( 'button', { name: DETACH_CANCEL_BUTTON, exact: true } ).click();
	await expect( dialog ).toBeHidden( { timeout: timeouts.longAction } );
};

export const closeDetachDialogViaEscape = async ( page: Page ): Promise< void > => {
	const dialog = getConfirmDialog( page );
	await expect( dialog ).toBeVisible( { timeout: timeouts.longAction } );
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toBeHidden( { timeout: timeouts.longAction } );
};

export const expectDialogContent = async ( page: Page ): Promise< void > => {
	const dialog = getConfirmDialog( page );
	await expect( dialog ).toBeVisible( { timeout: timeouts.longAction } );
	await expect( dialog ).toContainText( DETACH_DIALOG_TITLE );
	await expect( dialog ).toContainText( DETACH_DIALOG_BODY );
	await expect( dialog.getByRole( 'button', { name: DETACH_CONFIRM_BUTTON, exact: true } ) ).toBeVisible();
	await expect( dialog.getByRole( 'button', { name: DETACH_CANCEL_BUTTON, exact: true } ) ).toBeVisible();
};

// Assert the instance was NOT detached: the e-component widget with the given id is still on canvas.
export const expectComponentInstanceExists = async ( editor: EditorPage, instanceId: string ): Promise< void > => {
	const instance = editor
		.getFrame()
		.locator( `[data-widget_type="e-component.default"][data-id="${ instanceId }"]` );
	await expect( instance ).toBeVisible( { timeout: timeouts.longAction } );
};

// Assert the instance was detached: the e-component widget with the given id is no longer on canvas.
export const expectInstanceIsRemoved = async ( editor: EditorPage, instanceId: string ): Promise< void > => {
	const instance = editor
		.getFrame()
		.locator( `[data-widget_type="e-component.default"][data-id="${ instanceId }"]` );
	await expect( instance ).toHaveCount( 0, { timeout: timeouts.longAction } );
};

type SampleEdit = {
	widgetSelector: string;
	labelOfFieldToEdit: string;
	valueToSet: string;
};

type VerifyInstanceIsDetachedParams = {
	editor: EditorPage;
	page: Page;
	instanceLocator: Locator;
	sampleEdit: SampleEdit;
	verifyOnFrontend?: boolean;
	componentName?: string;
};

export const verifyInstanceIsDetached = async ( {
	editor,
	page,
	instanceLocator,
	sampleEdit,
	verifyOnFrontend = false,
	componentName,
}: VerifyInstanceIsDetachedParams ): Promise< void > => {
	const frame = editor.getFrame();

	await expect( instanceLocator.locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 0 );

	if ( componentName ) {
		const componentNavItem = page
			.locator( EditorSelectors.navigator.wrapper )
			.locator( '.elementor-navigator__item' )
			.filter( { hasText: componentName } );
		await expect( componentNavItem ).toHaveCount( 0 );
	}

	const innerWidget = frame.locator( sampleEdit.widgetSelector ).first();
	await innerWidget.click();
	await expect( page.locator( EditorSelectors.components.instanceEditingPanel ) ).toBeHidden();
	await expect( page.locator( EditorSelectors.components.editModeHeader ) ).toBeHidden();

	await editor.v4Panel.selectPanelTab( 'general' );
	const input = editor.v4Panel.getSettingsField( sampleEdit.labelOfFieldToEdit ).getByRole( 'textbox' ).first();
	await input.click();
	await input.clear();
	await input.fill( sampleEdit.valueToSet );
	await expect( innerWidget ).toContainText( sampleEdit.valueToSet );

	if ( verifyOnFrontend ) {
		await editor.publishAndViewPage();
		await expect( page.locator( 'body' ) ).toContainText( sampleEdit.valueToSet );
	}
};
