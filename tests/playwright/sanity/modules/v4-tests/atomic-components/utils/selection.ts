import { expect, Locator, Page } from '@playwright/test';
import EditorSelectors from '../../../../../selectors/editor-selectors';
import { timeouts } from '../../../../../config/timeouts';
import EditorPage from '../../../../../pages/editor-page';

export const getComponentInstance = ( editor: EditorPage, elementId: string ): Locator => {
	const frame = editor.getFrame();
	return frame.locator( `[data-widget_type="e-component.default"][data-id="${ elementId }"]` );
};

export const selectComponentInstance = async ( editor: EditorPage, elementId: string ): Promise< void > => {
	const componentInstance = getComponentInstance( editor, elementId );

	await componentInstance.click();
};

export const getInstancePanelPropInput = async (
	page: Page,
	propLabel: string,
	role: Parameters< ReturnType< typeof page.locator >[ 'getByRole' ] >[ 0 ] = 'textbox',
): Promise< ReturnType< typeof page.locator > > => {
	const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );

	await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );
	await expect( instancePanel.getByText( propLabel, { exact: true } ) ).toBeVisible();

	return instancePanel.getByRole( role ).first();
};

export const getNavigationItem = async ( page: Page, elementId: string ): Promise< ReturnType< typeof page.locator > > => {
	return page.locator( EditorSelectors.navigator.getElementItem( elementId ) ).first();
};

const getInstancePanelPropContainer = ( page: Page, propLabel: string ) => {
	const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
	return instancePanel.getByText( propLabel, { exact: true } ).locator( '../../..' );
};

export const getInstancePanelControlPlaceholder = async (
	page: Page,
	propLabel: string,
): Promise< string | null > => {
	const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
	await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );

	const propControl = getInstancePanelPropContainer( page, propLabel );

	const proseMirror = propControl.locator( '.tiptap.ProseMirror' );
	const isProseMirror = await proseMirror.count() > 0;

	if ( isProseMirror ) {
		return proseMirror.getAttribute( 'data-placeholder' );
	}

	const textInput = propControl.locator( 'input[type="text"]' ).first();
	return textInput.getAttribute( 'placeholder' );
};

// Assert that an instance editing panel control (for `propLabel`) holds `expectedValue`.
// Handles both regular text inputs and tiptap/ProseMirror contenteditables.
export const expectInstancePanelControlValue = async (
	page: Page,
	propLabel: string,
	expectedValue: string,
): Promise< void > => {
	const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
	await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );

	const propControl = getInstancePanelPropContainer( page, propLabel );

	const proseMirror = propControl.locator( '.tiptap.ProseMirror' );
	const isProseMirror = await proseMirror.count() > 0;

	if ( isProseMirror ) {
		await expect( proseMirror ).toHaveText( expectedValue, { timeout: timeouts.longAction } );
		return;
	}

	const input = propControl.locator( 'input[type="text"], input[type="number"]' ).first();
	await expect( input ).toHaveValue( expectedValue, { timeout: timeouts.longAction } );
};

export const expectInstancePanelControlEmpty = async (
	page: Page,
	propLabel: string,
	isEmpty: boolean,
): Promise< void > => {
	const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
	await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );

	const propControl = getInstancePanelPropContainer( page, propLabel );

	const proseMirror = propControl.locator( '.tiptap.ProseMirror' );
	const isProseMirror = await proseMirror.count() > 0;

	if ( isProseMirror ) {
		if ( isEmpty ) {
			await expect( proseMirror ).toHaveClass( /is-empty/ );
		} else {
			await expect( proseMirror ).not.toHaveClass( /is-empty/ );
		}
		return;
	}

	const textInput = propControl.locator( 'input[type="text"]' ).first();
	if ( isEmpty ) {
		await expect( textInput ).toHaveValue( '' );
	} else {
		await expect( textInput ).not.toHaveValue( '' );
	}
};
